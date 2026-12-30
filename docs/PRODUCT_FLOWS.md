# Jinalya product flows

## One sign-in, different workspaces

- **Returning adult:** Choose email or phone, enter the OTP, and go straight to the tools already assigned to the account. Nobody chooses a role at sign-in.
- **New adult:** Choose Shravak or Shravika and a face, verify email or mobile, then fill a single profile form with name, date of birth, Indian state or union territory, city, and privacy acknowledgement. Email-first signup asks for a contact mobile; phone-first signup leaves email optional. The extra contact stays unverified and does not change sign-in or child access. Existing email users can sign in by email and separately verify a phone from that same account.
- **Organizer:** Register the child with the parent's mobile number, which is required. The number is shown large so it can be read to the parent before saving. Everyone who has verified that number sees the child on **Family**, whichever came first, the child or the account. There are no invitation codes and no public child lookup.
- **Parent:** **Family** shows one child at a time: today, the day's programme, the last seven days, the month with details for each day, and totals so far. It holds only what is about the child. Notices stay in the bell, and the history is part of the calendar. A child is never compared with others.
- **Number corrections:** Access is worked out from the saved and verified number on every read. Correcting or removing a number changes access at once, and a saved number does not expire. **This is not my child** hides the child for that account and asks staff to check the number. People linked by an earlier invitation code keep access until staff end it. A child has one number, so a second parent needs the same one. SMS verifies possession, not legal guardianship. Before production, define how families report lost or recycled numbers.

## Permission defaults for the next modules

Role assignments are made by staff, not by contact type or UI selection. Use named roles for the first release instead of a screen full of individual permission checkboxes. Keep Shivir, timed quiz, and live quiz permissions independent. Treat permissions as a combination of **action and scope**; enforce them on every API request. Hiding a button only simplifies the interface.

- **Super admin:** Platform-wide role assignment, creating and archiving Shivirs, managing quiz staff, and audited access for operational exceptions. The app implements staff-role management and Shivir details for this role. Do not silently give it unrestricted access to family data when adding new screens. Require a stronger sign-in method than SMS alone for privileged actions before production.
- **Shivir admin:** Configure Shivir details and dates, and appoint organizers, quiz admins, and live quiz hosts for that Shivir. Only a super admin appoints Shivir admins. Prefer archive and restore over hard deletion once children or attendance exist.
- **Organizer:** Add and edit children, parent contact, attendance, and Tap inside assigned Shivirs. Give new-Shivir creation as a separate permission if organizers need it; being assigned to one Shivir should not grant platform-wide creation. An organizer granted creation can be assigned to the Shivir they create in the same transaction.
- **Quiz admin:** Draft, preview, publish, and cancel timed quizzes, their own and those of colleagues with the same role in the same team. Can see and download the results. No child records or live-session controls by default.
- **Live quiz host:** Make and run live quizzes, their own and those of colleagues with the same role in the same team. Can see and download the results. No Shivir or unrelated quiz access by default.
- **Member or linked parent:** Use released learning materials and eligible quizzes. A parent relationship grants read access only to linked children, never write or staff access.

## Quiet app UI

Show the same pages in the same order to everyone. Roles only add to them: attendance, Tap, and registration on the **Shivir** page for organizers, **Staff** for admins, and extra buttons such as **Manage** on the Quizzes page and **Post a notice** in the bell's panel. Phones use bottom navigation with at most five tabs. The tabs are Home, Shivir, Ask Sadhu ji, Quizzes, and Library. **Ask Sadhu ji** is the raised button in the center, and the picture at the top right opens **Profile**. It groups personal details, contact and sign-in, sections that do not fit, app settings, and help, with sign out at the end. Each detail opens its own short form, and **Edit all** opens them together. Tapping the picture on Profile opens the photo screen: take a photo, choose one, or make a Jain avatar. Shravak or Shravika is asked once at signup, and after that it is the first choice inside the Jain avatar and nowhere else. The photo, about line, date of birth, and place are visible only to their owner. The open section is part of the address, so refresh, the back button, and a language change keep people where they were. Tablets and laptops use a header with search, notices, and the account, above a side menu that lines up with the page. People can make the menu smaller. The bar is hidden during a quiz so a stray tap does not leave it. Keep settings, longer forms, and documents scrollable. Login and signup stay in short steps. Like a phone app, screens have no text selection and no right-click menu. Inputs, codes, and video keep both, and long text has its own Copy or Share button.

Use the supplied emblem and matching theme for the eventual Android splash. The web session check uses a compact loading indicator and respects reduced motion. Use the self-hosted theme fonts and bundled artwork, honor reduced motion, and keep loading quiz or PDF code only on demand. Check bundle size and real-device startup before adding a UI library.

## Quiz screens and fairness

1. **Staff setup:** Details → time and rules → questions → review → publish. Start with title, mode, start time and timezone, and configurable seconds per question (for example 10). Add answers, ordering, and correct choices in the editor. Show reminders and eligibility in the preview so staff can catch mistakes.
2. **Player:** Upcoming quiz → register → opt-in reminder → lobby → one question with a visible timer and clear answer controls → result. The name comes from the profile; nobody types one, and others see a short name such as "Asha S."
3. **Server owns the result:** The displayed timer comes from a server deadline. The server accepts at most one answer per player per question, validates eligibility and deadline, handles retries without duplicate scoring, and rejects late or ineligible answers. Never include the answer key in the question sent to a device. Reveal it after the round closes. Test clock drift, reconnects, and real load; these measures reduce cheating but cannot prevent outside help.

4. **Registration:** People can register for several quizzes. Registered people get a reminder before the start and join an open live lobby without typing the code. Registration closes when the quiz starts.
5. **Languages:** Staff write in one language and can add the other two. Hindi can be turned into Hinglish by rule, without AI. Other translations are typed or suggested by AI, and staff check them before publishing. Each player chooses a language, and everyone is scored on the same options.
6. **Hosts:** One device hosts a live quiz at a time. A colleague with the same role in the same team can take over after confirming. Closing a lobby before the start keeps the quiz and its registrations.
7. **Live start:** The lobby opens 15 minutes before the start. The quiz starts by itself, and is called off if nobody comes within 30 minutes. If the host is gone for 20 seconds, it goes on without them.
8. **Elimination, if the maker chooses it:** A wrong answer or the lowest scores put a player out. There are no lives and no lifelines. If a question would put everyone out, nobody goes. One lost connection per person is forgiven. People who are out can keep answering for practice, without points.

### Quiz design reference: DigiQuiz

[DigiQuiz.fun](https://www.digiquiz.fun/) documents a simple **Create → Share → Play** flow and a [single code entry page](https://www.digiquiz.fun/start). `digiquiz.com` showed a parked domain when checked, so this is a similarly named reference, not a confirmed match.

- **Timed quiz:** On the **Quizzes** screen, separate upcoming, open, and completed quizzes. Quiz staff create, preview, publish, and copy a link, which opens that quiz after sign-in. A quiz belongs to no Shivir, so everyone signed in can take part.
- **Live quiz results:** After each question, show how everyone answered, then the top five. Tell people outside the top places their own place privately. The host decides when the big screen moves on. End with the podium, then a review of every question.
- **Joining a live quiz:** By link, QR code, or a code of six letters and numbers. The lobby shows the start time and who is waiting. Only short names and avatars appear there and in the ranking, never full names, phone numbers, or child records.
- **Keep it Jain:** Show Jain topic labels and short explanations after answers are released. Keep organizer results separate from the player view. Skip lead capture. AI may suggest draft questions, but staff check and publish every quiz that others play.

## Results, leaderboard, and history

- **My quizzes** follows the whole path: registered, in progress, finished, passed, and won. A score stays hidden until the quiz closes, unless staff chose to show it at the finish.
- **The ranking** adds up results for the week, the month, or all time. It can rank by points, accuracy, speed, or quizzes played. Accuracy and speed need at least five questions, so one lucky answer cannot lead. Weeks start on Monday, India time. Staff can leave a quiz out.
- **Results and export** are for the maker, colleagues with the same role in the same team, and super admins: full names, times, scores, and answers, as Excel or CSV. The files have no phone numbers or birth dates.

## Library

- **The shelf** shows books by their covers, with **Continue reading** first. Tapping a cover opens it, and the three dots under it hold everything else.
- **Downloads** are for PDFs only. A download belongs to one account on one phone, and another person on a shared phone never sees it. **Library → Downloads** shows the space used, opens them, and removes them. Without internet they open for 7 days after the server last confirmed the login (`offlineDays` in `offline-rules.ts`). Signing out removes them.
- **Without internet** the app opens from the phone. A strip at the top says so, content that cannot load explains why and tries again by itself, and forms keep what was typed. Attendance and Daily Tap marks stay on the screen but are not sent later by themselves.

## Notices and the activity log

- **The bell** opens a small panel with staff notices, events, quiz updates, and new library items. It is the only place for them: no page repeats them. Each notice names its Shivir. Staff also post, schedule, and delete notices there. Daily reminders are private and live in **Profile → Settings**.
- **Feedback** is written from the end of **Profile**: a category and up to 1000 characters, at most 5 an hour. It belongs to no Shivir, so only super admins read it, under **Staff → Feedback**. It is deleted with the account, and after a year at the latest. **Download my details** gives people their own messages.
- **The activity log** records every change and sign-in with a name, a time, and the item, never the content. The privacy policy tells people about it.
- **Usage and faults** are recorded too. The records are never shown in the app; the [dashboard](#dashboard) shows only totals. Parents, children, and people of unknown age are only counted per day, without their account. See [Records and logs](LOGS.md).

## Dashboard

- **Who sees it:** Organizers and Shivir admins see their own Shivirs. With several, they start with all of them together and can open one. A super admin sees every Shivir that is not archived. Nobody else has the page, and the API answers them with 404. Opening it goes into the audit records.
- **Names of children** appear only for organizers of that Shivir. Shivir admins and super admins get the number.
- **Order:** today, children to check on (absent on the last two or more marked days), and open tasks. Below are attendance, quizzes, Tap, registrations, parents, and the app, for today, 7 days, or the whole Shivir. A card appears once it has something to say.
- **Small numbers:** Groups under 5 children are joined with others in the attendance comparison. A quiz average needs 5 people, and a hard question 5 answers from a closed quiz. Usage totals below 5 say "under 5", and only a super admin sees them.
- **Never add** one person's use of the app, a ranking or comparison of children, or a list of records.

## When a login ends

A sign-in page covers the whole app, and reading aloud, music, video, and the microphone stop. When the same person signs in again, everything not yet saved is still there, and an interrupted save is sent once. When someone else signs in, it is deleted. Without internet this page does not appear, so downloads still open.

## Daily practice

- **Verse of the day:** From Shwetambar Agams that the Sthanakvasi tradition accepts, with the source shown. A qualified person approves each verse and meaning.
- **Sadhana checklist:** Private, stored on the device, and never ranked.
- **Samayik and Navkar jaap:** Two cards of the same size, each with a figure that follows the person's avatar, and each can fill the screen. How to prepare is explained in Help.

## Ask Sadhu ji

- **Practice, not competition:** Under **Quizzes**, not in the chat. Untimed questions with an explanation after each answer. Scores are private and only feed the person's own streak.
- **Honest from the start:** The first message says that this is an AI helper, that it can be wrong, and where a question goes. There is no separate information page.
- **References on request:** Only when the person asks for a source, book, video, or link, and only from checked lists. If there is none, it says so.
- **Two teachers:** Sadhu ji (man's voice) answers people with a Shravak avatar or none, and Sadhvi ji (woman's voice) people with a Shravika avatar. The switch in the three-dot box wins over the avatar, for each account on a device. Name, picture, words, and voice always belong together, and the button, search, and all labels change with them.
- **Voice only on a tap:** Any message from the teacher, also the first one and a refusal, is read aloud only when the person taps the speaker under it. Quiz questions are the same: each has a speaker of its own.
- **Options in one small box:** Answer length, what is remembered, privacy, and **Delete chat**, which asks once.
- **Dharma only:** Other questions get a polite refusal, and the server enforces this, not only the prompt.
- **Privacy:** Chats stay in the browser tab and are cleared on sign-out. Names, account details, and child records never go to the AI service.

References: [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) · [NIST digital identity guidance on SMS and phone verification](https://pages.nist.gov/800-63-4/sp800-63b.html).

## Android wrapper

Nothing here has been tested on Android yet. Location, microphone, and notifications work only on an `https` address or inside a wrapper that counts as secure. On a plain `http://192.168...` address, phones refuse all three.

| Feature | Android permission | In a Capacitor WebView | In a Trusted Web Activity (Chrome) |
| --- | --- | --- | --- |
| Internet, API | `INTERNET` | Works | Works |
| Pachkhan times | `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION` | Declare both; the WebView then asks | Turn on location delegation |
| Asking by voice | `RECORD_AUDIO` | The WebView has no speech recognition, so this needs a native plugin. The button stays hidden without it. | Works |
| Reminders and notices | `POST_NOTIFICATIONS` (Android 13 and later) | The WebView has no web push, so this needs a native push plugin | Turn on notification delegation |
| Profile photo | `CAMERA`, only if the wrapper opens the camera itself | The file picker needs no permission | Works |
| Vibration, screen on | `VIBRATE`, `WAKE_LOCK` | Declare `VIBRATE`; test keeping the screen on | Works |

A Trusted Web Activity needs fewer native parts, because it runs the hosted site in Chrome. Capacitor bundles the files in the app, so it opens faster on a weak connection. Decide on Day 17, before connecting the plugins. `device-access.ts` is the one file that would call them.
