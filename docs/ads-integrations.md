# Meta and Google lead integration

The integrations are implemented and tested locally with provider-shaped events. They become live only after your business accounts, provider access, HTTPS host, and credentials are configured. No advertising account, campaign, or billing profile is created by this repository.

## Meta Lead Ads: setup from scratch

1. Set up the organization's Meta business portfolio, Facebook Page, and ad account under the organization's ownership. Use the organization's own administrator accounts and billing settings.
2. Create the appropriate business app in Meta for Developers and configure its business ownership. Complete the provider's current verification and app-review requirements for your use case.
3. Obtain approved lead retrieval and Page permissions. Access to a Page alone does not necessarily grant access to its leads; check Leads Access Manager as well.
4. Set the server environment values `META_APP_SECRET`, a private random `META_VERIFY_TOKEN`, `META_GRAPH_VERSION`, and `META_PAGE_TOKENS`. The latter is a JSON object mapping each Page ID to its Page access token. Use the currently supported Graph API version shown by your Meta app; do not copy an old version from a tutorial.
5. Configure the Page webhook callback as `https://YOUR_API_HOST/hooks/meta`. Supply the verification token privately in Meta. Subscribe to the `leadgen` field and install/subscribe the app on the actual Facebook Page.
6. Start the integration worker. Send a test using Meta's lead testing tools and confirm the event reaches `processed` in the Developer dashboard and a lead appears in the CRM.
7. Confirm the original lead ID, form ID, campaign ID, contact fields, and duplicate-delivery behavior before using production traffic. Rotate expiring/revoked Page tokens and monitor delivery failures.

Incoming notifications are verified using the raw request body's HMAC signature. The worker retrieves lead fields from Meta using the configured Page token. The token is not exposed to Next.js or the browser. Failed deliveries remain inspectable and retryable without exposing the lead's personal fields to the Developer role.

Provider references: [Lead webhooks](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/webhooks-for-leadgen), [retrieving leads](https://developers.facebook.com/docs/marketing-api/guides/lead-ads/retrieving).

## Google Ads lead form assets: setup from scratch

1. Create or gain administrator access to the organization's Google Ads account. Complete the account's business, billing, and lead-form eligibility requirements in Google Ads.
2. Create the campaign and lead form asset in Google Ads. Configure the business's required privacy-policy information and verify its current eligibility with the provider.
3. Generate a private shared key and set it as `GOOGLE_ADS_WEBHOOK_KEY` on the Python service. Configure the exact same key in the lead form asset's webhook settings.
4. Set the webhook URL to `https://YOUR_API_HOST/hooks/google` and use Google Ads' test function.
5. Start the worker. A provider test event should show `test_received`; it intentionally does not become a production student lead.
6. Verify a real consented submission appears with `source=google` and the original campaign/form identifiers. Re-delivery of the same `lead_id` must not create another record.

This direct lead-form webhook does not require a Google Ads API developer token or OAuth connection. Campaign management, spend reports, and Google Ads account creation are separate provider capabilities and are not implied by connecting this webhook.

Provider references: [webhook overview](https://developers.google.com/google-ads/webhook/docs/overview), [payload and delivery requirements](https://developers.google.com/google-ads/webhook/docs/implementation).

## Operations

Run `python backend/manage.py process_webhooks` continuously as a supervised worker. Use `--once` to drain currently ready events for an operational check. Backend and worker must share the same PostgreSQL database and secrets. Keep webhook request bodies and verification-token query parameters out of proxy access logs. Retry a failed event from the Developer dashboard after fixing the configuration.

Place credentials in a server secret store or an ignored local `.env`. Never use `NEXT_PUBLIC_` for provider credentials, database credentials, SMTP passwords, or Search Console access tokens. Public frontend bundles and native binaries must contain no such credentials.
