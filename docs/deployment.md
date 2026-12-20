# Deployment and cutover

## Current target: Render Free

The root `render.yaml` defines only three **free** resources in Singapore: the Next.js website, the Django/FastAPI API, and PostgreSQL. There is no paid background worker or persistent application disk. Use the `render-free` branch containing the migrated application, not the original repository's older main branch.

The free API runs one Uvicorn process with `RUN_EMBEDDED_WORKER=true`. Its FastAPI lifespan starts a queue consumer and cancels it on shutdown. Queue processing uses separate database connections, retains persisted deduplication/retries, and leaves provider payloads out of logs. Normal Docker deployments still use the standalone worker unless this flag is explicitly enabled.

`EXAM_FEED_SYNC_ENABLED=true` starts a separate task that automatically synchronizes official exam notices every 15 minutes into PostgreSQL. The public strip uses this cache and visible tabs refresh every five minutes. Sync resumes automatically when a sleeping free API wakes. See [exam updates](exam-updates.md) for sources, expiry and failure handling.

Free instances can sleep. Queued work and retries resume when the API wakes, including when an ad webhook reaches it; this is best-effort processing rather than an always-on worker. The provider must retry cold-start timeouts. Render Free Postgres expires after **30 days** and has no managed backups. Export/migrate important data before expiration. Do not treat this free evaluation setup as permanent production hosting.

1. Connect GitHub in Render and grant access to the private deployment repository. Create a Blueprint from its `render-free` branch and check that all three resources show the Free plan before applying it.
2. The API gets its generated Django secret and PostgreSQL connection from Render. The website references the API's public HTTPS origin through `RENDER_EXTERNAL_URL`, so a laptop's localhost URL is never used in deployment.
3. Wait for the API's `/health` and the website's `/` readiness checks to pass. Then add the exact generated website origin to the API's `CSRF_TRUSTED_ORIGINS`, alongside the intended custom domain, and redeploy the API before testing sign-in or submissions.
4. The free Blueprint provisions the first owner as `admin` with a strong password generated in Render's protected `BOOTSTRAP_ADMIN_PASSWORD` variable. The account owner retrieves it directly in Render and can then change it through the team dashboard. No password is stored in source or printed to logs. Existing passwords are preserved on later deployments.
5. Verify the homepage, college profiles, metadata, redirects, image loading, enquiry-to-CRM flow, assigned-lead permissions and publishing on the live Render URLs.
6. While the Render address is the live site, `SITE_URL=https://aaocollege-web.onrender.com` keeps canonical URLs, social metadata and sitemaps on that origin. Add `aaocollege.com` to the Render web service only after verification, update its existing DNS records using Render's displayed targets, and verify HTTPS and redirects. Change `SITE_URL` to `https://aaocollege.com` at that successful cutover and redirect the Render hostname to it. The previous Netlify deployment stays available until cutover succeeds.

The fixture contains public content only. Old private Supabase users, enquiries and files still require an authorized export and reconciliation. Meta/Google business accounts and credentials must be connected separately before live ad leads can sync.

Blueprint reference: [Render](https://render.com/docs/blueprint-spec). Free hosting constraints: [Render Free](https://render.com/docs/free).

The custom Docker start command explicitly invokes `/app/backend-entrypoint.sh` before Uvicorn, ensuring migrations, roles, owner provisioning and content import run even when the host overrides the image entrypoint. The `/health` readiness probe checks application tables as well as the PostgreSQL connection.

## Alternative: Netlify with a managed Python backend

`aaocollege.com` currently serves the previous site through Netlify. The root `netlify.toml` now selects the Next.js build, its monorepo output, and the Next.js adapter. Set the Netlify package directory to `apps/web` and keep the base directory at the repository root. This is a server-rendered deployment, so uploading the old `dist` folder will not deploy this application.

The proposed managed backend is a Railway project with three services. Connect the hosting accounts before provisioning. Check the workspace's actual plan and limits before creating resources; account access does not approve a paid upgrade.

| Service | Build/source | Runtime settings |
| --- | --- | --- |
| PostgreSQL | Managed PostgreSQL service with persistent volume | Keep database credentials in Railway service variables; enable backups supported by the selected plan. |
| API | Repository root; `RAILWAY_DOCKERFILE_PATH=infra/backend.Dockerfile` | Keep the image's default start command, set `PORT=8000`, expose target port `8000`, and use `/health` as the readiness path. |
| Lead worker | Same backend image/source | Override the start command with `/app/backend-entrypoint.sh worker`. It runs after the API has completed migrations. No public domain or HTTP health check is needed. |

Both Python services require `DJANGO_DEBUG=false`, the same strong `DJANGO_SECRET_KEY`, and the PostgreSQL `DATABASE_URL`. Set `DJANGO_ALLOWED_HOSTS` to the actual API hostname and `CSRF_TRUSTED_ORIGINS` to `https://aaocollege.com,https://www.aaocollege.com`. Generate secrets directly in the host's protected variables. Configure optional integration credentials there when those accounts are ready.

First deploy and verify the database and API, then start the worker. The API entrypoint applies migrations, collects static files, creates the four roles, and imports the published content without overwriting existing pages. Create the first owner privately with `python manage.py createsuperuser`, or protected bootstrap variables as documented in `.env.example`; never commit a password.

Set Netlify's `API_INTERNAL_URL` to the backend's verified public **HTTPS origin**, and `SITE_URL=https://aaocollege.com`, for both build and function runtime. A Railway-provided hostname is sufficient; a custom API subdomain is optional. Never point the production website to a laptop's localhost URL. Keep private database and Django settings on Railway.

Prepare a Netlify draft deployment after the backend passes `/health` and the public pages endpoint. Verify the redesigned homepage, college pages, images, redirects, metadata, sign-in and enquiries against the deployed backend. Add a draft hostname to Django trusted origins only if testing form submissions there, and remove it afterwards. Publish that verified deployment to the existing Netlify site and check the custom domain again. Keep the prior deployment available for rollback.

Use authenticated local source uploads or an authorized deployment repository. Verify that the selected source includes the Next.js/Python migration and redesigned homepage before triggering a remote build.

## Self-hosted Docker alternative

Docker Compose configuration is provided for PostgreSQL, the Python API, integration worker, Next.js, and Caddy HTTPS. Docker is not installed in the current workspace, so the container deployment must be verified on the target server before cutover.

1. Provision a server with Docker Compose and persistent storage. Point the website and API hostnames to it. Keep the current production site and database backed up until the new system is verified.
2. Copy `.env.example` to the server's protected `.env`. Generate a unique `DJANGO_SECRET_KEY`, set a strong URL-safe `POSTGRES_PASSWORD`, and set `SITE_HOST`, `API_HOST`, and `SITE_URL` for the real domains. Use a secret manager in a managed deployment.
3. Keep `DJANGO_DEBUG=false` in production. The API refuses production startup without PostgreSQL and a strong configured secret. Compose supplies the production database URL and trusted origins internally.
4. Run `docker compose up -d --build`. The API migrates its database, collects admin static files, creates the four roles/stages, and imports public content only when a path does not already exist.
5. Create the first owner with `docker compose exec backend python manage.py createsuperuser`. No default password is shipped. Create staff, SEO, developer, and administrator accounts from the Team dashboard.
6. Verify website pages, sign-in, enquiries, assignments, follow-ups, publishing, moderation, role isolation, and database backups on the target host.
7. Import and reconcile any authorized private legacy data separately. The committed fixture contains public pages only; it is not a backup of Supabase users, leads, uploaded documents, or permissions.
8. Configure Meta/Google lead forms using [ads-integrations.md](ads-integrations.md). Confirm provider verification, a real consented lead, deduplication, and worker retry behavior. Monitor failed events and queue age.
9. Check live canonical URLs, HTTPS, redirects, response statuses, sitemap coverage, and Search Console. Preserve important legacy redirects and monitor logs for missing old URLs before final traffic cutover.
10. Build/sign the native clients with the deployed URL. Installing the desktop or Android app does not deploy the website/backend.

Only Caddy exposes public ports. Database and Python service ports remain on the container network. Public proxy access logging is not enabled by default, to avoid recording webhook verification-token query strings or personal payloads. Add operational monitoring without recording request bodies or credentials.

Take automated PostgreSQL backups, test restoration, establish a student-data retention/deletion policy, and monitor the API and worker. Keep environment files, private exports, signing keys, and credentials outside source control. Database schema changes are in `backend/platform_core/migrations/`.
