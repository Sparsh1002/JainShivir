#!/bin/sh
set -eu

root=$(CDPATH= cd "$(dirname "$0")/../.." && pwd)
archive=${1:?"Usage: sh deploy/staging/restore-rehearsal.sh BACKUP_FILE"}
test -s "$archive"
restore_db="shivir_restore_$(date -u +%Y%m%d%H%M%S)"

db_exec() {
    docker compose --env-file "${SHIVIR_STAGING_ENV_FILE:-$root/.env.staging}" -f "$root/compose.staging.yaml" exec -T db "$@"
}

# createdb refuses an existing target. This script never drops a database.
db_exec sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" exec createdb -h 127.0.0.1 -U postgres --owner=shivir_app "$1"' sh "$restore_db"
db_exec sh -c '
    PGPASSWORD="$SHIVIR_APP_DB_PASSWORD" exec pg_restore \
        -h 127.0.0.1 -U shivir_app -d "$1" --no-owner --no-acl --single-transaction --exit-on-error
' sh "$restore_db" < "$archive"
db_exec sh -c '
    PGPASSWORD="$SHIVIR_APP_DB_PASSWORD" exec psql -X -v ON_ERROR_STOP=1 \
        -h 127.0.0.1 -U shivir_app -d "$1" -c "SELECT count(*) AS applied_migrations FROM public.schema_migrations"
' sh "$restore_db"
printf 'Restored into %s; the running database was not changed.\n' "$restore_db"
