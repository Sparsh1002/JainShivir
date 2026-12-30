import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({ resolve(name, context, next) {
  try { return next(name, context); } catch (error) { if (name.startsWith(".")) return next(`${name}.ts`, context); throw error; }
} });

const { fingerprint, looksIntact, voiceContentStamp } = await import("../app/_voice/asset-integrity.ts");
const { VOICE_ASSETS } = await import("../app/_voice/manifest.ts");

test("looksIntact rejects empty, truncated, and wrong-typed buffers", () => {
  assert.equal(looksIntact("mithi.depth.json", new ArrayBuffer(0)), false);
  assert.equal(looksIntact("mithi.depth.json", new TextEncoder().encode("nope").buffer), false);
  assert.equal(looksIntact("mithi.depth.json", new TextEncoder().encode("{}").buffer), true);
  assert.equal(looksIntact("tinyasr.wasm", new TextEncoder().encode("hello").buffer), false);
  const wasm = new Uint8Array(500_000);
  wasm.set([0, 97, 115, 109]); // \0asm
  assert.equal(looksIntact("tinyasr.wasm", wasm.buffer), true);
});

test("content stamp changes when a URL changes", () => {
  const base = voiceContentStamp(VOICE_ASSETS);
  const tweaked = {
    ...VOICE_ASSETS,
    "mithi.mithi.json": { ...VOICE_ASSETS["mithi.mithi.json"], url: "https://example.test/mithi.json?v=2" },
  };
  assert.notEqual(voiceContentStamp(tweaked), base);
});

test("fingerprint is stable for the same bytes", () => {
  const a = new TextEncoder().encode('{"a":1}').buffer;
  assert.equal(fingerprint(a), fingerprint(a.slice(0)));
  assert.notEqual(fingerprint(a), fingerprint(new TextEncoder().encode('{"a":2}').buffer));
});
