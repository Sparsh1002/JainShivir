import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({ resolve(name, context, next) {
  try { return next(name, context); } catch (error) { if (name.startsWith(".")) return next(`${name}.ts`, context); throw error; }
} });

const { prepareSpeakText, speakLexiconHits } = await import("../app/_voice/speak-lexicon.ts");

test("English path respells Jain loanwords for clearer eSpeak reading", () => {
  const out = prepareSpeakText(
    "Today we learn about ahimsa and Samayik. Jai Jinendra. Michchhami Dukkadam.",
    "en",
  );
  assert.match(out, /a-him-saa/);
  assert.match(out, /sa-maa-yik/i);
  assert.match(out, /jai ji-nen-dra/i);
  assert.match(out, /mich-chaa-mi duk-ka-dam/i);
  assert.equal(out.includes("ahimsa"), false);
});

test("Hindi path turns Latin Jain terms into Devanagari", () => {
  const out = prepareSpeakText("Aaj samayik aur ahimsa ke baare mein. Jai Jinendra.", "hi");
  assert.match(out, /सामायिक/);
  assert.match(out, /अहिंसा/);
  assert.match(out, /जय जिनेन्द्र/);
});

test("Hinglish Roman UI uses the English lexicon path", () => {
  const out = prepareSpeakText("Navkar jaap aur upvas", "hinglish");
  assert.match(out, /nav-kaar/i);
  assert.match(out, /u-pa-vaas/i);
});

test("Devanagari answers keep the Hindi lexicon path", () => {
  const out = prepareSpeakText("आज samayik और ahimsa महत्वपूर्ण हैं", "hinglish");
  assert.match(out, /सामायिक/);
  assert.match(out, /अहिंसा/);
});

test("ordinary English words are left alone", () => {
  const text = "Please open the book and read the first line carefully.";
  assert.equal(prepareSpeakText(text, "en"), text);
  assert.equal(speakLexiconHits(text), 0);
});

test("longer phrases beat shorter overlapping keys", () => {
  const out = prepareSpeakText("Recite the Navkar Mantra now.", "en");
  assert.match(out, /nav-kaar man-tra/i);
  assert.doesNotMatch(out, /\bnav-kaar\b.*\bnav-kaar\b/i);
});
