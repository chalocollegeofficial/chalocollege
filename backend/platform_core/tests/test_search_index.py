from datetime import datetime, timezone
from unittest.mock import patch

from django.test import TestCase
from rest_framework.test import APIClient

from platform_core.discovery import sync_discovery_pages
from platform_core.exam_feeds import make_notice
from platform_core.models import ContentPage, ExamFeedState


class SearchIndexTests(TestCase):
    url = "/api/v1/public/search-index/"

    def collect(self):
        pages, cursor = [], ""
        while True:
            response = APIClient().get(self.url, {"after": cursor})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response["Cache-Control"], "no-store")
            pages.extend(response.data["pages"])
            cursor = response.data["next_cursor"]
            if cursor is None:
                return pages

    def test_all_publications_beyond_old_5000_limit_without_duplicates(self):
        ContentPage.objects.bulk_create([
            ContentPage(path=f"/courses/course-{index:05d}", kind="course", title="Course", heading="Course", published=True)
            for index in range(5105)
        ])
        pages = self.collect()
        self.assertEqual(len(pages), 5105)
        self.assertEqual(len({page["path"] for page in pages}), 5105)
        self.assertEqual(pages[-1]["path"], "/courses/course-05104")

    def test_skips_drafts_noindex_private_aliases_and_malformed_paths(self):
        paths = ["/dashboard", "/dashboard/staff", "/login", "/api/secrets", "/data-admin/users",
                 "//other.example", "/colleges?q=abc", "/colleges#fees", "/../login", "/a/%2e%2e/login",
                 "/%64ashboard/admin", "/blog/bad path", "/blog/back\\slash"]
        ContentPage.objects.bulk_create([ContentPage(path=path, title="Do not list", heading="Do not list", published=True) for path in paths])
        ContentPage.objects.create(path="/draft", title="Draft", heading="Draft", published=False)
        ContentPage.objects.create(path="/noindex", title="No index", heading="No index", published=True, indexable=False)
        page = ContentPage.objects.create(path="/colleges/example", kind="college", title="College", heading="College", published=True, body_html="Private test marker")
        # Even a batch containing only excluded paths must advance to later public entries.
        with patch("platform_core.search_index.BATCH_SIZE", 2):
            pages = self.collect()
        self.assertEqual([row["path"] for row in pages], [page.path])
        self.assertNotIn("body_html", pages[0])
        page.published = False
        page.save()
        self.assertEqual(self.collect(), [])

    def test_legacy_article_dates_are_not_replaced_by_import_or_fetch_times(self):
        source_date = datetime(2024, 1, 2, tzinfo=timezone.utc)
        page = ContentPage.objects.create(path="/blog/article", kind="blog", title="Article", heading="Article", published=True, legacy_updated_at=source_date)
        self.assertEqual(self.collect()[0]["last_modified"], source_date.isoformat())
        self.collect()
        page.refresh_from_db()
        self.assertEqual(page.legacy_updated_at, source_date)

    def test_source_check_timestamps_are_not_claimed_as_content_edits(self):
        ContentPage.objects.create(path="/exams/jee-main", kind="exam", title="JEE", heading="JEE", published=True,
                                   discovery_data={"managed_by": "official-feed-v1"})
        self.assertIsNone(self.collect()[0]["last_modified"])

    def test_official_feed_new_year_pages_appear_without_rebuild_and_editor_decisions_apply(self):
        now = datetime(2026, 12, 21, 12, tzinfo=timezone.utc)
        notice = make_notice("nta-notices", "JEE Main 2027 application instructions", "https://nta.gov.in/notice.pdf", now, published=now.date())
        ExamFeedState.objects.create(key="nta-notices", notices=[notice], synced_at=now)
        self.assertNotIn("/entrance-exams/jee-main-2027", [row["path"] for row in self.collect()])
        with patch("platform_core.discovery.timezone.now", return_value=now):
            sync_discovery_pages()
        self.assertIn("/entrance-exams/jee-main-2027", [row["path"] for row in self.collect()])
        ContentPage.objects.filter(path="/exams/jee-main-2027").update(indexable=False)
        with patch("platform_core.discovery.timezone.now", return_value=now):
            sync_discovery_pages()
        self.assertNotIn("/entrance-exams/jee-main-2027", [row["path"] for row in self.collect()])
