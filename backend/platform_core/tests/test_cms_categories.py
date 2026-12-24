from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from platform_core.models import ContentPage, Role, User
from platform_core.permissions import DEFAULT_ROLES


class CmsCategoryTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.role = Role.objects.create(slug="developer", name="Developer", capabilities=DEFAULT_ROLES["developer"])
        cls.editor = User.objects.create_user(username="category-editor", role=cls.role)
        for path, kind, extra in (
            ("/blog/admission-guide", "blog", {}),
            ("/blog/draft-guide", "blog", {"published": False}),
            ("/about", "page", {"canonical_path": "/about-us"}),
            ("/contact", "page", {"canonical_path": "/contact-us"}),
            ("/colleges/college-a", "college", {}),
            ("/courses/btech", "course", {}),
            ("/subjects/engineering", "directory", {"discovery_data": {"view": "stream"}}),
            ("/cities/delhi", "directory", {"discovery_data": {"view": "city"}}),
            ("/campus/location", "college-location", {}),
            ("/compare", "directory", {"canonical_path": "/compare-colleges", "discovery_data": {"view": "compare"}}),
            ("/courses", "directory", {"discovery_data": {"view": "courses"}}),
            ("/exams/updates", "guide", {"canonical_path": "/entrance-exam-updates"}),
            ("/exams/jee-main", "exam", {}),
            ("/scholarships", "guide", {}),
            ("/scholarships/award", "scholarship", {}),
            ("/get-pg", "page", {"canonical_path": "/student-accommodation"}),
            ("/pg/home-a", "pg", {}),
            ("/resources/documents", "guide", {}),
            ("/collections/public", "directory", {}),
            ("/custom-record", "future-content-type", {}),
        ):
            values = dict(path=path, kind=kind, heading=path.split("/")[-1], title="Content category test", published=True)
            values.update(extra)
            ContentPage.objects.create(**values)

    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.client.force_authenticate(self.editor)

    def test_categories_are_exhaustive_disjoint_and_count_drafts(self):
        response = self.client.get("/api/v1/cms/pages/categories/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["total"], ContentPage.objects.count())
        seen = []
        for category in response.data["categories"]:
            rows = self.client.get("/api/v1/cms/pages/", {"category": category["id"]}).data
            self.assertEqual(rows["count"], category["total"])
            self.assertEqual(category["published"] + category["drafts"], category["total"])
            seen.extend(row["id"] for row in rows["results"])
        self.assertEqual(len(seen), len(set(seen)))
        self.assertEqual(len(seen), ContentPage.objects.count())
        categories = {row["id"]: row for row in response.data["categories"]}
        self.assertEqual(categories["blogs"]["total"], 2)
        self.assertEqual(categories["blogs"]["drafts"], 1)
        self.assertEqual(categories["website"]["total"], 2)

    def test_about_and_contact_are_only_in_website_category(self):
        blogs = self.client.get("/api/v1/cms/pages/", {"category": "blogs"}).data["results"]
        self.assertTrue(all(row["kind"] == "blog" for row in blogs))
        website = self.client.get("/api/v1/cms/pages/", {"category": "website"}).data["results"]
        self.assertEqual({row["path"] for row in website}, {"/about", "/contact"})
        self.assertTrue(all(row["cms_category"] == "website" for row in website))
        found = self.client.get("/api/v1/cms/pages/", {"category": "website", "q": "about-us"}).data
        self.assertEqual(found["count"], 1)

    def test_legacy_hubs_and_directories_use_their_actual_purpose(self):
        expected = {"/compare": "tools", "/courses": "courses", "/subjects/engineering": "courses",
                    "/cities/delhi": "locations", "/campus/location": "locations", "/exams/updates": "exams",
                    "/scholarships": "scholarships", "/get-pg": "accommodation", "/collections/public": "collections",
                    "/custom-record": "other"}
        for path, category in expected.items():
            response = self.client.get("/api/v1/cms/pages/", {"category": category, "q": path})
            self.assertIn(path, [row["path"] for row in response.data["results"]], path)

    def test_library_and_report_share_search_publication_and_category_filters(self):
        params = {"category": "blogs", "status": "draft", "q": "draft"}
        library = self.client.get("/api/v1/cms/pages/", params).data
        report = self.client.get("/api/v1/seo/report/", params).data
        self.assertEqual(library["count"], 1)
        self.assertEqual(report["total"], library["count"])
        self.assertEqual({row["id"] for row in report["pages"]}, {row["id"] for row in library["results"]})
        self.assertTrue(all(not row["published"] and row["cms_category"] == "blogs" for row in report["pages"]))

    def test_filters_keep_working_across_pagination_and_existing_kind_clients(self):
        ContentPage.objects.bulk_create([ContentPage(path=f"/blog/research-{index:02d}", kind="blog", heading=f"Research {index}", title="Research article", published=True) for index in range(31)])
        first = self.client.get("/api/v1/cms/pages/", {"category": "blogs", "q": "Research"}).data
        second = self.client.get("/api/v1/cms/pages/", {"category": "blogs", "q": "Research", "page": 2}).data
        self.assertEqual(first["count"], 31)
        self.assertEqual(len(first["results"]), 30)
        self.assertEqual(len(second["results"]), 1)
        self.assertFalse({row["id"] for row in first["results"]} & {row["id"] for row in second["results"]})
        self.assertEqual(self.client.get("/api/v1/cms/pages/", {"kind": "exam"}).data["count"], 1)

    def test_invalid_filters_do_not_fall_back_to_the_entire_library(self):
        for path in ("/api/v1/cms/pages/", "/api/v1/seo/report/"):
            self.assertEqual(self.client.get(path, {"category": "not-a-category"}).status_code, 400)
            self.assertEqual(self.client.get(path, {"status": "unknown"}).status_code, 400)

    def test_new_automatic_exam_pages_update_counts_without_rebuilding(self):
        before = self.client.get("/api/v1/cms/pages/categories/").data
        ContentPage.objects.create(path="/exams/jee-main-2028", kind="exam", heading="JEE Main 2028", title="JEE Main 2028", published=True, discovery_data={"managed_by": "official-feed-v1"})
        after = self.client.get("/api/v1/cms/pages/categories/").data
        self.assertEqual(after["total"], before["total"] + 1)
        old = next(row for row in before["categories"] if row["id"] == "exams")
        new = next(row for row in after["categories"] if row["id"] == "exams")
        self.assertEqual(new["published"], old["published"] + 1)

    def test_grouping_is_read_only_and_access_is_still_enforced(self):
        before = list(ContentPage.objects.order_by("pk").values())
        self.client.get("/api/v1/cms/pages/categories/")
        self.client.get("/api/v1/cms/pages/", {"category": "all"})
        self.client.get("/api/v1/seo/report/", {"category": "website"})
        self.assertEqual(before, list(ContentPage.objects.order_by("pk").values()))
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/cms/pages/categories/").status_code, 403)
        role = Role.objects.create(slug="staff", name="Staff", capabilities=DEFAULT_ROLES["staff"])
        self.client.force_authenticate(User.objects.create_user(username="category-staff", role=role))
        self.assertEqual(self.client.get("/api/v1/cms/pages/categories/").status_code, 403)
        role.capabilities = ["seo.view"]
        role.save()
        self.assertEqual(self.client.get("/api/v1/cms/pages/categories/").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/cms/pages/").status_code, 403)

    def test_editor_response_reflects_a_changed_content_type(self):
        page = ContentPage.objects.get(path="/about")
        response = self.client.patch(f"/api/v1/cms/pages/{page.pk}/", {"kind": "guide"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["cms_category"], "guides")
