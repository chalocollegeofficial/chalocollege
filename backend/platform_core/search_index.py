"""A lightweight, uncapped publication index for sitemaps and discovery files."""
import re
from urllib.parse import unquote

from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import ContentPage
from .public_url_rules import canonical_path_for

BATCH_SIZE = 1000
PRIVATE_ROOTS = ("/api", "/dashboard", "/login", "/data-admin", "/admin")


def canonical_public_path(path):
    # Reject URL aliases, query variants and paths browsers would normalize elsewhere.
    decoded = unquote(path)
    return (path.startswith("/") and not re.search(r"[?#\\\s\x00-\x1f\x7f]", decoded)
            and "//" not in decoded and not any(part in (".", "..") for part in decoded.split("/"))
            and not any(decoded == root or decoded.startswith(root + "/") for root in PRIVATE_ROOTS))


@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([])
def public_search_index(request):
    cursor = request.query_params.get("after", "")
    if len(cursor) > 600:
        return Response({"detail": "Invalid publication cursor."}, status=400)
    records = list(ContentPage.objects.filter(published=True, indexable=True, path__gt=cursor)
                   .order_by("path").values("path", "canonical_path", "kind", "title", "heading", "description",
                                            "legacy_updated_at", "updated_at", "discovery_data__managed_by")[:BATCH_SIZE + 1])
    has_more = len(records) > BATCH_SIZE
    batch = records[:BATCH_SIZE]
    pages = []
    for record in batch:
        path = canonical_path_for(record['path'], record['canonical_path'])
        if not canonical_public_path(path):
            continue
        # Legacy articles retain the source's edit date, rather than the bulk import date.
        modified = (record["legacy_updated_at"] if record["kind"] == "blog" else None) or record["updated_at"]
        if record["discovery_data__managed_by"] == "official-feed-v1":
            # Feed refreshes also update source-check times. They are not an editorial edit.
            modified = None
        pages.append({key: record[key] for key in ("kind", "title", "heading", "description")} | {
            'path': path,
            "last_modified": modified.isoformat() if modified else None,
        })
    response = Response({"pages": pages, "next_cursor": batch[-1]["path"] if has_more else None})
    response["Cache-Control"] = "no-store"
    return response
