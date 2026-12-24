# Aao College platform

College discovery, admission guidance, student accommodation, and an integrated admissions CRM.

**Web:** Next.js App Router + TypeScript + React. **Backend:** Django + Django REST Framework, with a FastAPI integration gateway. **Database:** PostgreSQL in production, SQLite for local development. **Applications:** Capacitor Android and Electron Windows.

## Run locally

Use Node 24 and Python 3.11 or later:

```bash
npm ci
npm run setup
npm run owner
npm run dev
```

`setup` creates an ignored local `.env`, installs the Python environment, migrates the database, creates platform roles and pipeline stages, and imports the existing public content. `owner` lets you choose the initial administrator's username and password. No default owner password is shipped.

- Website: [localhost:3000](http://localhost:3000)
- Team sign-in: [localhost:3000/login](http://localhost:3000/login)
- API health: [127.0.0.1:8000/health](http://127.0.0.1:8000/health)

## Find the right files

| Folder | Contents |
| --- | --- |
| `apps/web/src/app/` | Public routes, dashboards, metadata, sitemap, API proxy |
| `apps/web/src/components/public/` | Website, enquiries, property/review/comment forms |
| `apps/web/src/components/workspace/` | Admin, CRM, SEO, and developer interfaces |
| `apps/web/src/lib/` | Typed API clients, shared types, server content access |
| `apps/web/src/styles/` | Responsive design system and page styling |
| `apps/mobile/` | Android native project, host configuration, APK build |
| `apps/desktop/` | Sandboxed Windows application and installer |
| `backend/platform_core/` | Users, roles, CRM, publishing, moderation, webhooks |
| `backend/platform_core/migrations/` | Versioned database schema changes |
| `backend/fixtures/` | Initial public content import; no private CRM/user exports |
| `scripts/` | Setup, development, isolated tests, build helpers |
| `tests/e2e/` | Chromium workflow, permissions, SSR, and responsive checks |
| `infra/` | Container images and HTTPS reverse proxy |
| `docs/` | Architecture, deployment, ads integration, SEO, native builds |

## Team workspace

The five roles are **Admin, Staff, SEO, Digital Marketing, and Developer**. The backend enforces access for every request; navigation visibility is not the authorization boundary. SEO manages articles and the shared backlink ledger. Digital Marketing manages other listings and website content. Developers supervise content and sponsored placements; administrators retain content supervision without control over developer accounts.

- CRM: website/manual/Meta/Google lead sources, assignment, pipeline stages, notes, follow-ups, search, filters, and permission-controlled CSV exports.
- Admin: create/deactivate eligible team accounts and configure roles below the developer boundary.
- SEO: write and publish blogs/articles, maintain their metadata and source checks, and track backlink work across Medium, Pinterest and other platforms.
- Digital Marketing: create, update and trash college/course/exam/location/scholarship records and website pages; review community submissions.
- Developer: supervise both content workspaces, manage sponsored placements, inspect integration status, review audit metadata and retry failed deliveries.

PG registrations create a CRM enquiry and a moderated property submission. Approved property submissions become drafts for verification. Public college reviews and article comments require moderation before publication.

## Existing public pages and SEO

The initial content import preserves **647 public URLs** and **163 legacy redirects**. Public pages render HTML on the server, including their metadata and FAQs. A database-driven sitemap, canonical URLs, actual 404 responses, and crawlable internal links are included. CMS URL changes retain a permanent redirect to the new path.

Imported content retains its existing facts and source dates. The SEO dashboard flags missing sources and editorial verification; these fields are not invented. FAQs use existing page content and can be edited individually. Google retired FAQ rich results in May 2026, so the application displays useful FAQs without claiming the retired rich-result feature. See [SEO implementation](docs/seo.md).

Private legacy accounts, leads, storage objects, and documents use the separate owner-authorized [Supabase snapshot migration](docs/supabase-migration.md). It preserves source rows, maps enquiries into the CRM, copies actual files into PostgreSQL, and verifies counts and checksums before locking the import. The initial public fixture alone is not a complete backup of Supabase.

## Ads connection

Direct Meta Lead Ads and Google Ads lead-form webhooks feed the same CRM through a durable, deduplicated event queue. The integration worker starts with `npm run dev`; run it as a supervised separate process in production.

Live synchronization requires your organization's business/ad accounts, Meta app/Page permissions and approval where required, provider credentials, and a deployed HTTPS API. These are not connected by a local build. Follow [setup from scratch](docs/ads-integrations.md). All credentials remain server-side.

## Android and Windows

```bash
npm run build:windows
npm run build:android
```

Windows produces an installer and portable EXE under `artifacts/windows/`. Android produces `artifacts/android/aao-college-debug.apk` when JDK 21 and the Android SDK are configured. See [native application instructions](docs/native-apps.md).

Both apps use the deployed website and the same CRM accounts. The APK is a debug build; Windows builds are unsigned. Public releases require the organization's signing configuration. The binaries do not deploy the backend or migrate a live domain.

## Checks

```bash
npm run lint
npm run typecheck
npm run test:backend
node scripts/python.mjs backend/manage.py audit_public_content
npm run build
npx playwright install chromium
npm run test:e2e
```

Browser tests run against their own SQLite database and test accounts, not your local CRM database. Responsive checks cover 320, 768, 1024, and 1440 px. The content audit verifies metadata, visible FAQs, redirect targets, and template-aware internal reachability.

See [architecture](docs/architecture.md), [deployment and cutover](docs/deployment.md), and [ads onboarding](docs/ads-integrations.md). Docker deployment and real provider connections must be verified on the target infrastructure before replacing the current live website.

Automatic deployment from the default production `main` branch is defined in GitHub Actions. Complete and verify the one-time [restricted VPS deployment setup](docs/github-vps-autodeploy.md) before treating the pipeline as active. The deployment preserves the separate Zennext site and its verification configuration.
