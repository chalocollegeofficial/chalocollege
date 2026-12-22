from datetime import datetime, timedelta
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIClient

from platform_core.exam_feeds import SOURCES, cached_exam_updates, official_url, parse_source, refresh_due_exam_feeds
from platform_core.models import ExamFeedState

NOW = datetime(2026, 12, 20, 12, tzinfo=ZoneInfo("Asia/Kolkata"))
BOARD = '''<table id="tbl"><tbody><tr><td>1</td><td><content>CMAT 2027 application date extension</content></td>
<td><a href="/Download/Notice/Notice_20261220153030.pdf">Read More</a></td></tr></tbody></table>'''


class ExamSourceParsingTests(SimpleTestCase):
    def test_archive_uses_document_date_without_fabricating_publication(self):
        notice = parse_source("nta-board", BOARD, NOW)[0]
        self.assertEqual(notice["exam"], "CMAT 2027")
        self.assertEqual(notice["documentDate"], "2026-12-20")
        self.assertIsNone(notice["publishedAt"])
        self.assertTrue(notice["href"].startswith("https://nta.ac.in/Download/"))

    def test_gate_rowspan_preserves_the_real_publication_date(self):
        html = '<main><table><tbody><tr><td rowspan="2">14<sup>th</sup> December 2026</td><td>Tentative schedule released</td></tr><tr><td>Sample paper released</td></tr></tbody></table></main>'
        notices = parse_source("gate-2027", html, NOW)
        self.assertEqual(len(notices), 2)
        self.assertEqual({n["publishedAt"] for n in notices}, {"2026-12-14"})

    def test_explicit_validity_limits_the_cache_lifetime(self):
        html = '''<li class="nta-notice"><time datetime="2026-12-18"></time><span class="nta-tag">UGC NET</span><h2 class="nta-notice__title">Examination notice</h2><dl><dt>Valid until</dt><dd>19 Dec 2026</dd></dl><a class="nta-notice__file" href="https://ugcnet.nta.ac.in/">Read</a></li>'''
        notice = parse_source("nta-notices", html, NOW)[0]
        self.assertLessEqual(datetime.fromisoformat(notice["expiresAt"]), NOW)

    def test_nonofficial_links_are_never_published(self):
        for url in ("javascript:alert(1)", "https://nta.ac.in.evil.example/file", "http://nta.ac.in/file", "https://user@nta.ac.in/file"):
            self.assertIsNone(official_url(url, SOURCES["nta-board"][0]))

    def test_markup_changes_are_reported_instead_of_empty_success(self):
        with self.assertRaises(ValueError):
            parse_source("nta-board", "<html>Website maintenance</html>", NOW)


class ExamFeedCacheTests(TestCase):
    def test_startup_retries_failed_sources_without_waiting_for_old_schedule(self):
        ExamFeedState.objects.create(key="nta-board", error_code="source_unavailable", next_check_at=NOW+timedelta(minutes=15))
        with patch("platform_core.exam_feeds.SOURCES", {"nta-board": SOURCES["nta-board"]}), patch("platform_core.exam_feeds.timezone.now", return_value=NOW), patch("platform_core.exam_feeds.close_old_connections"), patch("platform_core.exam_feeds.fetch_source", return_value=BOARD) as fetch:
            refresh_due_exam_feeds(retry_errors=True)
            refresh_due_exam_feeds(retry_errors=True)
        self.assertEqual(fetch.call_count, 1)
        self.assertEqual(ExamFeedState.objects.get().error_code, "")

    def test_refresh_is_automatic_and_does_not_refetch_before_due(self):
        with patch("platform_core.exam_feeds.SOURCES", {"nta-board": SOURCES["nta-board"]}), patch("platform_core.exam_feeds.timezone.now", return_value=NOW), patch("platform_core.exam_feeds.close_old_connections"), patch("platform_core.exam_feeds.fetch_source", return_value=BOARD) as fetch:
            refresh_due_exam_feeds()
            refresh_due_exam_feeds()
        self.assertEqual(fetch.call_count, 1)
        self.assertEqual(ExamFeedState.objects.get().notices[0]["exam"], "CMAT 2027")

    def test_source_failure_keeps_last_successful_notices(self):
        previous = parse_source("nta-board", BOARD, NOW)
        ExamFeedState.objects.create(key="nta-board", notices=previous, synced_at=NOW-timedelta(hours=1))
        with patch("platform_core.exam_feeds.SOURCES", {"nta-board": SOURCES["nta-board"]}), patch("platform_core.exam_feeds.close_old_connections"), patch("platform_core.exam_feeds.fetch_source", side_effect=TimeoutError):
            refresh_due_exam_feeds()
        state = ExamFeedState.objects.get()
        self.assertEqual(state.notices, previous)
        self.assertEqual(state.error_code, "source_unavailable")

    def test_public_cache_filters_expiry_and_deduplicates_sources(self):
        notice = parse_source("nta-board", BOARD, NOW)[0]
        expired = {**notice, "id":"expired", "expiresAt":(NOW-timedelta(days=1)).isoformat()}
        ExamFeedState.objects.create(key="nta-board", notices=[notice, expired], synced_at=NOW)
        ExamFeedState.objects.create(key="nta-notices", notices=[notice], synced_at=NOW)
        with patch("platform_core.exam_feeds.timezone.now", return_value=NOW):
            feed = cached_exam_updates()
            response = APIClient().get("/api/v1/public/exam-updates/")
        self.assertEqual(len(feed["items"]), 1)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["items"][0]["exam"], "CMAT 2027")
