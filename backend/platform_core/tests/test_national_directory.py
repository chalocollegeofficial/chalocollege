from copy import deepcopy
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient
from platform_core.internal_links import link_institution_mentions,institution_targets
from platform_core.models import ContentPage,Lead,User
from platform_core.national_directory import directory_response,import_directory,normalize_reference

def record(slug='sample-institute',city='Noida',state='Uttar Pradesh'):
    return {'slug':slug,'name':slug.replace('-',' ').title(),'address':{'addressLocality':city,'addressRegion':state},'listed_websites':['https://example.edu/'],'founded':'2001','programmes':[{'name':'Bachelor of Technology - Computer Science and Engineering UG','duration':'4 years','fee':'INR 1,25,000 (first year)','fee_heading':'Fees','eligibility':'Class 12 with the required subjects'}],'reference_url':f'https://www.collegechalo.com/college/{slug}','courses_reference_url':f'https://www.collegechalo.com/college/{slug}/courses','checked_at':'2026-12-21T00:00:00+00:00'}

class NationalDirectoryTests(TestCase):
    def setUp(self):
        cache.clear()
        ContentPage.objects.create(path='/colleges',kind='page',heading='College directory',title='College directory',published=True)

    def test_import_preserves_private_records_and_editorial_profile_identity(self):
        user=User.objects.create_user(username='test-owner',password='Isolated-test-password-2026!')
        lead=Lead.objects.create(name='Private test enquiry',phone='9000000000',source='website')
        password=user.password
        existing=ContentPage.objects.create(path='/colleges/existing-campus',kind='college',heading='Sample Institute',title='Edited title',body_html='<p>Edited body</p>',college_data={'overview':'A human introduction','images':['/media/'+'a'*64]},published=True)
        result=import_directory({'records':[record()]},{'sample-institute':existing.path})
        existing.refresh_from_db();user.refresh_from_db();lead.refresh_from_db()
        self.assertEqual(result['enriched'],1);self.assertEqual(existing.title,'Edited title');self.assertEqual(existing.body_html,'<p>Edited body</p>')
        self.assertEqual(existing.college_data['overview'],'A human introduction');self.assertEqual(existing.college_data['images'],['/media/'+'a'*64])
        self.assertEqual(user.password,password);self.assertEqual(lead.name,'Private test enquiry')
        existing.college_data['directory']['programmes'][0]['fee']='Edited fee with a source';existing.save()
        import_directory({'records':[record()]},{'sample-institute':existing.path})
        existing.refresh_from_db();self.assertEqual(existing.college_data['directory']['programmes'][0]['fee'],'Edited fee with a source')

    def test_geographic_pages_distinguish_same_city_name_and_noindex_empty_states(self):
        import_directory({'records':[record('first-college','Bilaspur','Chhattisgarh'),record('second-college','Bilaspur','Himachal Pradesh')]})
        self.assertTrue(ContentPage.objects.filter(path='/colleges/city/chhattisgarh/bilaspur').exists())
        self.assertTrue(ContentPage.objects.filter(path='/colleges/city/himachal-pradesh/bilaspur').exists())
        self.assertFalse(ContentPage.objects.get(path='/colleges/state/lakshadweep').indexable)
        result=directory_response({'path':'/colleges/state/chhattisgarh','state':'himachal-pradesh'})
        self.assertEqual(result['count'],1);self.assertEqual(result['results'][0]['state'],'Chhattisgarh')
        result=directory_response({'path':'/colleges/state/chhattisgarh','selected':'second-college'})
        self.assertEqual(result['results'][0]['state'],'Chhattisgarh')

    def test_reference_check_is_not_official_fee_verification(self):
        row=record()['programmes'][0]
        value=normalize_reference({'programmes':[{**row,'official_fee_verified':True,'official_source_url':'https://example.edu/fees'}]})
        self.assertFalse(value['programmes'][0]['official_fee_verified'])
        self.assertEqual(value['programmes'][0]['period'],'First year')
        self.assertEqual(value['programmes'][0]['name'],'Bachelor of Technology - Computer Science and Engineering')
        value=normalize_reference({'programmes':[{**row,'official_fee_verified':True,'official_source_url':'https://example.edu/fees','academic_year':'2026-27'}]})
        self.assertTrue(value['programmes'][0]['official_fee_verified'])

    def test_public_filters_pagination_and_selected_comparisons_exclude_unpublished(self):
        import_directory({'records':[record('first-college'),record('second-college')]})
        ContentPage.objects.create(path='/colleges/private-draft',kind='college',title='Draft',heading='Draft',published=False)
        response=APIClient().get('/api/v1/public/directory/',{'q':'B.Tech'})
        self.assertEqual(response.status_code,200);self.assertEqual(response.data['count'],2)
        result=directory_response({'path':'/compare','selected':'second-college,private-draft'})
        self.assertEqual([row['path'] for row in result['results']],['/colleges/second-college'])

    def test_official_fee_override_is_scoped_to_matching_programme(self):
        row=record();row['programmes'].append({**row['programmes'][0],'name':'Master of Business Administration PG','fee':'INR 2,00,000 per year'})
        import_directory({'records':[row]},official_updates={row['slug']:[{'match':'^Bachelor of Technology','fee':'INR 1,40,000','fee_heading':'First-year tuition','academic_year':'2026-27','official_source_url':'https://example.edu/fees','official_fee_verified':True}]})
        programmes=ContentPage.objects.get(path='/colleges/'+row['slug']).college_data['directory']['programmes']
        self.assertTrue(programmes[0]['official_fee_verified']);self.assertFalse(programmes[1]['official_fee_verified'])
        self.assertEqual(programmes[1]['fee'],'INR 2,00,000 per year')

    def test_internal_links_skip_existing_anchors_and_ambiguous_campuses(self):
        for slug in ['first','second']:
            ContentPage.objects.create(path='/colleges/'+slug,kind='college',heading='Sample University, '+slug,published=True,indexable=True)
        self.assertFalse(any(label=='Sample University' for label,_ in institution_targets()))
        html='<p>North Test University and North Test University.</p><p><a href="/existing">North Test University</a></p><code>North Test University</code>'
        linked=link_institution_mentions(html,[('North Test University','/colleges/north-test')])
        self.assertEqual(linked.count('href="/colleges/north-test"'),1);self.assertIn('href="/existing"',linked)
        self.assertIn('<code>North Test University</code>',linked)

    def test_explicit_location_correction_does_not_overwrite_later_editorial_changes(self):
        existing=ContentPage.objects.create(path='/colleges/owned',kind='college',heading='Owned institute',title='Owned institute',published=True,college_data={'city':'Greater Noida','state':'Uttar Pradesh','courses':[]})
        corrections={existing.path:{'expected_city':'Greater Noida','city':'Noida','state':'Uttar Pradesh','source_url':'https://example.edu/contact'}}
        import_directory({'records':[record()]},corrections=corrections)
        existing.refresh_from_db();self.assertEqual(existing.college_data['city'],'Noida')
        existing.college_data['city']='An editorial correction';existing.save()
        import_directory({'records':[record()]},corrections=corrections)
        existing.refresh_from_db();self.assertEqual(existing.college_data['city'],'An editorial correction')
