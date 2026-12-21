# IndexNow notifications

`scripts/submit_indexnow.py` notifies participating IndexNow search engines of public URL changes. Google Search Console submission and URL Inspection are separate. Notification acceptance is not proof of crawling, indexing, ranking, or visibility in an AI answer.

The VPS keeps a verification key in the root-only `/srv/aaocollege/shared/indexnow.json`. A dedicated exact-match location in AaoCollege's own Nginx virtual host serves the ownership proof at a random root-level `.txt` path. The proof is intentionally publicly retrievable by the search engines. Its value and location are not committed to source control. Existing Google verification files and tags remain in place.

The script runs through `aaocollege-indexnow.service` and an hourly `aaocollege-indexnow.timer`. It reads the published/indexable API using cursor pagination, compares page fingerprints with a private local snapshot and submits additions, meaningful changes and removals in batches of at most 10,000 URLs. For automatically managed exam, scholarship and stream pages, it checks public content while excluding source-check/expiry timestamps from the fingerprint. An unchanged page is not repeatedly submitted. Drafts, private routes, downloads and query variants are excluded.

The snapshot advances only after an HTTP 200 or 202 acknowledgment. A 202 receipt means ownership verification may still be pending. Failed publication fetches or failed notifications preserve the previous snapshot for retry. A job lock prevents overlapping runs. The job does not modify PostgreSQL, roles, leads, page publication flags or application containers. Its writable filesystem scope is limited to its own state directory.

Run tests with `python -m unittest discover -s scripts/tests -v`. On the VPS, use `sudo systemctl status aaocollege-indexnow.timer` to inspect scheduling and `sudo journalctl -u aaocollege-indexnow.service` to inspect notification receipts. A dry run is available with `--dry-run`; it performs no external notification or state write. Do not print the private verification configuration in logs or chat.

References: [IndexNow protocol](https://www.indexnow.org/documentation), [participating endpoints and FAQ](https://www.indexnow.org/faq), [Google recrawl and sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl).

## Verification on 21 December 2026

The live ownership proof was verified and the IndexNow global endpoint acknowledged all **2,254 published/indexable URLs with HTTP 200**. The hourly timer is enabled. Six tests cover public/private URL boundaries, cursor pagination, meaningful exam-feed changes versus source-check refreshes, first submission, repeat no-op behavior, removals, protocol batch limits and failure-safe state preservation. The application release and PostgreSQL containers were unchanged. The Nginx change was limited to the new ownership-proof location in AaoCollege's own virtual host; Zennext preservation checks passed.

A separate public audit confirmed the homepage returns HTTP 200 with index/follow directives and the intended canonical URL. HTTP/www variants redirect to the canonical HTTPS site, root and www DNS point to the VPS, no stale IPv6 answer was present, and the configured GTM script returned HTTP 200. These observations do not establish why Google has or has not indexed a URL. Search Console submission and the homepage's URL Inspection report remain pending because the connected Chrome/browser-control service was unavailable. Google Tag Manager handles tags; it is not an indexing submission service. llms.txt is an optional discovery document, not a universal AI indexing registration.
