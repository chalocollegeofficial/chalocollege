"""Publish bounded, source-linked exam guides without replacing editorial content."""
from datetime import datetime, timedelta
from functools import lru_cache
from html import escape
import json
from pathlib import Path
import re

from django.db import transaction
from django.utils import timezone

from .models import ContentPage, ExamFeedState

MANAGER = "official-feed-v1"


@lru_cache(maxsize=1)
def catalog():
    return json.loads((Path(__file__).parent / "data/discovery.json").read_text(encoding="utf-8"))


def exam_family(notice):
    value = str(notice.get("exam", "")) + " " + str(notice.get("headline", ""))
    for pattern, family in ((r"JEE.{0,5}Advanced", "jee-advanced"), (r"JEE", "jee-main"),
                            (r"NEET", "neet-ug"), (r"CUET.{0,5}PG", "cuet-pg"),
                            (r"CUET", "cuet-ug"), (r"GATE", "gate"), (r"CMAT", "cmat"),
                            (r"CSIR", "csir-net"), (r"UGC.{0,5}NET", "ugc-net")):
        if re.search(pattern, value, re.I):
            return family
    return None


def notice_year(notice, now=None):
    now = now or timezone.now()
    match = re.search(r"\b(20\d{2})\b", str(notice.get("exam", "")))
    if not match:
        match = re.search(r"\b(20\d{2})\b", str(notice.get("headline", "")))
    value = int(match.group(1)) if match else None
    return value if value and now.year - 1 <= value <= now.year + 1 else None


def notice_path(notice):
    family = exam_family(notice)
    year = notice_year(notice)
    return f"/exams/{family}{'-'+str(year) if year else ''}" if family else None


def _save_page(path, defaults, data):
    page, created = ContentPage.objects.get_or_create(path=path, defaults={**defaults, "discovery_data": {**data, "managed_by": MANAGER}, "published": True, "indexable": True})
    if not created:
        if page.deleted_at:
            return None
        if page.discovery_data.get("managed_by") != MANAGER:
            return None  # A pre-existing editorial page owns this URL.
        value = {**data, "managed_by": MANAGER}
        overrides = page.discovery_data.get("editorial_overrides", [])
        if overrides:
            from .discovery_editor import PROFILE_FIELDS
            allowed = PROFILE_FIELDS.get(page.kind, ())
            value.update({key: page.discovery_data[key] for key in overrides if key in allowed and key in page.discovery_data})
            value["editorial_overrides"] = [key for key in overrides if key in allowed]
        if page.discovery_data != value:
            page.discovery_data = value
            page.save(update_fields=["discovery_data", "updated_at"])
        # Preserve all SEO edits, publication decisions and human-review dates.
    return page


def _faqs(name, url):
    return [
        {"question": f"Where should I verify {name} dates?", "answer": "Use the official examination portal and the latest dated information bulletin or notice. A publication date shown in our updates is the date of a notice, not automatically the date of the examination."},
        {"question": "Does an old eligibility rule apply to the next examination cycle?", "answer": "Do not assume so. Check the qualifying examination, subjects, marks, age, attempt and category rules for your own cycle. Admission requirements can also differ from examination eligibility."},
        {"question": "How are the updates on this page maintained?", "answer": "Aao College periodically checks supported official sources. Matched notices are grouped under the relevant exam and year. If a source is unavailable, the last successful notices remain available with their source dates. Automated synchronization is not a human editorial review."},
        {"question": "Can Aao College complete my official application?", "answer": "You can request guidance on planning your application. Complete and verify the official application on the examination authority's portal, and keep passwords and one-time codes private. An enquiry does not reserve a seat or guarantee admission."},
    ]


@transaction.atomic
def sync_discovery_pages():
    from .exam_feeds import official_url
    now = timezone.now()
    grouped = {}
    for state in ExamFeedState.objects.all():
        for raw in state.notices:
            if not isinstance(raw, dict) or not raw.get("headline"):
                continue
            family = exam_family(raw)
            if not family or not official_url(raw.get("href", ""), "https://nta.gov.in/"):
                continue
            try:
                recent = datetime.fromisoformat(raw["expiresAt"]) > now
                event_upcoming = any(datetime.fromisoformat(event["date"]).date() >= now.date() for event in raw.get("events", []))
            except (KeyError, ValueError, TypeError):
                continue
            if not recent and not event_upcoming:
                continue
            notice = {key: raw[key] for key in ("id", "exam", "headline", "detail", "href", "source", "publishedAt", "documentDate", "checkedAt", "expiresAt", "events") if key in raw}
            grouped.setdefault((family, None), {})[raw["id"]] = notice
            year = notice_year(raw, now)
            if year:
                grouped.setdefault((family, year), {})[raw["id"]] = notice
    hubs = [("/exams", "Entrance exams", "Compare entrance exams, read official notices and plan the next step in your application."),
            ("/exams/updates", "Latest exam updates", "Dated notices from supported official examination sources, with links to the issuing authority."),
            ("/streams", "Explore by stream", "Find course guides and colleges across subjects using the Aao College directory."),
            ("/scholarships", "Scholarships & financial support", "Explore official scholarship schemes, check eligibility and verify application dates with the issuing authority.")]
    for path, title, description in hubs:
        faqs = [{"question":"Where should I verify dates and eligibility?", "answer":"Use the linked official examination or scholarship portal and the current cycle's information bulletin. Requirements and deadlines can change; the issuing authority makes the final decision."},
                {"question":"How are updates and counts maintained?", "answer":"Supported examination sources are checked periodically, usually every 15 minutes. Course-guide counts come from published records in our directory and can overlap between streams. A source-check date is not an examination date or a human review date."}]
        _save_page(path, {"kind": "guide", "heading": title, "title": f"{title} | Aao College", "description": description, "body_html": f"<p>{escape(description)}</p>", "faqs":faqs}, {"type": "hub"})
    for config in catalog()["exams"]:
        family = config["slug"]
        years = {None, *(year for slug, year in grouped if slug == family)}
        for year in sorted(years, key=lambda value: value or 0):
            path = f"/exams/{family}{'-'+str(year) if year else ''}"
            notices = sorted(grouped.get((family, year), {}).values(), key=lambda row: row.get("publishedAt") or row.get("documentDate") or "", reverse=True)[:30]
            existing = ContentPage.objects.filter(path=path).values_list("discovery_data", flat=True).first() or {}
            archive = {item["id"]: item for item in existing.get("notices", []) if isinstance(item, dict) and item.get("id")}
            archive.update({item["id"]: item for item in notices})
            notices = sorted(archive.values(), key=lambda row: row.get("publishedAt") or row.get("documentDate") or "", reverse=True)[:30]
            data = {**config, "type": "exam", "family": family, "year": year, "notices": notices}
            title = config["name"] + (f" {year}" if year else "")
            body = f'<p>{escape(config["overview"])}</p>'
            _save_page(path, {"kind": "exam", "title": f"{title}: Updates & Admission Guide | Aao College", "heading": title, "description": f"{title} official notices, important date checks, eligibility, paper pattern and application guidance.", "body_html": body, "source_urls": [config["official_url"]], "faqs": _faqs(title, config["official_url"])}, data)
    scholarship_state = ExamFeedState.objects.filter(key="nsp-scholarships").first()
    scholarship_updates = {row["slug"]: row for row in scholarship_state.notices if isinstance(row, dict) and row.get("slug")} if scholarship_state else {}
    for original in catalog()["scholarships"]:
        item = dict(original)
        if update := scholarship_updates.get(item["slug"]):
            item["deadline"] = update["deadline"]
            item["last_checked_at"] = scholarship_state.synced_at.isoformat() if scholarship_state.synced_at else None
        _save_page(f'/scholarships/{item["slug"]}', {"kind": "scholarship", "title": f'{item["name"]} | Aao College', "heading": item["name"], "description": item["description"], "body_html": f'<p>{escape(item["description"])}</p>', "source_urls": [item["official_url"], item["guidelines_url"]], "faqs": [
            {"question": "Where can I check the current deadline?", "answer": "Check the scheme listing and current announcements on the official scholarship portal. Fresh applications, renewals and institute verification can have different closing dates."},
            {"question": "Does meeting a basic condition guarantee an award?", "answer": "No. The issuing department decides eligibility, verification, selection and award amounts under the applicable scheme rules. Aao College does not award or guarantee these scholarships."},
            {"question": "Which documents should I prepare?", "answer": "Read the current scheme checklist for academic, admission, identity, category, income and bank-related evidence, as applicable. Submit sensitive documents only through the authorised official process."}]}, {**item, "type": "scholarship"})
    courses = list(ContentPage.objects.filter(kind="course", published=True, indexable=True).values("path", "heading"))
    for stream in catalog()["streams"]:
        matches = [course["path"] for course in courses if re.search(stream["pattern"], course["heading"], re.I)]
        if not matches:
            continue
        faqs = [{"question":f'What is included in {stream["name"]} course guides?', "answer":"These links group published course guides from the Aao College directory by subject. A guide count is not a count of institutions, seats or distinct accredited programmes, and one course may appear in more than one stream."},
                {"question":"How should I compare programmes?", "answer":"Compare the programme's subjects, eligibility, duration, complete fees and institution recognition using current official information. Contact the institution to confirm anything missing before applying or paying."}]
        _save_page('/streams/'+stream['slug'], {"kind": "stream", "heading": stream["name"], "title": f'{stream["name"]} Course Guides | Aao College', "description": f'Explore {stream["name"].lower()} course guides from the Aao College directory.', "body_html": "<p>Compare course descriptions, confirm eligibility and fees with the institution, and shortlist programmes that fit your interests.</p>", "faqs":faqs}, {**stream, "type": "stream", "course_paths": matches})


def discovery_summary():
    rows = ContentPage.objects.filter(published=True, kind__in=["exam", "scholarship", "stream"])
    result = {"exams": [], "streams": [], "scholarships": []}
    for page in rows.only("path", "heading", "description", "kind", "discovery_data"):
        data = page.discovery_data
        if data.get("managed_by") not in (MANAGER, "cms-editorial") or data.get("type") != page.kind:
            continue
        base = {"path": page.path, "heading": page.heading, "description": page.description}
        if page.kind == "exam":
            result["exams"].append({**base, "family": data["family"], "year": data.get("year"), "code": data["code"], "category": data["category"], "official_url": data["official_url"]})
        elif page.kind == "stream":
            result["streams"].append({**base, "code": data["code"], "count": len(data["course_paths"])})
        else:
            result["scholarships"].append({**base, **{key: data[key] for key in ("provider", "category", "audience", "amount", "deadline", "official_url")}, "last_checked_at":data.get("last_checked_at")})
    return result
