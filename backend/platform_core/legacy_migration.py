"""Idempotent migration of an authorized Supabase snapshot, without arbitrary SQL."""
import hashlib
import json
import re
import uuid
from html import escape, unescape
from urllib.parse import unquote, urlsplit

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.utils.text import slugify
from rest_framework.exceptions import ValidationError

from .college_profiles import text
from .content import clean_html
from .models import Activity, ContentPage, Lead, LegacyRecord, LegacySnapshot, PageRedirect, Stage, StoredAsset, Submission, User

SOURCE = "vavkmgwwhhykktqrmwdm"
HOST = f"{SOURCE}.supabase.co"
SOURCE_URL = re.compile(rf"https://{re.escape(HOST)}/storage/v1/object/(?:public|authenticated|sign)/[^\s\"'<>]+")
MAX_FILE_BYTES = 24 * 1024 * 1024


def digest(value):
    return hashlib.sha256(value).hexdigest()


def json_bytes(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()


def source_key_for_url(value):
    parsed = urlsplit(unescape(value))
    if parsed.scheme != "https" or parsed.hostname != HOST:
        return ""
    match = re.fullmatch(r"/storage/v1/object/(?:public|authenticated|sign)/(.+)", parsed.path)
    return f"supabase:{SOURCE}:{unquote(match[1])}" if match else ""


def media_map():
    return {row["source_key"]: f"/media/{row['id']}" for row in StoredAsset.objects.values("id", "source_key")}


def rewrite_value(value, mapping):
    if isinstance(value, dict):
        return {key: rewrite_value(item, mapping) for key, item in value.items()}
    if isinstance(value, list):
        return [rewrite_value(item, mapping) for item in value]
    if isinstance(value, str):
        return SOURCE_URL.sub(lambda match: mapping.get(source_key_for_url(match[0]), match[0]), value)
    return value


def mime_type(data):
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return "image/webp"
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    return "application/octet-stream"


@transaction.atomic
def store_asset(metadata, uploaded_file):
    source_key = str(metadata.get("source_key", ""))
    if not source_key.startswith(f"supabase:{SOURCE}:") or len(source_key) > 2000:
        raise ValidationError("Invalid migration source.")
    relative = source_key.split(":", 2)[2]
    bucket, separator, object_path = relative.partition("/")
    if not separator or bucket not in {"images", "documents", "secure-documents"} or not object_path:
        raise ValidationError("Invalid source bucket or object.")
    snapshot = LegacySnapshot.objects.filter(pk=SOURCE).first()
    asset_id = digest(source_key.encode())
    expected = snapshot.expected_assets.get(asset_id) if snapshot else None
    if not snapshot or snapshot.completed_at or not expected or expected.get("source_key") != source_key:
        raise ValidationError("This file is not in an open, registered migration manifest.")
    if uploaded_file.size > MAX_FILE_BYTES:
        raise ValidationError("File exceeds the migration size limit.")
    data = bytearray()
    for chunk in uploaded_file.chunks():
        data.extend(chunk)
        if len(data) > MAX_FILE_BYTES:
            raise ValidationError("File exceeds the migration size limit.")
    data = bytes(data)
    checksum = digest(data)
    if not data or checksum != metadata.get("checksum") or len(data) != int(metadata.get("byte_length", -1)):
        raise ValidationError("File checksum or byte count does not match the export.")
    public = str(metadata.get("is_public", "false")).lower() == "true" and bucket != "secure-documents"
    if expected.get("checksum") != checksum or expected.get("byte_length") != len(data) or expected.get("is_public") is not public:
        raise ValidationError("The file does not match the registered migration manifest.")
    existing = StoredAsset.objects.filter(pk=asset_id).defer("data").first()
    if existing:
        if existing.checksum != checksum or existing.byte_length != len(data) or existing.is_public != public:
            raise ValidationError("An existing file differs; it was preserved. Reconcile the changed source explicitly.")
        return existing, False
    return StoredAsset.objects.create(id=asset_id, source_key=source_key, source_url=str(metadata.get("source_url", ""))[:3000],
        filename=object_path.rsplit("/", 1)[-1][:300], content_type=mime_type(data), data=data,
        byte_length=len(data), checksum=checksum, is_public=public), True


def base36_id(value):
    number = uuid.UUID(str(value)).int
    result = ""
    while number:
        number, remainder = divmod(number, 36)
        result = "0123456789abcdefghijklmnopqrstuvwxyz"[remainder] + result
    return result or "0"


def existing_page(kind, source_id):
    try:
        suffix = "-" + base36_id(source_id)
        legacy_uuid = str(uuid.UUID(str(source_id)))
    except (ValueError, TypeError, AttributeError):
        return None
    return ContentPage.objects.filter(kind=kind).filter(Q(path__endswith=suffix) | Q(path__endswith="/" + legacy_uuid)).first()


def preserve_date(model, field, value):
    parsed = parse_datetime(str(value or ""))
    if parsed:
        if timezone.is_naive(parsed):
            parsed = timezone.make_aware(parsed)
        type(model).objects.filter(pk=model.pk).update(**{field: parsed})


def import_working_record(table, row, mapping, actor):
    source_id = str(row["id"])
    if table in {"public.leads", "public.admission_enquiries", "public.contact_enquiries", "public.contact_submissions", "public.pg_enquiries", "public.counseling_bookings"}:
        clean = lambda *keys, limit=300: next((text(row.get(key), limit) for key in keys if text(row.get(key), limit)), "")
        status = clean("status", limit=60).casefold()
        stage_name = {"closed": "Closed", "contacted": "Contacted", "admitted": "Admitted", "counseling": "Counseling", "application": "Application"}.get(status, "New enquiry")
        lead, created = Lead.objects.get_or_create(source="legacy", external_id=f"supabase:{table}:{source_id}", defaults={
            "name": clean("user_name", "name", limit=160) or "Legacy enquiry",
            "email": clean("email", limit=254), "phone": clean("phone_number", "mobile", "contact_number", "phone", limit=32),
            "city": clean("city", "preferred_location", limit=120), "interest": clean("course_of_interest", "course_interest", "course", limit=300),
            "message": clean("message", "query", limit=12000), "source_page": clean("page_from", "source_page", limit=600),
            "stage": Stage.objects.filter(name=stage_name).first(), "consent": row.get("consent") is True,
            "attribution": {"legacy_source": SOURCE, "legacy_table": table, "legacy_id": source_id,
                "details": {key: value for key, value in row.items() if key not in {"admin_notes", "email", "phone_number", "mobile", "contact_number"}}},
        })
        if created:
            preserve_date(lead, "created_at", row.get("created_at"))
            if row.get("admin_notes"):
                Activity.objects.create(lead=lead, actor=actor, kind="note", note=text(row["admin_notes"], 18000))
        return "Lead", str(lead.pk)
    if table == "auth.users":
        # Source identities are preserved without granting unreviewed dashboard access.
        username = "legacy_" + uuid.UUID(source_id).hex
        profile = row.get("raw_user_meta_data") or {}
        full_name = text(profile.get("full_name") or profile.get("name"), 300).split(" ", 1)
        user, created = User.objects.get_or_create(username=username, defaults={"email": str(row.get("email") or "")[:254],
            "first_name": full_name[0][:150], "last_name": full_name[1][:150] if len(full_name) > 1 else "", "is_active": False})
        if created:
            user.set_unusable_password()
            user.save(update_fields=["password"])
            preserve_date(user, "date_joined", row.get("created_at"))
        return "User", str(user.pk)
    if table == "public.blogs":
        page = existing_page("blog", source_id)
        if not page:
            title = text(row.get("title"), 300) or "Admission guide"
            path = f"/blog/{slugify(row.get('slug') or title)[:120]}/{uuid.UUID(source_id)}"
            body = str(row.get("full_content") or "")
            if "<" not in body:
                body = "".join(f"<p>{escape(p)}</p>" for p in body.splitlines() if p.strip())
            image = rewrite_value(str(row.get("image") or ""), mapping)
            from .faq_content import faqs_from_body
            from .management.commands.import_legacy_content import useful_faqs
            page = ContentPage.objects.create(path=path, kind="blog", title=text(row.get("meta_title") or title, 200), heading=title,
                description=text(row.get("meta_description") or row.get("short_description"), 400), body_html=clean_html(rewrite_value(body, mapping)),
                author=text(row.get("author"), 150), published=row.get("is_published") is True, indexable=row.get("is_published") is True,
                faqs=faqs_from_body(path, body, useful_faqs(title, "blog")),
                legacy_updated_at=parse_datetime(str(row.get("created_at") or "")),
                structured_data=[{"@type": "BlogPosting", "headline": title, "image": [image] if image else [],
                    "datePublished": row.get("created_at"), "author": {"@type": "Person", "name": text(row.get("author"), 150)}}])
        PageRedirect.objects.get_or_create(source=f"/blog/{source_id}", defaults={"page": page})
        return "ContentPage", page.path
    if table == "public.colleges":
        page = existing_page("college", source_id)
        if not page:
            raise ValidationError("A source college has no matching public URL; no records in this batch were imported.")
        return "ContentPage", page.path
    if table == "public.pg_listings":
        page = existing_page("pg", source_id)
        if page:
            return "ContentPage", page.path
    if table in {"public.college_reviews", "public.blog_comments"}:
        kind = "review" if table == "public.college_reviews" else "comment"
        parent = existing_page("college" if kind == "review" else "blog", row.get("college_id") or row.get("blog_id"))
        if parent:
            identifier = uuid.uuid5(uuid.NAMESPACE_URL, f"supabase:{SOURCE}:{table}:{source_id}")
            submission, _ = Submission.objects.get_or_create(pk=identifier, defaults={"kind": kind, "source_page": parent.path,
                "author_name": text(row.get("name") or row.get("user_name"), 160) or "Legacy contributor", "email": str(row.get("email") or "")[:254],
                "payload": {"message": text(row.get("comment") or row.get("review") or row.get("message"), 5000), "rating": row.get("rating")},
                "status": "approved" if row.get("is_approved") is True else "pending", "consent": row.get("consent") is True})
            preserve_date(submission, "created_at", row.get("created_at"))
            return "Submission", str(submission.pk)
    return "", ""


@transaction.atomic
def import_rows(table, rows, actor):
    snapshot = LegacySnapshot.objects.filter(pk=SOURCE).first()
    if not snapshot or snapshot.completed_at or table not in snapshot.expected_counts:
        raise ValidationError("Register the complete source inventory before importing table records.")
    if not isinstance(rows, list) or len(rows) > 50 or any(not isinstance(row, dict) or not row.get("id") for row in rows):
        raise ValidationError("Provide up to 50 source records with their original IDs.")
    mapping = media_map()
    created = preserved = 0
    for row in rows:
        source_id = str(row["id"])
        if len(source_id) > 300:
            raise ValidationError("Invalid source record ID.")
        checksum = digest(json_bytes(row))
        if snapshot.expected_records.get(table, {}).get(source_id) != checksum:
            raise ValidationError("A source record does not match the registered snapshot checksum.")
        record_id = digest(f"{SOURCE}:{table}:{source_id}".encode())
        previous = LegacyRecord.objects.filter(pk=record_id).first()
        if previous:
            if previous.checksum != checksum:
                raise ValidationError("A previously imported row differs. The existing copy was preserved.")
            preserved += 1
            continue
        target_model, target_id = import_working_record(table, row, mapping, actor)
        LegacyRecord.objects.create(id=record_id, source=SOURCE, table_name=table, source_id=source_id, payload=row, checksum=checksum,
            target_model=target_model, target_id=target_id)
        created += 1
    return {"created": created, "preserved": preserved}


@transaction.atomic
def rewrite_pages():
    mapping = media_map()
    updated = 0
    fields = ("body_html", "college_data", "structured_data", "source_urls", "faqs")
    for page in ContentPage.objects.iterator(chunk_size=50):
        changed = []
        for field in fields:
            original = getattr(page, field)
            converted = rewrite_value(original, mapping)
            if original != converted:
                setattr(page, field, converted)
                changed.append(field)
        if changed:
            # Migration URLs must not pretend the editorial content was recently reviewed.
            ContentPage.objects.filter(pk=page.pk).update(**{field: getattr(page, field) for field in changed})
            updated += 1
    LegacySnapshot.objects.filter(pk=SOURCE).update(rewritten_at=timezone.now())
    return updated
