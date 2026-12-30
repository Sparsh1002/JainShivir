import assert from "node:assert/strict";
import { test } from "node:test";
import { fromMulaw, playStream, receive, retryAfter, whole } from "../app/_components/live-sound.ts";

// A clock and a sound output that move only when the test says so.
function stage(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const heard = [];
  const context = {
    currentTime: 0, destination: {},
    createBuffer: (_channels, length, rate) => ({ duration: length / rate, copyToChannel: () => {} }),
    createBufferSource: () => ({
      connect() {}, stop() { this.stopped = true; },
      start(at) { heard.push({ from: at, to: at + this.buffer.duration, source: this }); },
    }),
  };
  const pass = async (seconds) => {
    for (let left = Math.round(seconds * 20); left > 0; left--) {
      context.currentTime += 0.05;
      t.mock.timers.tick(50);
      await null;
    }
  };
  return { context, heard, pass };
}

// A sentence that arrives when the test says so.
function sentence() {
  const watchers = new Set();
  const sound = { parts: [], state: "coming", usedUp: false, watch: (onChange) => { watchers.add(onChange); return () => watchers.delete(onChange); } };
  const tell = () => { for (const onChange of [...watchers]) onChange(); };
  return {
    sound,
    arrive: (seconds) => { sound.parts.push(new Float32Array(seconds * 24_000)); tell(); },
    finish: () => { sound.state = "whole"; tell(); },
    fail: (usedUp = false) => { sound.usedUp = usedUp; sound.state = "failed"; tell(); },
  };
}

function reading(t, count) {
  const { context, heard, pass } = stage(t);
  const says = [];
  const asked = [];
  const lines = Array.from({ length: count }, sentence);
  const stop = playStream({
    context, count, pause: () => 0.16,
    sound: (index, again) => { asked.push(again ? `${index} again` : `${index}`); if (again) lines[index] = sentence(); return lines[index].sound; },
    onStart: () => says.push("start"), onWait: (waiting) => says.push(waiting ? "waiting" : "on"), onEnd: (how) => says.push(how),
  });
  return { heard, pass, says, asked, lines, stop, context };
}
const near = (a, b) => Math.abs(a - b) < 0.011;

test("a sentence starts before it is finished, and its parts join without a seam", async (t) => {
  const { heard, pass, says, lines } = reading(t, 2);
  lines[0].arrive(1);
  assert.deepEqual(says, ["start"]);
  await pass(0.5);
  lines[0].arrive(1);
  lines[0].finish();
  lines[1].arrive(1);
  lines[1].finish();
  assert.equal(heard[1].from, heard[0].to);
  assert.ok(near(heard[2].from, heard[1].to + 0.16));
  await pass(3);
  assert.deepEqual(says, ["start", "complete"]);
});

test("a voice that cannot keep up pauses between sentences, says so, and goes on", async (t) => {
  const { heard, pass, says, lines } = reading(t, 2);
  lines[0].arrive(1);
  lines[0].finish();
  await pass(1.5);
  // A short pause needs no word.
  assert.deepEqual(says, ["start"]);
  await pass(60);
  assert.deepEqual(says, ["start", "waiting"]);
  lines[1].arrive(1);
  lines[1].finish();
  assert.deepEqual(says, ["start", "waiting", "on"]);
  assert.ok(heard[1].from > 61);
  await pass(2);
  assert.equal(says.at(-1), "complete");
});

test("after a hole inside a sentence, a small reserve comes first, so it does not stutter", async (t) => {
  const { heard, pass, lines } = reading(t, 1);
  lines[0].arrive(0.5);
  await pass(1);
  lines[0].arrive(0.4);
  assert.equal(heard.length, 1);
  lines[0].arrive(0.5);
  assert.equal(heard.length, 3);
  assert.equal(heard[2].from, heard[1].to);
});

test("a missing sentence is asked for again, and the reading goes on in the same voice", async (t) => {
  const { pass, says, asked, lines } = reading(t, 2);
  lines[0].arrive(1);
  lines[0].finish();
  lines[1].fail();
  await pass(0.6);
  lines[1].fail();
  await pass(2.1);
  assert.deepEqual(asked, ["0", "1", "1 again", "1 again"]);
  lines[1].arrive(1);
  lines[1].finish();
  await pass(3);
  assert.equal(says[0], "start");
  assert.equal(says.at(-1), "complete");
});

test("only a sentence that stays away through every try ends the reading", async (t) => {
  const { pass, says, asked, lines } = reading(t, 2);
  lines[0].arrive(1);
  lines[0].finish();
  lines[1].fail();
  for (const wait of retryAfter) {
    assert.ok(!says.includes("broken"));
    await pass(wait / 1_000 + 0.1);
    lines[1].fail();
  }
  await pass(0.1);
  assert.equal(says.at(-1), "broken");
  assert.equal(asked.length, 2 + retryAfter.length);
});

test("asking again is pointless when the day's voice is used up", async (t) => {
  const { pass, says, asked, lines } = reading(t, 2);
  lines[0].arrive(1);
  lines[0].finish();
  lines[1].fail(true);
  await pass(2);
  assert.deepEqual(asked, ["0", "1"]);
  assert.equal(says.at(-1), "broken");
});

test("without a first sound the phone's own voice can take over", (t) => {
  const { says, lines } = reading(t, 1);
  lines[0].fail();
  assert.deepEqual(says, ["never"]);
});

test("Stop is silent at once, also while the voice is being prepared", async (t) => {
  const { heard, pass, says, lines, stop } = reading(t, 2);
  lines[0].arrive(2);
  stop();
  assert.equal(heard[0].source.stopped, true);
  lines[0].arrive(1);
  await pass(10);
  assert.equal(heard.length, 1);
  assert.deepEqual(says, ["start"]);
});

test("sound that breaks off on its way never counts as whole", async () => {
  const body = (broken) => new ReadableStream({
    start(control) { control.enqueue(new Uint8Array([0xff, 0x00, 0x80])); if (broken) control.error(new Error("cut")); else control.close(); },
  });
  const answer = (broken) => Promise.resolve(new Response(body(broken), { headers: { "Content-Type": "audio/x-mulaw" } }));
  const file = await whole(receive(answer(false)));
  assert.equal(file.type, "audio/wav");
  assert.equal(file.size, 44 + 6);
  await assert.rejects(whole(receive(answer(true))));
  const usedUp = receive(Promise.resolve(Response.json({ error: "used_up" }, { status: 429 })));
  await assert.rejects(whole(usedUp));
  assert.equal(usedUp.usedUp, true);
  // Silence, and the loudest sound in both directions.
  assert.deepEqual([...fromMulaw(new Uint8Array([0xff, 0x00, 0x80]))].map((value) => Math.round(value * 100) / 100), [0, -0.98, 0.98]);
});
