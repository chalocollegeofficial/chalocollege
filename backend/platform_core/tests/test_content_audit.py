from io import StringIO
from unittest.mock import patch

from django.core.cache import cache
from django.core.management import call_command, CommandError
from django.test import TestCase

from platform_core.models import ContentPage


class PublicContentAuditTests(TestCase):
    def setUp(self):
        cache.clear()
        self.redirects = patch('platform_core.management.commands.audit_public_content.load_legacy_redirects', return_value={})
        self.redirects.start()
        self.addCleanup(self.redirects.stop)
        for path in ('/', '/colleges', '/locations'):
            self.page(path)

    def page(self, path, **values):
        return ContentPage.objects.create(
            path=path, title='Title for ' + path, description='Description for ' + path,
            heading='Heading for ' + path, published=True,
            faqs=values.pop('faqs', [{'question': 'Page question?', 'answer': 'Page answer.'}]),
            **values)

    def test_generated_college_faqs_and_location_links_match_public_templates(self):
        self.page('/colleges/example-campus', kind='college', faqs=[], college_data={'city': 'Noida', 'state': 'Uttar Pradesh'})
        self.page('/colleges/city/uttar-pradesh/noida', kind='directory', discovery_data={'type': 'directory', 'view': 'city', 'filters': {'state': 'uttar-pradesh', 'city': 'noida'}})
        result = StringIO()
        call_command('audit_public_content', stdout=result)
        self.assertIn('Published pages: 5; internally reachable: 5', result.getvalue())

    def test_regular_pages_still_require_their_visible_faq_content(self):
        self.page('/contact', faqs=[])
        with self.assertRaisesMessage(CommandError, 'Missing visible FAQs: /contact'):
            call_command('audit_public_content', stdout=StringIO())

    def test_an_unlinked_regular_page_is_still_reported(self):
        self.page('/unlinked-resource')
        with self.assertRaisesMessage(CommandError, 'Not internally reachable: /unlinked-resource'):
            call_command('audit_public_content', stdout=StringIO())
