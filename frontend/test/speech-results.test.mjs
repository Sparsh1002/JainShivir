import assert from "node:assert/strict";
import { test } from "node:test";
import { applyAsrChunk, transcriptFromSpeechResults } from "../app/_components/speech-results.ts";

test("ASR chunk commits once even if the worker also sends a committed string", () => {
  const state = { committed: "", partial: "" };
  const text = applyAsrChunk(state, {
    ev: [{ type: "commit", words: [{ text: "Namaste" }] }, { type: "partial", open: [{ text: "ji" }], tail: [] }],
    // Old buggy client also appended this and doubled the commit.
    committed: "Namaste",
    partial: "ji",
  });
  assert.equal(text, "Namaste ji");
  assert.equal(state.committed, "Namaste");
});

test("a commit without a new partial clears the old open words", () => {
  const state = { committed: "", partial: "namaste ji" };
  applyAsrChunk(state, {
    ev: [{ type: "commit", words: [{ text: "namaste" }, { text: "ji" }] }],
  });
  assert.equal(state.committed, "namaste ji");
  assert.equal(state.partial, "");
  assert.equal(`${state.committed} ${state.partial}`.trim(), "namaste ji");
});

test("speech results rebuild finals each time instead of stacking them", () => {
  const first = transcriptFromSpeechResults([
    Object.assign([{ transcript: "hello" }], { isFinal: true }),
    Object.assign([{ transcript: " world" }], { isFinal: false }),
  ]);
  assert.equal(first, "hello world");
  const second = transcriptFromSpeechResults([
    Object.assign([{ transcript: "hello" }], { isFinal: true }),
    Object.assign([{ transcript: " there" }], { isFinal: false }),
  ]);
  assert.equal(second, "hello there");
});

test("cumulative Web Speech finals do not stack the same phrase", () => {
  const text = transcriptFromSpeechResults([
    Object.assign([{ transcript: "what" }], { isFinal: true }),
    Object.assign([{ transcript: "what is" }], { isFinal: true }),
    Object.assign([{ transcript: "what is ahimsa" }], { isFinal: true }),
  ]);
  assert.equal(text, "what is ahimsa");
});
