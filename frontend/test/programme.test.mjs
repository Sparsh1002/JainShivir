import assert from "node:assert/strict";
import test from "node:test";
import { dayAfter, dayState, firstDay, programmeLine, shivirClock } from "../app/_components/programme.ts";

const item = (startsAt, endsAt, title, date = "2027-01-01") => ({ id: title, date, startsAt, endsAt, title, note: "" });
const day = [item("06:00", "07:00", "Prarthana"), item("09:00", null, "Pravachan"), item("10:00", null, "Class"), item("16:00", null, "Bhakti")];
const titles = (state) => Object.fromEntries(Object.entries(state).map(([key, items]) => [key, items.map(({ title }) => title)]));

test("a Shivir's day and time are Indian, wherever the phone is", () => {
  assert.deepEqual(shivirClock(Date.parse("2026-12-31T18:29:00Z")), { date: "2026-12-31", time: "23:59" });
  assert.deepEqual(shivirClock(Date.parse("2026-12-31T18:30:00Z")), { date: "2027-01-01", time: "00:00" });
  assert.equal(dayAfter("2026-12-31"), "2027-01-01");
  assert.equal(dayAfter("2027-03-01", -1), "2027-02-28");
});

test("the programme marks what is on now, what is next, and what is over", () => {
  assert.deepEqual(titles(dayState(day, "05:59")), { now: [], next: ["Prarthana"], over: [] });
  assert.deepEqual(titles(dayState(day, "06:00")), { now: ["Prarthana"], next: ["Pravachan"], over: [] });
  assert.deepEqual(titles(dayState(day, "07:00")), { now: [], next: ["Pravachan"], over: ["Prarthana"] });
  // Without an end time: until the next one starts, and for two hours at most.
  assert.deepEqual(titles(dayState(day, "09:59")).now, ["Pravachan"]);
  assert.deepEqual(titles(dayState(day, "10:00")), { now: ["Class"], next: ["Bhakti"], over: ["Prarthana", "Pravachan"] });
  assert.deepEqual(titles(dayState(day, "12:00")).now, []);
  assert.deepEqual(titles(dayState([item("23:00", null, "Late")], "23:59")).now, ["Late"]);
});

test("Home has one line for the person's own Shivirs, and none without a programme today", () => {
  const shivir = { id: "a", name: "A", member: true, canEdit: false, days: [], items: day };
  const at = (time, shivirs = [shivir], date = "2027-01-01") => {
    const line = programmeLine(shivirs, { date, time });
    return line && `${line.kind} ${line.item.title}`;
  };
  assert.equal(at("09:30"), "next Class");
  assert.equal(at("16:30"), "now Bhakti");
  assert.equal(at("18:00"), null);
  assert.equal(at("09:30", [{ ...shivir, member: false }]), null);
  assert.equal(at("09:30", [{ ...shivir, items: [] }]), null);
  assert.equal(at("00:01", [shivir], "2027-01-02"), null);
  assert.equal(at("09:30", [shivir, { ...shivir, id: "b", items: [item("09:45", null, "Seva")] }]), "next Seva");
});

test("the page opens on today, or on the next day that has a programme", () => {
  assert.equal(firstDay(["2027-01-01", "2027-01-03"], "2027-01-01"), "2027-01-01");
  assert.equal(firstDay(["2027-01-01", "2027-01-03"], "2027-01-02"), "2027-01-03");
  assert.equal(firstDay(["2027-01-01"], "2027-01-02"), "2027-01-02");
  assert.equal(firstDay([], "2027-01-02"), "2027-01-02");
});
