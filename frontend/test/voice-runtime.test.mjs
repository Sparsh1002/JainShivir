import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({ resolve(name, context, next) {
  try { return next(name, context); } catch (error) { if (name.startsWith(".")) return next(`${name}.ts`, context); throw error; }
} });

const { transferList, ownCopy } = await import("../app/_voice/transfer.ts");
const { voiceThreadBudget, asrWorkerThreads, lidWorkerThreads, ttsDecoderThreads } = await import("../app/_voice/runtime-budget.ts");
const { mithiLang, mithiVoice } = await import("../app/_voice/tts-session.ts");
const { asrAssetIds } = await import("../app/_voice/model-store.ts");

test("transferList keeps the same ArrayBuffer references as the message", () => {
  const a = new ArrayBuffer(8);
  const b = new ArrayBuffer(16);
  const list = transferList(a, b, a, null, undefined);
  assert.equal(list.length, 2);
  assert.equal(list[0], a);
  assert.equal(list[1], b);
});

test("ownCopy returns a distinct buffer with the same bytes", () => {
  const src = new Uint8Array([1, 2, 3, 4]).buffer;
  const copy = ownCopy(src);
  assert.notEqual(copy, src);
  assert.deepEqual([...new Uint8Array(copy)], [1, 2, 3, 4]);
});

test("voice thread budget is single-thread without isolation", () => {
  const budget = voiceThreadBudget({ isolated: false, cores: 8, userAgent: "Mozilla/5.0" });
  assert.equal(budget.asrHelpers, 0);
  assert.equal(budget.lidHelpers, 0);
  assert.equal(budget.ttsThreads, 1);
  assert.equal(asrWorkerThreads(budget), 1);
  assert.equal(lidWorkerThreads(budget), 1);
  assert.equal(ttsDecoderThreads(budget), 1);
});

test("voice thread budget caps helpers on mobile when isolated", () => {
  const budget = voiceThreadBudget({ isolated: true, cores: 8, userAgent: "Mozilla/5.0 (Linux; Android 14)" });
  assert.ok(budget.asrHelpers <= 1);
  assert.equal(budget.lidHelpers, 0);
  assert.ok(budget.ttsThreads >= 1 && budget.ttsThreads <= 2);
  assert.ok(asrWorkerThreads(budget) + ttsDecoderThreads(budget) <= 5);
});

test("mithiLang routes English vs Hindi/Hinglish for TTS", () => {
  assert.equal(mithiLang("en"), "en");
  assert.equal(mithiLang("en-IN"), "en");
  assert.equal(mithiLang("hi"), "hi");
  // Hinglish UI is Roman by default — English G2P until Devanagari dominates.
  assert.equal(mithiLang("hinglish"), "en");
  assert.equal(mithiLang("hinglish", "Please explain ahimsa clearly today."), "en");
  assert.equal(mithiLang("en", "अहिंसा क्या है और क्यों जरूरी है"), "hi");
  assert.equal(mithiLang("hi", "What is ahimsa in daily life"), "en");
});

test("mithiVoice uses malini and satvik for best Hindi and Indian English", () => {
  assert.equal(mithiVoice("woman"), "malini");
  assert.equal(mithiVoice("man"), "satvik");
});

test("English speak path prepares Jain loanwords before Mithi", async () => {
  const { prepareSpeakText } = await import("../app/_voice/speak-lexicon.ts");
  assert.match(prepareSpeakText("Practice samayik with ahimsa", "en"), /sa-maa-yik/);
  assert.match(prepareSpeakText("Practice samayik with ahimsa", "en"), /a-him-saa/);
});

test("asrAssetIds skips MT wasm when not cross-origin isolated", () => {
  const prev = globalThis.crossOriginIsolated;
  Object.defineProperty(globalThis, "crossOriginIsolated", { configurable: true, value: false });
  try {
    const ids = asrAssetIds("both");
    assert.ok(!ids.includes("tinyasr-mt.wasm"));
    assert.ok(!ids.includes("tinyasr-mt-relaxed.wasm"));
    assert.ok(ids.includes("tinyasr.wasm"));
    assert.ok(ids.includes("en-ru-uk.tzf"));
    assert.ok(ids.includes("hi-mr-ur.tzf"));
  } finally {
    Object.defineProperty(globalThis, "crossOriginIsolated", { configurable: true, value: prev });
  }
});
