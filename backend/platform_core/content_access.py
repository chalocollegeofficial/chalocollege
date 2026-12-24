"""Hard content boundaries, independent of editable capability lists."""
from rest_framework.exceptions import PermissionDenied, ValidationError

from .models import ContentPage
from .team_access import role_slug


def college_dependents(page):
    from django.db.models import Q
    child_kinds = ["course", "course-list", "college-location"]
    return (Q(kind="college-location", discovery_data__parent_id=page.pk)
            | Q(kind__in=child_kinds, path__startswith=page.path.rstrip("/") + "/")
            | Q(kind__in=child_kinds, canonical_path__startswith=(page.canonical_path or page.path).rstrip("/") + "/"))


def content_scope(user, params=None, *, include_trash=False):
    params = params or {}
    role = role_slug(user)
    workspace = params.get("workspace", "")
    if workspace not in {"", "seo", "marketing"}:
        raise ValidationError({"workspace": "Choose seo or marketing."})
    if (role == "seo" and workspace == "marketing") or (role == "digital_marketing" and workspace == "seo"):
        raise PermissionDenied("This workspace is outside your assigned role.")
    query = ContentPage.objects.all()
    if role not in {"admin", "developer", "digital_marketing"} or workspace == "seo":
        query = query.filter(kind="blog")
    elif role == "digital_marketing" or workspace == "marketing":
        query = query.exclude(kind="blog")
    if not include_trash:
        query = query.filter(deleted_at__isnull=params.get("trash") != "true")
    return query


def require_content_kind(user, kind):
    role = role_slug(user)
    if role == "digital_marketing" and kind == "blog":
        raise PermissionDenied("Blogs and articles belong to the editorial workspace.")
    if role not in {"admin", "developer", "digital_marketing"} and kind != "blog":
        raise PermissionDenied("Your editorial role can only manage blogs and articles.")
