import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({ resolve(name, context, next) {
  try { return next(name, context); } catch (error) { if (name.startsWith(".")) return next(`${name}.ts`, context); throw error; }
} });

const ls = new Map();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (k) => ls.get(k) ?? null,
    setItem: (k, v) => { ls.set(k, String(v)); },
    removeItem: (k) => { ls.delete(k); },
    clear: () => { ls.clear(); },
    key: () => null,
    get length() { return ls.size; },
  },
});
Object.defineProperty(globalThis, "navigator", {
  configurable: true,
  value: { storage: { persist: async () => true, persisted: async () => true } },
});

const memory = new Map();
const { ModelStore, VOICE_CONTENT_STAMP, allVoiceAssetIds, voiceInventoryLooksComplete } = await import("../app/_voice/model-store.ts");
const { VOICE_MANIFEST_VERSION, VOICE_ASSETS } = await import("../app/_voice/manifest.ts");
const { createNativeStorageAdapter, VOICE_CACHE_NAME } = await import("../app/_voice/storage-adapter.ts");

function memoryAdapter() {
  return createNativeStorageAdapter({
    read: async (key) => memory.get(key) ?? null,
    write: async (key, bytes) => { memory.set(key, bytes); },
    exists: async (key) => memory.has(key),
    erase: async (key) => { memory.delete(key); },
    size: async (key) => memory.get(key)?.byteLength ?? 0,
  });
}

function keyFor(id) {
  return `${VOICE_MANIFEST_VERSION}.${VOICE_CONTENT_STAMP}:${id}`;
}

test("model store keys include the manifest version and content stamp", async () => {
  memory.clear();
  const adapter = memoryAdapter();
  const store = new ModelStore(adapter);
  const id = "mithi.depth.json";
  const sample = new TextEncoder().encode('{"ok":true}').buffer;
  globalThis.fetch = async () => new Response(sample, { status: 200 });
  const [got] = await store.ensure({ ids: [id], feature: "tts", label: "test" });
  assert.equal(new TextDecoder().decode(got), '{"ok":true}');
  assert.equal(await adapter.has(keyFor(id)), true);
  assert.ok(VOICE_ASSETS[id].url.includes("depth.json"));
  assert.ok(VOICE_CONTENT_STAMP.length > 0);
});

test("cached assets are not re-fetched", async () => {
  let fetches = 0;
  memory.clear();
  const adapter = memoryAdapter();
  const store = new ModelStore(adapter);
  const id = "mithi.mithi.json";
  globalThis.fetch = async () => {
    fetches++;
    return new Response(new TextEncoder().encode("{}"), { status: 200 });
  };
  await store.ensure({ ids: [id], feature: "tts" });
  await store.ensure({ ids: [id], feature: "tts" });
  assert.equal(fetches, 1);
});

test("corrupt files are deleted and re-downloaded", async () => {
  let fetches = 0;
  memory.clear();
  ls.clear();
  const adapter = memoryAdapter();
  const store = new ModelStore(adapter);
  const id = "mithi.depth.json";
  // Truncated / wrong-type payload already on disk.
  memory.set(keyFor(id), new TextEncoder().encode("x").buffer);
  globalThis.fetch = async () => {
    fetches++;
    return new Response(new TextEncoder().encode('{"fixed":true}'), { status: 200 });
  };
  const [got] = await store.ensure({ ids: [id], feature: "tts", quiet: true });
  assert.equal(fetches, 1);
  assert.equal(new TextDecoder().decode(got), '{"fixed":true}');
  assert.equal(await store.isComplete([id]), true);
});

test("isComplete is true only when every requested id is on disk", async () => {
  memory.clear();
  const adapter = memoryAdapter();
  const store = new ModelStore(adapter);
  const id = "mithi.depth.json";
  globalThis.fetch = async () => new Response(new TextEncoder().encode("{}"), { status: 200 });
  assert.equal(await store.isComplete([id]), false);
  await store.ensure({ ids: [id], feature: "tts" });
  assert.equal(await store.isComplete([id]), true);
  assert.deepEqual(await store.missing([id]), []);
});

test("missing reports only absent assets so downloads stay incremental", async () => {
  memory.clear();
  const adapter = memoryAdapter();
  const store = new ModelStore(adapter);
  const have = "mithi.depth.json";
  const need = "mithi.voices.json";
  globalThis.fetch = async () => new Response(new TextEncoder().encode("{}"), { status: 200 });
  await store.ensure({ ids: [have], feature: "tts" });
  assert.deepEqual(await store.missing([have, need]), [need]);
});

test("inventory records saved ids for the current manifest version", async () => {
  memory.clear();
  ls.clear();
  const store = new ModelStore(memoryAdapter());
  const id = "mithi.mithi.json";
  globalThis.fetch = async () => new Response(new TextEncoder().encode("{}"), { status: 200 });
  await store.ensure({ ids: [id], feature: "tts" });
  assert.equal(voiceInventoryLooksComplete([id]), true);
  assert.equal(voiceInventoryLooksComplete(allVoiceAssetIds()), false);
});

test("voice cache bucket name is versioned", () => {
  assert.equal(VOICE_CACHE_NAME, `jain-voice-models-${VOICE_MANIFEST_VERSION}`);
});

test("legacy v2 keys are promoted without re-download", async () => {
  let fetches = 0;
  memory.clear();
  ls.clear();
  const adapter = memoryAdapter();
  const store = new ModelStore(adapter);
  const id = "mithi.depth.json";
  const sample = new TextEncoder().encode('{"legacy":true}').buffer;
  memory.set(`${VOICE_MANIFEST_VERSION}:${id}`, sample);
  globalThis.fetch = async () => {
    fetches++;
    return new Response(new TextEncoder().encode("{}"), { status: 200 });
  };
  assert.equal(await store.has(id), true);
  const [got] = await store.ensure({ ids: [id], feature: "tts", quiet: true });
  assert.equal(fetches, 0);
  assert.equal(new TextDecoder().decode(got), '{"legacy":true}');
  assert.equal(await adapter.has(keyFor(id)), true);
});
