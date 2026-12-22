from django.test import TestCase
from rest_framework.test import APIClient

from platform_core.models import ContentPage
from platform_core.public_catalog import article_profile


class PublicCatalogTests(TestCase):
    def test_listing_has_own_college_photo_without_full_profile_or_html(self):
        photo = "https://vavkmgwwhhykktqrmwdm.supabase.co/storage/v1/object/public/images/colleges/own.jpg"
        ContentPage.objects.create(path="/colleges/own", kind="college", title="Own college", heading="Own college", published=True, college_data={"images": [photo], "city": "Noida", "college_type": "Private"})
        ContentPage.objects.create(path="/colleges/draft", kind="college", title="Draft", heading="Draft", published=False, college_data={"images": [photo]})
        response = APIClient().get("/api/v1/public/pages/", {"kind": "college"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["image_url"], photo)
        self.assertEqual(response.data[0]["city"], "Noida")
        self.assertNotIn("college_data", response.data[0])
        self.assertNotIn("body_html", response.data[0])
        self.assertNotIn("structured_data", response.data[0])

    def test_articles_keep_original_dates_and_reformat_only_article_content(self):
        cover = "https://images.unsplash.com/photo-123?auto=format&fit=crop"
        html = '<article><p>By Editor · 1/1/2025 · Exams</p><p>A useful introduction.</p><section><h2>Article</h2><p>🎓 Choosing a course</p><p>1. Understand your options</p><p>✔ Compare eligibility</p><p>✅ Ask about fees</p></section><section><h2>Related admission and career guides</h2><p>Unrelated footer content</p></section></article>'
        schema = [{"@type": "Article", "image": [cover], "datePublished": "2025-01-01T10:00:00Z"}]
        page = ContentPage.objects.create(path="/blog/guide", kind="blog", title="A guide", heading="A guide", published=True, body_html=html, structured_data=schema, author="Editor")
        response = APIClient().get("/api/v1/public/page/", {"path": '/admission-guides/guide'})
        data = response.data["blog_profile"]
        self.assertEqual(data["image_url"], cover)
        self.assertEqual(data["published_at"], "2025-01-01T10:00:00Z")
        self.assertEqual(data["category"], "Exams")
        self.assertIn('<h2 id="article-section-1">Choosing a course</h2>', data["body_html"])
        self.assertIn("<ul>", data["body_html"])
        self.assertNotIn("Unrelated footer content", data["body_html"])
        self.assertNotIn("By Editor", data["body_html"])
        listing = APIClient().get("/api/v1/public/pages/", {"kind": "blog"}).data[0]
        self.assertEqual(listing["image_url"], cover)
        self.assertEqual(listing["published_at"], data["published_at"])
        self.assertGreaterEqual(listing["reading_minutes"], 1)

    def test_unsafe_article_images_and_scripts_are_not_published(self):
        data = article_profile("Admissions", '<h2>Hello</h2><p>Safe</p><script>alert(1)</script>', [{"@type": "Article", "image": ["http://127.0.0.1/private"], "author": "Unexpected shape"}])
        self.assertEqual(data["image_url"], "")
        self.assertNotIn("<script", data["body_html"])
        self.assertNotIn("alert(1)", data["body_html"])
        retired = article_profile("Admissions", '<p>A guide.</p>', [{"@type": "Article", "image": ["https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1000"]}])
        self.assertEqual(retired["image_url"], "/images/students.jpg")
        self.assertIn("illustrative", retired["image_alt"])

    def test_imported_markdown_is_presented_as_headings_lists_and_safe_emphasis(self):
        html = '<section><h2>Article</h2><p># Compare your choices</p><p>Read **the fee period** first.</p><p>* Check the campus</p><p>* Read <a href="https://example.edu/fees">the source</a></p><p>1. Keep your documents</p><p>2. Check dates</p></section>'
        result = article_profile("A guide", html, [{"@type":"Article","datePublished":"2025-01-01"}])
        self.assertIn('Compare your choices</h2>', result['body_html'])
        self.assertIn('<strong>the fee period</strong>', result['body_html'])
        self.assertIn('<ul><li>Check the campus</li><li>Read <a', result['body_html'])
        self.assertIn('<ol><li>Keep your documents</li><li>Check dates</li></ol>', result['body_html'])
        self.assertEqual(result['published_at'], '2025-01-01')
        continued = article_profile('Steps', '<p>3. Confirm the source</p><p>4. Keep the receipt</p>', [])
        self.assertIn('<ol start="3"><li>Confirm the source</li><li>Keep the receipt</li></ol>', continued['body_html'])
