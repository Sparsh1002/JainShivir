import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({ resolve(name, context, next) {
  try { return next(name, context); } catch (error) { if (name.startsWith(".")) return next(`${name}.ts`, context); throw error; }
} });

test("client TTS prefers on-device speak and skips /companion/speech", async () => {
  const calls = [];
  globalThis.Worker = class { terminate() {} };
  globalThis.window = Object.assign(new EventTarget(), {
    speechSynthesis: { getVoices: () => [], cancel() {}, speak() {}, addEventListener() {}, removeEventListener() {} },
  });
  globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  globalThis.Audio = class { play = async () => {}; pause() {}; };
  globalThis.AudioContext = class {
    state = "running";
    sampleRate = 24_000;
    resume = async () => {};
    createBuffer = (ch, len, rate) => ({ copyToChannel() {}, duration: len / rate, numberOfChannels: ch });
    createBufferSource = () => ({ buffer: null, connect() {}, start() { queueMicrotask(() => this.onended?.()); }, onended: null });
    destination = {};
  };
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return new Response("{}", { status: 500 });
  };

  const { setVoiceClientForTest } = await import("../app/_voice/voice-client.ts");
  let spoke = 0;
  setVoiceClientForTest({
    asrReady: true, ttsReady: true,
    ensureAsr: async () => {}, ensureTts: async () => {},
    asr: {},
    tts: {
      speak: async (_text, _locale, _speaker, { onChunk }) => {
        spoke++;
        onChunk({ audio: new Float32Array(480), piece: 0, final: true });
      },
    },
    speak: async (_text, _locale, _speaker, { onChunk }) => {
      spoke++;
      onChunk({ audio: new Float32Array(480), piece: 0, final: true });
    },
    dispose() {},
  });

  const speech = await import("../app/_components/speech.ts");
  speech.setClientTts(true);
  speech.setLiveVoice(true);
  await new Promise((resolve) => {
    speech.speakLiveOnly(["__client_voice_probe_sentence__."], {
      locale: "hi", speaker: "woman", onEnd: resolve, onStart() {},
    });
    setTimeout(resolve, 800);
  });

  setVoiceClientForTest(null);
  assert.equal(calls.some((u) => u.includes("/companion/speech")), false);
  assert.ok(spoke >= 1, "on-device TTS speak() should run");
});

test("client microphone never posts to /companion/listen", async () => {
  const posts = [];
  globalThis.window = Object.assign(new EventTarget(), {
    addEventListener() {}, removeEventListener() {},
  });
  globalThis.document = Object.assign(new EventTarget(), { visibilityState: "visible", addEventListener() {}, removeEventListener() {} });
  globalThis.fetch = async (url, init) => {
    if (init?.method === "POST") posts.push(String(url));
    return new Response("{}", { status: 200 });
  };

  const { findMicrophone } = await import("../app/_components/microphone.ts");
  const client = {
    listen({ onText, onEnd }) {
      onText("hello from device");
      queueMicrotask(onEnd);
      return { stop() {}, abort() {} };
    },
  };
  findMicrophone(true, client).listen({
    language: "en", onText() {}, onEnd() {}, onLevel() {}, onUnderstanding() {}, onError() {},
  });
  await new Promise((r) => setImmediate(r));
  assert.equal(posts.some((u) => u.includes("/companion/listen")), false);
});
