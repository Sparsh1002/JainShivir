# Jain Shivir product flows

## One sign-in, different workspaces

- **Returning adult:** Choose email or phone, enter the OTP, and go straight to the tools already assigned to the account. Nobody chooses a role at sign-in.
- **New adult:** Verify email or mobile first, then fill a single profile form with name, age, Indian state or union territory, city, and privacy acknowledgement. Email-first signup asks for a contact mobile; phone-first signup leaves email optional. The extra contact stays unverified and does not change sign-in or child access. Existing email users can sign in by email and separately verify a phone from that same account.
- **Organizer:** Register the child and record the parent's mobile number after checking it directly with them. A successful phone verification shows all matching children in **Family**, with read-only attendance and Tap history. Existing email invitations still work. No public child lookup.
- **Number corrections:** Changing or removing a number removes its phone-based access immediately. It does not undo a separate email invitation. An unclaimed assignment expires after 30 days; an organizer can reconfirm it. Once claimed, it belongs to that verified account and does not automatically transfer to a different account. SMS verifies possession, not legal guardianship. Before production, define how families report lost or recycled numbers and how staff revoke or recover access.

## Permission defaults for the next modules

Role assignments are made by staff, not by contact type or UI selection. Use named roles for the first release instead of a screen full of individual permission checkboxes. Keep Shivir, scheduled quiz, and live quiz permissions independent. Treat permissions as a combination of **action and scope**; enforce them on every API request. Hiding a button only simplifies the interface.

- **Super admin:** Platform-wide role assignment, creating and archiving Shivirs, managing quiz staff, and audited access for operational exceptions. Today, the app only implements staff-role management for this role. Do not silently give it unrestricted access to family data when adding new screens. Require a stronger sign-in method than SMS alone for privileged actions before production.
- **Shivir admin:** Configure Shivir details, dates, and organizer assignments for that Shivir. Prefer archive and restore over hard deletion once children or attendance exist.
- **Organizer:** Add and edit children, parent contact, attendance, and Tap inside assigned Shivirs. Give new-Shivir creation as a separate permission if organizers need it; being assigned to one Shivir should not grant platform-wide creation. An organizer granted creation can be assigned to the Shivir they create in the same transaction.
- **Scheduled quiz admin:** Draft, preview, publish, and cancel scheduled quizzes in the assigned scope. Can see that quiz's results. No child records or live-session controls by default.
- **Live quiz host:** Configure and run assigned live events, view event results, and resolve exceptions with an audit trail. No Shivir or unrelated quiz access by default.
- **Member or linked parent:** Use released learning materials and eligible quizzes. A parent relationship grants read access only to linked children, never write or staff access.

## Quiet app UI

Show only destinations that work and are relevant to the account. Phones use bottom navigation; laptops use a sidebar and a wider workspace. Add **Quizzes** and **Library** when those destinations exist. Keep settings, longer forms, and documents scrollable. Login and signup stay in short steps. On touch screens, suppress selection and the context menu on navigation controls, while keeping copy, paste, and accessibility behavior in inputs, OTPs, and reading content.

Use the Ahimsa mark and matching theme for the eventual Android splash. The web session check uses a compact loading indicator and respects reduced motion. Prefer system fonts, bundled small assets, and loading quiz or PDF code only on demand. Check bundle size and real-device startup before adding a UI library.

## Quiz screens and fairness

1. **Staff setup:** Details → questions → preview → publish. Start with title, mode, start time and timezone, and configurable seconds per question (for example 10). Add answers, ordering, and correct choices in the editor. Show reminders and eligibility in the preview so staff can catch mistakes.
2. **Player:** Upcoming quiz → opt-in reminder → lobby → one question with a visible timer and clear answer controls → result. In live mode, an eliminated player sees an explanation and can stay in a spectator view. Decide tie, lifeline, and reconnection rules before hosting a public event.
3. **Server owns the result:** The displayed timer comes from a server deadline. The server accepts at most one answer per player per question, validates eligibility and deadline, handles retries without duplicate scoring, and rejects late or ineligible answers. Never include the answer key in the question sent to a device. Reveal it after the round closes. Test clock drift, reconnects, and real load; these measures reduce cheating but cannot prevent outside help.

### Quiz design reference: DigiQuiz

[DigiQuiz.fun](https://www.digiquiz.fun/) documents a simple **Create → Share → Play** flow and a [single code entry page](https://www.digiquiz.fun/start). `digiquiz.com` showed a parked domain when checked, so this is a similarly named reference, not a confirmed match.

- **Scheduled quiz first:** On the **Quizzes** screen, separate upcoming, open, and completed quizzes. Organizers create, preview, publish, and copy a link. The link opens that quiz directly after the existing Shivir sign-in. Opening a link does not grant eligibility.
- **Live quiz next:** Offer a join link or short code, with a QR code as a convenient in-person option. Show the start time and a clear waiting state in the lobby. A separate projector view can show the join code, questions, timer, and results without exposing names, phone numbers, or child records. Use display names or aliases if showing a group leaderboard.
- **Keep it Shivir-specific:** Show Jain topic labels and short explanations after answers are released. Keep organizer results separate from the player view. Skip lead capture and AI-generated quizzes in the first version.

References: [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) · [NIST digital identity guidance on SMS and phone verification](https://pages.nist.gov/800-63-4/sp800-63b.html).
