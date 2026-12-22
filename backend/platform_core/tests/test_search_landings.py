import json
from pathlib import Path

from django.core.cache import cache
from django.test import TestCase
from django.core.management import call_command
from io import StringIO

from platform_core.models import ContentPage
from platform_core.national_directory import sync_directory_pages
from platform_core.search_landings import sync_search_landings
from .test_national_directory import record
from platform_core.national_directory import import_directory


class SearchLandingTests(TestCase):
    def setUp(self):
        cache.clear()
        ContentPage.objects.create(path='/colleges', heading='Colleges', title='Colleges', published=True)
        import_directory({'records': [record('first-college', 'Noida'), record('second-college', 'Lucknow')]})

    def test_generated_descriptions_are_specific_and_preserve_editorial_changes(self):
        pages = list(ContentPage.objects.filter(path__startswith='/colleges/city/'))
        self.assertEqual(len(pages), 2)
        self.assertNotEqual(pages[0].description, pages[1].description)
        page = pages[0]
        legacy = 'Explore 1 college profiles. Compare course options, fee periods, location and admission checks, with links to the underlying sources.'
        page.description = legacy
        page.body_html = '<p>' + legacy + '</p>'
        page.save()
        sync_directory_pages()
        page.refresh_from_db()
        self.assertIn(page.heading, page.description)
        self.assertIn('1 college profile;', page.description)
        page.description = 'An independently edited description'
        page.body_html = '<p>An editor wrote this introduction.</p>'
        page.save()
        sync_directory_pages()
        page.refresh_from_db()
        self.assertEqual(page.description, 'An independently edited description')
        self.assertEqual(page.body_html, '<p>An editor wrote this introduction.</p>')

    def test_search_guides_are_idempotent_and_drafts_stay_private(self):
        result = sync_search_landings()
        self.assertEqual(result['created'], ['/best-colleges', '/student-tools', '/results', '/application-forms'])
        self.assertTrue(ContentPage.objects.get(path='/compare').indexable)
        page = ContentPage.objects.get(path='/best-colleges')
        modified = page.updated_at
        sync_search_landings()
        page.refresh_from_db()
        self.assertEqual(modified, page.updated_at)
        page.published = False
        page.body_html = '<p>Draft revision</p>'
        page.save()
        sync_search_landings()
        page.refresh_from_db()
        self.assertFalse(page.published)
        self.assertEqual(page.body_html, '<p>Draft revision</p>')

    def test_calculator_updates_only_unchanged_import_fields(self):
        fixtures = Path(__file__).resolve().parents[2] / 'fixtures'
        old = next(row for row in json.loads((fixtures / 'public-content.json').read_text(encoding='utf-8')) if row['path'] == '/emi-calculator')
        page = ContentPage.objects.create(**{key: old[key] for key in ('path', 'kind', 'heading', 'title', 'description', 'body_html', 'faqs', 'source_urls')}, published=True)
        page.description = 'A custom calculator description, retained by the content editor.'
        page.save()
        sync_search_landings()
        page.refresh_from_db()
        self.assertEqual(page.description, 'A custom calculator description, retained by the content editor.')
        self.assertIn('Rs 10,624', page.body_html)
        self.assertIn('moratorium', page.faqs[2]['question'])
        first_update = page.updated_at
        sync_search_landings()
        page.refresh_from_db()
        self.assertEqual(page.updated_at, first_update)

    def test_dry_run_rolls_back_publication_and_metadata_edits(self):
        before = list(ContentPage.objects.order_by('path').values())
        call_command('sync_search_landings', '--dry-run', stdout=StringIO())
        self.assertEqual(list(ContentPage.objects.order_by('path').values()), before)
        self.assertFalse(ContentPage.objects.filter(path='/best-colleges').exists())
