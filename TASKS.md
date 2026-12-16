# Jain Shivir task tracker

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

- [ ] Day 17: Android packaging and on-device session checks.
- [ ] Day 18: Opt-in notifications and reminders.
- [ ] Day 19: Dharmic library. Staff upload and publish approved PDFs; members browse and read them.
- [ ] Day 20: Scheduled quiz builder with preview and sharing.
- [ ] Before quiz launch: Separate quiz staff permissions and scoped Shivir lifecycle management.
- [ ] Day 21: Scheduled quiz participation, timing, scoring, and results.
- [ ] Day 22: Live quiz lobby, timed rounds, elimination, and results.
- [ ] Day 23: Rehearse quiz load and reconnects before claiming capacity.
- [ ] Day 24: Define a Jain learning use case and content review process for AI.

Optional ideas include Google sign-in, passkeys and verified recovery, and organizer-approved private parent link requests. See [product flows](docs/PRODUCT_FLOWS.md) for permission defaults and quiz design references.
