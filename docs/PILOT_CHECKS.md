# Pilot checks

## Local rehearsal

Use the [local PostgreSQL setup](../README.md#set-up-native-postgresql). From `backend/`, run `npm run build` and `npm run db:pilot:verify`. The pilot test creates its own schema, uses synthetic accounts and a temporary OTP inbox, and removes both afterward. It exercises:

1. Sign in as an organizer using the demo OTP, register a child, and find the child in the roster.
2. Save attendance with the confirmation deliberately interrupted. Retry and check that there is still just one saved change. Record Daily Tap for the same date.
3. Sign out, then sign in as another adult. Check that this account cannot open the child or change organizer records.
4. Sign in with the mobile number saved for the child and confirm that the correct date, attendance mark, and Tap appear. Sign out and confirm that the old session no longer works.

Run `npm run db:integration:verify` for the wider database regression suite. From `frontend/`, run `npm run lint`, `npm run typecheck`, `npm run build`, and `npm test` for locale, layout, and draft behavior checks.

## Phone checks before the pilot

Use a staging build over HTTPS with test accounts and synthetic data. The local demo OTP mode is limited to loopback, so it cannot exercise signed-in screens on a separate phone. Automated checks do not replace this device pass.

- [ ] On a phone, sign up with a number that is not saved for any child. Confirm that the account has no staff privileges or child data, and that **Family** explains what to do. Then sign up with a saved number and confirm that the child is there. Correct that number as staff and confirm that the child disappears for the old one.
- [ ] Request an OTP and check that **Resend code** shows the wait and cannot send again in the first 60 seconds. Try from a second browser tab and on a slow connection. Check that the newest code replaces the old one.
- [ ] Check sign-in, signup contact, OTP, and profile at a 360 × 640 CSS-pixel viewport with the keyboard closed. On the profile, change the state and verify that the city resets. At 320 × 568, with the keyboard open, or at 200% zoom, confirm that all actions can be reached by scrolling vertically. On a short landscape phone, confirm the desktop welcome panel stays hidden.
- [ ] Check that an organizer can sign in to a provisioned account and that a Shivir admin can grant and remove organizer access only for their Shivir. Confirm an admin cannot grant themselves staff access through the app.
- [ ] Register two children in the roster, record attendance and Daily Tap, then check the **Family** page as a parent. Switch between two linked children and confirm their records don't mix. Choose **This is not my child** and confirm that staff see the child under **Numbers to check**.
- [ ] Try a save while the connection drops. Check that the screen keeps the edits and that retrying does not duplicate the change.
- [ ] At a narrow mobile width, check English, Hindi, and Hinglish and both light and dark themes. Check that forms, menus, and the roster fit without sideways scrolling and remain usable with larger text.
