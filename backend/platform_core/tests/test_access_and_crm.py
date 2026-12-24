import uuid

from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from platform_core.models import ContentPage, FollowUp, Lead, Role, Stage, User
from platform_core.permissions import DEFAULT_ROLES


class AccessAndCrmTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.roles = {slug: Role.objects.create(slug=slug, name=slug.title(), capabilities=capabilities) for slug, capabilities in DEFAULT_ROLES.items()}
        cls.admin = User.objects.create_superuser(username="test_owner", email="owner@example.test", password="Local-test-only-strong-pass", role=cls.roles["admin"])
        cls.staff = User.objects.create_user(username="test_staff", password="Local-test-only-strong-pass", role=cls.roles["staff"])
        cls.other = User.objects.create_user(username="test_other", role=cls.roles["staff"])
        cls.seo = User.objects.create_user(username="test_seo", role=cls.roles["seo"])
        cls.developer = User.objects.create_user(username="test_developer", role=cls.roles["developer"])
        cls.stage = Stage.objects.create(name="New enquiry")
        cls.mine = Lead.objects.create(name="Assigned student", phone="9000000000", owner=cls.staff, stage=cls.stage)
        cls.theirs = Lead.objects.create(name="Private other student", phone="9000000001", owner=cls.other, stage=cls.stage)
        cls.page = ContentPage.objects.create(path="/test-college", heading="Test College", title="Test College | Aao College", body_html="<p>Existing verified content</p>", published=True)

    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def test_anonymous_cannot_read_crm(self):
        self.assertEqual(self.client.get("/api/v1/crm/leads/").status_code, 403)

    def test_initial_owner_receives_the_admin_role(self):
        owner = User.objects.create_superuser(username="another_test_owner", password="Local-test-only-strong-pass")
        self.assertEqual(owner.role.slug, "admin")

    def test_staff_sees_only_assigned_students(self):
        self.client.force_authenticate(self.staff)
        response = self.client.get("/api/v1/crm/leads/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["id"], str(self.mine.pk))
        self.assertEqual(self.client.get(f"/api/v1/crm/leads/{self.theirs.pk}/").status_code, 404)

    def test_staff_cannot_reassign_or_change_other_lead(self):
        self.client.force_authenticate(self.staff)
        response = self.client.patch(f"/api/v1/crm/leads/{self.mine.pk}/", {"owner": self.other.pk}, format="json")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(self.client.patch(f"/api/v1/crm/leads/{self.theirs.pk}/", {"name": "Changed"}, format="json").status_code, 404)

    def test_staff_can_add_note_and_follow_up(self):
        self.client.force_authenticate(self.staff)
        response = self.client.post(f"/api/v1/crm/leads/{self.mine.pk}/activities/", {"note": "Asked for current eligibility"}, format="json")
        self.assertEqual(response.status_code, 200)
        response = self.client.post("/api/v1/crm/follow-ups/", {"lead": str(self.mine.pk), "note": "Call tomorrow", "due_at": (timezone.now()+timezone.timedelta(days=1)).isoformat()}, format="json")
        self.assertEqual(response.status_code, 201)
        task_id = response.data["id"]
        self.client.patch(f"/api/v1/crm/follow-ups/{task_id}/", {"completed": True}, format="json")
        self.mine.refresh_from_db()
        self.assertIsNone(self.mine.next_follow_up)

    def test_staff_cannot_add_follow_up_to_another_staffs_lead(self):
        self.client.force_authenticate(self.staff)
        response = self.client.post("/api/v1/crm/follow-ups/", {"lead": str(self.theirs.pk), "note": "Not permitted", "due_at": timezone.now().isoformat()}, format="json")
        self.assertEqual(response.status_code, 404)

    def test_admin_can_assign_leads(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch(f"/api/v1/crm/leads/{self.theirs.pk}/", {"owner": self.staff.pk}, format="json").status_code, 200)

    def test_seo_and_developer_do_not_receive_contact_data(self):
        for user in (self.seo, self.developer):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.get("/api/v1/crm/leads/").status_code, 403)
            overview = self.client.get("/api/v1/dashboard/overview/")
            self.assertNotIn("recent_leads", overview.data)
        self.client.force_authenticate(self.developer)
        self.assertEqual(self.client.get("/api/v1/system/status/").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/team/users/").status_code, 200)

    def test_seo_can_edit_sanitized_content(self):
        self.page.kind = "blog"
        self.page.save(update_fields=["kind"])
        self.client.force_authenticate(self.seo)
        response = self.client.patch(f"/api/v1/cms/pages/{self.page.pk}/", {"body_html": '<p onclick="alert(1)">Safe</p><script>alert(1)</script>'}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("onclick", response.data["body_html"])
        self.assertNotIn("<script", response.data["body_html"])

    def test_draft_content_is_not_public(self):
        self.page.published = False
        self.page.save()
        self.assertEqual(self.client.get("/api/v1/public/page/?path=/test-college").status_code, 404)

    def test_public_enquiry_is_deduplicated_and_cannot_spoof_source(self):
        data = {"name": "Public enquiry", "phone": "9000000002", "consent": True, "submission_id": str(uuid.uuid4()), "source": "meta", "owner": self.other.pk}
        response = self.client.post("/api/v1/public/leads/", data, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(self.client.post("/api/v1/public/leads/", data, format="json").status_code, 200)
        lead = Lead.objects.get(name="Public enquiry")
        self.assertEqual(lead.source, "website")
        self.assertIsNone(lead.owner)

    def test_public_enquiry_needs_consent(self):
        response = self.client.post("/api/v1/public/leads/", {"name": "Student", "phone": "9000000002", "consent": False, "submission_id": str(uuid.uuid4())}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_login_requires_csrf_and_real_credentials(self):
        client = APIClient(enforce_csrf_checks=True)
        self.assertEqual(client.post("/api/v1/auth/login/", {"email": "owner@example.test", "password": "Local-test-only-strong-pass"}).status_code, 403)
        csrf = client.get("/api/v1/auth/csrf/").data["csrfToken"]
        response = client.post("/api/v1/auth/login/", {"email": "owner@example.test", "password": "Local-test-only-strong-pass"}, HTTP_X_CSRFTOKEN=csrf)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(client.get("/api/v1/auth/me/").status_code, 200)

    def test_permissions_are_not_publicly_mutable(self):
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.patch(f"/api/v1/team/roles/{self.roles['staff'].pk}/", {"capabilities": ["roles.manage"]}, format="json").status_code, 403)

    def test_csv_formula_cells_are_escaped(self):
        self.client.force_authenticate(self.admin)
        Lead.objects.create(name="=DANGEROUS()", source="manual", stage=self.stage)
        response = self.client.get("/api/v1/crm/leads/export/")
        self.assertEqual(response.status_code, 200)
        self.assertIn("'=DANGEROUS()", response.content.decode())

    def test_content_url_changes_preserve_a_redirect(self):
        self.client.force_authenticate(self.developer)
        response = self.client.patch(f"/api/v1/cms/pages/{self.page.pk}/", {"path": "/renamed-college"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/public/page/?path=/test-college").data, {"redirect_to": "/renamed-college"})

    def test_team_permission_cannot_reset_the_owner_or_grant_admin(self):
        restricted = Role.objects.create(slug="temporary-test-role", name="Restricted test role", capabilities=["team.manage"])
        restricted_user = User.objects.create_user(username="restricted_user", role=restricted)
        self.client.force_authenticate(restricted_user)
        response = self.client.patch(f"/api/v1/team/users/{self.admin.pk}/", {"password": "Another-strong-local-test-pass!"}, format="json")
        self.assertEqual(response.status_code, 403)
        response = self.client.post("/api/v1/team/users/", {"username": "escalated", "email": "escalated@example.test", "password": "Another-strong-local-test-pass!", "role": self.roles["admin"].pk}, format="json")
        self.assertEqual(response.status_code, 403)

    def test_public_catalog_reads_do_not_share_a_low_anonymous_ssr_quota(self):
        for _ in range(65):
            self.assertEqual(self.client.get("/api/v1/public/pages/").status_code, 200)
