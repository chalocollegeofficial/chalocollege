from django.test import TestCase
from rest_framework.test import APIClient
from platform_core.models import ContentPage, Lead, Role, Stage, Submission, User
from platform_core.permissions import DEFAULT_ROLES


class SubmissionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        Stage.objects.create(name="New enquiry")
        role = Role.objects.create(slug="digital_marketing", name="Digital Marketing", capabilities=DEFAULT_ROLES["digital_marketing"])
        self.editor = User.objects.create_user(username="editor", role=role)
        self.page = ContentPage.objects.create(path="/blog/test", title="An admission guide", heading="Admission guide", published=True)

    def test_comment_requires_consent_and_stays_private_until_approved(self):
        payload = {"kind": "comment", "source_page": "/blog/test", "author_name": "Student", "email": "student@example.com", "payload": {"message": "Thank you for the document guidance."}, "consent": True}
        response = self.client.post("/api/v1/public/submissions/", payload, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(self.client.get("/api/v1/public/page/?path=/admission-guides/test").data["feedback"], [])
        self.client.force_authenticate(self.editor)
        self.assertEqual(self.client.patch(f"/api/v1/cms/submissions/{Submission.objects.get().pk}/", {"status": "approved"}, format="json").status_code, 200)
        self.client.force_authenticate(None)
        feedback = self.client.get("/api/v1/public/page/?path=/admission-guides/test").data["feedback"][0]
        self.assertNotIn("email", feedback)
        self.assertEqual(feedback["author_name"], "Student")

    def test_pg_submission_creates_a_crm_enquiry_and_an_unpublished_draft(self):
        payload = {"kind": "pg", "source_page": "/register-pg", "author_name": "Property owner", "phone": "9000000000", "consent": True,
            "payload": {"property_name": "Student Stay", "city": "Noida", "address": "A submitted address", "rent": 8000, "description": "A property-reported description of rooms, facilities, deposits, and house rules."}}
        self.assertEqual(self.client.post("/api/v1/public/submissions/", payload, format="json").status_code, 201)
        self.assertEqual(Lead.objects.count(), 1)
        self.client.force_authenticate(self.editor)
        response = self.client.patch(f"/api/v1/cms/submissions/{Submission.objects.get().pk}/", {"status": "approved"}, format="json")
        self.assertEqual(response.status_code, 200)
        draft = ContentPage.objects.get(kind="pg")
        self.assertFalse(draft.published)
        self.assertFalse(draft.indexable)
        self.assertNotIn("9000000000", draft.body_html)

    def test_moderation_is_not_available_anonymously(self):
        self.assertEqual(self.client.get("/api/v1/cms/submissions/").status_code, 403)
