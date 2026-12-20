"""Owner-only, manifest-bound migration endpoints. Never expose archive payloads."""
import re

from django.db import transaction
from django.db import connection
from django.db.models import Count
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .legacy_migration import SOURCE, SOURCE_URL, digest, import_rows, json_bytes, rewrite_pages, store_asset
from .models import AuditLog, ContentPage, LegacyRecord, LegacySnapshot, StoredAsset


def owner_only(user):
    if not user.is_authenticated or not user.is_active or not user.is_superuser:
        raise PermissionDenied("Only the platform owner can access migration records.")


def report():
    snapshot = LegacySnapshot.objects.filter(pk=SOURCE).first()
    if not snapshot:
        return {"registered": False}
    rows = list(LegacyRecord.objects.filter(source=SOURCE).values("table_name", "source_id", "checksum", "target_model", "target_id"))
    assets = list(StoredAsset.objects.values("id", "checksum", "byte_length", "is_public"))
    return {"registered": True, "source": SOURCE, "snapshot_checksum": snapshot.checksum,
        "expected_counts": snapshot.expected_counts, "records": rows, "assets": assets,
        "media_bytes": sum(row["byte_length"] for row in assets), "expected_asset_count": len(snapshot.expected_assets),
        "completed_at": snapshot.completed_at, "rewritten_at": snapshot.rewritten_at}


class MigrationView(APIView):
    def get(self, request):
        owner_only(request.user)
        return Response(report(), headers={"Cache-Control": "no-store"})

    @transaction.atomic
    def post(self, request):
        owner_only(request.user)
        action = request.data.get("action")
        if action == "export-platform":
            # Preserve existing dashboard password hashes during a host move.
            # A media-bearing deployment must use its native PostgreSQL backup.
            if connection.vendor == "postgresql":
                with connection.cursor() as cursor:
                    cursor.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
            if StoredAsset.objects.exists():
                raise ValidationError("Use the native PostgreSQL backup for a deployment containing file bytes.")
            from itertools import chain
            from django.contrib.auth.models import Group
            from django.core import serializers
            from .models import Activity, ExamFeedState, FollowUp, Lead, PageRedirect, Role, Stage, Submission, User, WebhookEvent
            models = (Group, Role, User, Stage, ContentPage, Lead, Activity, FollowUp, Submission, PageRedirect,
                      WebhookEvent, AuditLog, ExamFeedState, LegacySnapshot, LegacyRecord)
            objects = chain.from_iterable(model.objects.order_by("pk").iterator(chunk_size=100) for model in models)
            payload = serializers.serialize("json", objects, use_natural_foreign_keys=True).encode("utf-8")
            AuditLog.objects.create(actor=request.user, action="migration.platform_exported", object_id="host-move")
            response = HttpResponse(payload, content_type="application/json")
            response["Content-Disposition"] = 'attachment; filename="aaocollege-platform-private.json"'
            response["Cache-Control"] = "private, no-store"
            response["X-Content-SHA256"] = digest(payload)
            return response
        if action == "register":
            existing = LegacySnapshot.objects.filter(pk=SOURCE).first()
            checksum = str(request.data.get("checksum", ""))
            if existing:
                if existing.checksum != checksum:
                    raise ValidationError("A different source snapshot is registered. Existing records were preserved.")
                return Response({"registered": True, "preserved": True, "completed_at": existing.completed_at})
            counts, records, assets = (request.data.get(key) for key in ("counts", "records", "assets"))
            inventory = request.data.get("inventory")
            exported_at = parse_datetime(str(request.data.get("exported_at", "")))
            if not re.fullmatch(r"[a-f0-9]{64}", checksum) or not exported_at or not isinstance(inventory, list) or not isinstance(counts, dict) or not isinstance(records, dict) or not isinstance(assets, dict):
                raise ValidationError("Provide the complete snapshot inventory and checksums.")
            public_tables = {f"{item.get('schema')}.{item.get('table')}" for item in inventory if isinstance(item, dict)}
            if not public_tables or not public_tables.issubset(counts) or not {"auth.users", "auth.identities", "storage.buckets", "storage.objects"}.issubset(counts):
                raise ValidationError("The source inventory is incomplete.")
            for table, count in counts.items():
                if not re.fullmatch(r"(?:public|auth|storage)\.[a-z_][a-z0-9_]*", table) or not isinstance(count, int) or count < 0 or not isinstance(records.get(table), dict) or len(records[table]) != count:
                    raise ValidationError("Table counts and checksums disagree.")
                if any(not re.fullmatch(r"[a-f0-9]{64}", str(value)) for value in records[table].values()):
                    raise ValidationError("Invalid source row checksum.")
            for asset_id, asset in assets.items():
                if not isinstance(asset, dict) or digest(str(asset.get("source_key", "")).encode()) != asset_id or not re.fullmatch(r"[a-f0-9]{64}", str(asset.get("checksum", ""))) or not isinstance(asset.get("byte_length"), int):
                    raise ValidationError("Invalid file manifest.")
                if ":secure-documents/" in asset["source_key"] and asset.get("is_public") is not False:
                    raise ValidationError("Student verification documents must remain private.")
            LegacySnapshot.objects.create(source=SOURCE, checksum=checksum, expected_counts=counts, expected_records=records,
                expected_assets=assets, source_inventory=inventory, exported_at=exported_at)
            AuditLog.objects.create(actor=request.user, action="migration.registered", object_id=SOURCE)
            return Response({"registered": True}, status=201)
        if action == "rows":
            result = import_rows(str(request.data.get("table", "")), request.data.get("rows"), request.user)
            AuditLog.objects.create(actor=request.user, action="migration.rows_imported", object_id=str(request.data.get("table", "")))
            return Response(result)
        if action == "complete":
            snapshot = get_object_or_404(LegacySnapshot, pk=SOURCE)
            counts = {row["table_name"]: row["count"] for row in LegacyRecord.objects.filter(source=SOURCE).values("table_name").annotate(count=Count("id"))}
            if any(counts.get(table, 0) != expected for table, expected in snapshot.expected_counts.items()):
                raise ValidationError("Source table counts do not match the imported records.")
            stored = {row["id"]: row for row in StoredAsset.objects.values("id", "checksum", "byte_length", "is_public")}
            if any(asset_id not in stored or any(stored[asset_id][key] != asset[key] for key in ("checksum", "byte_length", "is_public")) for asset_id, asset in snapshot.expected_assets.items()):
                raise ValidationError("Some source files are missing or differ from the manifest.")
            updated = rewrite_pages()
            for page in ContentPage.objects.values("body_html", "college_data", "structured_data", "source_urls"):
                if SOURCE_URL.search(json_bytes(page).decode()):
                    raise ValidationError("A public page still references an unmigrated source file.")
            if not snapshot.completed_at:
                snapshot.completed_at = timezone.now()
                snapshot.save(update_fields=["completed_at"])
                AuditLog.objects.create(actor=request.user, action="migration.completed", object_id=SOURCE)
            return Response({"completed": True, "pages_rewritten": updated})
        raise ValidationError("Unknown migration operation.")


class MigrationAssetView(APIView):
    parser_classes = [MultiPartParser]

    def post(self, request):
        owner_only(request.user)
        uploaded_file = request.FILES.get("file")
        if not uploaded_file:
            raise ValidationError("A source file is required.")
        asset, created = store_asset(request.data, uploaded_file)
        return Response({"id": asset.pk, "checksum": asset.checksum, "byte_length": asset.byte_length, "is_public": asset.is_public}, status=201 if created else 200)


class MediaView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = []

    def get(self, request, asset_id):
        asset = get_object_or_404(StoredAsset.objects.defer("data"), pk=asset_id)
        if not asset.is_public and (not request.user.is_authenticated or not request.user.is_superuser):
            # A guessed identifier must not disclose private-file existence.
            from django.http import Http404
            raise Http404
        etag = f'"{asset.checksum}"'
        if request.headers.get("If-None-Match") == etag:
            response = HttpResponse(status=304)
        else:
            response = HttpResponse(bytes(asset.data) if request.method != "HEAD" else b"", content_type=asset.content_type)
            response["Content-Length"] = str(asset.byte_length)
            disposition = "inline" if asset.content_type.startswith("image/") else "attachment"
            from django.utils.http import content_disposition_header
            response["Content-Disposition"] = content_disposition_header(disposition == "attachment", asset.filename)
        response["ETag"] = etag
        response["Cache-Control"] = "public, max-age=3600" if asset.is_public else "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        response["Content-Security-Policy"] = "default-src 'none'; sandbox"
        return response
