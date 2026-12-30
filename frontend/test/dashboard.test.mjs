import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { bestAndLeast, counted, percent, runningNow, showNumber, todayState } from "../app/_components/dashboard-numbers.ts";
import { dashboardMessages } from "../app/_i18n/dashboard-messages.ts";

test("a percentage never claims everyone or nobody when that is not so", () => {
  assert.equal(percent(199, 200), 99);
  assert.equal(percent(1, 300), 1);
  assert.equal(percent(0, 20), 0);
  assert.equal(percent(20, 20), 100);
  assert.equal(percent(0, 0), 0);
});

test("numbers follow Indian grouping and the right word for one", () => {
  assert.equal(showNumber(125000), "1,25,000");
  assert.equal(counted(["{n} child", "{n} children"], 1), "1 child");
  assert.equal(counted(["{n} child", "{n} children"], 0), "0 children");
});

test("the best and the fewest day need three days that differ", () => {
  const day = (date, present, marked = 10) => ({ date, present, marked });
  assert.equal(bestAndLeast([day("a", 1), day("b", 9)]), null);
  assert.equal(bestAndLeast([day("a", 5), day("b", 5), day("c", 5)]), null);
  // The share counts, so a day with fewer marks is not the worst one.
  assert.deepEqual(bestAndLeast([day("a", 9), day("b", 5, 5), day("c", 6)]), { best: "b", least: "c" });
});

test("today says what matters most", () => {
  const some = { children: 10, marked: 3 }, unmarked = { children: 10, marked: 0 };
  assert.equal(todayState(["during"], { children: 0, marked: 0 }), "nobody");
  assert.equal(todayState(["during"], some), "here");
  assert.equal(todayState(["during"], unmarked), "notTaken");
  assert.equal(todayState(["open"], unmarked), "notTaken");
  assert.equal(todayState(["before"], unmarked), "before");
  assert.equal(todayState(["after"], some), "after");
  assert.equal(todayState(["before", "after"], unmarked), "before");
  assert.equal(todayState(["after", "during"], unmarked), "notTaken");
});

test("a Shivir that is over or not started does not look like missing children", () => {
  const shivir = (id, phase) => ({ id, phase, name: id, startsOn: null, endsOn: null, organizer: true });
  const part = (id, children, present, marked) => ({ id, name: id, children, present, marked });
  const now = { children: 60, present: 8, marked: 10, parts: [part("a", 10, 8, 10), part("b", 20, 0, 0), part("c", 30, 0, 0)] };
  const shivirs = [shivir("a", "during"), shivir("b", "before"), shivir("c", "after")];
  assert.deepEqual({ ...runningNow({ now, shivirs, chosen: null }), parts: [] }, { children: 10, present: 8, marked: 10, parts: [] });
  assert.equal(runningNow({ now, shivirs, chosen: "a" }), now);
  assert.equal(runningNow({ now, shivirs: shivirs.slice(1), chosen: null }).children, 60, "nothing runs, so everyone who is registered counts");
});

test("the dashboard says the same in every language", async () => {
  const shape = (value) => typeof value === "string" ? [...value.matchAll(/\{\w+\}/g)].map(([name]) => name).sort().join()
    : Array.isArray(value) ? value.map(shape) : Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]));
  const { en, hi, hinglish } = dashboardMessages;
  assert.deepEqual(shape(hi), shape(en));
  assert.deepEqual(shape(hinglish), shape(en));
  // The usage totals the API sends all have a name.
  const service = await readFile(new URL("../../backend/src/dashboard/service.ts", import.meta.url), "utf8");
  const sent = JSON.parse(service.match(/usageShown = (\[.+?\])/)[1]);
  assert.deepEqual(Object.keys(en.app.events).sort(), sent.sort());
});

test("charts carry their numbers as text and start at zero", async () => {
  const charts = await readFile(new URL("../app/_components/charts.tsx", import.meta.url), "utf8");
  assert.match(charts, /<span className="sr-only">\{text\}<\/span>/);
  assert.match(charts, /value \/ most/);
  assert.doesNotMatch(charts, /<svg|<canvas/);
});
