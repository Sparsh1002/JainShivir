import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";

// The app's files leave out ".ts" when they import each other.
registerHooks({ resolve(name, context, next) {
  try { return next(name, context); } catch (error) { if (name.startsWith(".")) return next(`${name}.ts`, context); throw error; }
} });

let now, loudness, tracks, recorders, requests, arrive;
const page = Object.assign(new EventTarget(), { visibilityState: "visible" });
const show = (state) => { page.visibilityState = state; page.dispatchEvent(new Event("visibilitychange")); };
globalThis.document = page;
globalThis.window = Object.assign(new EventTarget(), {
  location: { origin: "http://127.0.0.1:3000" }, setTimeout, clearTimeout, setInterval: (...all) => setInterval(...all), clearInterval: (timer) => clearInterval(timer),
});
Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: () => new Promise((resolve) => { arrive = () => {
  const track = { stopped: false, stop() { this.stopped = true; } };
  tracks.push(track);
  resolve({ getTracks: () => [track] });
}; }) } });
globalThis.AudioContext = class {
  state = "running";
  resume = async () => {};
  close = async () => { this.state = "closed"; };
  createAnalyser = () => ({ getFloatTimeDomainData: (wave) => wave.fill(loudness(now)) });
  createMediaStreamSource = () => ({ connect() {} });
};
globalThis.MediaRecorder = class {
  static isTypeSupported = () => true;
  state = "inactive";
  constructor() { recorders.push(this); }
  start() { this.state = "recording"; }
  requestData() { queueMicrotask(() => this.ondataavailable({ data: new Blob(["part"]) })); }
  stop() { this.state = "inactive"; queueMicrotask(() => { this.ondataavailable({ data: new Blob(["end"]) }); this.onstop(); }); }
};
globalThis.fetch = async (address, init) => {
  const early = String(address).includes("/early");
  requests.push(early ? "early" : "whole");
  if (init?.signal?.aborted) throw new DOMException("Aborted", "AbortError");
  return new Response(JSON.stringify({ text: early ? "early text" : "whole text", language: "en" }), { status: 200 });
};
performance.now = () => now;
const { findRecorder } = await import("../app/_components/recorder.ts");
const { findMicrophone } = await import("../app/_components/microphone.ts");

const soon = () => new Promise((resolve) => setImmediate(resolve));
function listener() {
  const seen = { texts: [], ends: 0, errors: [] };
  return { seen, language: "en", onText: (text) => seen.texts.push(text), onEnd: () => { seen.ends++; }, onError: (why) => seen.errors.push(why), onLevel() {}, onUnderstanding() {} };
}
beforeEach(() => {
  now = 0; loudness = () => 0; tracks = []; recorders = []; requests = []; page.visibilityState = "visible";
  // Mocked timers would otherwise fire AbortSignal.timeout during a short test.
  AbortSignal.timeout = () => new AbortController().signal;
});

test("the microphone stays off when the app was left before it started", async () => {
  const one = listener();
  findRecorder().listen(one);
  show("hidden");
  arrive();
  await soon();
  assert.deepEqual([tracks[0].stopped, recorders.length, one.seen.ends], [true, 0, 1]);
});

test("the question for permission may cover the page, and leaving later stops the microphone", async () => {
  const one = listener();
  findRecorder().listen(one);
  show("hidden");
  show("visible");
  arrive();
  await soon();
  assert.equal(recorders[0].state, "recording");
  show("hidden");
  await soon();
  assert.deepEqual([tracks[0].stopped, recorders[0].state, one.seen.ends, one.seen.texts.length], [true, "inactive", 1, 0]);
});

test("silence does not stop the mic; stop finishes the question", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  now = 0;
  loudness = (at) => at < 2_400 ? 0.1 : 0.0005;
  const one = listener();
  const active = findRecorder().listen(one);
  arrive();
  await soon();
  for (; now < 3_000; now += 60) {
    t.mock.timers.tick(60);
    await soon();
  }
  assert.equal(recorders[0].state, "recording", "still listening after silence");
  assert.ok(requests.some((one) => one === "early"), "live early asks while speaking");
  active.stop();
  for (; now < 4_000 && !one.seen.ends; now += 60) {
    t.mock.timers.tick(60);
    await soon();
  }
  assert.ok(one.seen.ends > 0);
  assert.ok(one.seen.texts.at(-1) === "early text" || one.seen.texts.at(-1) === "whole text");
});
test("a quiet last word after stop uses the whole recording", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  now = 0;
  loudness = (at) => at < 1_200 ? 0.1 : at > 2_100 && at < 2_250 ? 0.005 : 0.0005;
  const one = listener();
  const active = findRecorder().listen(one);
  arrive();
  await soon();
  for (; now < 2_400; now += 60) {
    t.mock.timers.tick(60);
    await soon();
  }
  active.stop();
  for (; now < 4_000 && !one.seen.ends; now += 60) {
    t.mock.timers.tick(60);
    await soon();
  }
  assert.equal(one.seen.texts.at(-1), "whole text");
  assert.equal(requests.at(-1), "whole");
});

test("the browser's own recognition stops when the app is left, but not while it asks for permission", () => {
  let recognition, stopped = 0;
  window.SpeechRecognition = class { constructor() { recognition = this; } start() {} stop() {} abort() { stopped++; this.onend(); } };
  const one = listener();
  findMicrophone(false).listen(one);
  show("hidden");
  assert.equal(stopped, 0);
  show("visible");
  recognition.onstart();
  show("hidden");
  assert.equal(stopped, 1);
  assert.ok(one.seen.ends > 0);
  show("visible");
  show("hidden");
  assert.equal(stopped, 1, "nothing listens any more");
});
