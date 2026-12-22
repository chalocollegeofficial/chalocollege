import hashlib
import hmac
import json
import os
import secrets

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

from django.core.asgi import get_asgi_application

django_application = get_asgi_application()

from asgiref.sync import sync_to_async
from django.conf import settings
from django.db import connection
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import PlainTextResponse
from platform_core.integrations import enqueue
from platform_core.embedded_worker import integration_lifespan
from platform_core.models import ContentPage, ExamFeedState, WebhookEvent

application = FastAPI(title="Aao College integration gateway", lifespan=integration_lifespan, docs_url="/hooks/docs" if settings.DEBUG else None, redoc_url=None, openapi_url="/hooks/openapi.json" if settings.DEBUG else None)


async def read_limited_body(request):
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > 1024 * 1024:
            raise HTTPException(413, "Payload too large")
    return bytes(body)


def parse_payload(raw):
    try:
        data = json.loads(raw)
    except (ValueError, UnicodeDecodeError):
        raise HTTPException(400, "Invalid JSON")
    if not isinstance(data, dict):
        raise HTTPException(400, "Expected a JSON object")
    return data


@application.get("/health")
async def health():
    def check_database():
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        # A reachable but unmigrated PostgreSQL instance cannot serve this app.
        ContentPage.objects.exists()
        WebhookEvent.objects.exists()
        ExamFeedState.objects.exists()
    try:
        await sync_to_async(check_database, thread_sensitive=True)()
    except Exception:
        raise HTTPException(503, "Service unavailable")
    return {"status": "ok"}


@application.get("/hooks/meta", response_class=PlainTextResponse)
async def verify_meta(request: Request):
    token = os.getenv("META_VERIFY_TOKEN", "")
    if not token:
        raise HTTPException(503, "Integration is not configured")
    query = request.query_params
    if query.get("hub.mode") != "subscribe" or not secrets.compare_digest(query.get("hub.verify_token", ""), token):
        raise HTTPException(403, "Verification failed")
    return query.get("hub.challenge", "")[:500]


@application.post("/hooks/meta")
async def meta_webhook(request: Request):
    secret = os.getenv("META_APP_SECRET", "")
    if not secret:
        raise HTTPException(503, "Integration is not configured")
    raw = await read_limited_body(request)
    expected = "sha256=" + hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()
    if not secrets.compare_digest(request.headers.get("x-hub-signature-256", ""), expected):
        raise HTTPException(403, "Invalid webhook signature")
    data = parse_payload(raw)
    if data.get("object") != "page" or not isinstance(data.get("entry", []), list):
        raise HTTPException(400, "Expected a Page event")
    accepted = 0
    for entry in data.get("entry", []):
        if not isinstance(entry, dict):
            continue
        for change in entry.get("changes", []):
            if not isinstance(change, dict) or change.get("field") != "leadgen":
                continue
            value = change.get("value", {})
            if not isinstance(value, dict):
                raise HTTPException(400, "Invalid lead event")
            lead_id = str(value.get("leadgen_id", ""))
            if not lead_id.isdigit() or len(lead_id) > 100:
                raise HTTPException(400, "Missing or invalid lead ID")
            value = {key: value.get(key) for key in ("leadgen_id", "form_id", "ad_id", "created_time")}
            value["page_id"] = str(entry.get("id", ""))
            await sync_to_async(enqueue, thread_sensitive=True)("meta", lead_id, value)
            accepted += 1
    return {"received": True, "events": accepted}


@application.post("/hooks/google")
async def google_webhook(request: Request):
    key = os.getenv("GOOGLE_ADS_WEBHOOK_KEY", "")
    if not key:
        raise HTTPException(503, "Integration is not configured")
    data = parse_payload(await read_limited_body(request))
    supplied = data.pop("google_key", "")
    if not isinstance(supplied, str) or not secrets.compare_digest(supplied, key):
        raise HTTPException(403, "Invalid webhook key")
    lead_id = str(data.get("lead_id", ""))
    if not lead_id or len(lead_id) > 200 or not isinstance(data.get("user_column_data"), list):
        raise HTTPException(400, "Missing lead ID or lead fields")
    _, created = await sync_to_async(enqueue, thread_sensitive=True)("google", lead_id, data)
    return {"received": True, "created": created}


application.mount("/", django_application)
