import uuid

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient

from platform_core.college_profiles import public_url
from platform_core.legacy_migration import SOURCE, base36_id, digest, json_bytes
from platform_core.models import ContentPage, Lead, LegacyRecord, LegacySnapshot, Role, Stage, StoredAsset, User
from platform_core.permissions import DEFAULT_ROLES


class LegacyMigrationTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        roles = {slug: Role.objects.create(slug=slug, name=slug, capabilities=capabilities) for slug, capabilities in DEFAULT_ROLES.items()}
        cls.owner = User.objects.create_superuser(username="migration_owner", password="Isolated-migration-test-Only!", role=roles["admin"])
        cls.staff = User.objects.create_user(username="migration_staff", role=roles["staff"])
        cls.seo = User.objects.create_user(username="migration_seo", role=roles["seo"])
        Stage.objects.create(name="New enquiry")
        Stage.objects.create(name="Closed")

    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.client.force_authenticate(self.owner)

    def register(self, tables=None, files=None):
        tables = {"public.leads": [], "auth.users": [], "auth.identities": [], "storage.buckets": [], "storage.objects": [], **(tables or {})}
        assets = {}
        for bucket, name, data, public in files or []:
            source_key = f"supabase:{SOURCE}:{bucket}/{name}"
            assets[digest(source_key.encode())] = {"source_key": source_key, "source_url": f"https://{SOURCE}.supabase.co/storage/v1/object/public/{bucket}/{name}", "checksum": digest(data), "byte_length": len(data), "is_public": public}
        data = {"action": "register", "checksum": digest(json_bytes(tables)), "exported_at": "2026-01-01T12:00:00Z",
            "inventory": [{"schema": "public", "table": table.split(".")[1]} for table in tables if table.startswith("public.")],
            "counts": {table: len(rows) for table, rows in tables.items()},
            "records": {table: {str(row["id"]): digest(json_bytes(row)) for row in rows} for table, rows in tables.items()}, "assets": assets}
        response = self.client.post("/api/v1/system/migration/", data, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        return assets

    def import_rows(self, table, rows):
        return self.client.post("/api/v1/system/migration/", {"action": "rows", "table": table, "rows": rows}, format="json")

    def upload(self, metadata, data):
        return self.client.post("/api/v1/system/migration/assets/", {**metadata, "is_public": str(metadata["is_public"]).lower(), "file": SimpleUploadedFile("source-file", data, content_type="text/html")}, format="multipart")

    def test_archive_and_upload_are_owner_only(self):
        for user in (None, self.staff, self.seo):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.get("/api/v1/system/migration/").status_code, 403)
            self.assertEqual(self.client.post("/api/v1/system/migration/", {"action": "register"}, format="json").status_code, 403)
            self.assertEqual(self.client.post("/api/v1/system/migration/assets/", {}, format="multipart").status_code, 403)
            self.assertEqual(self.client.post("/api/v1/system/migration/", {"action": "export-platform"}, format="json").status_code, 403)

    def test_owner_host_move_export_preserves_existing_password_hashes(self):
        import json
        response = self.client.post("/api/v1/system/migration/", {"action": "export-platform"}, format="json")
        self.assertEqual(response.status_code, 200)
        records = json.loads(response.content)
        owner = next(row for row in records if row["model"] == "platform_core.user" and row["pk"] == self.owner.pk)
        self.assertEqual(owner["fields"]["password"], self.owner.password)
        self.assertEqual(response["X-Content-SHA256"], digest(response.content))
        self.assertEqual(response["Cache-Control"], "private, no-store")

    def test_leads_preserve_dates_notes_consent_and_edits_on_repeat(self):
        row = {"id": str(uuid.uuid4()), "user_name": "Legacy student", "email": "student@example.test", "phone_number": "9000000000", "status": "Closed", "created_at": "2025-03-04T11:00:00Z", "admin_notes": "Original counselor note", "want_mentorship": True}
        self.register({"public.leads": [row]})
        self.assertEqual(self.import_rows("public.leads", [row]).status_code, 200)
        lead = Lead.objects.get()
        self.assertEqual(lead.stage.name, "Closed")
        self.assertEqual(lead.created_at.year, 2025)
        self.assertFalse(lead.consent)
        self.assertEqual(lead.activities.get().note, "Original counselor note")
        lead.message = "A new staff update"
        lead.save(update_fields=["message"])
        self.assertEqual(self.import_rows("public.leads", [row]).data["preserved"], 1)
        lead.refresh_from_db()
        self.assertEqual(lead.message, "A new staff update")
        self.assertEqual(Lead.objects.count(), 1)
        self.assertEqual(LegacyRecord.objects.get().payload, row)
        self.assertEqual(self.import_rows("public.leads", [{**row, "user_name": "Changed source"}]).status_code, 400)

    def test_legacy_users_keep_raw_identity_without_dashboard_access(self):
        row = {"id": str(uuid.uuid4()), "email": "legacy@example.test", "encrypted_password": "source-provider-hash", "role": "authenticated", "raw_user_meta_data": {"full_name": "Legacy Owner", "role": "admin"}, "created_at": "2024-01-01T00:00:00Z"}
        self.register({"auth.users": [row]})
        self.assertEqual(self.import_rows("auth.users", [row]).status_code, 200)
        user = User.objects.get(email="legacy@example.test")
        self.assertFalse(user.is_active)
        self.assertFalse(user.is_superuser)
        self.assertIsNone(user.role)
        self.assertFalse(user.has_usable_password())
        self.assertEqual(LegacyRecord.objects.get().payload["encrypted_password"], "source-provider-hash")
        self.assertNotIn("source-provider-hash", str(self.client.get("/api/v1/system/migration/").data))

    def test_private_file_requires_owner_and_cannot_be_relabelled_public(self):
        data = b"\x89PNG\r\n\x1a\nprivate-id-card"
        assets = self.register(files=[("secure-documents", "identity.png", data, False)])
        asset_id, metadata = next(iter(assets.items()))
        self.assertEqual(self.upload({**metadata, "is_public": True}, data).status_code, 201)
        self.assertFalse(StoredAsset.objects.get().is_public)
        for user in (None, self.staff, self.seo):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.get(f"/api/v1/media/{asset_id}/").status_code, 404)
        self.client.force_authenticate(self.owner)
        response = self.client.get(f"/api/v1/media/{asset_id}/")
        self.assertEqual(response.content, data)
        self.assertEqual(response["Cache-Control"], "private, no-store")

    def test_complete_requires_every_byte_and_record_then_locks_writes(self):
        data = b"\xff\xd8\xffpublic-image"
        assets = self.register(files=[("images", "campus.jpg", data, True)])
        asset_id, metadata = next(iter(assets.items()))
        original = metadata["source_url"]
        page = ContentPage.objects.create(path="/campus", title="Campus", heading="Campus", published=True, body_html=f'<img src="{original}" alt="Campus">', college_data={"images": [original]}, structured_data=[{"image": original}])
        initial_edit_date = page.updated_at
        self.assertEqual(self.client.post("/api/v1/system/migration/", {"action": "complete"}, format="json").status_code, 400)
        self.assertEqual(self.upload(metadata, b"different").status_code, 400)
        self.assertEqual(self.upload(metadata, data).status_code, 201)
        response = self.client.post("/api/v1/system/migration/", {"action": "complete"}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        page.refresh_from_db()
        self.assertIn(f"/media/{asset_id}", page.body_html)
        self.assertEqual(page.college_data["images"], [f"/media/{asset_id}"])
        self.assertEqual(page.updated_at, initial_edit_date)
        self.assertIsNotNone(LegacySnapshot.objects.get().completed_at)
        self.assertEqual(self.upload(metadata, data).status_code, 400)
        self.client.force_authenticate(None)
        response = self.client.get(f"/api/v1/media/{asset_id}/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "image/jpeg")
        self.assertEqual(response["X-Content-Type-Options"], "nosniff")
        self.assertEqual(self.client.get(f"/api/v1/media/{asset_id}/", HTTP_IF_NONE_MATCH=response["ETag"]).status_code, 304)
        self.assertEqual(public_url(f"/media/{asset_id}", image=True), f"/media/{asset_id}")
        self.assertEqual(public_url(f"/media/{asset_id}?redirect=bad", image=True), "")

    def test_unmapped_reference_rolls_back_completion(self):
        self.register()
        original = f"https://{SOURCE}.supabase.co/storage/v1/object/public/images/missing.jpg"
        ContentPage.objects.create(path="/missing", title="Missing", heading="Missing", body_html=f'<img src="{original}">')
        response = self.client.post("/api/v1/system/migration/", {"action": "complete"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIsNone(LegacySnapshot.objects.get().completed_at)

    def test_new_blog_imports_and_existing_editor_content_is_preserved(self):
        source_id = str(uuid.uuid4())
        row = {"id": source_id, "title": "Original admission guide", "full_content": "<p>Useful original content</p><script>bad()</script>", "is_published": True, "created_at": "2025-04-01T10:00:00Z", "author": "Original author"}
        other_id = str(uuid.uuid4())
        other = {**row, "id": other_id, "title": "Edited guide"}
        existing = ContentPage.objects.create(path=f"/blog/edited/{other_id}", kind="blog", title="Edited title", heading="Edited title", body_html="<p>Recent editorial correction</p>")
        self.register({"public.blogs": [row, other]})
        self.assertEqual(self.import_rows("public.blogs", [row, other]).status_code, 200)
        imported = ContentPage.objects.exclude(pk=existing.pk).get()
        self.assertTrue(imported.published)
        self.assertEqual(imported.structured_data[0]["datePublished"], row["created_at"])
        self.assertNotIn("<script", imported.body_html)
        existing.refresh_from_db()
        self.assertEqual(existing.body_html, "<p>Recent editorial correction</p>")
        self.assertEqual(LegacyRecord.objects.count(), 2)
