import assert from "node:assert/strict";
import { test } from "node:test";
import { askOf, chooseChild, milestones, monthNumbers, monthOf, monthsBack, shivirPhase, weekNumbers } from "../app/_components/child-days.ts";
import { familyMessages } from "../app/_i18n/family-messages.ts";

const today = "2026-12-28";
const day = (date, attendance = null, tap = null) => ({ date, attendance, tap: tap && { code: tap, labels: { en: tap, hi: tap, hinglish: tap } } });

test("the child switcher keeps the chosen child and falls back when access changes", () => {
  const first = { childId: "first", shivirId: "one", displayName: "Sample Child", shivirName: "First Shivir", today: null };
  const second = { ...first, childId: "second", shivirId: "two" };
  assert.equal(chooseChild([first, second], ""), first);
  assert.equal(chooseChild([first, second], "second"), second);
  assert.equal(chooseChild([first], "second"), first);
  assert.equal(chooseChild([], "first"), undefined);
});

test("the page knows whether the Shivir is still to come, running, or over", () => {
  const shivir = { name: "Sample", place: null, startsOn: "2026-12-26", endsOn: "2026-12-30", archived: false, contact: null };
  assert.deepEqual(shivirPhase(shivir, today), { kind: "running", day: 3, days: 5 });
  assert.deepEqual(shivirPhase(shivir, "2026-12-30"), { kind: "running", day: 5, days: 5 });
  assert.deepEqual(shivirPhase(shivir, "2026-12-31"), { kind: "over" });
  assert.deepEqual(shivirPhase(shivir, "2026-12-25"), { kind: "before", days: 1 });
  assert.deepEqual(shivirPhase({ ...shivir, archived: true }, today), { kind: "over" });
  assert.deepEqual(shivirPhase({ ...shivir, startsOn: null, endsOn: null }, today), { kind: "running", day: null, days: null });
});

test("the week counts only marked days and compares the child only with the week before", () => {
  const before = [day("2026-12-16", "present"), day("2026-12-17", "absent"), day("2026-12-18", "absent")];
  const now = [day("2026-12-22", "present"), day("2026-12-27", "present", "upvas"), day(today, "absent")];
  assert.deepEqual(weekNumbers([...before, ...now], today), { present: 2, absent: 1, tap: 1, marked: 3, all: false, better: true });
  assert.equal(weekNumbers(now, today).better, false, "nothing to compare with");
  assert.equal(weekNumbers([...before.map((entry) => ({ ...entry, attendance: "present" })), ...now], today).better, false);
  assert.deepEqual(weekNumbers([], today), { present: 0, absent: 0, tap: 0, marked: 0, all: false, better: false });
  // Eight days ago belongs to the week before.
  assert.equal(weekNumbers([day("2026-12-21", "present")], today).marked, 0);
});

test("a month counts its own days, and the calendar opens on the newest month with an entry", () => {
  const days = [day("2026-11-30", "present"), day("2026-12-01", "present"), day("2026-12-31", "absent", "ekasana")];
  assert.deepEqual(monthNumbers(days, "2026-12"), { present: 1, absent: 1, tap: 1 });
  assert.equal(monthsBack("2026-12", today), 0);
  assert.equal(monthsBack("2026-10", today), 2);
  assert.equal(monthsBack("2020-01", today), 12);
  assert.equal(monthOf(today, 0), "2026-12");
  assert.equal(monthOf("2027-01-31", 1), "2026-12");
});

test("milestones are only ever reached, and Tap never asks for more", () => {
  const none = { present: 0, absent: 4, row: 0, bestRow: 0, tapDays: 0, firstDay: null };
  assert.deepEqual(milestones(none), []);
  assert.deepEqual(milestones({ ...none, present: 1, bestRow: 1 }), [{ kind: "first", count: 1 }]);
  assert.deepEqual(milestones({ ...none, present: 12, bestRow: 8, tapDays: 9 }), [{ kind: "days", count: 10 }, { kind: "row", count: 7 }, { kind: "tap", count: 1 }]);
});

test("the evening question stays for a day, and every language has the same ones", () => {
  const { questions } = familyMessages.en.ask;
  assert.equal(askOf(questions, today), askOf(questions, today));
  assert.notEqual(askOf(questions, today), askOf(questions, "2026-12-29"));
  for (const locale of ["hi", "hinglish"]) assert.equal(familyMessages[locale].ask.questions.length, questions.length);
});
