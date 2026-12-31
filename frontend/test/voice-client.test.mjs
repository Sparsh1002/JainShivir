import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({ resolve(name, context, next) {
  try { return next(name, context); } catch (error) { if (name.startsWith(".")) return next(`${name}.ts`, context); throw error; }
} });

const { mithiVoice, mithiLang } = await import("../app/_voice/tts-session.ts");
const { canUseClientVoice } = await import("../app/_voice/voice-client.ts");
const { EN_PACK, HI_PACK, VOICE_MANIFEST_VERSION } = await import("../app/_voice/manifest.ts");

test("mithi maps app speakers to malini and satvik", () => {
  assert.equal(mithiVoice("woman"), "malini");
  assert.equal(mithiVoice("man"), "satvik");
  assert.equal(mithiLang("en-IN"), "en");
  assert.equal(mithiLang("hi"), "hi");
});

test("ASR pack names match TinyASR official files", () => {
  assert.equal(EN_PACK, "en-ru-uk.tzf");
  assert.equal(HI_PACK, "hi-mr-ur.tzf");
  assert.match(VOICE_MANIFEST_VERSION, /^v\d+/);
});

test("client voice is off in Node (no Worker)", () => {
  assert.equal(canUseClientVoice(), false);
});

test("findMicrophone prefers an injected client mic over the listen API", async () => {
  globalThis.window = globalThis;
  const { findMicrophone } = await import("../app/_components/microphone.ts");
  let used = "";
  const client = { listen() { used = "client"; return { stop() {}, abort() {} }; } };
  findMicrophone(true, client).listen({
    language: "en", onText() {}, onEnd() {}, onLevel() {}, onUnderstanding() {}, onError() {},
  });
  assert.equal(used, "client");
});
