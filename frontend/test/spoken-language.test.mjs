import assert from "node:assert/strict";
import { test } from "node:test";
import {
  languageFromLidScores,
  lidScoresFromProbs,
  preferSpokenLanguage,
  scriptSuggestsLanguage,
} from "../app/_voice/spoken-language.ts";

test("preferSpokenLanguage follows draft script and Hinglish UI", () => {
  assert.equal(preferSpokenLanguage("hi", "What is ahimsa"), "en");
  assert.equal(preferSpokenLanguage("en", "अहिंसा क्या है"), "hi");
  assert.equal(preferSpokenLanguage("hinglish", ""), "en");
  assert.equal(preferSpokenLanguage("hi", ""), "hi");
});

test("scriptSuggestsLanguage catches pack mismatch", () => {
  assert.equal(scriptSuggestsLanguage("hello friends today"), "en");
  assert.equal(scriptSuggestsLanguage("नमस्ते जी आज का विषय"), "hi");
  assert.equal(scriptSuggestsLanguage("ok"), null);
  assert.equal(scriptSuggestsLanguage("ahimsa please"), "en");
});

test("LID scores only compare English vs Hindi-family", () => {
  const scores = lidScoresFromProbs(["ru", "en", "hi", "fr", "ur"], [0.4, 0.2, 0.15, 0.1, 0.35]);
  assert.equal(scores.en, 0.2);
  assert.equal(scores.hi, 0.35);
  assert.equal(languageFromLidScores(scores, "en", 0.08), "hi");
  assert.equal(languageFromLidScores({ en: 0.4, hi: 0.38 }, "en", 0.08), "en");
});
