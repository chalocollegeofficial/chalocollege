"""Normalize public college records without inventing missing facts."""
import json
import re
from urllib.parse import urlsplit

from bs4 import BeautifulSoup
from rest_framework import serializers

MEDIA_HOST = "vavkmgwwhhykktqrmwdm.supabase.co"
EMPTY_VALUES = {"", "na", "n/a", "n.a.", "none", "null", "empty", "-", "not available", "contact college"}


def text(value, limit=12000):
    if value is None or isinstance(value, (dict, list, bool)):
        return ""
    soup = BeautifulSoup(str(value), "html.parser")
    for node in soup.select("script,style,iframe"):
        node.decompose()
    result = re.sub(r"\s+", " ", soup.get_text(" ", strip=True)).strip()
    return "" if result.casefold() in EMPTY_VALUES else result[:limit]


def public_url(value, image=False):
    value = str(value or "").strip()
    if re.fullmatch(r"/media/[a-f0-9]{64}", value):
        return value
    if image and value.startswith("/images/") and ".." not in value.split("/") and not any(c in value for c in "?#\\"):
        return value
    try:
        parsed = urlsplit(value)
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
            return ""
        if image:
            stored = parsed.hostname == MEDIA_HOST and parsed.path.startswith("/storage/v1/object/public/images/")
            reference_path = parsed.path.startswith(("/admin-panel/images/", "/admin-panel/colleges/")) or re.fullmatch(r"/colleges/[a-z0-9-]+/banner\.(?:jpg|jpeg|png|webp|avif)", parsed.path, re.I)
            reference = parsed.hostname == "web-collegechalo.s3.ap-south-1.amazonaws.com" and reference_path and re.search(r"\.(?:jpg|jpeg|png|webp|avif)$", parsed.path, re.I)
            if not (stored or reference) or parsed.query:
                return ""
        return value[:2000]
    except ValueError:
        return ""


def items(value, limit=200):
    if not isinstance(value, list):
        return []
    return list(dict.fromkeys(item for raw in value[:limit] if (item := text(raw, 1000))))


def normalize_college_data(data):
    if not isinstance(data, dict):
        raise serializers.ValidationError("College information must be an object.")
    if not data:
        return {}
    raw_images = data.get("images", [])
    if isinstance(raw_images, str):
        try:
            raw_images = json.loads(raw_images)
        except ValueError:
            raise serializers.ValidationError("College photos must be a list of image URLs.")
    if not isinstance(raw_images, list) or len(raw_images) > 30:
        raise serializers.ValidationError("Provide up to 30 college photo URLs.")
    images = []
    for raw in raw_images:
        url = public_url(raw, image=True)
        if not url:
            raise serializers.ValidationError("Use a public college image from the configured image storage or /images/.")
        if url not in images:
            images.append(url)

    courses = data.get("courses") or []
    if not isinstance(courses, list) or len(courses) > 200:
        raise serializers.ValidationError("Provide a list of up to 200 course groups.")
    normalized_courses = []
    for raw in courses:
        if not isinstance(raw, dict) or not text(raw.get("name"), 300):
            continue
        level = text(raw.get("level"), 80)
        name = text(raw["name"], 300)
        level_note = text(raw.get("level_note"), 300)
        # A contradictory label is withheld, rather than silently changing a qualification.
        if level.upper() == "UG" and re.search(r"\b(master|mba|mca|pgdm|post\s*graduate|m\.\s*tech|m\.\s*sc)\b", name, re.I):
            level = ""
            level_note = "The course level in this listing needs confirmation with the institution."
        specialties = raw.get("subcategories") or []
        if not isinstance(specialties, list) or len(specialties) > 300:
            raise serializers.ValidationError("Course specializations must be a list of up to 300 entries.")
        course = {key: text(raw.get(key), 6000) for key in ("description", "eligibility", "admission_process", "intake")}
        course.update({
            "name": name, "level": level, "level_note": level_note,
            "subcategories": [{"name": text(s.get("name"), 500), "fee": text(s.get("fee"), 500), "duration": text(s.get("duration"), 300)} for s in specialties if isinstance(s, dict) and text(s.get("name"), 500)],
            "entrance_exams": items(raw.get("entrance_exams")),
            "curriculum": items(raw.get("curriculum")),
            "career_opportunities": items(raw.get("career_opportunities")),
            "official_url": public_url(raw.get("official_url")),
            "brochure_url": public_url(raw.get("brochure_url")),
        })
        course_path = str(raw.get("path") or "")
        if re.fullmatch(r"/colleges/[a-z0-9-]+/courses/[a-z0-9-]+", course_path):
            course["path"] = course_path
        normalized_courses.append(course)

    # Older CSV exports split facility names at commas inside parentheses.
    facilities, pending = [], ""
    for item in items(data.get("facilities")):
        pending = f"{pending}, {item}" if pending else item
        if pending.count("(") <= pending.count(")"):
            facilities.append(pending)
            pending = ""
    if pending:
        facilities.append(pending)
    result = {key: text(data.get(key), 18000 if key == "overview" else 1000) for key in ("legacy_id", "city", "state", "college_type", "affiliation", "fee_range", "overview", "summary")}
    result.update({"images": images, "facilities": facilities, "courses": normalized_courses,
                   "website_url": public_url(data.get("website_url")), "brochure_url": public_url(data.get("brochure_url"))})
    if data.get("directory"):
        from .national_directory import normalize_reference
        result["directory"] = normalize_reference(data["directory"])
    if data.get("organization_type") in ("CollegeOrUniversity", "EducationalOrganization"):
        result["organization_type"] = data["organization_type"]
    if data.get("institution_notice"):
        result["institution_notice"] = text(data["institution_notice"], 2000)
    if isinstance(data.get("photo_sources"), list):
        from .college_photos import source_url
        result["photo_sources"] = [{"image_url": public_url(row.get("image_url"), image=True), "source_url": source_url(row.get("source_url")), "source_page": source_url(row.get("source_page")), "label": text(row.get("label"), 150), "checked_at": text(row.get("checked_at"), 60)} for row in data["photo_sources"][:30] if isinstance(row, dict) and public_url(row.get("image_url"), image=True)]
    # Unsourced rankings and placement salary figures are deliberately not published.
    return result
