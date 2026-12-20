# AaoCollege on an existing Hostinger VPS

Use `compose.vps.yaml`, **not** the standalone `compose.yaml` proxy. The standalone proxy binds 80/443 and could conflict with the existing website. The VPS configuration uses the dedicated `aaocollege` Compose project, internal PostgreSQL network, dedicated database credentials and named volumes, and loopback-only web/API ports (3200/8200 by default). It does not expose PostgreSQL's port or reuse another site's database.

## Inventory and staging

1. Obtain authorized SSH access without resetting existing passwords, SSH configuration, firewall rules or the operating system. Verify the SSH host key; do not bypass a changed host-key warning.
2. Run `python3 scripts/vps_preflight.py` read-only. Save the report privately. Identify the existing site's domains, processes, data locations, database and reverse proxy. Record its current HTTP status and, where possible, a content fingerprint. Check resource headroom, both proposed ports and the `aaocollege` project name. Stop on collisions; do not stop another service to free a port.
3. Keep application releases under `/srv/aaocollege/releases/<commit>`, private imports under `/srv/aaocollege/import`, and backups under `/srv/aaocollege/backups`. Use a separate deployment directory; never unpack a release over another application.
4. Copy `infra/vps.env.example` privately to the release's `.env.production`, mode 600. Generate independent URL-safe `POSTGRES_PASSWORD` and `DJANGO_SECRET_KEY`. Set the reviewed domains and ports. Preserve the intended four dashboard users explicitly; no private credentials belong in Git or image layers.
5. Review `docker compose --env-file .env.production -f compose.vps.yaml -p aaocollege config --quiet` without printing the expanded environment. Build only this project's backend and web images. Use low build concurrency and monitor memory/CPU so existing requests remain responsive.
6. Start only `database`, `backend`, `worker` and `web` from this file/project. Check container health and both loopback endpoints before adding any public route. A failed new deployment must not trigger a host reboot or a restart of another site's services.

## Data and media

Back up the current application's CMS, users, CRM records and follow-ups before importing. Preserve source IDs and assignments when restoring the current platform data; do not replace current edits with older fixtures. Import the separately authorized Supabase snapshot and all stored bytes using [supabase-migration.md](supabase-migration.md). Reconcile all expected table rows and media checksums before rewriting URLs and finalizing.

The legacy migration can also run through Django management code inside the dedicated backend container, keeping credentials and migration traffic off public endpoints. Private exports and identity documents must never be copied into the web root, image build context, a Git commit, a public bucket or another site's directories. Keep private files mode 600 and private directories mode 700.

## Routing, TLS and verification

Inspect the actual existing reverse proxy. If it is Nginx, the provided `infra/nginx-aaocollege.conf.example` is a **new** virtual host template; substitute reviewed hostnames/ports. Preserve the existing default server, site configurations, TLS certificates and upstreams. Back up affected configuration before adding a new file. Run `nginx -t`, then use a graceful reload only after validation. If another proxy manages the host, integrate with its existing routing model instead of installing a competing listener on 80/443.

Only point the AaoCollege domains at the VPS after local and HTTPS validation. Do not edit the existing unrelated website's DNS or virtual hosts. Issue certificates for the AaoCollege hostnames only. Verify homepage, all college/blog routes, image loading, native clients' origin, four role logins, enquiries, assigned lead permissions, automatic exam updates, canonical URLs and the sitemap. Confirm the existing website's HTTP behavior remains unchanged after each routing change.

Run `scripts/vps_backup.sh` for the dedicated PostgreSQL database, including binary media and source archive rows. Test the dump's catalog and restore into an isolated test database before treating backups as reliable. Keep independent off-server copies; never use a shared `docker system prune`, volume cleanup or a broad `docker compose down` as part of this deployment.

Record the deployed commit, domains, chosen ports, image tags, volume names, data verification report, backup location and rollback procedure. A rollback changes only AaoCollege's release/routing; it must not overwrite the database, another application, or its volumes. Remove temporary deployment access after handover.
