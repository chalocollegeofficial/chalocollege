from datetime import timedelta

from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from platform_core.discovery import _save_page, MANAGER
from platform_core.models import AuditLog, Backlink, ContentPage, Promotion, Role, User
from platform_core.permissions import CAPABILITIES, DEFAULT_ROLES


class EditorialMarketingTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.users = {}
        for slug, caps in DEFAULT_ROLES.items():
            role = Role.objects.create(slug=slug, name=slug, capabilities=caps)
            cls.users[slug] = User.objects.create_user(username=slug, role=role)
        cls.blog = ContentPage.objects.create(path='/blog/admission', kind='blog', title='Admission', heading='Admission', published=True)
        cls.college = ContentPage.objects.create(path='/colleges/college-a', kind='college', title='College A', heading='College A', published=True)
        cls.about = ContentPage.objects.create(path='/about', kind='page', title='About', heading='About', published=True)

    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def as_role(self, slug):
        self.client.force_authenticate(self.users[slug])

    def test_seo_lists_and_reports_only_articles_even_with_extra_permissions(self):
        user = self.users['seo']
        user.role.capabilities = list(CAPABILITIES)
        user.role.save()
        self.as_role('seo')
        self.assertEqual([row['id'] for row in self.client.get('/api/v1/cms/pages/').data['results']], [self.blog.pk])
        self.assertEqual([row['id'] for row in self.client.get('/api/v1/seo/report/').data['pages']], [self.blog.pk])
        self.assertEqual([row['id'] for row in self.client.get('/api/v1/cms/pages/categories/').data['categories']], ['blogs'])
        self.assertEqual(self.client.get('/api/v1/dashboard/overview/').data['content']['total'], 1)
        self.assertEqual(self.client.get('/api/v1/cms/pages/?workspace=marketing').status_code, 403)
        self.assertEqual(self.client.get('/api/v1/cms/pages/?category=website').data['count'], 0)
        self.assertEqual(self.client.get('/api/v1/cms/submissions/').status_code, 403)
        self.assertEqual(self.client.get('/api/v1/crm/leads/').status_code, 403)

    def test_seo_cannot_create_read_change_or_delete_other_content(self):
        self.as_role('seo')
        for kind in ('college', 'course', 'exam', 'college-location', 'scholarship', 'page', 'directory'):
            response = self.client.post('/api/v1/cms/pages/', {'path': '/new-' + kind, 'kind': kind, 'heading': 'New', 'title': 'New'}, format='json')
            self.assertEqual(response.status_code, 403, (kind, response.data))
        for verb in ('get', 'patch', 'delete'):
            self.assertEqual(getattr(self.client, verb)(f'/api/v1/cms/pages/{self.college.pk}/').status_code, 404)
        self.assertEqual(self.client.patch(f'/api/v1/cms/pages/{self.blog.pk}/', {'kind': 'college'}, format='json').status_code, 403)
        self.assertEqual(self.client.patch(f'/api/v1/cms/pages/{self.blog.pk}/', {'title': 'Edited article'}, format='json').status_code, 200)

    def test_digital_marketing_manages_non_articles_and_cannot_reclassify_blog(self):
        self.as_role('digital_marketing')
        self.assertEqual(self.client.get('/api/v1/cms/pages/').data['count'], 2)
        self.assertEqual(self.client.get('/api/v1/cms/pages/?workspace=seo').status_code, 403)
        self.assertEqual(self.client.patch(f'/api/v1/cms/pages/{self.blog.pk}/', {'kind': 'page'}, format='json').status_code, 404)
        for kind in ('course', 'exam', 'college-location', 'scholarship', 'page'):
            response = self.client.post('/api/v1/cms/pages/', {'path': '/new-' + kind, 'kind': kind, 'heading': 'New', 'title': 'New'}, format='json')
            self.assertEqual(response.status_code, 201, response.data)
            pk = response.data['id']
            self.assertEqual(self.client.patch(f'/api/v1/cms/pages/{pk}/', {'title': 'Updated'}, format='json').status_code, 200)
            self.assertEqual(self.client.delete(f'/api/v1/cms/pages/{pk}/').status_code, 204)
        self.assertEqual(self.client.patch(f'/api/v1/cms/pages/{self.about.pk}/', {'kind': 'blog'}, format='json').status_code, 403)

    def test_developer_can_manage_both_workspaces_without_crm(self):
        self.as_role('developer')
        self.assertEqual(self.client.get('/api/v1/cms/pages/?workspace=seo').data['count'], 1)
        self.assertEqual(self.client.get('/api/v1/cms/pages/?workspace=marketing').data['count'], 2)
        self.assertEqual(self.client.get('/api/v1/crm/leads/').status_code, 403)

    def test_trash_removes_public_page_and_restores_to_draft(self):
        self.as_role('digital_marketing')
        location = ContentPage.objects.create(path='/college-a/location', kind='college-location', heading='Location', title='Location', published=True, discovery_data={'parent_id': self.college.pk})
        course = ContentPage.objects.create(path=self.college.path+'/courses/btech', kind='course', heading='BTech', title='BTech', published=True)
        self.assertEqual(self.client.delete(f'/api/v1/cms/pages/{self.college.pk}/').status_code, 204)
        self.assertEqual(self.client.get('/api/v1/public/page/?path=' + self.college.path).status_code, 404)
        self.assertEqual(self.client.get('/api/v1/cms/pages/?kind=college').data['count'], 0)
        self.assertEqual(self.client.get('/api/v1/cms/pages/?trash=true&kind=college').data['count'], 1)
        self.assertEqual(self.client.patch(f'/api/v1/cms/pages/{self.college.pk}/?trash=true', {'published': True}, format='json').status_code, 403)
        location.refresh_from_db()
        course.refresh_from_db()
        self.assertIsNotNone(location.deleted_at)
        self.assertIsNotNone(course.deleted_at)
        self.assertEqual(self.client.post(f'/api/v1/cms/pages/{self.college.pk}/restore/').status_code, 200)
        self.college.refresh_from_db(); location.refresh_from_db()
        self.assertIsNone(self.college.deleted_at)
        self.assertIsNone(location.deleted_at)
        self.assertFalse(self.college.published)
        self.assertFalse(location.published)
        self.assertTrue(AuditLog.objects.filter(action='content.restored_as_draft').exists())

    def test_feed_does_not_recreate_trashed_exam_and_db_rejects_republication(self):
        page = ContentPage.objects.create(path='/exams/removed', kind='exam', title='Removed', heading='Removed', discovery_data={'managed_by': MANAGER}, deleted_at=timezone.now())
        self.assertIsNone(_save_page(page.path, {'kind': 'exam', 'title': 'New', 'heading': 'New'}, {}))
        self.assertEqual(ContentPage.objects.filter(path=page.path).count(), 1)
        with self.assertRaises(IntegrityError), transaction.atomic():
            ContentPage.objects.filter(pk=page.pk).update(published=True)

    def test_backlink_tracker_validates_shared_ledger_and_csv(self):
        self.as_role('seo')
        data = {'platform': 'medium', 'title': '=Article campaign', 'target_url': 'https://aaocollege.com/college-a', 'status': 'live'}
        self.assertEqual(self.client.post('/api/v1/seo/backlinks/', data, format='json').status_code, 400)
        data.update(source_url='https://medium.com/@team/article', checked_on=timezone.localdate().isoformat())
        response = self.client.post('/api/v1/seo/backlinks/', data, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        pk = response.data['id']
        self.assertEqual(Backlink.objects.get().created_by, self.users['seo'])
        self.assertEqual(self.client.get('/api/v1/seo/backlinks/summary/').data['total'], 1)
        self.assertIn("'=Article campaign", self.client.get('/api/v1/seo/backlinks/export/').content.decode())
        self.assertEqual(self.client.patch(f'/api/v1/seo/backlinks/{pk}/', {'target_url': 'https://evil.example/path'}, format='json').status_code, 400)
        self.assertEqual(self.client.patch(f'/api/v1/seo/backlinks/{pk}/', {'source_url': 'https://user:secret@medium.com/a'}, format='json').status_code, 400)
        self.assertEqual(self.client.patch(f'/api/v1/seo/backlinks/{pk}/', {'checked_on': (timezone.localdate()+timedelta(days=1)).isoformat()}, format='json').status_code, 400)
        self.as_role('developer')
        self.assertEqual(self.client.get('/api/v1/seo/backlinks/').data['count'], 1)
        self.assertEqual(self.client.delete(f'/api/v1/seo/backlinks/{pk}/').status_code, 204)
        self.as_role('staff')
        self.assertEqual(self.client.get('/api/v1/seo/backlinks/').status_code, 403)

    def promotion_payload(self, **changes):
        return {'kind': 'college', 'title': 'College information session', 'description': 'Meet the admissions team.', 'target_page': self.college.pk, 'organizer': 'External College', 'organizer_type': 'external', 'placement': 'home', 'enabled': True, **changes}

    def test_only_developer_can_create_update_or_delete_promotions(self):
        for slug in ('admin', 'seo', 'staff', 'digital_marketing'):
            self.as_role(slug)
            self.assertEqual(self.client.post('/api/v1/developer/promotions/', self.promotion_payload(), format='json').status_code, 403)
        self.as_role('developer')
        response = self.client.post('/api/v1/developer/promotions/', self.promotion_payload(), format='json')
        self.assertEqual(response.status_code, 201, response.data)
        pk = response.data['id']
        self.as_role('seo')
        self.assertEqual(self.client.patch(f'/api/v1/developer/promotions/{pk}/', {'enabled': False}, format='json').status_code, 403)
        self.assertEqual(self.client.delete(f'/api/v1/developer/promotions/{pk}/').status_code, 403)

    def test_public_promotions_only_live_valid_destinations_and_no_private_fields(self):
        self.as_role('developer')
        response = self.client.post('/api/v1/developer/promotions/', self.promotion_payload(), format='json')
        pk = response.data['id']
        self.client.force_authenticate(None)
        rows = self.client.get('/api/v1/public/promotions/?placement=home').data
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['label'], 'Sponsored')
        self.assertNotIn('created_by', rows[0])
        self.assertEqual(self.client.get('/api/v1/public/promotions/?placement=exams').data, [])
        for changes in ({'enabled': False}, {'starts_at': timezone.now()+timedelta(hours=1)}, {'ends_at': timezone.now()-timedelta(hours=1)}):
            Promotion.objects.filter(pk=pk).update(**{'enabled': True, 'starts_at': None, 'ends_at': None, **changes})
            self.assertEqual(self.client.get('/api/v1/public/promotions/?placement=home').data, [])
        Promotion.objects.filter(pk=pk).update(enabled=True, starts_at=None, ends_at=None)
        ContentPage.objects.filter(pk=self.college.pk).update(published=False)
        self.assertEqual(self.client.get('/api/v1/public/promotions/?placement=home').data, [])

    def test_promotions_validate_type_dates_urls_and_organizer(self):
        self.as_role('developer')
        for changes in ({'kind': 'exam'}, {'organizer_type': 'own'}, {'destination_url': 'https://example.com/'}, {'target_page': None, 'destination_url': 'http://example.com'}, {'starts_at': timezone.now().isoformat(), 'ends_at': (timezone.now()-timedelta(days=1)).isoformat()}):
            response = self.client.post('/api/v1/developer/promotions/', self.promotion_payload(**changes), format='json')
            self.assertEqual(response.status_code, 400, response.data)
        response = self.client.post('/api/v1/developer/promotions/', self.promotion_payload(kind='exam', target_page=None, destination_url='https://example.com/apply', organizer_type='own', organizer='Aao College'), format='json')
        self.assertEqual(response.status_code, 201, response.data)

    def test_editorial_exam_facts_survive_feed_sync_and_enter_public_catalog(self):
        page = _save_page('/exams/editorial-test', {'kind': 'exam', 'title': 'Exam', 'heading': 'Exam'}, {
            'type': 'exam', 'family': 'test', 'name': 'Test exam', 'code': 'TEST', 'category': 'Engineering',
            'official_url': 'https://example.com/exam', 'eligibility': 'Old eligibility', 'notices': [],
        })
        self.as_role('digital_marketing')
        response = self.client.patch(f'/api/v1/cms/pages/{page.pk}/', {'discovery_data': {'eligibility': 'Reviewed subject requirements'}}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        _save_page(page.path, {}, {'type': 'exam', 'family': 'test', 'name': 'Test exam', 'code': 'TEST', 'category': 'Engineering', 'official_url': 'https://example.com/exam', 'eligibility': 'Feed text', 'notices': []})
        page.refresh_from_db()
        self.assertEqual(page.discovery_data['eligibility'], 'Reviewed subject requirements')
        self.assertEqual(self.client.patch(f'/api/v1/cms/pages/{page.pk}/', {'discovery_data': {'managed_by': 'override'}}, format='json').status_code, 400)
        response = self.client.post('/api/v1/cms/pages/', {'path': '/exams/custom-exam', 'kind': 'exam', 'title': 'Custom exam', 'heading': 'Custom exam', 'published': True,
            'discovery_data': {'name': 'Custom exam', 'official_url': 'https://example.com/custom'}}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        from platform_core.discovery import discovery_summary
        self.assertIn('/exams/custom-exam', [row['path'] for row in discovery_summary()['exams']])
