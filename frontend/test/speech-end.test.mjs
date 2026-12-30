import assert from "node:assert/strict";
import { test } from "node:test";
import { createSpeechEnd, longestQuestion } from "../app/_components/speech-end.ts";

// Plays a room of the given loudness and gives the time at which the recording stops.
function stopsAt(loudness) {
  const ended = createSpeechEnd(0);
  for (let now = 0; now <= 40_000; now += 60) if (ended(loudness(now), now).ended) return now;
  return null;
}
// Speech goes up and down, and has a short break between words.
const speech = (now) => now % 600 < 420 ? 0.12 : 0.004;

test("recording stops soon after the last word, but not between words", () => {
  const stopped = stopsAt((now) => now > 500 && now < 5_000 ? speech(now) : 0.002);
  assert.ok(stopped > 6_000 && stopped < 6_900, String(stopped));
  const thinking = stopsAt((now) => (now > 500 && now < 2_000) || (now > 3_200 && now < 6_000) ? speech(now) : 0.002);
  assert.ok(thinking > 7_000, String(thinking));
});

test("a whisper below the limit for speech is not silence, and the noise of the room is", () => {
  const listen = (room) => { const hear = createSpeechEnd(0); for (let now = 0; now < 3_000; now += 60) hear(now < 1_500 ? 0.12 : room, now); return hear; };
  assert.equal(listen(0.001)(0.001, 3_000).still, true);
  assert.deepEqual([listen(0.001)(0.005, 3_000)].map(({ still, quiet }) => [still, quiet > 1_000]), [[false, true]]);
  assert.equal(listen(0.02)(0.022, 3_000).still, true, "a fan");
  assert.equal(listen(0.02)(0.04, 3_000).still, false, "a quiet word beside a fan");
});

test("a steady noise such as a fan does not keep the microphone on", () => {
  const stopped = stopsAt((now) => 0.03 + (now > 500 && now < 6_000 ? speech(now) : 0));
  assert.ok(stopped > 6_500 && stopped < 8_500, String(stopped));
});

test("the microphone goes off by itself when nobody speaks, and always within thirty seconds", () => {
  const silent = stopsAt(() => 0.001);
  assert.ok(silent >= 8_000 && silent < 8_200, String(silent));
  const long = stopsAt(speech);
  assert.ok(long >= longestQuestion && long < 30_000, String(long));
});
