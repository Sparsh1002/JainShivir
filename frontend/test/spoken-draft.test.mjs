import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeSpokenDraft } from "../app/_components/spoken-draft.ts";

test("spoken draft grows smoothly and ignores tiny shrinks", () => {
  assert.equal(mergeSpokenDraft("", "Namaste", ""), "Namaste");
  assert.equal(mergeSpokenDraft("", "Namaste ji", "Namaste"), "Namaste ji");
  assert.equal(mergeSpokenDraft("Hi", "there", "Hi"), "Hi there");
  // Abrupt short rewrite is held briefly.
  assert.equal(mergeSpokenDraft("", "hello friends today", "hello friends today we meet"), "hello friends today we meet");
  // Final transcripts always replace, even when shorter.
  assert.equal(mergeSpokenDraft("", "hello", "hello friends today we meet", 600, true), "hello");
});
