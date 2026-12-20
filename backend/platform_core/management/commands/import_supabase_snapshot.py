import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIRequestFactory, force_authenticate

from platform_core.legacy_migration import digest, import_rows, json_bytes, store_asset
from platform_core.migration_api import MigrationView, report
from platform_core.models import LegacySnapshot, StoredAsset, User


class Command(BaseCommand):
    help = "Import a verified private Supabase snapshot directly into this deployment's PostgreSQL database."

    def add_arguments(self, parser):
        parser.add_argument("--snapshot", type=Path, required=True)
        parser.add_argument("--manifest", type=Path, required=True)
        parser.add_argument("--files", type=Path, required=True)
        parser.add_argument("--owner", default="admin")

    def handle(self, *args, **options):
        snapshot = json.loads(options["snapshot"].read_text(encoding="utf-8"))
        manifest = json.loads(options["manifest"].read_text(encoding="utf-8"))
        if digest(json_bytes(snapshot)) != manifest["checksum"]:
            raise CommandError("The source snapshot does not match its manifest.")
        owner = User.objects.filter(username=options["owner"], is_superuser=True, is_active=True).first()
        if not owner:
            raise CommandError("Restore the existing platform owner before importing legacy data.")
        factory = APIRequestFactory()
        def operation(data):
            request = factory.post("/api/v1/system/migration/", data, format="json")
            force_authenticate(request, owner)
            response = MigrationView.as_view()(request)
            if response.status_code not in (200, 201):
                raise CommandError(f"Migration operation rejected: {response.data}")
            return response.data
        operation({"action": "register", **manifest})
        if not LegacySnapshot.objects.get(pk=snapshot["project"]).completed_at:
            existing = {row["id"]: row for row in StoredAsset.objects.values("id", "checksum", "byte_length", "is_public")}
            for index, (identifier, asset) in enumerate(manifest["assets"].items(), 1):
                if identifier in existing:
                    if any(existing[identifier][key] != asset[key] for key in ("checksum", "byte_length", "is_public")):
                        raise CommandError("An existing file differs from the manifest; no overwrite performed.")
                    continue
                data = (options["files"] / identifier).read_bytes()
                store_asset(asset, SimpleUploadedFile("source-file", data))
                if index % 100 == 0:
                    self.stdout.write(f"Verified file bytes: {index}/{len(manifest['assets'])}")
            for table, rows in snapshot["tables"].items():
                for offset in range(0, len(rows), 20):
                    import_rows(table, rows[offset:offset + 20], owner)
                self.stdout.write(f"Imported {table}: {len(rows)} source rows.")
            operation({"action": "complete"})
        actual = report()
        rows = {(row["table_name"], row["source_id"]): row["checksum"] for row in actual["records"]}
        if any(rows.get((table, source_id)) != checksum for table, records in manifest["records"].items() for source_id, checksum in records.items()):
            raise CommandError("Destination source-row checksums do not reconcile.")
        assets = {row["id"]: row for row in actual["assets"]}
        if any(identifier not in assets or any(assets[identifier][key] != source[key] for key in ("checksum", "byte_length", "is_public")) for identifier, source in manifest["assets"].items()):
            raise CommandError("Destination file metadata does not reconcile.")
        self.stdout.write(json.dumps({"verified": True, "source_rows": len(rows), "files": len(assets), "bytes": actual["media_bytes"], "completed_at": str(actual["completed_at"])}))
