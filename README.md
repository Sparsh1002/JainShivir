# Jinalya

Jinalya is a mobile-first app for Jain Shivir organizers and families. Organizers register children, record attendance and Daily Tap, and connect parents to their children's records. Parents can view linked records without editing them. The app is Hindi first, with English and Hinglish, and has light, dark, and system themes.

**Status:** The core flows are built and tested locally. Also built and tested locally: a library of PDFs and videos, timed and live quizzes with results and a leaderboard, notices and reminders, Shivir management, a dashboard, an activity log, feedback, the Ask Sadhu ji study companion, and searchable help. Public staging, live OTP delivery, reminder delivery to a real device, and the phone walkthrough are pending. The Android app is planned.

[Task tracker](TASKS.md) · [Roadmap](ROADMAP.md) · [Product flows](docs/PRODUCT_FLOWS.md) · [Staging guide](docs/STAGING.md) · [Records and logs](docs/LOGS.md)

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

Open [localhost:3000](http://localhost:3000). To check the backend, open [the API health endpoint](http://127.0.0.1:4000/health). On macOS or Linux, use `npm` in place of `npm.cmd`.

Use the language button on the sign-in page, or **Profile → App settings** after signing in, to switch between Hindi (`/`), English (`/en/`), and Hinglish (`/hinglish/`). The browser remembers the language for the next visit to `/`, and the earlier `/hi/` address still works. There you can also choose a theme, or choose **System**, **Light**, or **Dark**. System follows the device setting, and the browser remembers your choice across language pages. Shared colors, layout, and form styles are in `frontend/app/_styles/`.

Each section has its own color pair, set by `data-tone` in `tokens.css`, and the theme test checks the contrast of every pair in light and dark. Buttons are glossy and raised, and text sits on plain or solid-color surfaces. Phones get a bottom bar with up to five tabs, and wider screens get a header with search and a side menu on the same grid as the page (`shell.css`): icons from 48rem, the full menu from 72rem. **Ctrl+K** opens search, which finds pages, settings, quizzes, books, and help in any of the three languages. Motion uses CSS, [Motion](https://github.com/motiondivision/motion) for the sliding tab highlight, and [canvas-confetti](https://github.com/catdad/canvas-confetti) for quiz wins. Each section also has its own moving background (`ambient.tsx`) and header scene (`hero-scene.tsx`), styled in `motion.css`. The background is capped at 30 frames per second and hidden during a live quiz or a quiz attempt. All of it stops when the device asks for reduced motion. Headings use [Baloo 2](https://github.com/EkType/Baloo2) and body text uses [Mukta](https://github.com/EkType/Mukta). Both cover English and Hindi and are self-hosted under the SIL Open Font License. The app name (`wordmark.tsx`) is drawn from the outlines of [Yatra One](https://github.com/cadsondemak/yatra), under the same license. The bottom bar has Home, Shivir, Ask Sadhu ji, Quizzes, and Library, and the picture at the top right opens Profile. Everyone sees the Shivir page, and organizers also get their tools there. After sign-in, **Home** has two short pages. **Today** has quick actions, new books and videos, a verse of the day from the Agams, and pachkhan times with a countdown. **My sadhana** has a private checklist, a 48-minute Samayik timer on one card that is stored only in that browser, and a Navkar counter that can fill the screen. People choose which cards to show. The opening music is generated in the browser by `ambience.ts`. It plays once per opening, only on the sign-in page and Home. **Profile → Settings** offers Off, soft music, or the Navkar Mantra. The Navkar, verses, and study notes are recorded in two Indian voices (`frontend/public/audio/v5`), a woman's and a man's. They are the same two voices that read live answers, so the app always sounds like one person. All of it uses [Maya 2 Native](https://huggingface.co/maya-research/maya2-native) (Apache 2.0) with the [Mimi](https://huggingface.co/kyutai/mimi) codec by Kyutai (CC BY 4.0). The Navkar and each verse are recited in one go and kept as one recording, with their own pauses, so the voice and loudness cannot jump between lines. **Listen to Navkar** in the Navkar counter lights each line as it is recited (`navkar-follow.tsx`), using times that `make-voice.mjs` measures in the recording. Prayers are recorded 14 to 32 times and other sentences 5 times. [Whisper](https://huggingface.co/openai/whisper-large-v3) and [Maya Transcribe](https://huggingface.co/maya-research/maya-transcribe) (both Apache 2.0) listen to the takes, and [WavLM](https://huggingface.co/microsoft/wavlm-base-plus-sv) measures how much each one sounds like the same speaker. The clearest take in the usual voice is kept. After changing that text, run `frontend/scripts/make-voice.mjs`; the setup is described at the top of that file. If recordings change without a change of text, also raise the folder number in `speech.ts` and `make-voice.mjs`, because browsers keep these files for a year. A sentence without a recording, such as an AI reply, is spoken by the live voice when one is set up (see [Live voice](#live-voice)), and by the voice of the device otherwise.

The mascot is a lotus growing from an open book (`kamal.tsx`), drawn for this app. The people in white Samayik clothes with a muhpatti are also original drawings (`sadhak.tsx`). They are used for avatars, headers, Samayik, and jaap. Each is called only Shravak or Shravika, with eight faces for each, from children to elders. The figures of a Sadhu and a Sadhvi stand for the study companion, and the chat always says that it is AI. The logo is the supplied Akhil Bharatiya Shri Jain Ratna Yuvak Parishad emblem, kept in `frontend/assets/logo-original.png`; the files in `frontend/public/brand` only remove its red background. `emblem.webp` is a lossless copy with exactly the same pixels as `emblem.png`. The sign-in page fills the available width and height on laptops and keeps a compact layout on phones.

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

Apply the latest migrations, restart the API, and load the updated frontend. Choose **Create an account**, pick Shravak or Shravika with a face, and verify your email or mobile. Then complete the profile: name, date of birth, Indian state or union territory, city, and privacy acknowledgement. That choice also sets who answers in the chat, Sadhu ji or Sadhvi ji, and the reading voice for verses, which can be changed in **Profile → Settings**. Phone is the first sign-in choice when SMS is configured, and email is the second. There are no passwords, so **Forgot password or can't sign in?** explains what to do when a code does not arrive or a number has changed. Changing the state refreshes the city choices. Email-first signup asks for a contact mobile; phone-first signup makes email optional. An additional contact is not a login method and cannot link a child unless separately verified.

New accounts start with standard member access unless an organizer has saved their mobile number for a child and they have verified that number. Children are registered by organizers and do not create accounts. Returning users still sign in without filling the profile form.

**Profile**, behind the picture at the top right, is where people add or change their details later: name, a short line about themselves, date of birth, city and state, and a contact number or email. A profile photo can come from the camera or gallery. The browser crops it to a small square before upload, which also drops the location stored in the original file. People can build a drawn avatar instead: Shravak or Shravika, a face, muhpatti, skin tone, background, and glasses. Other people see that avatar in quizzes and rankings, but never the photo. Verified sign-in contacts are shown but cannot be edited there. **Sign out others** ends every session except the current one. **Download my details** makes a text file in the browser with the profile and the person's own feedback (`GET /feedback/mine`). **Delete account** needs a sign-in code from the last 10 minutes and removes the person's profile, contacts, roles, links, quiz answers, feedback, and what the AI remembers at once. Records that belong to the Shivir, such as attendance marks, stay without their name. The only super admin cannot be deleted.

For a fixed-code demo, opt in with `SHIVIR_DEMO_FIXED_OTP=1` plus `SHIVIR_AUTH_MODE=local`. Set `PGHOST` to a loopback address, use a separate synthetic PostgreSQL database named `shivir_demo` or `shivir_demo_*`, and leave `DATABASE_URL` unset. This mode accepts valid email addresses beyond `@example.test`, uses `000000`, and does not send anything. Create an account first for an unregistered contact. Fixed-code mode cannot start in production or against non-loopback hosts.

Page turn sound (`frontend/public/audio/page`): cut and softened from "Pages that turn" [#5](https://bigsoundbank.com/pages-that-turn-5-s2212.html), [#6](https://bigsoundbank.com/pages-that-turn-6-s2213.html), [#7](https://bigsoundbank.com/pages-that-turn-7-s2214.html), [#8](https://bigsoundbank.com/pages-that-turn-8-s2215.html), and [#9](https://bigsoundbank.com/pages-that-turn-9-s2216.html) by Joseph Sardin, BigSoundBank, under [CC0 1.0](https://bigsoundbank.com/licenses.html).

Location data: [countries-states-cities-database](https://github.com/dr5hn/countries-states-cities-database) by Darshan Gada and contributors, distributed via [india-states-cities](https://github.com/vishivish18/india-states-cities) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The list covers states, union territories, and catalogued cities and towns, not every village. The position of each city (`frontend/app/_i18n/city-places.json`, rounded to about 10 km) comes from [GeoNames](https://www.geonames.org) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

### Try linking a parent

1. Sign in as the demo organizer and register a child on the **Shivir** page. The parent's mobile number is required. Read the large number to the parent and tick the box before saving.
2. Sign out, choose **Phone**, and sign in or sign up with that number. The child is on the **Family** page at once. There are no invitations or codes.

- It works in either order: child first or account first, for several children, and in several Shivirs. Someone who signed in by email verifies their mobile on the same page.
- Only a verified number shows a child. A number that was only typed into a profile never does.
- Correcting a number moves access at once: the old number loses it and the new one gets it.
- The same name with the same number is refused as already registered. For twins or cousins with one name, add the birth date.
- **This is not my child** hides a child for that parent and marks the child under **Numbers to check** for staff. Saving the number again after checking it clears the mark.
- People who were linked by an invitation code in the past keep their access. Staff see them on the child and can end it.

### Configure OTP on staging

- Run the migrations on the staging database without loading the local demo seed. Set `SHIVIR_AUTH_MODE=email`, a shared 32-byte random key encoded as base64url in `SHIVIR_AUTH_KEY`, and `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM`. Use a verified sender and either port `587` with STARTTLS or `465` with implicit TLS.
- Serve the app and API over HTTPS on the same site, and set `WEB_ORIGINS` and `NEXT_PUBLIC_API_ORIGIN` to match. Configure `TRUSTED_PROXIES` only for explicit trusted proxy IPs if the API is behind a reverse proxy. Without it, everyone behind the proxy shares one request limit. Email mode also limits OTP requests to 120 per source per 15 minutes. Keep the shared key consistent across API instances; changing it invalidates pending codes and sessions.
- To enable live phone OTP, configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_MESSAGING_SERVICE_SID` on the API. Without them, the email sign-in route remains available and the live app hides the phone option. The SMS channel is limited to 20 requests per source per 15 minutes. Verify that the sender and template work in the pilot country before enabling it for families.
- Once a Shivir exists, an operator can provision staff access by running `npm run db:organizer:provision` from the built backend with `SHIVIR_ORGANIZER_EMAIL`, `SHIVIR_ORGANIZER_NAME`, and `SHIVIR_ORGANIZER_SHIVIR` (the Shivir slug) in the environment. The command can be rerun and does not change an existing account's name. Parents cannot choose an organizer role at sign-up.
- Review the in-app privacy notice against the Shivir's published privacy policy before opening registration to families. The texts are in `privacy-text.ts`, `terms-text.ts`, and `signup-policy.ts` under `frontend/app/_i18n`. Fill in `operator` in `privacy-text.ts` first. When the meaning changes, raise `policyVersion` there, and `signupNoticeVersion` in both `signup-policy.ts` and `backend/src/auth/service.ts`. Build and restart the website and the API together, because sign-up is refused while the two differ.
- Integration tests simulate delivery. Verify live SMTP and any enabled SMS delivery on staging with a controlled inbox or phone before inviting families.

### Try staff registration

Run `npm.cmd run db:migrate` from `backend/` if updating an existing local setup. Sign in as `organizer@example.test`, then use **Child registration** to choose a Shivir, register a child by name and parent's mobile number, or find and edit an existing record. Use synthetic names while testing. A same-name warning shows matching records; only confirm if you are adding a different child.

### Manage staff access

- **Super admin:** After the account signs in and verifies its email, a database operator sets `SHIVIR_SUPER_ADMIN_EMAIL` and runs `npm run db:super-admin:provision` from the built backend. In **Staff access**, the super admin can grant or remove every staff role in any Shivir. There is no public route to grant super admin.
- **Shivir admin:** Can grant or remove organizers, quiz admins, and live quiz hosts within their own Shivir only. Only a super admin can appoint another Shivir admin. Use the staff member's exact verified email. They can sign up first if they do not have an account. Refresh the app to see a newly granted management role.
- **Organizer:** Can manage child registration, attendance, Tap, and parents' numbers in the assigned Shivir. Being a super admin or Shivir admin does not by itself grant access to child records. Nobody can change their own roles through the app.
- **Member or linked parent:** Sign-up gives basic member access. A verified mobile number that is saved for a child lets that person see the child's records. It does not grant staff access.

### Try the parent dashboard

Load the sample Shivir into a demo database with `psql -f backend/db/demo-parents.sql`, run from the project's folder after `db:migrate` and `db:seed`. `demo.sql` includes it. It can run again at any time to move the sample days up to today, and it only runs on a database named `shivir_demo` or `shivir_demo_*`.

All numbers in it are reserved for fiction. Choose **Phone** and **United States (+1)**:

- `2025550115`: the demo parent, with two children in the sample Shivir and **Sample Child One**, who has no records yet.
- `2025550116`: no account yet. Sign up with it to see a child appear for a new parent.

**Family** shows one child at a time: today, the day's programme, the last seven days, the month as a calendar with details for each day, and totals so far. The former history page is part of that calendar. Notices stay in the bell. A child is never compared with other children. Shivir admins can add a contact person in the Shivir's details, and parents then see a call button.

### Shivir permissions

Everyone signs in on the same form. After OTP verification the workspace reads the account's roles and shows the appropriate tools. Switching between verified email and phone sign-in does not change access. A role applies only within the Shivir that granted it, and the API checks permissions even if someone bypasses the interface.

- `GET /shivirs` lists the signed-in account's Shivirs and roles.
- `GET /shivirs/:shivirId/children` lists registrations for organizers only, with optional `search` and `offset` parameters and a `nextOffset` when more results are available.
- `POST /shivirs/:shivirId/children` requires `displayName`, a UUID `requestId`, `parentPhone`, and `parentPhoneConfirmed: true`, with an optional `birthDate`. Reuse the same request ID when retrying a submission. The same name with the same number returns `409 already_registered` with the existing child. The same name with another number returns `409 same_name` unless the organizer confirms with `allowSameName: true`.
- `GET /shivirs/:shivirId/children/:childId` returns a child to an organizer of that Shivir or a parent linked to that child.
- `PATCH /shivirs/:shivirId/children/:childId` accepts a JSON `displayName` and requires an organizer role in that Shivir and an allowed browser origin.
- `PATCH /shivirs/:shivirId/children/:childId/parent-phone` replaces the number, with `parentPhoneConfirmed: true`. Sending `parentPhone: null` removes it. `POST /shivirs/:shivirId/children/:childId/old-links/remove` ends access from earlier invitation codes.
- `GET /parent/children` lists only the signed-in account's linked children. `GET /parent/shivirs/:shivirId/children/:childId/summary` returns what the Family page shows for one child in one request, without staff audit details.
- `GET /parent/shivirs/:shivirId/children/:childId/history?month=YYYY-MM` returns another month of attendance and Tap. `POST /parent/shivirs/:shivirId/children/:childId/not-mine` hides the child for this account.

The API returns `404` for both missing and out-of-scope child records. These endpoints require the session cookie from sign-in.

### Library, quizzes, notices, and the activity log

With a demo database, load the extra samples with `psql -f backend/db/demo.sql`. It adds two short PDFs, a 40-page Hindi sample book, a YouTube link, notices, open quizzes, finished quizzes with results, and the [sample children](#try-the-parent-dashboard). It refuses to run on a database that is not named `shivir_demo`. Run it from the project's folder, because `psql` reads the book from `books/samta-ki-or.pdf`. The book's pages are written in `books/pages.mjs`, and the top of `books/build.mjs` explains how to build it again.

To try a live quiz alone, run `npm.cmd run demo:live` from `backend/` after a build, with the same database settings as the API, and leave it running. It keeps a self-running quiz called **Live demo** open, which starts 20 seconds after you join. Sample players also join any live lobby you open as a host.

- **Library:** Shivir staff upload a PDF (15 MB) or an MP4 or WebM video (60 MB), or paste a YouTube link. A Shivir admin publishes it. Files are stored in PostgreSQL, so move long videos to YouTube or file storage before the library grows. PDFs open in the app's own reader ([PDF.js](https://github.com/mozilla/pdf.js), Apache 2.0) with night reading and zoom from 100% to 400% by pinching, double-tapping, or the buttons, and videos play in the app. Both remember where the person stopped. YouTube opens only if a video cannot be played inside the app.
- **Covers:** The uploader's browser draws page 1 as a small JPEG (360 by 540, up to 120 KB), and the server checks it. Covers follow the same access rules as the files. After updating an older database, run `npm.cmd run db:covers` once from `backend/` to draw the missing ones; it needs the frontend's installed packages. Books without a cover show a drawn one with the title.
- **Downloads and working without internet:** **Download** stores a PDF in the browser (IndexedDB) for the signed-in account, only after its size and hash are checked. Downloads are deleted at sign-out, at account deletion, when another account signs in, and at the next connection after a book is unpublished or access ends. Without internet they stay readable for 7 days after the server last confirmed the login (`offlineDays` in `offline-rules.ts`), and are deleted at the first check after 30 days. Videos are never stored. After `npm run build`, `scripts/offline-files.mjs` writes the version and file list into the service worker, so the whole app is kept on the phone or none of it. It never stores answers from `/api`, and does nothing in development. To try this on your own computer, stop `npm run dev`, then run `npm run build` and `npm run preview` in `frontend/` and open `http://127.0.0.1:3000`. It must be port 3000, because the API answers only the addresses in `WEB_ORIGINS`.
- **Quizzes:** **Explore**, **My quizzes**, and the ranking are the same for everyone. Quiz staff also get **Manage**, with results and an Excel or CSV export of each person's time, score, and answers, for one quiz or for up to 92 days. Quizzes do not belong to a Shivir. A timed quiz opens at a set time, and presets fill in the rules (`quiz-rules.ts`). The leaderboard counts only finished quizzes and shows a first name and one letter. It ranks by points, accuracy, speed, or quizzes played, with filters and pages. The API keeps the totals in memory for `LEADERBOARD_CACHE_SECONDS`, so Redis is only worth adding with several API servers. People can hide their name.
- **Live quizzes:** People join with a QR code, a link, or a code of six letters and numbers, under the name in their profile. The lobby opens 15 minutes before the start, and the quiz starts by itself. There are no lives. The maker can choose elimination, and people who are out can keep answering for practice. Answers open three seconds after each question appears. Then the app shows how everyone answered, the moving ranking, and a podium and a review of every question at the end. The host can show the answer early. Each player's own place is visible only to them.
- **Notices:** They open in a panel under the bell. Staff post there to their own Shivir, now or later. A super admin can post to everyone. Each person can also set daily reminders under **Profile → Settings**, which need the notification keys described in `backend/.env.example`.
- **Programme:** The Shivir page shows each day's programme, with the current and next item marked in Indian time, and Home shows the next one in a single line. Organizers and admins of the Shivir, and super admins, add, change, copy, and delete items there. A day holds up to 40 items. It needs the `programme_items` migration.
- **Activity log:** **Staff → Activity log** lists who did what and when, including sign-ins, for one year. It never records what was typed. A Shivir admin sees only that Shivir.
- **Dashboard:** Organizers and Shivir admins see how their own Shivirs are going, and a super admin sees all of them: today's attendance, children to check on, open tasks, and trends. `GET /dashboard?shivirId=&period=today|week|all` returns the whole page. See [the rules](docs/PRODUCT_FLOWS.md#dashboard).
- **Pachkhan times:** Worked out in the browser for the city in the person's profile, a city they choose, or the device's location. The device's location is never sent to the server.
- **Loading:** The first page downloads only the sign-in screen. Home follows in the background, then each other section, one at a time (`workspace.tsx`). Opening a section that has not arrived yet fetches it at once.

### Try attendance

Apply the attendance migration, then use the updated API and sign in as `organizer@example.test`. Under **Organizer tools**, select a Shivir, open **Attendance**, and choose the date. Mark children **Present**, **Absent**, or **Not marked** to clear a mark. **Save attendance** saves the edits on that page.

If a save cannot be confirmed, **Retry save** sends the same batch. **Discard and reload** checks the server again without resending the draft. If another organizer changed a mark, review the latest saved values before deciding whether to save your edits again.

### Attendance API

Run `npm.cmd run db:migrate` from `backend/` and start the updated API. Attendance uses a calendar date (`YYYY-MM-DD`), without timezone conversion. Both endpoints require an organizer session for that Shivir:

- `GET /shivirs/:shivirId/attendance/:eventDate?offset=0` returns up to 50 roster rows with `childId`, `displayName`, `status`, and `revision`. Use `nextOffset` to fetch the next page. A child with no record has `status: null` and `revision: 0`.
- `PATCH /shivirs/:shivirId/attendance/:eventDate` accepts `{"marks":[{"childId":"<uuid>","status":"present","expectedRevision":0}]}`. Submit 1 to 100 distinct children, with `present`, `absent`, or `null` to clear a mark. Use the revision returned by the roster. A successful response returns the saved marks and their current revisions.

The batch is all-or-nothing. Sending the same mark again does not add another audit entry. If a stale edit would change a newer mark, the API returns `409` with the conflicting rows; review those before resubmitting. Corrections and clears keep the previous status, time, and organizer in the audit history.

Organizers can download attendance and Daily Tap together as a CSV file for Excel, under **Attendance** or **Daily Tap → Download for Excel**. `GET /shivirs/:shivirId/roster-export?from=YYYY-MM-DD&to=YYYY-MM-DD&locale=hi` covers up to 31 days, only days with saved entries, and is recorded in the activity log.

### Try daily Tap

Run `npm.cmd run db:migrate` from `backend/` and start the updated API. Sign in as `organizer@example.test`, select a Shivir, and open **Daily Tap**. Choose a date and a primary Tap per child, then select **Save Tap entries**. Select **No Tap recorded** to clear an entry. The starter catalog includes Ekasana, Ayambil, and Upvas. A Shivir admin can add the Shivir's own entries, which follow these three, and turn off entries it does not use, under **Staff → Groups, Tap, and absence notice**.

The organizer-only `GET` and `PATCH /shivirs/:shivirId/tap/:eventDate` share the attendance paging and revision rules. `GET` also returns the localized `catalog`. For a save, use a catalog code such as `ayambil` in each mark's `status`, or `null` to clear it. Tap and attendance are saved separately.

### Ask Sadhu ji and AI

Ask Sadhu ji is a chat, opened with **Ask Sadhu ji** in the center of the bottom bar. Practice questions are separate, under **Quizzes → Explore**. Without setup it answers from the study notes in `backend/src/companion/notes.ts`. The first message in the chat says that this is an AI helper and where a question goes. It shows once for each account on a device, and again after the chat is deleted. To connect AI, set `AI_BASE_URL`, `AI_API_KEY`, and `AI_MODEL` for the API and restart it. Any service with an OpenAI-style `/chat/completions` address works, for example Gemini, Groq, or Ollama on your own computer. Each person gets 12 messages per 8 hours, set by `AI_MESSAGE_LIMIT` and `AI_RESET_HOURS`. Keep the key out of Git.

It answers only questions about dharma. The server checks the question before the AI sees it and checks the reply before showing it. It also signs the chat history, so a browser cannot insert made-up replies. These checks lower the risk of manipulation but cannot rule it out, so review real answers after connecting a service.

A refused question, a failed reply, or an AI practice set with no questions gives the message back. Each person gets back at most as many as `AI_MESSAGE_LIMIT` in the same hours, so off-topic questions cannot be repeated without end.

**Options.** The three dots in the chat open a small box: short or detailed answers (only with AI connected), what is remembered, the privacy page, and **Delete chat**. Deleting removes the chat from every tab of that browser. What the server remembers goes only when the person ticks it.

**Two teachers.** Sadhu ji has the man's voice and Sadhvi ji the woman's. A Shravak avatar meets Sadhu ji, a Shravika avatar meets Sadhvi ji, and without an avatar it is Sadhu ji. **Talk to** in the chat's three-dot box changes it for that account on that device, and then it wins over the avatar. `teacher.ts` decides this in one place, and name, picture, words, and voice follow from it. Texts hold both forms as `{his|hers}`, for example `लिख {रहे|रही} हैं`, and `wordsOf` picks one before anything is shown. The app sends `teacher` with each question, and the API answers in that form (`who.ts`). Without it, Sadhu ji answers. Older messages keep the picture and voice of their writer. Both share one memory.

**Reading aloud.** The teachers speak only when someone taps the speaker under a message. The first message, refusals, and the study notes are recorded, so they work without a live voice. The greeting is not read, because it holds the person's name.

**Pace.** `reveal.ts` shows an answer at about 6 words a second, with a short rest after each sentence, and up to about 10 when a long answer is far ahead. A tap on the answer shows the rest at once.

**References.** They are shown only when the person asks for a source, book, PDF, video, or link, at most three, with what was asked for first. `references.ts` picks them from the app's own verses, the textbooks behind the notes, and published library books and videos whose title or description names the topic. A plain "which book is this from?" is answered without the AI. Every web address, and every chapter or verse number that is not one of the app's own, is removed from AI text. A made-up book title in a sentence cannot be recognized this way, so look out for that when reviewing real answers.

**Language.** The app language decides only the labels. Each question is answered in its own language: English, Hindi, or Hinglish. `question-language.ts` works it out in the browser and sends it as `locale`, and the answer, refusals, study notes, next topics, and reading voice follow it. "Answer in English" or "हिंदी में बताइए" holds until the person asks for another language. A question in another language, such as Gujarati, is answered in it when the AI can. Refusals and study notes then use the app language, and the answer is not read aloud.

**Microphone.** Nobody chooses a language. The app records the question, stops 1.6 seconds after the last word, and sends it to the API, which passes it to `voice/listen.py`. That service compares how likely Hindi and English are, writes the text, and the answer follows it as above. For one to three unclear words, the language of the last question counts more. Short Jain phrases such as "जय जिनेन्द्र" and the Navkar lines (`voice/phrases.py`) are Hindi on their own and stay as they are in an English sentence. When the speaker pauses for 0.7 seconds, the app already sends the recording, so the text comes about a second sooner. The recording is held in memory only. While the service is off, the browser's own recognition is used. It cannot tell languages apart, so it starts in the language of the last question, or else the app's, and a question in the other language can come out wrong.

To set the service up, once, in the folder `VOICE_DIR` that also holds the voices:

```powershell
uv venv --python 3.12 "$env:VOICE_DIR\listen-env"
uv pip install --python "$env:VOICE_DIR\listen-env\Scripts\python.exe" faster-whisper==1.2.1
# "ear" is openai/whisper-large-v3-turbo. This makes the smaller copy for the processor, in an environment with torch, transformers and ctranslate2.
ct2-transformers-converter --model "$env:VOICE_DIR\ear" --output_dir "$env:VOICE_DIR\listen" --quantization int8 --copy_files tokenizer.json preprocessor_config.json
```

Then start it with `& "$env:VOICE_DIR\listen-env\Scripts\python.exe" voice\listen.py` and set `LISTEN_URL=http://127.0.0.1:4011` for the API. It uses about 1 GB of memory, 1.6 GB while starting, and the processor only, so the graphics card stays free for the speaking voice. Check the phrases with `python voice/test_phrases.py`.

**Better Hindi, off by default.** With `LISTEN_HINDI=maya`, Maya Transcribe writes the Hindi, and Whisper still chooses the language and writes the English. It hears short and noisy Hindi better, but it takes about 2 GB more memory and is slower. It loads only when 4 GB is free, and Whisper takes over if it does not start or stops. It needs the model in `VOICE_DIR\ear-maya`, PyTorch in `env`, and transformers in `ear-env`. Leave it off when the computer has less than about 6 GB free with everything else running.

#### Live voice

New text, such as an AI reply, can be read aloud in the same two natural Indian voices. The API makes the sound, so the app itself stays small. Set one of these for the API and restart it:

- **Your own voice server:** run `voice/serve.py` and set `VOICE_URL`, for example `http://127.0.0.1:4010`. It uses the same Maya and Mimi models as the recordings and needs a graphics card, or a recent laptop with Intel Arc graphics. The steps are below.
- **Murf, a paid service:** set `MURF_API_KEY`. Each sentence that is read aloud is then sent to Murf, so add that to the privacy notice first. This option is tested against a stand-in only, not the real service.

Each person can listen to 20,000 letters a day (`VOICE_DAILY_LETTERS`). The newest sentences stay in memory for the next listener and are never written to disk. Without either setting, the phone's own voice reads new text.

The AI service receives the question and recent chat, never the name or account details. The app stores message counts only, not chats. A qualified person still needs to approve the notes before families rely on them.

To set up the voice server on a new computer with Intel graphics:

1. Make a folder for the voice and set `VOICE_DIR` to it. The top of `frontend/scripts/make-voice.mjs` lists what goes in. The voice server needs `maya`, `mimi`, and `env`, and step 4 also needs `same`.
2. In that folder, run `uv pip install --python env\Scripts\python.exe --target ov openvino nncf`.
3. In the project folder, run `voice\convert.py` with the Python from `env`. It writes the quick form of the model to `VOICE_DIR\fast`.
4. Run `voice\samples.py` the same way. It makes the four short samples that keep the voice and its pitch steady.
5. Run `voice\serve.py`, then set `VOICE_URL` in `backend/.env` and restart the API.

Run steps 3 and 4 once. To move to another computer, you can copy the four `before-*.npy` files from `VOICE_DIR\fast` instead of running step 4, and the voice stays exactly the same. On an NVIDIA graphics card, skip steps 2 to 4.

The app's fixed texts are recorded in advance, so they start at once. `frontend/scripts/voice-texts.mjs` lists them. After changing one, run `node scripts/make-voice.mjs` in `frontend`. Until then the live voice reads the new text.

## Optional: run with Docker

The Dockerfiles build separate images for the web app and API. If you have a running Docker engine (Linux containers on Windows), Compose can also run both images and a local PostgreSQL instance together:

```powershell
docker compose up --build --wait
docker compose ps
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). These web and API ports are only published on your own machine. Stop any copies running directly with Node first, or set `SHIVIR_WEB_PORT` and `SHIVIR_API_PORT` in a root `.env` file and rerun the build.

The Compose database is separate from any locally installed PostgreSQL. It does not publish a host port. To open its database shell, run `docker compose exec db psql -U shivir -d shivir` and type `\q` to exit. The default database credentials are for this local setup only.

After the Compose services start, migrate the container database with `docker compose exec api npm run db:migrate`. This does not touch the native PostgreSQL database.

Run `docker compose down` to stop the stack. The `postgres_data` named volume is configured to keep the database across ordinary `down` and `up` runs.

For an HTTPS pilot environment, use the separate [staging deployment guide](docs/STAGING.md). It covers migration order, mail configuration, and backup and restore checks.

## Check changes

- In `frontend/`: `npm run lint`, `npm run typecheck`, then `npm run build` and `npm test`. The build writes static files to `frontend/out/`; the tests check the exported language pages, theme behavior, color contrast, and the shared attendance and Tap draft workflow.
- In `backend/`: `npm run typecheck`, `npm test`, and `npm run build`. Run `npm start` to start the compiled API.
- With a configured local PostgreSQL connection, run `npm run db:auth:verify` after building the backend. The test checks OTP, sessions, Shivir permissions, registration, and parent links using a temporary schema and OTP inbox.
- Run `npm run db:attendance:verify` to test attendance and daily Tap, or `npm run db:integration:verify` to run all PostgreSQL checks sequentially in temporary schemas.
- Run `npm run db:pilot:verify` to rehearse demo sign-in through the parent dashboard over local HTTP. See [Pilot checks](docs/PILOT_CHECKS.md) for what it covers and the remaining staging phone checks.

## Project layout

- `frontend/`: Next.js and TypeScript. Static export keeps the same UI usable on the web and suitable for bundling in Capacitor later. Android packaging is not set up yet. Every permission request goes through `app/_components/device-access.ts`; see [the Android notes](docs/PRODUCT_FLOWS.md#android-wrapper).
- `backend/`: Fastify and TypeScript. Holds API and business logic independently of the frontend. `backend/db/` contains the SQL migrations and synthetic seed.
- `compose.yaml`: local frontend, API, and PostgreSQL services. Each app has its own Dockerfile.
- `compose.staging.yaml` and `deploy/staging/`: HTTPS proxy, migrations, backup, and restore.
- [TASKS.md](TASKS.md): quick status and next tasks.
- [ROADMAP.md](ROADMAP.md): daily tasks, completion checks, and what to work on next.
