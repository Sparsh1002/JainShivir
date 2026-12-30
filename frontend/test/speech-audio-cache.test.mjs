import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({ resolve(name, context, next) {
  try { return next(name, context); } catch (error) { if (name.startsWith(".")) return next(`${name}.ts`, context); throw error; }
} });

const {
  SPEECH_CACHE_TTL_MS,
  clearSpeechCache,
  readSpeechCache,
  speechCacheKey,
  speechCacheSize,
  writeSpeechCache,
} = await import("../app/_voice/speech-audio-cache.ts");

test("speech cache returns the same PCM until TTL, then misses", () => {
  clearSpeechCache();
  const id = { text: "धर्मो मंगलमुक्किट्ठं", locale: "hi", voice: "woman", speed: 1 };
  const chunks = [new Float32Array(480), new Float32Array(960)];
  chunks[0][0] = 0.25;
  writeSpeechCache(id, chunks);
  assert.equal(speechCacheSize(), 1);
  const hit = readSpeechCache(id);
  assert.ok(hit);
  assert.equal(hit.length, 2);
  assert.equal(hit[0][0], 0.25);
  // Mutating the returned copy must not poison the store.
  hit[0][0] = 1;
  assert.equal(readSpeechCache(id)[0][0], 0.25);

  const realNow = Date.now;
  Date.now = () => realNow() + SPEECH_CACHE_TTL_MS + 1;
  try {
    assert.equal(readSpeechCache(id), null);
    assert.equal(speechCacheSize(), 0);
  } finally {
    Date.now = realNow;
  }
});

test("cache keys include voice and speed so settings changes re-synth", () => {
  assert.notEqual(
    speechCacheKey({ text: "a", locale: "hi", voice: "woman", speed: 1 }),
    speechCacheKey({ text: "a", locale: "hi", voice: "man", speed: 1 }),
  );
  assert.notEqual(
    speechCacheKey({ text: "a", locale: "hi", voice: "woman", speed: 1 }),
    speechCacheKey({ text: "a", locale: "hi", voice: "woman", speed: 1.2 }),
  );
});
