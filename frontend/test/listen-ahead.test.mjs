import assert from "node:assert/strict";
import { test } from "node:test";
import { listenAhead } from "../app/_components/listen-ahead.ts";

const soon = () => new Promise((resolve) => setImmediate(resolve));

// Speaks for "talk" milliseconds and then is quiet for as long as the recording goes on.
async function speak(ahead, talk, until = talk + 1_600) {
  for (let now = 0; now <= until; now += 60) {
    ahead.tick({ quiet: Math.max(0, now - talk), still: now > talk }, now);
    await soon();
  }
}

test("the whole text is asked for once, during the closing pause", async () => {
  const asked = [];
  const ahead = listenAhead(async (signal) => { asked.push(signal); return { text: "whole", language: "hi" }; });
  await speak(ahead, 3_000);
  assert.equal(asked.length, 1);
  assert.equal((await ahead.finish()).text, "whole");
});

test("a pause between words drops the early text, and only one pass runs at a time", async () => {
  const signals = [];
  const ahead = listenAhead((signal) => { signals.push(signal); return new Promise(() => {}); });
  await speak(ahead, 1_000, 1_800);
  assert.equal(signals.length, 1);
  ahead.tick({ quiet: 0, still: false }, 1_860);
  assert.equal(signals[0].aborted, true);
  await speak(ahead, 1_000, 1_800);
  assert.equal(signals.length, 2, "the next pause asks again");
  ahead.stop();
  assert.ok(signals.every(({ aborted }) => aborted));
  assert.equal(ahead.finish(), null);
});

test("a quiet word after the early text means that the finished recording is used", async () => {
  const signals = [];
  const ahead = listenAhead((signal) => { signals.push(signal); return new Promise(() => {}); });
  await speak(ahead, 1_000, 1_800);
  ahead.tick({ quiet: 860, still: false }, 1_860);
  for (let now = 1_920; now < 2_600; now += 60) ahead.tick({ quiet: now - 1_000, still: true }, now);
  assert.equal(signals.length, 1, "one pass for each pause");
  assert.equal(signals[0].aborted, true);
  assert.equal(ahead.finish(), null);
});

test("the early text waits until the last moment before it was silent", async () => {
  let asked = 0;
  const ahead = listenAhead(async () => { asked++; return { text: "whole", language: "hi" }; });
  for (let now = 0; now <= 1_800; now += 60) ahead.tick({ quiet: Math.max(0, now - 1_000), still: now > 1_600 }, now);
  assert.equal(asked, 0);
  ahead.tick({ quiet: 860, still: true }, 1_860);
  assert.equal(asked, 1);
});

test("without an answer the recording is written down as always", async () => {
  let asked = 0;
  const ahead = listenAhead(async () => { asked++; throw new Error("off"); });
  await speak(ahead, 9_000);
  assert.equal(asked, 1);
  assert.equal(await ahead.finish(), null);
});
