# Platform architecture

The active application is a monorepo. The earlier Vite/React implementation was preserved in the sibling backup directory before migration.

```text
apps/
  web/              Next.js App Router + strict TypeScript; public site and four-role workspace
  mobile/           Capacitor Android application and native project
  desktop/          Sandboxed Electron Windows application
backend/
  config/           Django configuration and the FastAPI ASGI gateway
  platform_core/    Users, permissions, content, CRM, moderation, and integrations
  fixtures/         Existing public content used for the initial database import
scripts/            Development, setup, isolated browser tests, and Android tooling
tests/e2e/          Real Chromium workflow and responsive tests
infra/              Production container and HTTPS reverse-proxy configuration
docs/               Deployment, SEO, integrations, and native application instructions
```

## Request flow

Public Next.js pages fetch published content from the Python API and render it on the server. Their original URL paths are retained. Page metadata, canonical URLs, a sitemap, breadcrumbs, and visible FAQs are available in HTML. A content outage returns an error instead of inventing catalog records or silently republishing old drafts.

Browser mutations use a same-origin Next.js API proxy. Django owns session authentication, CSRF verification, role permissions, content publication, the CRM database, and the audit trail. The browser receives an HttpOnly session cookie; ad-provider credentials stay in the Python service environment.

FastAPI handles `/health`, `/hooks/meta`, and `/hooks/google` before mounting Django at `/`. Both frameworks use the same Django models and database. The integration worker runs as a separate process against the same persistent event queue.

Use PostgreSQL in production. SQLite is used only for local development and isolated tests. Do not run multiple integration workers against SQLite.

## Four roles

| Role | Initial access |
| --- | --- |
| Admin | Team accounts, role permissions, CRM, content, SEO, system status |
| Staff | Assigned leads, notes, manual enquiries, follow-ups |
| SEO | Content editing/publication, moderation, editorial/technical SEO reports |
| Developer | Team and role management including administrators, integration readiness, redacted events, retry controls and audit metadata |

Developers manage all five roles and can reset, deactivate, demote or delete administrator accounts. Administrators can manage accounts within their permissions, but cannot change, delete, reset, create or promote developer accounts, or modify the developer role. These restrictions apply even to an administrator with Django superuser status. User and role mutations in Django's data admin are disabled so they cannot bypass the team API. Administrators and developers always retain team and role management permissions; staff and SEO cannot acquire them through editable capabilities. Developers do not receive student contact data by default. Every API action checks permissions on the server and staff querysets remain restricted to assigned leads.

The team workspace includes explicit password reset and confirmed account deletion. Passwords are write-only, validated and hashed; resetting a password invalidates existing sessions. No account may delete itself or remove its own access. Account writes are serialized and the last active developer is protected. Deleting an account preserves leads, notes, follow-ups and audit records, leaving its assignments unassigned. Demoting a Django superuser removes its superuser and staff flags. No default owner password is shipped.

Website, Android and Windows clients use email and password at `/login`; usernames are internal identifiers and are not accepted by the workspace login API. Email matching ignores case and surrounding whitespace. New team accounts require an unambiguous email. The pre-existing `admin`, `developer`, `seo` and `staff` accounts with blank emails and matching roles accept `admin@aaocollege.com`, `developer@aaocollege.com`, `seo@aaocollege.com` and `staff@aaocollege.com`, respectively, with their existing passwords. These are login aliases, not provisioned email mailboxes. Aliases do not rewrite existing records on deployment or login, and are materialized in the email field when the account is next edited. Setting a different account email retires its legacy alias; duplicate or ambiguous emails fail closed.

## CRM behavior

Website forms, manual enquiries, Meta Lead Ads, and Google lead form assets share one lead model. Leads retain source and campaign identifiers, an assigned counselor, pipeline stage, conversation history, and follow-up dates. CSV exports require a separate permission and escape spreadsheet formula cells.

Webhook requests are authenticated before persistence. A unique provider/lead identifier deduplicates deliveries. Processing uses a durable queue with backoff, bounded retries, stale-lock recovery, and redacted error codes. Test Google leads are recorded as test events without entering the production CRM. Configure monitoring and alerting for failed events and queue age after deployment.

Property registrations, article comments, and college reviews enter a moderation queue. Property registrations also create a CRM enquiry. Approved property submissions become unpublished, non-indexable drafts until editorial verification and publication. Reviewer contact details are excluded from public feedback.

## Data migration boundaries

The fixture preserves 647 existing public pages and their original paths. Importing it is idempotent and does not overwrite editor changes. FAQ answers are derived from existing page content, with explicit answers for the website's forms and tools. Existing source dates are preserved; verification dates are not invented.

Private Supabase accounts, CRM records, storage documents, and private attachments are not included in the public fixture. A separate owner-authorized [snapshot migration](supabase-migration.md) preserves their source fields in PostgreSQL, maps enquiries and missing content into the application, and copies actual storage bytes into `StoredAsset`. Row counts, hashes, file lengths and visibility must reconcile before finalization. Source identities are imported inactive without granting dashboard permissions. Stored legacy public HTML is sanitized before use. Database and media backups must be retained independently of the source repository.

## Applications

The Android and Windows applications are online clients for the deployed website and CRM. They use the same users and permissions as the web application. They do not embed database passwords, provider tokens, or a separate copy of private student records. They require a reachable deployed platform; installing the binaries does not deploy the backend.
