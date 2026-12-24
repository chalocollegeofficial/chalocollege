"""Editable exam/scholarship facts without exposing feed ownership or routing fields."""
from rest_framework import serializers

PROFILE_FIELDS = {
    "exam": ("name", "code", "category", "authority", "official_url", "overview", "eligibility", "pattern"),
    "scholarship": ("name", "provider", "category", "audience", "description", "official_url", "guidelines_url", "amount", "deadline"),
}


def edited_profile(kind, existing, submitted):
    if kind not in PROFILE_FIELDS or not isinstance(submitted, dict):
        raise serializers.ValidationError("Only exam and scholarship facts are editable here.")
    allowed = set(PROFILE_FIELDS[kind])
    if set(submitted) - allowed:
        raise serializers.ValidationError("Feed, routing and verification fields are managed by the platform.")
    fields = {}
    for key, value in submitted.items():
        if key == "deadline":
            fields[key] = serializers.DateField(allow_null=True).run_validation(value or None)
            fields[key] = fields[key].isoformat() if fields[key] else None
        else:
            fields[key] = serializers.CharField(max_length=4000 if key in {"overview", "eligibility", "pattern", "description"} else 1000, allow_blank=True, trim_whitespace=True).run_validation(value)
            if key.endswith("_url") and value:
                from .marketing import safe_url
                safe_url(value)
    data = {**existing, **fields}
    for key in ("official_url", "name"):
        if not data.get(key):
            raise serializers.ValidationError({key: "This fact is required for the profile."})
    data.setdefault("managed_by", "cms-editorial")
    data["type"] = kind
    if kind == "exam":
        from django.utils.text import slugify
        for key, fallback in {"family": slugify(data['name']), "year": None, "notices": [], "code": "EXAM", "category": "Entrance examination", "authority": "", "overview": "", "eligibility": "", "pattern": ""}.items():
            data.setdefault(key, fallback)
    else:
        for key in PROFILE_FIELDS[kind]:
            data.setdefault(key, None if key == "deadline" else "")
    if existing.get("managed_by") == "official-feed-v1":
        data["editorial_overrides"] = sorted(set(existing.get("editorial_overrides", [])) | set(fields))
    return data
