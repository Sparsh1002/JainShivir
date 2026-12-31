# Jinalya staging

Run the pilot build on one Linux host with Docker Engine and Compose v2 or newer. The public entry point is Caddy on 80/443. It serves the static frontend and forwards `/api/*` to Fastify on the same HTTPS origin (Docker DNS for `api` is re-resolved so `--scale api=N` works without restarting Caddy). PostgreSQL, Redis, and Fastify have no published ports. Redis holds shared rate limits and short caches only (`maxmemory-policy noeviction` so limit keys are never silently dropped); sessions, OTP, and quiz scores stay in PostgreSQL. The API uses a non-superuser database owner, and Compose waits for migrations to complete before starting the API. To run two API processes: `docker compose --env-file .env.staging -f compose.staging.yaml up -d --scale api=2 --wait` after setting a shared `COMPANION_HISTORY_SECRET` and sizing `PG_POOL_MAX` so replicas × pool + live LISTEN clients stay under Postgres `max_connections`.

## Prepare the host

1. Point a staging DNS name to the host and allow inbound 80/443. This configuration assumes Caddy is the first proxy facing the internet. If you already have a CDN or another proxy, check the forwarded client address before relying on IP-based OTP limits.
2. Copy `deploy/staging/.env.example` to `.env.staging` at the repo root. Restrict its file permissions (`chmod 600 .env.staging`). Fill in the hostname, two distinct database passwords, a stable base64url-encoded random 32-byte `SHIVIR_AUTH_KEY`, and the approved SMTP relay and sender. Set all three Twilio entries only if SMS is available for staging.
3. Use a fresh staging volume. `init-app-role.sql` runs only on its first start and creates `shivir_app`. Do not reuse the development volume or run the demo seed in staging. Demo OTP is disabled in this stack.

## Build, migrate, and start

Run from the repo root:

```sh
docker compose --env-file .env.staging -f compose.staging.yaml config --quiet
docker compose --env-file .env.staging -f compose.staging.yaml build web api
docker compose --env-file .env.staging -f compose.staging.yaml up -d --wait
docker compose --env-file .env.staging -f compose.staging.yaml ps -a
```

`migrate` should show `Exited (0)`. Check `https://YOUR_STAGING_HOST/` (Hindi), `/en/`, `/api/health`, and `/api/ready`. Readiness should return `{"status":"ready"}`. Use `docker compose --env-file .env.staging -f compose.staging.yaml logs --tail=100 proxy api migrate` for startup failures. Each service rotates local logs.

For an update, take a backup, build the new images, and run migrations explicitly with `docker compose --env-file .env.staging -f compose.staging.yaml run --rm migrate` before `up -d --wait`. Keep the old image available until the checks pass. An incompatible schema change needs a planned rollback or restore; restarting the old image does not undo a migration.

## Create the first pilot workspace

On a new database, create a Shivir with the database role used by the app:

```sh
docker compose --env-file .env.staging -f compose.staging.yaml exec -T db sh -c '
    PGPASSWORD="$SHIVIR_APP_DB_PASSWORD" exec psql -X -v ON_ERROR_STOP=1 \
        -h 127.0.0.1 -U shivir_app -d shivir
' <<'SQL'
INSERT INTO public.shivirs (slug, name)
VALUES ('pilot-shivir', 'Pilot Shivir')
ON CONFLICT (slug) DO NOTHING;
SQL
```

Provision an organizer using the [account-provisioning instructions](../README.md#configure-otp-on-staging). Run the operator command in the API container with `docker compose exec -e SHIVIR_ORGANIZER_EMAIL -e SHIVIR_ORGANIZER_NAME -e SHIVIR_ORGANIZER_SHIVIR api npm run db:organizer:provision`, using the same `--env-file` and `-f` options as above. Verify real delivery with a controlled inbox before inviting anyone. Then complete the [phone walkthrough](PILOT_CHECKS.md#phone-checks-before-the-pilot).

## Back up and rehearse a restore

```sh
sh deploy/staging/backup.sh "$HOME/shivir-backups"
sh deploy/staging/restore-rehearsal.sh /path/to/the/printed/backup-file
```

Schedule the backup for the pilot's recovery window and keep an encrypted copy off the host in an approved backup location. An archive can contain private family records. The restore script creates a timestamped `shivir_restore_*` database and checks migrations there; it does not overwrite or drop the running database. Inspect restored data against your expected record counts. Until a restore succeeds, don't treat a backup as verified.
