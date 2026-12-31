import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({ resolve(name, context, next) {
  try { return next(name, context); } catch (error) { if (name.startsWith(".")) return next(`${name}.ts`, context); throw error; }
} });

const { voiceWarmMessage } = await import("../app/_components/voice-warm.ts");

const copy = {
  preparing: "Preparing the voice…",
  voiceWarm: {
    banner: "Voice models are still downloading in the background…",
    loading: "Starting the voice on this device…",
    readySoon: "Voice will be ready in a moment…",
  },
};

test("voiceWarmMessage is quiet when ready or idle", () => {
  assert.equal(voiceWarmMessage({ stage: "ready", label: "", detail: "", loaded: 1, total: 1, feature: "all", fraction: 1 }, copy), null);
  assert.equal(voiceWarmMessage({ stage: "idle", label: "", detail: "", loaded: 0, total: 0, feature: "all", fraction: 0 }, copy), null);
});

test("voiceWarmMessage explains background Mithi download", () => {
  assert.equal(
    voiceWarmMessage({ stage: "downloading", label: "Downloading voice models…", detail: "", loaded: 1, total: 2, feature: "all", fraction: 0.4 }, copy),
    copy.voiceWarm.banner,
  );
  assert.equal(
    voiceWarmMessage({ stage: "loading", label: "Starting voice…", detail: "", loaded: 1, total: 1, feature: "all", fraction: 0.9 }, copy),
    copy.voiceWarm.loading,
  );
});
