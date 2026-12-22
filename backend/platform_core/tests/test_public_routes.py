from io import StringIO
from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from platform_core.models import ContentPage, PageRedirect, Submission
from platform_core.national_directory import directory_response, sync_directory_pages
from platform_core.public_routes import page_path, public_value, sync_public_routes
from platform_core.public_url_rules import PUBLIC_PATHS


class PublicRouteTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.college = ContentPage.objects.create(path='/colleges/example-long-random-identifier', kind='college',
            heading='Example University', title='An edited title', description='An edited description', published=True,
            body_html='<p>Original introduction.</p>', college_data={'city': 'Noida', 'state': 'Uttar Pradesh',
            'images': ['/images/campus.jpg'], 'courses': [], 'website_url': 'https://example.edu/'})

    def page(self, path):
        return APIClient().get('/api/v1/public/page/', {'path': path})

    def test_root_route_redirects_legacy_paths_without_changing_source_records(self):
        before = self.college.college_data.copy()
        old_path = self.college.path
        PageRedirect.objects.create(source='/colleges/legacy-uuid', page=self.college)
        sync_public_routes()
        self.college.refresh_from_db()
        self.assertEqual(self.college.path, old_path)
        self.assertEqual(self.college.canonical_path, '/example-university')
        self.assertEqual(self.college.college_data, before)
        self.assertEqual(self.college.title, 'An edited title')
        for path in (old_path, '/colleges/legacy-uuid'):
            self.assertEqual(self.page(path).data, {'redirect_to': '/example-university'})
        self.assertEqual(self.page('/example-university').data['path'], '/example-university')
        self.assertEqual(self.page('/example-university').data['college_data']['images'], before['images'])
        self.assertEqual(sync_public_routes()['routes_assigned'], 0)
        self.assertEqual(ContentPage.objects.filter(kind='college').count(), 1)

    def test_campus_location_has_city_alias_and_incomplete_address_stays_out_of_search(self):
        sync_public_routes()
        location = ContentPage.objects.get(path='/example-university/location')
        self.assertFalse(location.indexable)
        self.assertIn('verified street address', location.body_html)
        self.assertNotIn('latitude', str(location.structured_data))
        self.assertEqual(self.page('/example-university/noida').data, {'redirect_to': location.path})
        self.assertEqual(self.page(location.path).status_code, 200)
        self.college.published = False; self.college.save()
        self.assertEqual(self.page(location.path).status_code, 404)

    def test_routes_and_course_children_are_stable_and_collisions_do_not_claim_system_urls(self):
        duplicate = ContentPage.objects.create(path='/colleges/second', kind='college', heading='Example University', published=True,
                    college_data={'city': 'Delhi', 'state': 'Delhi'})
        reserved = ContentPage.objects.create(path='/colleges/login-school', kind='college', heading='Login', published=True)
        course = ContentPage.objects.create(path=self.college.path+'/courses/btech', kind='course', heading='BTech', published=True)
        sync_public_routes()
        duplicate.refresh_from_db(); reserved.refresh_from_db(); course.refresh_from_db()
        self.assertEqual(duplicate.canonical_path, '/example-university-delhi')
        self.assertNotEqual(reserved.canonical_path, '/login')
        self.assertEqual(course.canonical_path, '/example-university/courses/btech')
        self.assertEqual(self.page(course.path).data['redirect_to'], course.canonical_path)
        self.college.refresh_from_db()
        self.college.heading = 'Edited institution name'; self.college.save()
        sync_public_routes(); self.college.refresh_from_db()
        self.assertEqual(self.college.canonical_path, '/example-university')

    def test_published_links_schema_directory_and_comparison_use_new_routes(self):
        sync_directory_pages(); sync_public_routes()
        city = ContentPage.objects.get(path='/colleges/city/uttar-pradesh/noida')
        self.assertEqual(city.canonical_path, '/colleges-in-noida')
        data = public_value({'body_html': f'<a href="{self.college.path}#fees">Fees</a><a href="https://example.edu/path">Source</a>',
                             'url': 'https://aaocollege.com'+self.college.path+'#college'})
        self.assertIn('href="/example-university#fees"', data['body_html'])
        self.assertIn('https://example.edu/path', data['body_html'])
        self.assertEqual(data['url'], 'https://aaocollege.com/example-university#college')
        for selected in ('example-long-random-identifier', 'example-university'):
            result = directory_response({'path': '/compare', 'selected': selected})
            self.assertEqual([item['path'] for item in result['results']], ['/example-university'])
        response = APIClient().get('/api/v1/public/search-index/').data
        self.assertIn('/example-university', [item['path'] for item in response['pages']])
        self.assertNotIn(self.college.path, [item['path'] for item in response['pages']])
        self.assertNotIn('/example-university/location', [item['path'] for item in response['pages']])

    def test_reviews_remain_visible_without_rewriting_private_submission_references(self):
        review = Submission.objects.create(kind='review', source_page=self.college.path, author_name='Student', status='approved', payload={'message':'A review'}, consent=True)
        sync_public_routes()
        self.assertEqual(self.page('/example-university').data['feedback'][0]['author_name'], 'Student')
        review.refresh_from_db(); self.assertEqual(review.source_page, self.college.path)
        response = APIClient().post('/api/v1/public/submissions/', {
            'kind': 'review', 'source_page': '/example-university', 'author_name': 'New student',
            'payload': {'message': 'A new student experience.', 'rating': 4}, 'consent': True}, format='json')
        self.assertEqual(response.status_code, 201)

    def test_dry_run_leaves_paths_and_records_unchanged(self):
        count = ContentPage.objects.count()
        call_command('sync_public_routes', '--dry-run', stdout=StringIO())
        self.college.refresh_from_db()
        self.assertIsNone(self.college.canonical_path)
        self.assertEqual(ContentPage.objects.count(), count)

    def test_comparison_canonical_keeps_shared_selections_and_rewrites_public_links(self):
        compare = ContentPage.objects.create(path='/compare', kind='directory', heading='Compare colleges', published=True,
                    discovery_data={'type': 'directory', 'view': 'compare', 'filters': {}})
        ContentPage.objects.create(path='/colleges/other', kind='college', heading='Other College', published=True)
        sync_public_routes(); compare.refresh_from_db()
        self.assertEqual(compare.path, '/compare')
        self.assertEqual(compare.canonical_path, '/compare-colleges')
        self.assertEqual(self.page('/compare').data, {'redirect_to': '/compare-colleges'})
        self.assertEqual(self.page('/compare-colleges').data['path'], '/compare-colleges')
        for path in ('/compare', '/compare-colleges'):
            result = directory_response({'path': path, 'selected': 'example-university'})
            self.assertEqual([row['path'] for row in result['results']], ['/example-university'])
        self.assertEqual(public_value('/compare?selected=example-university&degree=btech'),
                         '/compare-colleges?selected=example-university&degree=btech')
        pages = APIClient().get('/api/v1/public/search-index/').data['pages']
        paths = [row['path'] for row in pages]
        self.assertIn('/compare-colleges', paths); self.assertNotIn('/compare', paths)

    def test_location_refreshes_generated_facts_but_preserves_editorial_copy_and_drafts(self):
        sync_public_routes()
        location = ContentPage.objects.get(path='/example-university/location')
        location.body_html = '<p>An editor checked this campus entrance.</p>'
        location.save()
        self.college.refresh_from_db()
        self.college.heading = 'Example University Main Campus'
        self.college.college_data['city'] = 'Delhi'
        self.college.save()
        sync_public_routes(); location.refresh_from_db()
        self.assertIn('Main Campus', location.heading)
        self.assertIn('Delhi', location.description)
        self.assertEqual(location.body_html, '<p>An editor checked this campus entrance.</p>')
        stamp = location.updated_at
        sync_public_routes(); location.refresh_from_db()
        self.assertEqual(location.updated_at, stamp)
        self.college.published = False; self.college.save()
        sync_public_routes(); location.refresh_from_db(); self.assertFalse(location.published)
        self.college.published = True; self.college.save()
        sync_public_routes(); location.refresh_from_db(); self.assertTrue(location.published)
        location.published = False; location.save()
        sync_public_routes(); location.refresh_from_db(); self.assertFalse(location.published)

    def test_descriptive_section_urls_retain_sources_and_use_one_public_destination(self):
        for source, target in PUBLIC_PATHS.items():
            ContentPage.objects.create(path=source, heading='Guide '+source, published=True,
                                       body_html='<p>Original content.</p>')
        sync_public_routes()
        indexed = [row['path'] for row in APIClient().get('/api/v1/public/search-index/').data['pages']]
        for source, target in PUBLIC_PATHS.items():
            with self.subTest(source=source):
                record = ContentPage.objects.get(path=source)
                self.assertEqual(record.canonical_path, target)
                self.assertEqual(record.body_html, '<p>Original content.</p>')
                self.assertEqual(self.page(source).data, {'redirect_to': target})
                self.assertEqual(self.page(target).data['path'], target)
                self.assertIn(target, indexed); self.assertNotIn(source, indexed)
                self.assertEqual(public_value('https://aaocollege.com'+source+'?utm_source=test#guide'),
                                 'https://aaocollege.com'+target+'?utm_source=test#guide')
        self.assertEqual(sync_public_routes()['routes_assigned'], 0)

    def test_articles_and_accommodation_drop_import_ids_and_keep_saved_aliases(self):
        article = ContentPage.objects.create(path='/blog/old-name/import-uuid', kind='blog', heading='Choosing an MBA',
                    published=True, body_html='<p>A saved article.</p>')
        duplicate = ContentPage.objects.create(path='/blog/other/second-uuid', kind='blog', heading='Choosing an MBA', published=True)
        residence = ContentPage.objects.create(path='/get-pg/property-random-id', kind='pg', heading='Student Stay in Noida', published=True)
        PageRedirect.objects.create(source='/blog/legacy-uuid', page=article)
        sync_public_routes()
        article.refresh_from_db(); duplicate.refresh_from_db(); residence.refresh_from_db()
        self.assertEqual(article.canonical_path, '/admission-guides/choosing-an-mba')
        self.assertEqual(duplicate.canonical_path, '/admission-guides/choosing-an-mba-2')
        self.assertEqual(residence.canonical_path, '/student-accommodation/student-stay-in-noida')
        for alias in (article.path, '/blog/legacy-uuid', '/admission-guides/legacy-uuid', '/admission-guides/old-name/import-uuid'):
            self.assertEqual(self.page(alias).data, {'redirect_to': article.canonical_path})
        article.heading = 'Edited article heading'; article.save()
        sync_public_routes(); article.refresh_from_db()
        self.assertEqual(article.canonical_path, '/admission-guides/choosing-an-mba')
        self.assertEqual(article.body_html, '<p>A saved article.</p>')
        article.published = False; article.save(); cache.clear()
        self.assertEqual(self.page(article.canonical_path).status_code, 404)
        self.assertEqual(self.page('/admission-guides/legacy-uuid').status_code, 404)

    def test_public_section_conflicts_fail_atomically_and_tool_names_are_reserved(self):
        ContentPage.objects.create(path='/emi-calculator', heading='Calculator', published=True)
        conflict = ContentPage.objects.create(path='/education-loan-emi-calculator', heading='Unrelated page', published=True)
        with self.assertRaises(ValueError):
            sync_public_routes()
        self.college.refresh_from_db(); self.assertIsNone(self.college.canonical_path)
        conflict.delete()
        institution = ContentPage.objects.create(path='/colleges/reserved-name', kind='college',
                            heading='Education Loan EMI Calculator', published=True)
        sync_public_routes(); institution.refresh_from_db()
        self.assertNotEqual(institution.canonical_path, '/education-loan-emi-calculator')
