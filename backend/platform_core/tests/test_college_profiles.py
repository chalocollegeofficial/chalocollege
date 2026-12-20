import json
from io import StringIO
from pathlib import Path
import tempfile

from django.core.management import call_command
from django.test import TestCase
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIClient

from platform_core.college_profiles import normalize_college_data
from platform_core.models import ContentPage


class CollegeProfileTests(TestCase):
    def test_missing_values_and_unverified_claims_are_not_invented(self):
        result = normalize_college_data({'city': 'Greater Noida', 'state': 'N/A', 'fee_range': 'NA', 'ranking': 'Top College', 'placements': {'highest': '50 LPA'}, 'courses': [{'name': 'Executive PGDM', 'level': 'UG', 'subcategories': [{'name': 'Management', 'fee': '', 'duration': 'Contact college'}]}]})
        self.assertEqual(result['state'], '')
        self.assertEqual(result['fee_range'], '')
        self.assertNotIn('ranking', result)
        self.assertNotIn('placements', result)
        self.assertEqual(result['courses'][0]['level'], '')
        self.assertIn('confirmation', result['courses'][0]['level_note'])
        self.assertEqual(result['courses'][0]['subcategories'][0]['fee'], '')
        self.assertEqual(result['courses'][0]['subcategories'][0]['duration'], '')

    def test_public_photos_are_validated_and_text_is_sanitized(self):
        image = 'https://vavkmgwwhhykktqrmwdm.supabase.co/storage/v1/object/public/images/colleges/campus.jpg'
        result = normalize_college_data({'images': json.dumps([image, image]), 'overview': '<p>Campus details</p><script>alert(1)</script>', 'facilities': ['Hostel (Girls', 'limited Boys)', 'Library']})
        self.assertEqual(result['images'], [image])
        self.assertEqual(result['overview'], 'Campus details')
        self.assertEqual(result['facilities'], ['Hostel (Girls, limited Boys)', 'Library'])
        for url in ['javascript:alert(1)', 'http://127.0.0.1/private', '/images/../api/private', 'https://example.com/unrelated-college.jpg']:
            with self.assertRaises(ValidationError):
                normalize_college_data({'images': [url]})

    def test_profile_import_preserves_editor_changes_and_html(self):
        page = ContentPage.objects.create(path='/colleges/test', kind='college', title='Test', heading='Test', body_html='<p>Original content</p>', published=True)
        record = [{'path': page.path, 'college_data': {'city': 'Noida'}}]
        with tempfile.TemporaryDirectory() as directory:
            filename = Path(directory) / 'profiles.json'
            filename.write_text(json.dumps(record), encoding='utf-8')
            call_command('import_college_profiles', fixture=filename, stdout=StringIO())
            page.refresh_from_db()
            self.assertEqual(page.college_data['city'], 'Noida')
            page.college_data['city'] = 'Edited city'
            page.save(update_fields=['college_data'])
            call_command('import_college_profiles', fixture=filename, stdout=StringIO())
        page.refresh_from_db()
        self.assertEqual(page.college_data['city'], 'Edited city')
        self.assertEqual(page.body_html, '<p>Original content</p>')
        response = APIClient().get('/api/v1/public/page/', {'path': page.path})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['college_data']['city'], 'Edited city')

    def test_fixture_covers_every_college_without_cross_college_images(self):
        root = Path(__file__).resolve().parents[2] / 'fixtures'
        pages = json.loads((root / 'public-content.json').read_text(encoding='utf-8'))
        profiles = json.loads((root / 'college-profiles.json').read_text(encoding='utf-8'))
        self.assertEqual({p['path'] for p in pages if p['kind'] == 'college'}, {p['path'] for p in profiles})
        by_path = {p['path']: p for p in pages}
        for profile in profiles:
            original = next(s for s in by_path[profile['path']]['structured_data'] if s.get('@type') == 'CollegeOrUniversity')
            self.assertEqual(profile['college_data']['images'], original.get('image', []))
            self.assertEqual(normalize_college_data(profile['college_data']), profile['college_data'])
