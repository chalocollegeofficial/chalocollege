from copy import deepcopy
from datetime import datetime
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.test import TestCase
from rest_framework.test import APIClient

from platform_core.discovery import discovery_summary, sync_discovery_pages
from platform_core.exam_feeds import make_notice, parse_source, cached_exam_updates
from platform_core.models import ContentPage, ExamFeedState

NOW = datetime(2026, 12, 21, 12, tzinfo=ZoneInfo("Asia/Kolkata"))


class DiscoveryTests(TestCase):
    def setUp(self):
        self.notice = make_notice("nta-notices", "JEE Main 2027 application instructions", "https://nta.gov.in/notice.pdf", NOW, published=NOW.date())
        ExamFeedState.objects.create(key="nta-notices", notices=[self.notice], synced_at=NOW)

    def sync(self):
        with patch("platform_core.discovery.timezone.now", return_value=NOW):
            sync_discovery_pages()

    def test_creates_year_pages_idempotently_and_links_notices(self):
        self.sync()
        total = ContentPage.objects.count()
        self.sync()
        self.assertEqual(ContentPage.objects.count(), total)
        page = ContentPage.objects.get(path="/exams/jee-main-2027")
        self.assertEqual(page.discovery_data["year"], 2027)
        self.assertEqual(len(page.discovery_data["notices"]), 1)
        self.assertIsNone(page.reviewed_at)
        self.assertTrue(page.published)
        with patch("platform_core.exam_feeds.timezone.now", return_value=NOW):
            self.assertEqual(cached_exam_updates()["items"][0]["pagePath"], page.path)
        self.assertEqual(APIClient().get('/api/v1/public/page/', {'path':page.path}).status_code, 200)

    def test_preserves_editorial_edits_and_unpublished_decisions(self):
        self.sync()
        page = ContentPage.objects.get(path="/exams/jee-main-2027")
        page.title = "Editorial title"
        page.published = False
        page.body_html = "<p>Editor content</p>"
        page.save()
        self.sync()
        page.refresh_from_db()
        self.assertEqual(page.title, "Editorial title")
        self.assertEqual(page.body_html, "<p>Editor content</p>")
        self.assertFalse(page.published)

    def test_future_generated_exam_urls_work_without_route_sync_or_rebuild(self):
        from platform_core.public_routes import route_map
        route_map()  # A cached route registry must not hide a new worker-created page.
        self.sync()
        client = APIClient()
        source = '/exams/jee-main-2027'
        public = '/entrance-exams/jee-main-2027'
        self.assertEqual(client.get('/api/v1/public/page/', {'path': source}).data, {'redirect_to': public})
        result = client.get('/api/v1/public/page/', {'path': public})
        self.assertEqual(result.data['path'], public)
        catalog = client.get('/api/v1/public/discovery/').data
        self.assertIn(public, [row['path'] for row in catalog['exams']])
        with patch('platform_core.exam_feeds.timezone.now', return_value=NOW):
            updates = client.get('/api/v1/public/exam-updates/').data
        self.assertEqual(updates['items'][0]['pagePath'], public)
        ContentPage.objects.filter(path=source).update(published=False)
        self.assertEqual(client.get('/api/v1/public/page/', {'path': public}).status_code, 404)

    def test_does_not_take_over_an_existing_unmanaged_url(self):
        page = ContentPage.objects.create(path="/exams/jee-main-2027", title="Existing page", heading="Existing page", published=True)
        self.sync()
        page.refresh_from_db()
        self.assertEqual(page.discovery_data, {})
        self.assertEqual(page.title, "Existing page")

    def test_ignores_unapproved_links_and_unbounded_years(self):
        notices = []
        for year, url in [(2040,"https://nta.gov.in/notice.pdf"), (2027,"https://not-nta.example/notice.pdf")]:
            notice = deepcopy(self.notice)
            notice.update(id=str(year)+url, exam=f"NEET UG {year}", headline=f"NEET UG {year}", href=url)
            notices.append(notice)
        ExamFeedState.objects.update(notices=notices)
        self.sync()
        self.assertFalse(ContentPage.objects.filter(path="/exams/neet-ug-2040").exists())
        self.assertFalse(ContentPage.objects.filter(path="/exams/neet-ug-2027").exists())

    def test_advanced_parser_separates_posted_date_from_exam_date(self):
        html = '<div class="ann-card"><div class="announcement__text"><h5>JEE (Advanced) 2027 will be held on May 23, 2027 (Sunday).</h5></div><span class="ann-date">Posted on November 13, 2026, 17:00 IST</span></div>'
        notice = parse_source("jee-advanced", html, NOW)[0]
        self.assertEqual(notice["publishedAt"], "2026-11-13")
        self.assertEqual(notice["events"][0]["date"], "2027-05-23")
        ExamFeedState.objects.create(key="jee-advanced", notices=[notice], synced_at=NOW)
        self.sync()
        self.assertTrue(ContentPage.objects.filter(path="/exams/jee-advanced-2027").exists())

    def test_stream_counts_use_actual_published_course_records(self):
        ContentPage.objects.create(path="/courses/test-btech", kind="course", title="BTech", heading="BTech Engineering", published=True)
        ContentPage.objects.create(path="/courses/draft-btech", kind="course", title="BTech", heading="BTech", published=False)
        self.sync()
        engineering = next(row for row in discovery_summary()["streams"] if row["code"] == "engineering")
        self.assertEqual(engineering["count"], 1)
        response = APIClient().get("/api/v1/public/discovery/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()["scholarships"]), 3)

    def test_scholarship_parser_matches_student_deadline_and_keeps_unknown_schemes_unset(self):
        from platform_core.scholarship_feed import parse_scholarship_announcements
        html = '<p>The PM-USP (CSSS) scheme is now open for fresh applications. Last date to submit applications by student is 31-12-2026.</p><p>Institute verification closes 15-01-2027.</p>'
        rows = parse_scholarship_announcements(html, NOW)
        self.assertEqual(rows[0]["deadline"], "2026-12-31")
        ExamFeedState.objects.create(key="nsp-scholarships", notices=rows, synced_at=NOW)
        self.sync()
        data = ContentPage.objects.get(path="/scholarships/pm-usp-central-sector").discovery_data
        self.assertEqual(data["deadline"], "2026-12-31")
        self.assertIsNone(ContentPage.objects.get(path="/scholarships/aicte-pragati").discovery_data["deadline"])

    def test_scholarship_parser_does_not_guess_a_deadline(self):
        from platform_core.scholarship_feed import parse_scholarship_announcements
        self.assertEqual(parse_scholarship_announcements('<p>CSSS fresh applications will open later. Institute deadline 15-01-2027.</p>', NOW), [])
