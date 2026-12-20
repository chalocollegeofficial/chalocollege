# Supabase to PostgreSQL migration

The migration copies the original application tables, source identities, storage metadata, and **actual file bytes**. `StoredAsset.data` is PostgreSQL `bytea`; files survive a Render restart without a disk or Supabase Storage. Public pages use same-origin `/media/<id>` URLs. Source `secure-documents` files require the platform owner even when the old bucket was public. Other team roles cannot browse the raw archive or verification documents.

`LegacyRecord` retains every source field losslessly in owner-only JSON records, including tables that have no equivalent public widget. The importer also maps enquiries into the working CRM, restores missing blog pages, preserves college URLs and course data, and retains legacy identities as inactive users without dashboard permissions. Existing target accounts, passwords, editorial changes, assignments and follow-ups are preserved. Source authentication hashes remain in the protected archive; provider sessions and confirmation links are not accepted as Django credentials. An owner must review a legacy user's role and issue new credentials before enabling their account.

## Source export

Use a single read-only SQL statement in the authenticated Supabase SQL Editor. Export one `aaocollege_migration_snapshot` JSON column to CSV, including:

- `project`: the source project reference; `exported_at`: the transaction timestamp.
- `table_inventory`: every `public` base table from `information_schema.tables`.
- `tables`: all rows of every inventoried public table plus `auth.users`, `auth.identities`, `storage.buckets`, and `storage.objects`.

The SQL uses `coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb)` for each table. No source rows, permissions, schemas, keys or buckets are changed. Source system internals such as provider sessions, queue state, extension catalogs and Supabase's own schema migrations are not application records and do not become live Django state.

Keep the export, files, manifest, reports and credentials in ignored local storage; **never commit private fixtures**. The migration script accepts either the downloaded CSV or its decoded JSON:

```powershell
.venv/Scripts/python.exe scripts/migrate_supabase_snapshot.py prepare --snapshot .local/supabase-migration/source-snapshot.json
```

Preparation copies every inventoried storage object and retained public fixture image, checks source byte lengths, and hashes the actual bytes. It stops if any file fails. The local manifest records every original table-row checksum and every file checksum, length and visibility.

## Destination import and verification

Set `MIGRATION_ADMIN_USERNAME` and `MIGRATION_ADMIN_PASSWORD` privately in the ignored `.env.migration` file. The script authenticates through the existing owner API and CSRF flow; no database password, public import token, direct SQL execution, or additional cloud permission is needed.

```powershell
.venv/Scripts/python.exe scripts/migrate_supabase_snapshot.py upload --snapshot .local/supabase-migration/source-snapshot.json
```

The owner-only importer registers an immutable snapshot, accepts only manifest-matching rows and file bytes, and can resume after an interrupted upload. It rejects changed originals instead of overwriting them. Every file is bounded to 24 MiB and its MIME type comes from its bytes. Active content is served as a download with `nosniff` and a sandbox policy. No migration error prints student records, source identity data, passwords or private filenames.

On a VPS, `manage.py import_supabase_snapshot --snapshot <private-json> --manifest <private-manifest> --files <private-files> --owner admin` performs the same manifest-bound import directly inside the dedicated backend container. It does not require a public import route or a database password on the operator's laptop.

For a host move before binary media has been imported, an authenticated owner can POST `{"action":"export-platform"}` to the migration endpoint. The private attachment preserves the current Django users' password hashes, roles, CMS edits, CRM records, follow-ups and supporting application records using Django's fixture format and natural foreign keys. It excludes browser sessions and server secrets, requires CSRF verification, and records an audit event. Load this trusted fixture only into the new isolated deployment, before importing the older Supabase snapshot. Once file bytes exist, use the native PostgreSQL backup instead of an HTTP fixture export.

Finalization verifies every table count and file checksum, rewrites only matched media references, checks for remaining Supabase Storage references in public content, and locks migration writes. URL replacement does not change editorial review dates. An owner can inspect counts and checksums at `GET /api/v1/system/migration/`; source payloads are available only in the owner-only Django archive, not that API. `verification.json` records reconciliation results without private payloads. Retain the independent source snapshot and file copy after cutover.

Render Free PostgreSQL has a fixed capacity and expiry. Check space before importing file bytes; keep an external backup and move the database to durable hosting before its free evaluation period ends. Do not delete the original project until all application behavior and the independent backup are verified.
