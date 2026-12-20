import hashlib
import hmac
import json
from unittest.mock import patch

from django.test import TransactionTestCase
from django.db import ProgrammingError
from fastapi.testclient import TestClient

from config.asgi import application
from platform_core.integrations import process_next_event
from platform_core.models import Lead, Stage, WebhookEvent


class WebhookTests(TransactionTestCase):
    def setUp(self):
        Stage.objects.create(name="New enquiry")
        self.environment = patch.dict("os.environ", {"GOOGLE_ADS_WEBHOOK_KEY": "test-google-webhook-key", "META_APP_SECRET": "test-meta-app-secret", "META_VERIFY_TOKEN": "test-verify-token", "META_GRAPH_VERSION": "v27.0", "META_PAGE_TOKENS": '{"1234":"test-page-token"}'})
        self.environment.start()
        self.addCleanup(self.environment.stop)
        self.client = TestClient(application)

    def google_payload(self, **updates):
        return {"lead_id": "google-unique-123", "google_key": "test-google-webhook-key", "campaign_id": 12345, "form_id": 10001,
                "user_column_data": [{"column_id": "FULL_NAME", "string_value": "Webhook test student"}, {"column_id": "PHONE_NUMBER", "string_value": "+919000000003"}], **updates}

    def test_health_accepts_a_migrated_database(self):
        self.assertEqual(self.client.get("/health").status_code, 200)

    def test_health_rejects_a_database_without_application_tables(self):
        with patch("config.asgi.ContentPage.objects.exists", side_effect=ProgrammingError("missing application table")):
            response = self.client.get("/health")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"detail": "Service unavailable"})

    def test_google_invalid_key_does_not_queue(self):
        self.assertEqual(self.client.post("/hooks/google", json=self.google_payload(google_key="invalid")).status_code, 403)
        self.assertEqual(WebhookEvent.objects.count(), 0)

    def test_google_delivery_is_durable_deduplicated_and_secret_is_removed(self):
        for _ in range(2):
            self.assertEqual(self.client.post("/hooks/google", json=self.google_payload()).status_code, 200)
        self.assertEqual(WebhookEvent.objects.count(), 1)
        self.assertNotIn("google_key", WebhookEvent.objects.first().payload)
        self.assertTrue(process_next_event())
        self.assertEqual(Lead.objects.count(), 1)
        lead = Lead.objects.first()
        self.assertEqual((lead.source, lead.name, lead.campaign_id), ("google", "Webhook test student", "12345"))

    def test_google_test_lead_does_not_enter_production_crm(self):
        self.client.post("/hooks/google", json=self.google_payload(is_test=True))
        process_next_event()
        self.assertEqual(Lead.objects.count(), 0)
        self.assertEqual(WebhookEvent.objects.first().status, "test_received")

    def test_meta_challenge_and_signature(self):
        response = self.client.get("/hooks/meta", params={"hub.mode": "subscribe", "hub.verify_token": "test-verify-token", "hub.challenge": "123456"})
        self.assertEqual(response.text, "123456")
        raw = json.dumps({"object": "page", "entry": [{"id": "1234", "changes": [{"field": "leadgen", "value": {"leadgen_id": "5678", "form_id": "99"}}]}]}).encode()
        self.assertEqual(self.client.post("/hooks/meta", content=raw).status_code, 403)
        signature = "sha256=" + hmac.new(b"test-meta-app-secret", raw, hashlib.sha256).hexdigest()
        response = self.client.post("/hooks/meta", content=raw, headers={"x-hub-signature-256": signature})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(WebhookEvent.objects.first().external_id, "5678")
        with patch("platform_core.integrations.fetch_meta_lead", return_value={"id": "5678", "form_id": "99", "field_data": [{"name": "full_name", "values": ["Meta test student"]}]}):
            process_next_event()
        self.assertEqual(Lead.objects.get().source, "meta")

    def test_missing_configuration_fails_closed(self):
        with patch.dict("os.environ", {"GOOGLE_ADS_WEBHOOK_KEY": ""}):
            self.assertEqual(self.client.post("/hooks/google", json=self.google_payload()).status_code, 503)

    def test_malformed_json_has_safe_error(self):
        self.assertEqual(self.client.post("/hooks/google", content=b"not-json").status_code, 400)
