# Jain Shivir

A mobile-first app for Jain Shivir organizers and families. Organizers register children, record attendance and Daily Tap, and connect parents to their children's records. Parents can view linked records without editing them. The web app supports English, Hindi, and Hinglish, with light, dark, and system themes.

**Status:** The core flows are built and tested locally. Public staging, live OTP delivery, and the phone walkthrough are pending. PDF uploads, scheduled and live quizzes, notifications, and the Android app are planned.

[Task tracker](TASKS.md) · [Roadmap](ROADMAP.md) · [Product flows](docs/PRODUCT_FLOWS.md) · [Staging guide](docs/STAGING.md)

## Run locally without Docker

Use Node.js 24 LTS and npm. The frontend and API run separately. To use signup and the workspace locally, first [set up PostgreSQL 18](#set-up-native-postgresql), then [enable demo sign-in](#try-demo-otp-sign-in). Run the frontend and API from separate PowerShell terminals:

**Backend**

```powershell
cd backend
npm.cmd ci --no-audit --no-fund
npm.cmd run dev
```

**Frontend**

```powershell
cd frontend
npm.cmd ci --no-audit --no-fund
npm.cmd run dev
```

Open [localhost:3000](http://localhost:3000). To check the backend, use **Settings → Connection tools → Check connection**, or open [the API health endpoint](http://127.0.0.1:4000/health) directly. On macOS or Linux, use `npm` in place of `npm.cmd`.

Open **Settings** in the header to switch between English (`/`), Hindi (`/hi/`), and Hinglish (`/hinglish/`), or choose **System**, **Light**, or **Dark**. System follows the device setting, and the browser remembers your choice across language pages. Shared colors, layout, and form styles are in `frontend/app/_styles/`.

The [public-domain Ahimsa artwork](https://commons.wikimedia.org/wiki/File:Ahimsa.svg) by Amakukha is bundled in `frontend/public/ahimsa.svg`. The round brand mark crops and recolors the wheel from the same artwork. The sign-in page fills the available width and height on laptops and keeps a compact layout on phones.

The frontend and API health endpoint start without environment files; sign-in and database features require configuration. Copy `backend/.env.example` to `backend/.env` and, if overriding the API origin, `frontend/.env.example` to `frontend/.env.local`. Set `WEB_ORIGINS` to the browser origins allowed to call the API. `NEXT_PUBLIC_API_ORIGIN` is public and baked into the frontend build, so changing it for a deployment requires rebuilding. Do not put credentials in any `NEXT_PUBLIC_` variable.

### Set up native PostgreSQL

With PostgreSQL 18 running, open a SQL shell as the installer account. If `psql` is not on your Windows path, use the full path below. Adjust the port if you installed PostgreSQL on a different one.

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres -W
```

In the `psql` prompt, create a local app user and database:

```text
CREATE ROLE shivir_app LOGIN;
\password shivir_app
CREATE DATABASE shivir OWNER shivir_app ENCODING 'UTF8' TEMPLATE template0;
\q
```

UTF-8 lets the database store Hindi text even if the installer chose a different default encoding. Use the **new app user's password** in `backend/.env`, not the installer account password. Copy `backend/.env.example` if you do not have a `.env` yet, uncomment the `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, and `PGPASSWORD` settings, and fill in the password. The `.env` file is Git-ignored. A `DATABASE_URL` can also be used instead.

Run these commands from `backend/` after installing the npm dependencies:

```powershell
npm.cmd run db:migrate
npm.cmd run db:verify
```

`db:verify` runs the migrations and seed twice in a temporary schema, checks the database constraints, and removes that schema. If you also want demo records in your own local database, run `npm.cmd run db:seed` separately. After starting or restarting the API, [its readiness endpoint](http://127.0.0.1:4000/ready) returns `ready` when it can access the migrated database. `/health` only checks whether the API is running, so the starter page still works without PostgreSQL.

### Try demo OTP sign-in

1. In `backend/`, install the dependencies with `npm.cmd ci --no-audit --no-fund`, then run `npm.cmd run db:migrate` and `npm.cmd run db:seed` for the demo.
2. Set `SHIVIR_AUTH_MODE=local` in `backend/.env`, then restart the API with `npm.cmd run dev`. Keep the API and frontend on loopback. If you set `NEXT_PUBLIC_API_ORIGIN`, use the same hostname for the page and API (`localhost` for both or `127.0.0.1` for both).
3. Use the same **Sign in** form for both demo accounts. For **Email**, enter `parent@example.test` or `organizer@example.test`. For **Phone**, choose **United States (+1)** and enter `2025550115` for the demo parent or `2025550114` for the demo organizer. Request a code and enter it from the named file in `backend/.local-otp/`. No email or SMS is sent.
4. Reload or switch languages to check that the session remains active. **Sign out** ends it on the server.

A code is valid for five minutes and at most five guesses. The API won't send another code for the same email or phone number until at least 60 seconds after the previous send completes, even if the request comes from another tab. The screen shows the retry time. The limit of five sends per 15 minutes per email or number still applies, and the newest code replaces the older one. In local demo mode, pending codes become invalid after an API restart. Sessions last up to 24 hours. Demo sign-in is off by default and cannot run in production mode.

New accounts can start with email or phone when that verification method is available. If you already have an email account, sign in with email, open **Add phone sign-in**, and verify the number from that account to keep your existing links. Select the country code and enter the local number, or paste a complete international number. The browser and API validate against international numbering plans. Adding a phone to an existing account requires a recent email sign-in.

### Try open account sign-up

Apply the latest migrations, restart the API, and load the updated frontend. Choose **Create an account** and verify your email or mobile first. Then complete the profile with a name, age, Indian state or union territory, city, and privacy acknowledgement. Changing the state refreshes the city choices. Email-first signup asks for a contact mobile; phone-first signup makes email optional. An additional contact is not a login method and cannot link a child unless separately verified.

New accounts start with standard member access unless an organizer has recorded a matching verified parent phone number or shared a valid invite. Children are registered by organizers and do not create accounts. Returning users still sign in without filling the profile form.

For a fixed-code demo, opt in with `SHIVIR_DEMO_FIXED_OTP=1` plus `SHIVIR_AUTH_MODE=local`. Set `PGHOST` to a loopback address, use a separate synthetic PostgreSQL database named `shivir_demo` or `shivir_demo_*`, and leave `DATABASE_URL` unset. This mode accepts valid email addresses beyond `@example.test`, uses `000000`, and does not send anything. Create an account first for an unregistered contact. Fixed-code mode cannot start in production or against non-loopback hosts.

Location data: [countries-states-cities-database](https://github.com/dr5hn/countries-states-cities-database) by Darshan Gada and contributors, distributed via [india-states-cities](https://github.com/vishivish18/india-states-cities) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The list covers states, union territories, and catalogued cities and towns, not every village.

### Try new parent sign-up

For automatic linking, sign in as the demo organizer and register a child with the parent's mobile number. Check the number directly with the parent and tick the confirmation. Sign out, choose **Phone**, and verify that number on sign-in or signup. The child appears under **Family** without an invite. If you entered an incorrect number, use **Edit parent number** or **Remove phone access** on the roster. A separately claimed email invitation remains valid.

**Email invitation alternative:**

Sign in as the demo organizer and invite a new address such as `new-parent@example.test`. **Invite a parent** is available immediately after registering a child and from the child's roster entry. Use **Copy invitation link**, sign out, and open the link. Choose **Create an account** with the invited email. The link fills the invitation automatically, and email verification creates the account and links the child if the invitation is valid. **Copy code** is also available for manual entry. An expired, mistyped, or mismatched invitation won't block sign-up.

### Configure OTP on staging

- Run the migrations on the staging database without loading the local demo seed. Set `SHIVIR_AUTH_MODE=email`, a shared 32-byte random key encoded as base64url in `SHIVIR_AUTH_KEY`, and `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM`. Use a verified sender and either port `587` with STARTTLS or `465` with implicit TLS.
- Serve the app and API over HTTPS on the same site, and set `WEB_ORIGINS` and `NEXT_PUBLIC_API_ORIGIN` to match. Configure `TRUSTED_PROXIES` only for explicit trusted proxy IPs if the API is behind a reverse proxy. Email mode also limits OTP requests to 120 per source per 15 minutes. Keep the shared key consistent across API instances; changing it invalidates pending codes and sessions.
- To enable live phone OTP, configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_MESSAGING_SERVICE_SID` on the API. Without them, the email sign-in route remains available and the live app hides the phone option. The SMS channel is limited to 20 requests per source per 15 minutes. Verify that the sender and template work in the pilot country before enabling it for families.
- Once a Shivir exists, an operator can provision staff access by running `npm run db:organizer:provision` from the built backend with `SHIVIR_ORGANIZER_EMAIL`, `SHIVIR_ORGANIZER_NAME`, and `SHIVIR_ORGANIZER_SHIVIR` (the Shivir slug) in the environment. The command can be rerun and does not change an existing account's name. Parents cannot choose an organizer role at sign-up.
- Review the in-app privacy notice against the Shivir's published privacy policy before opening registration to families. Update the notice and its version in both the frontend and API when its terms change.
- Integration tests simulate delivery. Verify live SMTP and any enabled SMS delivery on staging with a controlled inbox or phone before inviting families.

### Try staff registration

Run `npm.cmd run db:migrate` from `backend/` if updating an existing local setup. Sign in as `organizer@example.test`, then use **Child registration** to choose a Shivir, register a child by name, or find and edit an existing record. Use synthetic names while testing. A same-name warning shows matching records; only confirm if you are adding a different child.

### Try parent invitations

1. Apply the latest migration with `npm.cmd run db:migrate` in `backend/` and run the updated API. Use the existing [demo sign-in setup](#try-demo-otp-sign-in).
2. Sign in as `organizer@example.test`. Register a synthetic child or find one in your roster, choose **Invite a parent**, and enter `parent@example.test`. Copy the generated code. The app does not send an email.
3. Open the private link and sign in as `parent@example.test`, or paste the code under **Parent access → Link a child (optional)**. Choose **Link child**. The child appears under **Your linked children**. Localhost links only work on the same machine; use the staging HTTPS link to try another device.

An invitation expires after 24 hours, works once, and can only be claimed by an account that has verified the invited address. Adults can sign up without it. Shared links carry only the opaque code after `#`, not a child name or email. That part of the link isn't sent in HTTP requests, and the app removes it from the address bar after reading it. Reopen the link if you leave before claiming it. There is no public child search.

### Manage staff access

- **Super admin:** After the account signs in and verifies its email, a database operator sets `SHIVIR_SUPER_ADMIN_EMAIL` and runs `npm run db:super-admin:provision` from the built backend. In **Staff access**, the super admin can grant or remove Shivir admin and organizer roles in any Shivir. There is no public route to grant super admin.
- **Shivir admin:** Can grant or remove the organizer role within their own Shivir only. Use the staff member's exact verified email. They can sign up first if they do not have an account. Refresh the app to see a newly granted management role.
- **Organizer:** Can manage child registration, attendance, Tap, and parent invitations in the assigned Shivir. Being a super admin or Shivir admin does not by itself grant access to child records. An admin cannot grant staff access to their own account through the app.
- **Member or linked parent:** Sign-up gives basic member access. A private invitation gives a parent access to the named child's records, and it does not grant staff access.

### Try the parent dashboard

Start the updated API with the existing migrations applied. The demo parent (`parent@example.test`) is already linked to **Sample Child One**. Sign in as the organizer and record attendance or Tap for that child, then sign in as the parent and open **Parent access**. If more than one child is linked, use **Choose a child** to switch. History shows the latest saved entries first, with **Older dates** when there are more.

### Shivir permissions

Everyone signs in on the same form. After OTP verification the workspace reads the account's roles and shows the appropriate tools. Switching between verified email and phone sign-in does not change access. A role applies only within the Shivir that granted it, and the API checks permissions even if someone bypasses the interface.

- `GET /shivirs` lists the signed-in account's Shivirs and roles.
- `GET /shivirs/:shivirId/children` lists registrations for organizers only, with optional `search` and `offset` parameters and a `nextOffset` when more results are available.
- `POST /shivirs/:shivirId/children` accepts `displayName` and a UUID `requestId`. Reuse the same request ID when retrying a submission. A same-name match returns `409` unless the organizer explicitly confirms with `allowSameName: true`.
- `GET /shivirs/:shivirId/children/:childId` returns a child to an organizer of that Shivir or a parent linked to that child.
- `PATCH /shivirs/:shivirId/children/:childId` accepts a JSON `displayName` and requires an organizer role in that Shivir and an allowed browser origin.
- Organizers can record `parentPhone` with `parentPhoneConfirmed: true` when adding a child, or replace it with `PATCH /shivirs/:shivirId/children/:childId/parent-phone`. Sending `parentPhone: null` removes phone-based access.
- `POST /shivirs/:shivirId/children/:childId/parent-invitations` lets an organizer issue a code for a `parentEmail`. `POST /parent-invitations/claim` accepts that `code` from the signed-in parent. `GET /parent/children` lists only the signed-in account's linked children.
- `GET /parent/shivirs/:shivirId/children/:childId/history` requires a current parent-child link. It returns up to 30 recorded dates with the current attendance mark and localized Tap label, without staff audit details. Pass `nextBefore` as `?before=YYYY-MM-DD` for older entries. Dates with neither entry are omitted.

The API returns `404` for both missing and out-of-scope child records. These endpoints require the session cookie from sign-in.

### Try attendance

Apply the attendance migration, then use the updated API and sign in as `organizer@example.test`. Under **Organizer tools**, select a Shivir, open **Attendance**, and choose the date. Mark children **Present**, **Absent**, or **Not marked** to clear a mark. **Save attendance** saves the edits on that page.

If a save cannot be confirmed, **Retry save** sends the same batch. **Discard and reload** checks the server again without resending the draft. If another organizer changed a mark, review the latest saved values before deciding whether to save your edits again.

### Attendance API

Run `npm.cmd run db:migrate` from `backend/` and start the updated API. Attendance uses a calendar date (`YYYY-MM-DD`), without timezone conversion. Both endpoints require an organizer session for that Shivir:

- `GET /shivirs/:shivirId/attendance/:eventDate?offset=0` returns up to 50 roster rows with `childId`, `displayName`, `status`, and `revision`. Use `nextOffset` to fetch the next page. A child with no record has `status: null` and `revision: 0`.
- `PATCH /shivirs/:shivirId/attendance/:eventDate` accepts `{"marks":[{"childId":"<uuid>","status":"present","expectedRevision":0}]}`. Submit 1 to 100 distinct children, with `present`, `absent`, or `null` to clear a mark. Use the revision returned by the roster. A successful response returns the saved marks and their current revisions.

The batch is all-or-nothing. Sending the same mark again does not add another audit entry. If a stale edit would change a newer mark, the API returns `409` with the conflicting rows; review those before resubmitting. Corrections and clears keep the previous status, time, and organizer in the audit history.

### Try daily Tap

Run `npm.cmd run db:migrate` from `backend/` and start the updated API. Sign in as `organizer@example.test`, select a Shivir, and open **Daily Tap**. Choose a date and a primary Tap per child, then select **Save Tap entries**. Select **No Tap recorded** to clear an entry. The starter catalog includes Ekasana, Ayambil, and Upvas; it is not editable in the app yet.

The organizer-only `GET` and `PATCH /shivirs/:shivirId/tap/:eventDate` share the attendance paging and revision rules. `GET` also returns the localized `catalog`. For a save, use a catalog code such as `ayambil` in each mark's `status`, or `null` to clear it. Tap and attendance are saved separately.

## Optional: run with Docker

The Dockerfiles build separate images for the web app and API. If you have a running Docker engine (Linux containers on Windows), Compose can also run both images and a local PostgreSQL instance together:

```powershell
docker compose up --build --wait
docker compose ps
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). **Check connection** is under **Settings → Connection tools**. These web and API ports are only published on your own machine. Stop any copies running directly with Node first, or set `SHIVIR_WEB_PORT` and `SHIVIR_API_PORT` in a root `.env` file and rerun the build.

The Compose database is separate from any locally installed PostgreSQL. It does not publish a host port. To open its database shell, run `docker compose exec db psql -U shivir -d shivir` and type `\q` to exit. The default database credentials are for this local setup only.

After the Compose services start, migrate the container database with `docker compose exec api npm run db:migrate`. This does not touch the native PostgreSQL database.

Run `docker compose down` to stop the stack. The `postgres_data` named volume is configured to keep the database across ordinary `down` and `up` runs.

For an HTTPS pilot environment, use the separate [staging deployment guide](docs/STAGING.md). It covers migration order, mail configuration, and backup and restore checks.

## Check changes

- In `frontend/`: `npm run lint`, `npm run typecheck`, then `npm run build` and `npm test`. The build writes static files to `frontend/out/`; the tests check the exported language pages, theme behavior, color contrast, and the shared attendance and Tap draft workflow.
- In `backend/`: `npm run typecheck`, `npm test`, and `npm run build`. Run `npm start` to start the compiled API.
- With a configured local PostgreSQL connection, run `npm run db:auth:verify` after building the backend. The test checks OTP, sessions, Shivir permissions, registration, and invitations using a temporary schema and OTP inbox.
- Run `npm run db:attendance:verify` to test attendance and daily Tap, or `npm run db:integration:verify` to run all PostgreSQL checks sequentially in temporary schemas.
- Run `npm run db:pilot:verify` to rehearse demo sign-in through the parent dashboard over local HTTP. See [Pilot checks](docs/PILOT_CHECKS.md) for what it covers and the remaining staging phone checks.

## Project layout

- `frontend/`: Next.js and TypeScript. Static export keeps the same UI usable on the web and suitable for bundling in Capacitor later. Android packaging is not set up yet.
- `backend/`: Fastify and TypeScript. Holds API and business logic independently of the frontend. `backend/db/` contains the SQL migrations and synthetic seed.
- `compose.yaml`: local frontend, API, and PostgreSQL services. Each app has its own Dockerfile.
- `compose.staging.yaml` and `deploy/staging/`: HTTPS proxy, migrations, backup, and restore.
- [TASKS.md](TASKS.md): quick status and next tasks.
- [ROADMAP.md](ROADMAP.md): daily tasks, completion checks, and what to work on next.
