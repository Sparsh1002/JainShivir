import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { firstBirthDate, latestBirthDate } from "../app/_components/birth-date.ts";
import { clockText, dayName, dayRange, daysAway, fullDay, indiaDay, momentField, momentText, monthNames, monthTitle, shortDay, timeText, weekdayOf, weekLetters, weekNames } from "../app/_components/dates.ts";
import { addDays, addMonths, allowed, dayAtKey, daysIn, digitsOf, monthWeeks, stepAtKey, timeAt, typeHour, typeMinute, withHour, within, yearsAround } from "../app/_components/picker-days.ts";
import { placeBeside } from "../app/_components/picker-place.ts";
import { pickerMessages } from "../app/_i18n/picker-messages.ts";

const now = Date.parse("2026-12-27T12:00:00Z");
const languages = ["en", "hi", "hinglish"];
const zones = ["Asia/Kolkata", "America/Los_Angeles", "Pacific/Kiritimati", "UTC"];
function inZones(check) {
  const own = process.env.TZ;
  try {
    for (const zone of zones) { process.env.TZ = zone; check(zone); }
  } finally {
    if (own === undefined) delete process.env.TZ; else process.env.TZ = own;
  }
}

test("each kind of date and time has one form in every language", () => {
  assert.deepEqual(languages.map((language) => shortDay("2026-12-27", language, now)), ["Sun, 27 Dec", "रवि, 27 दिसंबर", "Ravi, 27 Dec"]);
  assert.equal(shortDay("2027-01-02", "en", now), "Sat, 2 Jan 2027");
  assert.deepEqual(languages.map((language) => fullDay("1964-03-08", language)), ["8 March 1964", "8 मार्च 1964", "8 March 1964"]);
  assert.equal(fullDay("2028-02-29", "en"), "29 February 2028");
  assert.equal(monthTitle("2026-12", "en"), "December 2026");
  assert.deepEqual(["00:05", "09:00", "12:00", "18:30", "23:59"].map(clockText), ["12:05\u00a0am", "9:00\u00a0am", "12:00\u00a0pm", "6:30\u00a0pm", "11:59\u00a0pm"]);
  assert.equal(dayRange("2026-12-25", "2026-12-31", "en", now), "25–31 Dec");
  assert.equal(dayRange("2026-11-28", "2026-12-02", "en", now), "28 Nov – 2 Dec");
  assert.equal(dayRange("2026-12-28", "2027-01-02", "en", now), "28 Dec 2026 – 2 Jan 2027");
  assert.equal(dayRange("2026-12-25", "2026-12-25", "hi", now), "25 दिसंबर");
  assert.deepEqual([-1, 0, 1, 3].map((days) => daysAway(days, "en")), ["Yesterday", "Today", "Tomorrow", "In 3 days"]);
  assert.equal(dayName("2027-01-01", "2026-12-31", "hinglish"), "Kal");
  // The language and its tag give the same words.
  assert.equal(shortDay("2026-12-27", "hi-Latn", now), shortDay("2026-12-27", "hinglish", now));
  for (const language of languages) assert.deepEqual([monthNames(language).length, weekNames(language).length, weekLetters(language).length], [12, 7, 7]);
});

test("no time zone moves a day, and a moment follows the clock of the device", () => {
  inZones((zone) => {
    assert.equal(fullDay("2026-01-01", "en"), "1 January 2026", zone);
    assert.equal(weekdayOf("2026-12-27"), 6, zone);
    assert.equal(addDays("2026-03-08", 1), "2026-03-09", zone);
    assert.equal(monthWeeks("2026-11-01").flat().filter(Boolean).length, 30, zone);
    // What a field shows is the same moment again when it is saved.
    assert.equal(new Date(momentField("2026-12-27T13:00:00.000Z")).toISOString(), "2026-12-27T13:00:00.000Z", zone);
    assert.equal(timeText("2026-12-27T01:35:00Z", "Asia/Kolkata"), "7:05\u00a0am", zone);
  });
  process.env.TZ = "Asia/Kolkata";
  assert.equal(momentText("2026-12-27T19:00:00Z", "en", now), "Mon, 28 Dec, 12:30\u00a0am");
});

test("today changes at midnight in India", () => {
  assert.equal(indiaDay(Date.parse("2026-12-27T18:29:59Z")), "2026-12-27");
  assert.equal(indiaDay(Date.parse("2026-12-27T18:30:00Z")), "2026-12-28");
  assert.equal(indiaDay(Date.parse("2026-12-31T18:30:00Z")), "2027-01-01");
});

test("leap days and the ends of months", () => {
  assert.deepEqual([1900, 2000, 2026, 2028].map((year) => daysIn(year, 2)), [28, 29, 28, 29]);
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2028-02-29", -12), "2027-02-28");
  assert.equal(addMonths("2026-01-15", -1), "2025-12-15");
  const weeks = monthWeeks("2028-02-10");
  assert.ok(weeks.every((week) => week.length === 7));
  assert.equal(weeks.flat().filter(Boolean).at(-1), "2028-02-29");
  // 1 February 2028 is a Tuesday, in weeks that start on Monday.
  assert.equal(weeks[0].indexOf("2028-02-01"), 1);
});

test("limits, and the years of a birth date", () => {
  const limits = { min: "2026-12-10", max: "2026-12-20" };
  assert.deepEqual(["2026-12-09", "2026-12-10", "2026-12-20", "2026-12-21"].map((day) => allowed(day, limits)), [false, true, true, false]);
  assert.deepEqual(["2026-01-01", "2026-12-15", "2030-01-01"].map((day) => within(day, limits)), ["2026-12-10", "2026-12-15", "2026-12-20"]);
  const adult = yearsAround("1991-12-27", { min: firstBirthDate, max: latestBirthDate() });
  assert.equal(adult[0], 1900);
  assert.equal(adult.at(-1), Number(indiaDay().slice(0, 4)) - 18);
  const child = yearsAround("2016-12-27", { min: firstBirthDate, max: "2026-12-27" });
  assert.equal(child.at(-1), 2026);
  assert.equal(yearsAround("2026-12-27", {}).length, 25);
  // A date of birth always gives its limits. Without them the years would stop near the first one shown.
  for (const [file, text] of sources) for (const [field] of text.matchAll(/<DateField[^>]*?\sbirth[\s=][\s\S]*?\/>/g)) assert.match(field, /min=\{firstBirthDate\}[\s\S]*max=/, file);
});

test("the keys of the date picker", () => {
  const day = "2026-12-30";
  const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].map((key) => dayAtKey(day, key, false));
  assert.deepEqual(keys, ["2026-12-29", "2026-12-31", "2026-12-23", "2027-01-06", "2026-12-28", "2027-01-03", "2026-11-30", "2027-01-30"]);
  assert.deepEqual(["PageUp", "PageDown"].map((key) => dayAtKey(day, key, true)), ["2025-12-30", "2027-12-30"]);
  assert.equal(dayAtKey(day, "a", false), null);
  assert.equal(stepAtKey("ArrowDown", 4), 4);
  assert.equal(stepAtKey("a", 4), 0);
});

test("any minute can be typed, also with Hindi digits", () => {
  assert.equal(typeHour("18:30", "7"), "19:30");
  assert.equal(typeHour("06:30", "12"), "00:30");
  assert.equal(typeHour("06:30", "19"), "19:30");
  assert.equal(typeHour("18:30", "0"), "00:30");
  assert.equal(typeHour("18:30", "24"), null);
  assert.equal(typeMinute("18:30", "43"), "18:43");
  assert.equal(typeMinute("18:30", "60"), null);
  assert.equal(digitsOf("४३"), "43");
  assert.equal(withHour("06:30", 6, true), "18:30");
  assert.deepEqual([timeAt(1440), timeAt(-1)], ["00:00", "23:59"]);
});

test("the picker stays inside the window and never covers its field", () => {
  const view = { width: 1366, height: 768 };
  for (let left = 0; left <= 1206; left += 67) for (let top = 0; top <= 720; top += 24) for (const size of [{ width: 352, height: 490 }, { width: 352, height: 900 }]) {
    const field = { left, top, right: left + 160, bottom: top + 48 };
    const spot = placeBeside(field, size, view);
    const place = `${left} ${top} ${size.height} ${spot.side}`;
    assert.ok(spot.left >= 0 && spot.left + size.width <= view.width && spot.top >= 0 && spot.top + spot.height <= view.height, place);
    assert.ok(spot.left >= field.right || spot.left + size.width <= field.left || spot.top >= field.bottom || spot.top + spot.height <= field.top, place);
  }
  // Also when the page was scrolled until the field is out of sight.
  for (const top of [-600, 1500]) {
    const spot = placeBeside({ left: 40, top, right: 200, bottom: top + 48 }, { width: 352, height: 490 }, view);
    assert.ok(spot.top >= 0 && spot.top + spot.height <= view.height);
  }
});

test("the picker has every text in every language", () => {
  const marks = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const language of languages) {
    assert.deepEqual(Object.keys(pickerMessages[language]), Object.keys(pickerMessages.en));
    for (const [key, text] of Object.entries(pickerMessages[language])) {
      assert.ok(text.trim());
      assert.deepEqual(marks(text), marks(pickerMessages.en[key]), `${language}: ${key}`);
    }
  }
});

const app = new URL("../app/", import.meta.url);
const files = (kind) => readdirSync(app, { recursive: true }).map((file) => file.replaceAll("\\", "/")).filter((file) => kind.test(file)).map((file) => [file, readFileSync(new URL(file.split("/").map(encodeURIComponent).join("/"), app), "utf8")]);
const sources = files(/\.tsx?$/);

test("no screen uses the browser's own date or time box, or its own date format", () => {
  // These calculate, name the zone, or write a number. None of them shows a date.
  const known = {
    "_components/dates.ts": 1, "_components/birth-date.ts": 1, "_components/attendance-state.ts": 1,
    "_components/quiz-builder.tsx": 1, "_components/notice-board.tsx": 1, "_components/dashboard-numbers.ts": 1,
  };
  assert.ok(sources.length > 100);
  for (const [file, text] of sources) {
    assert.doesNotMatch(text, /type=\{?["'`](?:date|time|datetime-local|month|week)["'`]/, `${file}: use DateField, TimeField, or MomentField`);
    const formats = text.match(/Intl\.(?:DateTimeFormat|RelativeTimeFormat)|toLocale(?:Date|Time)?String\(/g) ?? [];
    assert.equal(formats.length, known[file] ?? 0, `${file}: write dates with dates.ts`);
  }
});

test("only the chat and what a person types can be selected", () => {
  const free = files(/\.css$/).flatMap(([file, text]) => [...text.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{[^{}]*[^-]user-select:\s*(?:text|all|auto|contain)/g)].map(([, selector]) => `${file} ${selector.trim()}`));
  assert.deepEqual(free.sort(), [
    "_styles/chat-options.css :is(.bubble, .visit-end blockquote)",
    "_styles/reader-find.css .reader-find-bar input",
    "globals.css :is(input, textarea, [contenteditable])",
  ]);
  // Browsers make the text of an open dialog selectable again.
  assert.match(readFileSync(new URL("globals.css", app), "utf8"), /\ndialog \{[^}]*[^-]user-select: none/);
});
