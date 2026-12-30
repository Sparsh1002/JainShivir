import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeSmall, registrationSteps, type Part } from "../src/dashboard/numbers.js";

const part = (name: string, children: number): Part => ({ names: [name], children, present: children - 1, marked: children });
const shown = (...parts: Part[]) => mergeSmall(parts, 5).map(({ names, children }) => [names.join("+"), children]);

test("a small group is never shown alone, and cannot be worked out from the others", () => {
  assert.deepEqual(shown(part("A", 9), part("B", 5)), [["A", 9], ["B", 5]]);
  assert.deepEqual(shown(part("A", 9), part("B", 3), part("C", 2)), [["A", 9], ["B+C", 5]]);
  assert.deepEqual(shown(part("A", 9), part("B", 6), part("C", 2)), [["A", 9], ["C+B", 8]], "one missing group would be the total minus the others");
  assert.deepEqual(shown(part("A", 2), part("B", 1)), []);
  assert.deepEqual(shown(), []);
  assert.deepEqual(mergeSmall([part("A", 3), part("B", 4)], 5), [{ names: ["A", "B"], children: 7, present: 5, marked: 7 }]);
});

test("registrations have a bar for every day, or for every week when the time is long", () => {
  const today = "2026-12-28";
  assert.deepEqual(registrationSteps([], "all", today), { step: "day", points: [] });
  assert.deepEqual(registrationSteps([{ date: today, count: 2 }], "today", today).points, []);
  const week = registrationSteps([{ date: "2026-12-24", count: 3 }], "week", today);
  assert.equal(week.points.length, 7);
  assert.deepEqual(week.points[2], { date: "2026-12-24", count: 3 });
  assert.equal(registrationSteps([{ date: "2026-11-28", count: 1 }], "all", today).points.length, 31);
  const long = registrationSteps([{ date: "2026-11-01", count: 4 }, { date: "2026-12-27", count: 1 }, { date: today, count: 2 }], "all", today);
  assert.equal(long.step, "week");
  assert.deepEqual([long.points[0], long.points.at(-1)], [{ date: "2026-10-26", count: 4 }, { date: today, count: 2 }]);
  assert.equal(long.points.reduce((total, { count }) => total + count, 0), 7);
});
