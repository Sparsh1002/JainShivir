import assert from "node:assert/strict";
import { test } from "node:test";
import { createSpeechEnd, longestQuestion } from "../app/_components/speech-end.ts";

// Plays a room of the given loudness and gives the time at which the recording stops.
function stopsAt(loudness) {
  const ended = createSpeechEnd(0);
  for (let now = 0; now <= longestQuestion + 2_000; now += 60) if (ended(loudness(now), now).ended) return now;
  return null;
}
// Speech goes up and down, and has a short break between words.
const speech = (now) => now % 600 < 420 ? 0.12 : 0.004;

test("silence does not turn the microphone off; length hint is only a soft cap", () => {
  const silent = stopsAt(() => 0.001);
  assert.ok(silent >= longestQuestion && silent < longestQuestion + 1_000, String(silent));
  const afterSpeech = stopsAt((now) => now > 500 && now < 5_000 ? speech(now) : 0.002);
  assert.ok(afterSpeech >= longestQuestion && afterSpeech < longestQuestion + 1_000, String(afterSpeech));
});

test("a whisper below the limit for speech is not silence, and the noise of the room is", () => {
  const listen = (room) => { const hear = createSpeechEnd(0); for (let now = 0; now < 3_000; now += 60) hear(now < 1_500 ? 0.12 : room, now); return hear; };
  assert.equal(listen(0.001)(0.001, 3_000).still, true);
  assert.deepEqual([listen(0.001)(0.005, 3_000)].map(({ still, quiet }) => [still, quiet > 1_000]), [[false, true]]);
  assert.equal(listen(0.02)(0.022, 3_000).still, true, "a fan");
  assert.equal(listen(0.02)(0.04, 3_000).still, false, "a quiet word beside a fan");
});

test("quiet and still still track pauses between words for live text", () => {
  const hear = createSpeechEnd(0);
  for (let now = 0; now < 1_200; now += 60) hear(0.12, now);
  const mid = hear(0.001, 1_500);
  assert.equal(mid.ended, false);
  assert.ok(mid.quiet !== null && mid.quiet >= 200);
});
