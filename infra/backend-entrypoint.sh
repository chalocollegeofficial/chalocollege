#!/bin/sh
set -eu
if [ "${1:-}" != "worker" ]; then
  python manage.py migrate --noinput
  python manage.py collectstatic --noinput
  python manage.py bootstrap_platform
  python manage.py import_legacy_content --fixture fixtures/public-content.json
  python manage.py import_college_profiles --fixture fixtures/college-profiles.json
  python manage.py restore_migrated_media
  python manage.py import_national_directory --fixture fixtures/national-directory.json --aliases fixtures/directory-aliases.json --official-updates fixtures/directory-official-fees.json --corrections fixtures/directory-location-corrections.json
  python manage.py sync_discovery_content
  python manage.py sync_search_landings
  python manage.py sync_public_routes
  exec "$@"
fi
exec python manage.py process_webhooks
