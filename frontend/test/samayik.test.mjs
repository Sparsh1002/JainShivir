import assert from "node:assert/strict";
import { test } from "node:test";
import { followClock, restoreSamayik, samayikProgress, savedSamayik, startSamayik } from "../app/_components/samayik.ts";

const start = Date.UTC(2026, 11, 26);
const minutes = (count) => count * 60_000;

test("Samayik counts down 48 minutes and lights all 108 beads", () => {
  assert.deepEqual(samayikProgress(null, start), { complete: false, lit: 0, clock: "48:00" });
  const end = startSamayik(start);
  assert.deepEqual(samayikProgress(end, start), { complete: false, lit: 0, clock: "48:00" });
  assert.deepEqual(samayikProgress(end, start + minutes(24)), { complete: false, lit: 54, clock: "24:00" });
  assert.deepEqual(samayikProgress(end, end - 1), { complete: false, lit: 107, clock: "00:01" });
  assert.deepEqual(samayikProgress(end, end + minutes(5)), { complete: true, lit: 108, clock: "00:00" });
});

test("a reload restores only a Samayik that is still running", () => {
  const end = startSamayik(start);
  assert.equal(restoreSamayik(String(end), start + minutes(10)), end);
  assert.equal(restoreSamayik(String(end), end), null);
  for (const saved of [null, "", "soon"]) assert.equal(restoreSamayik(saved, start), null);
});
test("a clock that was set back never hides a running Samayik or makes it longer", () => {
  const end = startSamayik(start);
  const seen = start + minutes(20);
  for (const now of [seen - minutes(5), seen - minutes(60), seen - minutes(60 * 24 * 400)]) assert.equal(restoreSamayik(savedSamayik(end, seen), now) - now, minutes(28));
  assert.equal(restoreSamayik(savedSamayik(end, seen), seen + minutes(10)), end, "a closed app or a sleeping phone");
  assert.equal(restoreSamayik(savedSamayik(end, end), start), null, "a finished one does not come back");
  // An older entry has only the end.
  assert.equal(restoreSamayik(String(end), start - minutes(90)), start - minutes(90) + minutes(48));
});

test("a clock that jumps while the page is open changes nothing, and sleep still counts", () => {
  const end = startSamayik(start);
  const before = { wall: start + minutes(10), steady: 5_000 };
  const after = (wall, steady) => ({ wall: before.wall + wall, steady: before.steady + steady });
  const left = (now, awake) => followClock(end, before, now, awake) - now.wall;
  assert.equal(left(after(1_000, 1_000), true), minutes(38) - 1_000);
  assert.equal(left(after(minutes(60) + 1_000, 1_000), true), minutes(38) - 1_000, "set forward");
  assert.equal(left(after(1_000 - minutes(60), 1_000), true), minutes(38) - 1_000, "set back");
  assert.equal(left(after(1_000 - minutes(60), 1_000), false), minutes(38) - 1_000, "set back behind another app");
  assert.equal(left(after(minutes(20), 1_000), false), minutes(18), "twenty minutes asleep, with a steady clock that stopped");
  assert.ok(left(after(-minutes(60), minutes(-90)), true) <= minutes(48));
});
