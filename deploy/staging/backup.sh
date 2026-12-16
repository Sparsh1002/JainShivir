#!/bin/sh
set -eu
umask 077

root=$(CDPATH= cd "$(dirname "$0")/../.." && pwd)
directory=${1:?"Usage: sh deploy/staging/backup.sh BACKUP_DIRECTORY"}
mkdir -p "$directory"
archive=$(mktemp "$directory/shivir-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")
trap 'rm -f "$archive"' EXIT
trap 'exit 1' HUP INT TERM

docker compose --env-file "${SHIVIR_STAGING_ENV_FILE:-$root/.env.staging}" -f "$root/compose.staging.yaml" exec -T db sh -c '
    PGPASSWORD="$SHIVIR_APP_DB_PASSWORD" exec pg_dump \
        -h 127.0.0.1 -U shivir_app -d shivir --format=custom
' > "$archive"
test -s "$archive"
trap - EXIT
printf '%s\n' "$archive"
