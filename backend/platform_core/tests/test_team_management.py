from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from platform_core.models import Activity, AuditLog, FollowUp, Lead, Role, User
from platform_core.permissions import CAPABILITIES, DEFAULT_ROLES


class TeamManagementTests(TestCase):
    password = "Existing-account-test-secret-2026!"
    replacement = "Replacement-account-secret-2026!"

    @classmethod
    def setUpTestData(cls):
        cls.roles = {slug: Role.objects.create(slug=slug, name=slug.title(), capabilities=caps) for slug, caps in DEFAULT_ROLES.items()}
        cls.admin = User.objects.create_superuser(username="admin", password=cls.password, role=cls.roles["admin"])
        cls.developer = User.objects.create_user(username="developer", password=cls.password, role=cls.roles["developer"])
        cls.staff = User.objects.create_user(username="staff", password=cls.password, role=cls.roles["staff"])
        cls.seo = User.objects.create_user(username="seo", password=cls.password, role=cls.roles["seo"])

    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def test_four_legacy_accounts_accept_email_with_existing_password_without_rewriting_records(self):
        for user in (self.admin, self.developer, self.staff, self.seo):
            with self.subTest(role=user.username):
                before = user.password
                response = self.client.post("/api/v1/auth/login/", {"email": f" {user.username.upper()}@AAOCOLLEGE.COM ", "password": self.password}, format="json")
                self.assertEqual(response.status_code, 200)
                self.assertEqual(self.client.get("/api/v1/auth/me/").data["id"], user.pk)
                user.refresh_from_db()
                self.assertEqual(user.email, "")
                self.assertEqual(user.password, before)
                self.client.logout()

    def test_username_login_wrong_password_and_inactive_accounts_are_rejected(self):
        for payload in ({"username": "seo", "password": self.password}, {"email": "seo@aaocollege.com", "password": "incorrect"}):
            self.assertEqual(self.client.post("/api/v1/auth/login/", payload, format="json").status_code, 400)
        self.seo.is_active = False
        self.seo.save()
        self.assertEqual(self.client.post("/api/v1/auth/login/", {"email": "seo@aaocollege.com", "password": self.password}, format="json").status_code, 400)

    def test_custom_email_is_case_insensitive_and_ambiguous_legacy_emails_are_rejected(self):
        self.seo.email = "editor@example.test"
        self.seo.save()
        payload = {"email": "EDITOR@example.test", "password": self.password}
        self.assertEqual(self.client.post("/api/v1/auth/login/", payload, format="json").status_code, 200)
        self.client.logout()
        User.objects.create_user(username="duplicate", email="Editor@example.test", password=self.password, role=self.roles["staff"])
        self.assertEqual(self.client.post("/api/v1/auth/login/", payload, format="json").status_code, 400)
        self.assertEqual(self.client.post("/api/v1/auth/login/", {"email": "seo@aaocollege.com", "password": self.password}, format="json").status_code, 400)

    def test_existing_developer_role_gains_management_without_private_crm_access_or_db_edits(self):
        self.roles["developer"].capabilities = ["system.view", "integrations.retry"]
        self.roles["developer"].save()
        self.developer.refresh_from_db()
        self.client.force_authenticate(self.developer)
        capabilities = self.client.get("/api/v1/auth/me/").data["capabilities"]
        self.assertIn("team.manage", capabilities)
        self.assertIn("roles.manage", capabilities)
        self.assertEqual(self.client.get("/api/v1/team/users/").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/crm/leads/").status_code, 403)
        self.roles["developer"].refresh_from_db()
        self.assertNotIn("team.manage", self.roles["developer"].capabilities)

    def test_admin_cannot_edit_delete_promote_create_or_change_developer_role(self):
        self.client.force_authenticate(self.admin)
        for data in ({"password": self.replacement}, {"is_active": False}, {"email": "changed@example.test"}, {"role": self.roles["staff"].pk}):
            self.assertEqual(self.client.patch(f"/api/v1/team/users/{self.developer.pk}/", data, format="json").status_code, 403)
        self.assertEqual(self.client.delete(f"/api/v1/team/users/{self.developer.pk}/").status_code, 403)
        self.assertEqual(self.client.patch(f"/api/v1/team/users/{self.staff.pk}/", {"role": self.roles["developer"].pk}, format="json").status_code, 403)
        self.assertEqual(self.client.post("/api/v1/team/users/", {"email": "newdev@example.test", "password": self.password, "role": self.roles["developer"].pk}, format="json").status_code, 403)
        self.assertEqual(self.client.patch(f"/api/v1/team/roles/{self.roles['developer'].pk}/", {"capabilities": []}, format="json").status_code, 403)
        self.developer.refresh_from_db()
        self.assertTrue(self.developer.check_password(self.password))
        developer_row = next(row for row in self.client.get("/api/v1/team/users/").data["results"] if row["id"] == self.developer.pk)
        self.assertFalse(developer_row["can_manage"])
        self.assertFalse(developer_row["can_delete"])

    def test_developer_can_reset_superuser_admin_and_manage_admin_permissions(self):
        session = APIClient()
        self.assertEqual(session.post("/api/v1/auth/login/", {"email": "admin@aaocollege.com", "password": self.password}, format="json").status_code, 200)
        self.client.force_authenticate(self.developer)
        response = self.client.patch(f"/api/v1/team/users/{self.admin.pk}/", {"password": self.replacement}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("password", response.data)
        self.assertEqual(session.get("/api/v1/auth/me/").status_code, 403)
        self.assertEqual(session.post("/api/v1/auth/login/", {"email": "admin@aaocollege.com", "password": self.replacement}, format="json").status_code, 200)
        response = self.client.patch(f"/api/v1/team/roles/{self.roles['admin'].pk}/", {"capabilities": ["content.view"]}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(AuditLog.objects.filter(action="team.password_reset", actor=self.developer, object_id=str(self.admin.pk)).exists())

    def test_admin_can_reset_lower_roles_and_create_an_email_account(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch(f"/api/v1/team/users/{self.seo.pk}/", {"password": self.replacement}, format="json").status_code, 200)
        response = self.client.post("/api/v1/team/users/", {"email": "New.Staff@example.test", "password": self.password, "role": self.roles["staff"].pk}, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["email"], "new.staff@example.test")
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post("/api/v1/auth/login/", {"email": "new.staff@example.test", "password": self.password}, format="json").status_code, 200)

    def test_blank_duplicate_and_reserved_alias_emails_are_rejected(self):
        self.client.force_authenticate(self.admin)
        for email in ("", "SEO@AAOCOLLEGE.COM"):
            response = self.client.post("/api/v1/team/users/", {"email": email, "password": self.password, "role": self.roles["staff"].pk}, format="json")
            self.assertEqual(response.status_code, 400)
        self.assertEqual(self.client.patch(f"/api/v1/team/users/{self.staff.pk}/", {"email": "seo@aaocollege.com"}, format="json").status_code, 400)

    def test_password_reset_validates_strength_and_preserves_deliberate_spaces(self):
        self.client.force_authenticate(self.admin)
        url = f"/api/v1/team/users/{self.seo.pk}/"
        self.assertEqual(self.client.patch(url, {"password": "short"}, format="json").status_code, 400)
        password = "  Deliberate-space-secret-2026!  "
        self.assertEqual(self.client.patch(url, {"password": password}, format="json").status_code, 200)
        self.seo.refresh_from_db()
        self.assertTrue(self.seo.check_password(password))
        self.assertFalse(self.seo.check_password(password.strip()))

    def test_deleting_staff_preserves_leads_followups_notes_and_audit_history(self):
        lead = Lead.objects.create(name="Keep student history", owner=self.staff, next_follow_up=timezone.now())
        follow_up = FollowUp.objects.create(lead=lead, owner=self.staff, due_at=timezone.now(), note="Keep appointment")
        activity = Activity.objects.create(lead=lead, actor=self.staff, note="Keep conversation")
        log = AuditLog.objects.create(actor=self.staff, action="auth.login")
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.delete(f"/api/v1/team/users/{self.staff.pk}/").status_code, 204)
        for obj in (lead, follow_up, activity, log):
            obj.refresh_from_db()
        self.assertIsNone(lead.owner_id)
        self.assertIsNone(follow_up.owner_id)
        self.assertIsNone(activity.actor_id)
        self.assertIsNone(log.actor_id)
        self.assertTrue(AuditLog.objects.filter(action="team.deleted", object_id=str(self.staff.pk)).exists())

    def test_developer_can_demote_or_delete_admin_but_no_one_can_remove_own_access(self):
        self.client.force_authenticate(self.developer)
        self.assertEqual(self.client.patch(f"/api/v1/team/users/{self.admin.pk}/", {"role": self.roles["staff"].pk}, format="json").status_code, 200)
        self.admin.refresh_from_db()
        self.assertFalse(self.admin.is_superuser)
        self.assertFalse(self.admin.is_staff)
        self.assertEqual(self.admin.email, "admin@aaocollege.com")
        self.assertEqual(self.client.delete(f"/api/v1/team/users/{self.admin.pk}/").status_code, 204)
        self.assertEqual(self.client.delete(f"/api/v1/team/users/{self.developer.pk}/").status_code, 403)
        self.assertEqual(self.client.patch(f"/api/v1/team/users/{self.developer.pk}/", {"is_active": False}, format="json").status_code, 403)

    def test_staff_and_seo_cannot_gain_team_authority_through_editable_capabilities(self):
        for user in (self.staff, self.seo):
            user.role.capabilities = list(CAPABILITIES)
            user.role.save()
            self.client.force_authenticate(user)
            self.assertEqual(self.client.get("/api/v1/team/users/").status_code, 403)
            self.assertEqual(self.client.delete(f"/api/v1/team/users/{self.admin.pk}/").status_code, 403)
            self.assertEqual(self.client.get("/api/v1/team/roles/").status_code, 403)
            self.assertNotIn("team.manage", self.client.get("/api/v1/auth/me/").data["capabilities"])

    def test_django_admin_cannot_bypass_account_or_role_protection(self):
        self.client.force_login(self.admin)
        self.assertEqual(self.client.post(f"/data-admin/platform_core/user/{self.developer.pk}/password/", {"password1": self.replacement, "password2": self.replacement}).status_code, 403)
        self.assertEqual(self.client.post(f"/data-admin/platform_core/user/{self.developer.pk}/delete/", {"post": "yes"}).status_code, 403)
        self.assertEqual(self.client.post(f"/data-admin/platform_core/role/{self.roles['developer'].pk}/change/", {"capabilities": "[]"}).status_code, 403)
