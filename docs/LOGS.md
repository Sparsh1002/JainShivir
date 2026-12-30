# Records and logs

The app keeps three kinds of records in PostgreSQL. Staff see part of the first one under **Staff → Activity log**. The records of the last two are never shown in the app. The dashboard only says whether something failed today, and shows a super admin the daily usage totals.

| Kind | Tables | What is in it | Kept |
| --- | --- | --- | --- |
| Audit | `public.audit_events` | Who changed something, signed in or out, exported a list, opened a child's record, or got a role | 365 days |
| Usage | `logs.usage_events`, `logs.usage_daily` | A fixed list of events, such as "a quiz was started" (`backend/src/logs/events.ts`) | 90 days in detail, 730 days as daily counts |
| Technical | `logs.technical_records` | Server errors, slow answers (over 2 s), refused requests, wrong codes, failed AI, voice, and background work, and faults in the browser | 30 days |

**Never stored:** sign-in codes, tokens, cookies, keys, chat text, voice, notice text, search words, photos, request bodies, phone numbers, email addresses, and full internet addresses. A shortened address (`/24`, or `/48` for IPv6) is kept only with refused requests and wrong codes. `backend/src/logs/scrub.ts` cleans error messages, and `npm run db:integration:verify` searches every table for planted secrets.

**Children:** usage is stored with an account only when its birth date says 18 or older, it has no linked child, and it is not a parent in any Shivir. For everyone else, also when the age is unknown, only the daily count goes up. Audit and server records keep the account, because they protect the children's data.

**When an account is deleted**, its usage rows are deleted too. Audit and technical records stay until their time is over, without the account.

## Look at the records

Run these in `backend/` with the same database settings as the API. The command only reads.

```sh
npm run logs -- --errors --since 1d      # faults, grouped, most frequent first
npm run logs -- --request REQUEST_ID     # everything about one request, from the phone to the database
npm run logs -- --account EMAIL          # one person: an account id, an email, or a phone number
npm run logs -- --slow                   # also: --refused, --sign-ins, --audit, --usage
npm run logs -- --check                  # ends with code 1 on 20 wrong codes or 10 server errors in 15 minutes
```

`--limit 50` and `--json` work with all of them. On staging, put `docker compose --env-file .env.staging -f compose.staging.yaml exec api` in front.

Every answer of the API has an `X-Request-Id` header. The same id is in the server's own log, in the technical record, and in the audit entry. Set `APP_VERSION`, for example to the short Git commit, so a record shows which release it came from.

Run `--check` every 5 minutes from the host's scheduler and send yourself a message when it fails. Nothing sends alerts yet.

## Ready queries

```sql
-- How many people with an account opened each page this week. Parents and children are only in usage_daily.
SELECT props->>'page' AS page, count(*) AS times, count(DISTINCT account_id) AS people
FROM logs.usage_events WHERE event = 'page_opened' AND at > now() - interval '7 days' GROUP BY 1 ORDER BY 2 DESC;

-- Quizzes started and finished, day by day.
SELECT day, event, sum(count) AS times
FROM logs.usage_daily WHERE event IN ('quiz_started', 'quiz_finished') GROUP BY 1, 2 ORDER BY 1 DESC, 2;

-- Did a release bring new faults?
SELECT version, source, route, sum(repeats) AS times, max(at) AS last
FROM logs.technical_records WHERE kind = 'error' AND at > now() - interval '7 days' GROUP BY 1, 2, 3 ORDER BY 4 DESC;

-- Where wrong codes come from.
SELECT network, sum(repeats) AS times
FROM logs.technical_records WHERE kind = 'sign_in_failed' AND at > now() - interval '1 day' GROUP BY 1 ORDER BY 2 DESC;

-- Who opened a child's record.
SELECT at, account_id, action FROM public.audit_events WHERE action IN ('children_list', 'child_open', 'roster_export') ORDER BY at DESC LIMIT 50;

-- How much space the records use.
SELECT relname, pg_size_pretty(pg_total_relation_size(relid)) FROM pg_stat_user_tables
WHERE schemaname = 'logs' OR relname = 'audit_events' ORDER BY pg_total_relation_size(relid) DESC;
```

## Good to know

- Usage and technical records wait in memory and are written once a second, and once more when the server stops. If the server is killed, up to a second is lost. If the database is away, 1,000 wait and the rest is dropped. No request ever waits for them.
- One fault gets 10 rows per hour. After that, one more row counts the repeats.
- Old rows are deleted 1,000 at a time, a minute after a start and every 6 hours.
- A trigger refuses changes to audit entries. The API's database user owns the table, so a person with its password could still remove the trigger. A separate user for migrations would close that.
- Backups contain these tables too, for as long as you keep the backups.
- To add an event, add it to `backend/src/logs/events.ts` and `frontend/app/_components/track.ts`. A test compares the two. If it says something new about people, change the privacy policy as well.
