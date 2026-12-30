# Jinalya task tracker

Start a session by asking: **Continue with the first unchecked task in `TASKS.md`.** Read the matching day in [ROADMAP.md](ROADMAP.md) for scope and acceptance checks. Use this file for the quick status and the roadmap for the detailed record. Mark work complete only after its checks pass.

## Core pilot

- [x] Days 1–4: Project foundation, Docker files, PostgreSQL migrations, and responsive multilingual UI.
- [x] Days 5–8: OTP sign-in, scoped roles, child registration, and private parent invitations.
- [x] Days 9–12: Attendance, Daily Tap, and the read-only parent dashboard.
- [x] Day 13: Rehearse the full organizer-to-parent journey locally, including an interrupted save.
- [x] Day 14: Adult signup, verified phone linking, and staff role management. The local demo supports email or phone verification before the India profile form.
- [x] Day 15, local rehearsal: Build both images, exercise HTTPS and migrations, verify database persistence, and restore a backup into a separate database.
- [ ] Day 15, remote staging: Pick the staging host and domain, verify live OTP delivery, and complete the physical-phone walkthrough. See [the staging guide](docs/STAGING.md) and [pilot checks](docs/PILOT_CHECKS.md).
- [ ] Day 16: Run a small pilot with organizers and parents; record issues and feedback.

## After the web pilot

- [ ] Day 17: Android packaging, permissions, and on-device session checks. See [the Android notes](docs/PRODUCT_FLOWS.md#android-wrapper).
- [x] Day 18, local: Opt-in quiz reminders.
- [ ] Day 18, remote: Confirm that a reminder reaches a real phone.
- [x] Day 19: Dharmic library. Staff upload and publish approved PDFs; members browse and read them.
- [x] Day 20: Timed quiz builder with preview and sharing.
- [x] Before quiz launch: Separate quiz staff permissions and scoped Shivir lifecycle management.
- [x] Day 21: Timed quiz participation, timing, scoring, and results.
- [x] Day 22: Live quiz lobby, timed rounds, elimination, and results.
- [x] Day 23, one machine: Rehearse quiz load and reconnects with up to 5,000 simulated players.
- [ ] Day 23, remote: Repeat the rehearsal on the staging host over a real network before claiming capacity.
- [ ] Before families use quizzes or the library: Have a qualified person approve the religious content. The sample questions are placeholders.
- [x] Day 24, local: Ask Sadhu ji chat, practice quizzes, and suggested quiz questions, with sources and a study notes mode.
- [x] Quiz registration, three-language quizzes, notices, and host take-over.
- [x] Dharma-only chat with a message limit, voice input, and signed history.
- [x] Searchable help, sample privacy and terms text, and opening music with a switch.
- [x] Videos in the library, notices and events, daily reminders, and pachkhan times.
- [x] My quizzes, pass marks, weekly and monthly leaderboard, and results export.
- [x] Activity log of every change and sign-in.
- [x] Hindi-first app, verse of the day, sadhana checklist, recorded Indian voices, notice panel, and leaderboard filters.
- [x] In-app PDF reader and video player, live ranking, podium, question review, QR joining, and sample players for trying a live quiz alone.
- [x] New voices trained on Indian speakers, for Hindi and Indian English.
- [x] Website header, search, and aligned menu; Jain people as avatars; monthly sadhana with own niyams; verse pictures for sharing.
- [x] Live natural voice for AI replies, from an own voice server or Murf.
- [x] Jinalya name and wordmark, Shivir page for everyone, eight faces for each of Shravak and Shravika, and new muhpatti designs.
- [x] Downloads, opening the app without internet, and clear messages when something cannot load or save.
- [x] Chat options, deleting the chat, references on request, and reading aloud only on a tap.
- [x] Shivir programme, children's groups, own Tap entries, absence notices, and downloads of attendance and Tap.
- [x] Children linked by the parent's verified mobile number, without invitation codes, and a page for parents about each child.
- [x] Sadhu ji and Sadhvi ji by avatar or switch, a sign-in page over the app when a login ends, and usage and fault records ([Records and logs](docs/LOGS.md)).
- [x] Quizzes without a Shivir, with profile names, automatic start, elimination without lives, and exports of every answer.
- [x] Dashboard for organizers and admins, and feedback from every person with a list for super admins.
- [x] Help, privacy, terms, account deletion, and sign-up notice rewritten to match the finished app.
- [ ] Try installing, downloads, and opening without internet on real Android and iPhone devices.
- [ ] Before going online: Choose where the live voice runs, on a server with a graphics card or with Murf, and test it there.
- [ ] Have a qualified person approve the Sadhu and Sadhvi figures and the names Ask Sadhu ji and Ask Sadhvi ji, the verses, study notes, Hindi wording, and how the Jain figures are dressed.
- [ ] Listen to the Navkar and reading voices on real Android and iPhone devices. Replace the mantra with an approved recording if the Shivir has one.
- [ ] Before families sign up: Fill in `operator` in `frontend/app/_i18n/privacy-text.ts` (name, address, email, and the person for complaints), and have a lawyer and the Sangh approve the privacy policy, terms, and sign-up notice.
- [ ] Day 24, remote: Choose an AI service, check its data terms, and review its answers in all three languages.
- [ ] Before families use Ask Sadhu ji: Have a qualified person approve the study notes.

Optional ideas include Google sign-in, passkeys and verified recovery, and a second parent's number for a child. See [product flows](docs/PRODUCT_FLOWS.md) for permission defaults and quiz design references.
