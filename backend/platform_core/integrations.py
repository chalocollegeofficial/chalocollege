"""Durable, idempotent lead ingestion. Tokens are never stored in event payloads."""
import hashlib
import hmac
import json
import os
from datetime import timedelta

import httpx
from django.db import connection, transaction
from django.db.models import Q
from django.utils import timezone

from .models import Lead, Stage, WebhookEvent


class IntegrationError(Exception):
    def __init__(self, code, retryable=False):
        self.code, self.retryable = code, retryable
        super().__init__(code)


def page_tokens():
    try:
        value = json.loads(os.getenv("META_PAGE_TOKENS", "{}"))
        return value if isinstance(value, dict) else {}
    except (ValueError, TypeError):
        return {}


def integration_readiness():
    return {
        "meta": {"configured": all(os.getenv(key) for key in ("META_APP_SECRET", "META_VERIFY_TOKEN", "META_GRAPH_VERSION")) and bool(page_tokens()),
                 "webhook": "/hooks/meta", "requires": ["Meta business and developer app", "Page leadgen subscription", "leads_retrieval permission", "Approved Page access"]},
        "google": {"configured": bool(os.getenv("GOOGLE_ADS_WEBHOOK_KEY")), "webhook": "/hooks/google",
                   "requires": ["Google Ads account", "Lead form asset", "Webhook URL and shared key"]},
    }


@transaction.atomic
def enqueue(provider, external_id, payload):
    event, created = WebhookEvent.objects.get_or_create(provider=provider, external_id=external_id, defaults={"payload": payload})
    return event.pk, created


def flatten_fields(fields, google=False):
    output = {}
    for field in fields:
        if not isinstance(field, dict):
            continue
        key = str(field.get("column_id" if google else "name", "")).upper()
        value = field.get("string_value") if google else field.get("values", [])
        if isinstance(value, list):
            value = ", ".join(str(item) for item in value)
        output[key] = str(value or "")
    return output


def lead_values(provider, data, event):
    fields = flatten_fields(data.get("user_column_data" if provider == "google" else "field_data", []), provider == "google")
    name = fields.get("FULL_NAME") or " ".join(filter(None, [fields.get("FIRST_NAME"), fields.get("LAST_NAME")]))
    if not name:
        name = "New ad enquiry"
    return {
        "name": name[:160], "email": (fields.get("EMAIL") or fields.get("EMAIL_ADDRESS") or "")[:254],
        "message": "\n".join(f"{key.replace('_', ' ').title()}: {value}" for key, value in fields.items() if key not in {"FULL_NAME", "FIRST_NAME", "LAST_NAME", "EMAIL", "EMAIL_ADDRESS", "PHONE_NUMBER", "PHONE", "CITY"})[:5000],
        "phone": (fields.get("PHONE_NUMBER") or fields.get("PHONE") or "")[:32],
        "city": (fields.get("CITY") or "")[:120], "interest": (fields.get("COURSE") or fields.get("INTEREST") or "")[:300],
        "campaign_id": str(data.get("campaign_id", ""))[:100], "form_id": str(data.get("form_id", ""))[:100],
        "ad_id": str(data.get("ad_id", data.get("creative_id", "")))[:100], "consent": True,
        "attribution": {"gclid": str(data.get("gcl_id", ""))[:300], "provider_form_submission": True},
        "stage": Stage.objects.first(),
    }


def fetch_meta_lead(payload):
    page_id = str(payload.get("page_id", ""))
    token = page_tokens().get(page_id)
    version = os.getenv("META_GRAPH_VERSION", "")
    lead_id = str(payload.get("leadgen_id", ""))
    if not token or not version or not lead_id.isdigit():
        raise IntegrationError("meta_configuration_missing")
    proof = hmac.new(os.getenv("META_APP_SECRET", "").encode(), token.encode(), hashlib.sha256).hexdigest()
    try:
        response = httpx.get(f"https://graph.facebook.com/{version}/{lead_id}",
            headers={"Authorization": f"Bearer {token}"},
            params={"fields": "id,created_time,field_data,form_id,ad_id,campaign_id", "appsecret_proof": proof}, timeout=20)
    except httpx.RequestError as error:
        raise IntegrationError("meta_network_error", True) from error
    if response.status_code != 200:
        raise IntegrationError(f"meta_http_{response.status_code}", response.status_code == 429 or response.status_code >= 500)
    try:
        data = response.json()
    except ValueError as error:
        raise IntegrationError("meta_invalid_response", True) from error
    if str(data.get("id")) != lead_id:
        raise IntegrationError("meta_lead_id_mismatch")
    return data


def claim_event():
    now = timezone.now()
    with transaction.atomic():
        WebhookEvent.objects.filter(status="processing", locked_at__lt=now-timedelta(minutes=15)).update(status="pending", locked_at=None)
        query = WebhookEvent.objects.filter(status="pending").filter(Q(next_attempt_at=None) | Q(next_attempt_at__lte=now)).order_by("created_at")
        event = query.select_for_update(skip_locked=connection.features.has_select_for_update_skip_locked).first()
        if event:
            event.status, event.locked_at, event.attempts = "processing", now, event.attempts+1
            event.save(update_fields=["status", "locked_at", "attempts"])
        return event


def process_next_event():
    event = claim_event()
    if not event:
        return False
    try:
        if event.provider == "google" and event.payload.get("is_test") is True:
            event.status = "test_received"
        else:
            data = fetch_meta_lead(event.payload) if event.provider == "meta" else event.payload
            values = lead_values(event.provider, data, event)
            with transaction.atomic():
                Lead.objects.get_or_create(source=event.provider, external_id=event.external_id, defaults=values)
                event.status = "processed"
                event.processed_at = timezone.now()
                event.error_code = ""
                event.save(update_fields=["status", "processed_at", "error_code"])
            return True
        event.processed_at = timezone.now()
        event.save(update_fields=["status", "processed_at"])
    except Exception as error:
        code = error.code if isinstance(error, IntegrationError) else "processing_error"
        retryable = error.retryable if isinstance(error, IntegrationError) else True
        event.status = "pending" if retryable and event.attempts < 5 else "failed"
        event.error_code = code
        event.next_attempt_at = timezone.now() + timedelta(seconds=min(3600, 30 * 2 ** event.attempts))
        event.save(update_fields=["status", "error_code", "next_attempt_at"])
    return True
