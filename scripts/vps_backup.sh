#!/bin/sh
# Back up only this Compose project's PostgreSQL database. No other database,
# container, service or backup directory is changed.
set -eu
umask 077
APP_ROOT=${AAOCOLLEGE_ROOT:-/srv/aaocollege/current}
BACKUP_DIR=${AAOCOLLEGE_BACKUPS:-/srv/aaocollege/backups}
[ -f "$APP_ROOT/compose.vps.yaml" ] || { echo "AaoCollege deployment not found" >&2; exit 1; }
[ -f "$APP_ROOT/.env.production" ] || { echo "AaoCollege environment not found" >&2; exit 1; }
mkdir -p "$BACKUP_DIR"
BACKUP_FILE="$BACKUP_DIR/aaocollege-$(date -u +%Y%m%dT%H%M%SZ).dump"
cd "$APP_ROOT"
docker compose --env-file .env.production -f compose.vps.yaml -p aaocollege exec -T database \
  pg_dump -U aaocollege -d aaocollege --format=custom > "$BACKUP_FILE"
[ -s "$BACKUP_FILE" ] || { echo "Backup is empty" >&2; exit 1; }
echo "AaoCollege PostgreSQL backup saved."
