import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { gathas } from "../app/_i18n/gathas.ts";
import { navkar } from "../app/_i18n/navkar.ts";
import { parsePreferences } from "../app/_components/device-boot.ts";
import { addOwn, doneOn, isWhole, lastDays, markWhole, monthDays, restoreList, restoreSadhana, sadhanaItems, sadhanaKeys, tapKinds, tapsOn, tapTotals, toggleSadhana, toggleTap } from "../app/_components/sadhana.ts";
import { endOf, lineAt, startOf } from "../app/_components/follow-along.ts";
import { joinRecorded, soundFile, speechParts, voiceKey } from "../app/_components/voices.ts";
import { entryOf, fixed, missing, wanted } from "../scripts/voice-texts.mjs";

const [, recordings] = /recordings = "(.+?)"/.exec(await readFile(new URL("../app/_components/speech.ts", import.meta.url), "utf8"));
const recorded = JSON.parse(await readFile(new URL("../app/_i18n/recorded.json", import.meta.url), "utf8"));

test("every verse and the Navkar have a recording in both voices and every language", () => {
  const prayers = [navkar, ...gathas.map(({ lines }) => lines)].map((lines) => lines.flatMap(speechParts));
  // Each prayer is one unbroken recording, also when its meaning follows.
  for (const parts of prayers) assert.deepEqual(joinRecorded([...parts, "Something else."], recorded), [parts.join(" "), "Something else."]);
  for (const part of [...prayers.map((parts) => parts.join(" ")), ...gathas.flatMap(({ meaning }) => Object.values(meaning)).flatMap(speechParts)]) {
    const file = recorded[voiceKey(part)];
    assert.ok(file, `No recording: ${part}`);
    for (const voice of ["woman", "man"]) assert.ok(existsSync(new URL(`../public${recordings}/${voice}/${file}.mp3`, import.meta.url)), `${voice}: ${part}`);
  }
});

test("every fixed text has its own recording, and no recording is out of date", () => {
  // After a change to one of these texts, run scripts/make-voice.mjs. Until then the live voice reads it.
  assert.deepEqual(missing, []);
  assert.deepEqual(recorded, Object.fromEntries([...wanted].map(([key, item]) => [key, entryOf(item)])));
  // A sentence that only one of the two teachers says is recorded in that voice only.
  const files = (voice) => [...new Set(Object.values(recorded))].map((entry) => soundFile(entry, voice)).filter(Boolean).map((file) => `${file.slice(voice.length + 1)}.mp3`).sort();
  for (const voice of ["woman", "man"]) assert.deepEqual(readdirSync(new URL(`../public${recordings}/${voice}`, import.meta.url)).sort(), files(voice));
  for (const text of fixed.flatMap(Object.values)) {
    assert.doesNotMatch(text, /[{}]/);
    for (const part of speechParts(text)) {
      assert.ok(recorded[voiceKey(part)], `No recording: ${part}`);
      // One changed word or mark is a new text, which no recording may read.
      for (const changed of [`${part} `.replace(" ", " now "), part.slice(0, -1)]) assert.equal(recorded[voiceKey(changed)], undefined, changed);
    }
  }
});

test("the lit Navkar line follows the recording", async () => {
  const times = JSON.parse(await readFile(new URL("../app/_i18n/navkar-times.json", import.meta.url), "utf8"));
  for (const lines of [times.woman, times.man]) {
    assert.equal(lines.length, navkar.length);
    lines.forEach(([from, to], line) => {
      assert.ok(to - from > 0.8);
      assert.equal(lineAt(lines, startOf(lines, line)), line);
      assert.equal(lineAt(lines, to), line);
      // A line played alone stops before the next one begins.
      if (line + 1 < lines.length) assert.ok(endOf(lines, line) < startOf(lines, line + 1));
    });
  }
});

test("the sadhana list toggles, survives a reload, and ignores broken data", () => {
  let days = toggleSadhana({}, "2026-12-27", "navkar");
  days = toggleSadhana(days, "2026-12-27", "samayik");
  assert.deepEqual(restoreSadhana(JSON.stringify(days))["2026-12-27"], ["navkar", "samayik"]);
  assert.deepEqual(toggleSadhana(days, "2026-12-27", "navkar")["2026-12-27"], ["samayik"]);
  for (const broken of [null, "x", "[]", '{"2026-12-27":"navkar","later":["navkar"]}']) assert.deepEqual(restoreSadhana(broken), {});
  assert.deepEqual(lastDays("2027-01-02", 3), ["2026-12-31", "2027-01-01", "2027-01-02"]);
});

test("a person's own list keeps known items and up to four niyams", () => {
  for (const broken of [null, "x", "{}", "[]", '["swan"]']) assert.deepEqual(restoreList(broken), [...sadhanaItems]);
  let list = addOwn(["navkar"], "  no   sweets ");
  assert.deepEqual(list, ["navkar", "own:no sweets"]);
  assert.deepEqual(addOwn(list, "no sweets"), list);
  assert.deepEqual(addOwn(list, "  "), list);
  for (const text of ["a", "b", "c", "d"]) list = addOwn(list, text);
  assert.equal(list.length, 5);
  assert.deepEqual(restoreList(JSON.stringify(list)), list);
  const days = restoreSadhana(JSON.stringify({ "2026-12-27": ["navkar", "samayik", "own:a", "own:", 7] }));
  assert.equal(doneOn(days, "2026-12-27", list), 2);
  const finished = markWhole({ "2026-12-26": ["navkar"] }, "2026-12-26", ["navkar"]);
  assert.equal(doneOn(restoreSadhana(JSON.stringify(finished)), "2026-12-26", list), 5);
  assert.deepEqual(markWhole(finished, "2026-12-26", list)["2026-12-26"], ["navkar"]);
});

test("a person's own tap is kept with the sadhana and does not count on the list", () => {
  const day = "2026-12-26";
  let days = toggleTap({ [day]: ["navkar"] }, day, "ekasana", ["navkar", "samayik"]);
  days = toggleTap(days, day, "porsi", ["navkar", "samayik"]);
  assert.deepEqual(restoreSadhana(JSON.stringify(days))[day], ["navkar", "tap:ekasana", "tap:porsi"]);
  assert.deepEqual(tapsOn(days, day), ["porsi", "ekasana"]);
  assert.equal(doneOn(days, day, ["navkar", "samayik"]), 1);
  assert.deepEqual(toggleTap(toggleTap(days, day, "upvas", ["navkar"]), day, "upvas", ["navkar"]), days);
  assert.deepEqual(restoreSadhana(JSON.stringify({ [day]: ["tap:unknown", "tap:", "tap:navkarsi", "tap:upvas"] }))[day], ["tap:upvas"]);
  for (const kind of tapKinds) assert.deepEqual(tapsOn(restoreSadhana(JSON.stringify(toggleTap({}, day, kind, []))), day), [kind]);
});

test("Navkarsi is one entry on the list and in the tap record", () => {
  const day = "2026-12-26";
  const list = ["navkarsi", "navkar"];
  assert.deepEqual(tapsOn(toggleSadhana({}, day, "navkarsi"), day), ["navkarsi"]);
  const whole = toggleTap({ [day]: ["navkar"] }, day, "navkarsi", list);
  assert.ok(isWhole(whole, day));
  const without = toggleTap(whole, day, "navkarsi", list);
  assert.deepEqual(without[day], ["navkar"]);
  // The list has grown since that day, and undo still gives the day back as it was.
  const longer = [...list, "samayik"];
  assert.ok(isWhole(toggleTap(whole, day, "ekasana", longer), day));
  assert.ok(!isWhole(toggleTap(whole, day, "navkarsi", longer), day));
  assert.ok(isWhole(toggleTap(toggleTap(whole, day, "navkarsi", longer), day, "navkarsi", longer, true), day));
});

test("tap totals count only the days of the month shown", () => {
  const days = { "2026-11-30": ["tap:upvas"], "2026-12-01": ["navkarsi", "tap:upvas"], "2026-12-05": ["navkarsi", "navkar"], "2026-12-06": [] };
  assert.deepEqual(tapTotals(days, monthDays("2026-12-27", 0).days), [{ kind: "navkarsi", count: 2 }, { kind: "upvas", count: 1 }]);
  assert.deepEqual(tapTotals(days, monthDays("2026-12-27", 1).days), [{ kind: "upvas", count: 1 }]);
  assert.deepEqual(tapTotals({}, monthDays("2026-12-27", 0).days), []);
});

test("two accounts on one phone never share a sadhana or tap record", async () => {
  const day = "2026-12-26";
  const phone = new Map();
  const note = (account, item) => phone.set(sadhanaKeys(account).days, JSON.stringify(toggleSadhana(restoreSadhana(phone.get(sadhanaKeys(account).days) ?? null), day, item)));
  note("parent", "tap:upvas");
  assert.deepEqual(restoreSadhana(phone.get(sadhanaKeys("child").days) ?? null), {});
  note("child", "navkar");
  assert.deepEqual(restoreSadhana(phone.get(sadhanaKeys("parent").days)), { [day]: ["tap:upvas"] });
  assert.deepEqual(restoreSadhana(phone.get(sadhanaKeys("child").days)), { [day]: ["navkar"] });
  const keys = ["parent", "child"].flatMap((account) => Object.values(sadhanaKeys(account)));
  assert.equal(new Set(keys).size, 4);
  // Records saved before today are found under the same names, and deleting an account looks for its id in them.
  assert.deepEqual(sadhanaKeys("parent"), { days: "shivir-sadhana:parent", list: "shivir-sadhana-list:parent" });
  // The card is made again for another account, so it cannot keep the first person's record in memory.
  assert.match(await readFile(new URL("../app/_components/workspace.tsx", import.meta.url), "utf8"), /<SadhanaCard [^>]*accountId=\{user\.id\} key=\{`sadhana-\$\{user\.id\}`\}/);
});

test("months start on the right weekday", () => {
  assert.deepEqual([monthDays("2026-12-27", 0).blanks, monthDays("2026-12-27", 0).days.length], [1, 31]);
  assert.equal(monthDays("2026-01-31", 11).days[0], "2025-02-01");
  assert.equal(monthDays("2028-03-31", 1).days.at(-1), "2028-02-29");
});

test("Home cards and reading speed accept only known values", () => {
  const { hidden, speed } = parsePreferences(JSON.stringify({ hidden: ["jaap", "nothing"], speed: "fastest" }));
  assert.deepEqual(hidden, ["jaap"]);
  assert.equal(speed, "normal");
});
