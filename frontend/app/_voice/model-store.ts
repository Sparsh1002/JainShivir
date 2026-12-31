import { fingerprint, looksIntact, minBytesFor, voiceContentStamp } from "./asset-integrity";
import {
  ASR_EN_IDS, ASR_HI_IDS, TTS_IDS, VOICE_ASSETS, VOICE_MANIFEST_VERSION,
  type VoiceAssetId,
} from "./manifest";
import { emitVoiceProgress } from "./progress";
import { getStorageAdapter, type StorageAdapter } from "./storage-adapter";

export type EnsureOptions = {
  ids: VoiceAssetId[];
  feature: "asr" | "tts" | "all";
  label?: string;
  signal?: AbortSignal;
  onBytes?: (loaded: number, total: number) => void;
  /** Friendly name shown while that file downloads. */
  nameOf?: (id: VoiceAssetId) => string;
  /** When true, never emit a full-screen download stage — silent repair / warm path. */
  quiet?: boolean;
};

/** Changes when any model URL or size estimate changes — forces a fresh download without waiting for a manual version bump. */
export const VOICE_CONTENT_STAMP = voiceContentStamp();

function storageKey(id: VoiceAssetId) {
  return `${VOICE_MANIFEST_VERSION}.${VOICE_CONTENT_STAMP}:${id}`;
}

/** Pre-stamp keys from earlier builds — still accepted, then promoted to the stamped key. */
function legacyStorageKey(id: VoiceAssetId) {
  return `${VOICE_MANIFEST_VERSION}:${id}`;
}

export function asrAssetIds(language: "en" | "hi" | "both" = "both"): VoiceAssetId[] {
  const packs = language === "en" ? ASR_EN_IDS : language === "hi" ? ASR_HI_IDS : [...ASR_EN_IDS, ...ASR_HI_IDS];
  const threaded = typeof crossOriginIsolated !== "undefined" && crossOriginIsolated;
  return [
    "tinyasr-relaxed.wasm", "tinyasr.wasm", "tinylid.bin", "silero_vad.onnx",
    ...(threaded ? ["tinyasr-mt-relaxed.wasm" as const, "tinyasr-mt.wasm" as const] : []),
    ...packs,
  ];
}

export function allVoiceAssetIds(): VoiceAssetId[] {
  return [...asrAssetIds("both"), ...TTS_IDS];
}

function defaultName(id: VoiceAssetId) {
  const asset = VOICE_ASSETS[id];
  if (asset.group === "asr-en") return "English speech model";
  if (asset.group === "asr-hi") return "Hindi speech model";
  if (asset.group === "asr-core") {
    if (id.includes("tinylid")) return "Language detector";
    if (id.includes("silero")) return "Voice activity model";
    return "Speech engine";
  }
  if (id.includes("decoder")) return "Speaking voice (decoder)";
  if (id.includes("bert")) return "Speaking voice (text)";
  if (id.includes("writer")) return "Speaking voice (writer)";
  if (id.includes("reader")) return "Speaking voice (reader)";
  return "Speaking voice files";
}

async function gunzipIfNeeded(buf: ArrayBuffer, url: string): Promise<ArrayBuffer> {
  const bytes = new Uint8Array(buf);
  const gzipped = url.endsWith(".gz") || (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b);
  if (!gzipped) return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

/** Ask the browser to keep site data (including OPFS) until the user clears it. */
async function persistHint() {
  try {
    const storage = navigator.storage;
    if (!storage?.persist) return;
    const lasting = await storage.persisted?.();
    if (!lasting) await storage.persist();
  } catch { /* ignore */ }
}

const INVENTORY_KEY = `jain-voice-inventory:${VOICE_MANIFEST_VERSION}.${VOICE_CONTENT_STAMP}`;

type InventoryRow = { id: VoiceAssetId; bytes: number; stamp: string };
type Inventory = { version: string; stamp: string; rows: InventoryRow[]; savedAt: number };

function readInventory(): Inventory | null {
  try {
    const raw = localStorage.getItem(INVENTORY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Inventory;
    if (parsed?.version !== VOICE_MANIFEST_VERSION || parsed?.stamp !== VOICE_CONTENT_STAMP) return null;
    if (!Array.isArray(parsed.rows)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeInventory(rows: InventoryRow[]) {
  try {
    const byId = new Map<VoiceAssetId, InventoryRow>();
    for (const row of rows) byId.set(row.id, row);
    const inventory: Inventory = {
      version: VOICE_MANIFEST_VERSION,
      stamp: VOICE_CONTENT_STAMP,
      rows: [...byId.values()].sort((a, b) => a.id.localeCompare(b.id)),
      savedAt: Date.now(),
    };
    localStorage.setItem(INVENTORY_KEY, JSON.stringify(inventory));
  } catch { /* private mode */ }
}

function mergeInventory(rows: InventoryRow[]) {
  const prev = readInventory()?.rows ?? [];
  writeInventory([...prev, ...rows]);
}

function dropInventoryId(id: VoiceAssetId) {
  const prev = readInventory()?.rows ?? [];
  writeInventory(prev.filter((row) => row.id !== id));
}

/** Fast UI hint: inventory says every current-manifest asset was saved (still verified on disk before skip-network). */
export function voiceInventoryLooksComplete(ids: VoiceAssetId[] = allVoiceAssetIds()) {
  const inv = readInventory();
  if (!inv) return false;
  const have = new Set(inv.rows.map((row) => row.id));
  return ids.every((id) => have.has(id));
}

/** Ready flag or inventory for this version — used so the download gate does not flash on return visits. */
export function voiceLooksInstalled() {
  return readVoiceReadyFlag() || voiceInventoryLooksComplete();
}

async function fetchAsset(id: VoiceAssetId, signal: AbortSignal | undefined, onChunk: (n: number) => void): Promise<ArrayBuffer> {
  const asset = VOICE_ASSETS[id];
  const response = await fetch(asset.url, { signal, mode: "cors", credentials: "omit" });
  if (!response.ok) throw new Error(`${asset.url}: HTTP ${response.status}`);
  if (!response.body) {
    const raw = await response.arrayBuffer();
    onChunk(raw.byteLength);
    return gunzipIfNeeded(raw, asset.url);
  }
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    onChunk(value.length);
  }
  const raw = await new Blob(parts as BlobPart[]).arrayBuffer();
  return gunzipIfNeeded(raw, asset.url);
}

export class ModelStore {
  #adapter: StorageAdapter;
  #inflight = new Map<VoiceAssetId, Promise<ArrayBuffer>>();

  constructor(adapter: StorageAdapter = getStorageAdapter()) {
    this.#adapter = adapter;
  }

  async #sizeOf(key: string, id: VoiceAssetId) {
    if (this.#adapter.size) return this.#adapter.size(key);
    // Adapters without size(): treat a present key as large enough; ensure() still validates bytes.
    return (await this.#adapter.has(key)) ? minBytesFor(id) : 0;
  }

  async has(id: VoiceAssetId) {
    const key = storageKey(id);
    const legacy = legacyStorageKey(id);
    const min = minBytesFor(id);
    for (const candidate of [key, legacy]) {
      const size = await this.#sizeOf(candidate, id);
      if (size >= min) return true;
      if (size > 0 && size < min) {
        await this.#adapter.remove(candidate);
        dropInventoryId(id);
      }
    }
    return false;
  }

  /** Load from stamped key, or migrate a legacy v2:id copy into the stamped key. */
  async #readValid(id: VoiceAssetId) {
    const key = storageKey(id);
    const primary = await this.#adapter.get(key);
    if (looksIntact(id, primary)) return primary;
    if (primary) await this.#adapter.remove(key);

    const legacy = legacyStorageKey(id);
    if (legacy === key) return null;
    const old = await this.#adapter.get(legacy);
    if (!looksIntact(id, old)) {
      if (old) await this.#adapter.remove(legacy);
      return null;
    }
    try {
      await this.#adapter.put(key, old!);
      await this.#adapter.remove(legacy);
    } catch { /* keep serving the legacy buffer even if promote fails */ }
    return old;
  }

  /**
   * Files not on disk or failing a cheap size check. Inventory is only a hint —
   * OPFS remains the source of truth so Cache eviction never forces a prompt.
   */
  async missing(ids: VoiceAssetId[]) {
    const out: VoiceAssetId[] = [];
    for (const id of ids) {
      if (!(await this.has(id))) out.push(id);
    }
    return out;
  }

  /** True when every required asset is already saved for this manifest + content stamp. */
  async isComplete(ids: VoiceAssetId[] = allVoiceAssetIds()) {
    return (await this.missing(ids)).length === 0;
  }

  async get(id: VoiceAssetId, options: Omit<EnsureOptions, "ids"> = { feature: "all" }): Promise<ArrayBuffer> {
    const [buf] = await this.ensure({ ...options, ids: [id] });
    return buf;
  }

  /** Drop a bad file so the next ensure() re-downloads it. */
  async invalidate(id: VoiceAssetId) {
    await this.#adapter.remove(storageKey(id));
    dropInventoryId(id);
    clearVoiceReadyFlag();
  }

  async ensure(options: EnsureOptions): Promise<ArrayBuffer[]> {
    await persistHint();
    const nameOf = options.nameOf ?? defaultName;
    const total = options.ids.reduce((sum, id) => sum + VOICE_ASSETS[id].bytes, 0);
    let loaded = 0;
    const label = options.label ?? (options.quiet ? "Checking voice…" : "Downloading voice…");
    const bump = (detail: string, stage: "downloading" | "loading" = "downloading") => {
      if (options.quiet && stage === "downloading" && loaded === 0) {
        emitVoiceProgress({
          stage: "checking", label: "Voice ready on this device", detail, loaded: 0, total: 1, feature: options.feature,
        });
        return;
      }
      emitVoiceProgress({
        stage, label, detail, loaded: Math.min(loaded, total), total, feature: options.feature,
      });
      options.onBytes?.(Math.min(loaded, total), total);
    };
    bump("");

    const savedRows: InventoryRow[] = [];

    const results = await Promise.all(options.ids.map(async (id) => {
      const key = storageKey(id);
      const cached = await this.#readValid(id);
      if (cached) {
        loaded += VOICE_ASSETS[id].bytes;
        bump(nameOf(id), "loading");
        savedRows.push({ id, bytes: cached.byteLength, stamp: fingerprint(cached) });
        return cached;
      }
      dropInventoryId(id);

      let pending = this.#inflight.get(id);
      if (!pending) {
        pending = (async () => {
          bump(options.quiet ? `Repairing ${nameOf(id)}` : nameOf(id));
          const bytes = await fetchAsset(id, options.signal, (n) => {
            loaded += n;
            bump(nameOf(id));
          });
          if (!looksIntact(id, bytes)) {
            throw new Error(`Downloaded voice file looks damaged: ${id}`);
          }
          await this.#adapter.put(key, bytes);
          const row = { id, bytes: bytes.byteLength, stamp: fingerprint(bytes) };
          mergeInventory([row]);
          return bytes;
        })();
        this.#inflight.set(id, pending);
        pending.finally(() => this.#inflight.delete(id));
      }
      const bytes = await pending;
      savedRows.push({ id, bytes: bytes.byteLength, stamp: fingerprint(bytes) });
      return bytes;
    }));

    mergeInventory(savedRows);
    // After a full set lands, drop older manifest / content-stamp leftovers.
    if (options.ids.length >= allVoiceAssetIds().length) {
      void this.#adapter.pruneOtherVersions?.(`${VOICE_MANIFEST_VERSION}.${VOICE_CONTENT_STAMP}:`);
    }

    emitVoiceProgress({
      stage: "loading",
      label: options.quiet ? "Voice ready" : "Preparing voice…",
      detail: "Saved on this device",
      loaded: total, total, feature: options.feature,
    });
    return results;
  }

  /** Ensure ASR assets and return the validated buffers (same objects ensure() loaded — no second OPFS pass). */
  async ensureAsr(language: "en" | "hi" | "both" = "both", signal?: AbortSignal) {
    const ids = asrAssetIds(language);
    const bufs = await this.ensure({
      ids, feature: "asr", label: "Downloading speech recognition…", signal,
    });
    const map = new Map<VoiceAssetId, ArrayBuffer>();
    ids.forEach((id, i) => map.set(id, bufs[i]!));
    return map;
  }

  /** Ensure TTS assets and return id → buffer for a single transfer into the Mithi worker. */
  async ensureTts(signal?: AbortSignal) {
    const bufs = await this.ensure({ ids: TTS_IDS, feature: "tts", label: "Downloading speech voice…", signal });
    const map = new Map<VoiceAssetId, ArrayBuffer>();
    TTS_IDS.forEach((id, i) => map.set(id, bufs[i]!));
    return map;
  }

  /** Download ASR + TTS packs together so the first chat open finishes sooner. */
  async ensureAll(signal?: AbortSignal, quiet = false) {
    await this.ensure({
      ids: allVoiceAssetIds(),
      feature: "all",
      label: quiet ? "Checking voice files…" : "Downloading voice for chat…",
      signal,
      quiet,
    });
  }

  async readCached(id: VoiceAssetId) {
    const buf = await this.#readValid(id);
    if (!buf) {
      dropInventoryId(id);
      return null;
    }
    return buf;
  }
}

let store: ModelStore | null = null;
export function getModelStore() {
  return store ?? (store = new ModelStore());
}

const READY_KEY = `jain-voice-ready:${VOICE_MANIFEST_VERSION}.${VOICE_CONTENT_STAMP}`;
const SKIP_KEY = `jain-voice-skip:${VOICE_MANIFEST_VERSION}.${VOICE_CONTENT_STAMP}`;

export function readVoiceReadyFlag() {
  try {
    return localStorage.getItem(READY_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeVoiceReadyFlag() {
  try {
    localStorage.setItem(READY_KEY, "1");
    localStorage.removeItem(SKIP_KEY);
  } catch { /* private mode */ }
}

export function clearVoiceReadyFlag() {
  try {
    localStorage.removeItem(READY_KEY);
  } catch { /* */ }
}

export function readVoiceSkipFlag() {
  try {
    return localStorage.getItem(SKIP_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeVoiceSkipFlag() {
  try {
    localStorage.setItem(SKIP_KEY, "1");
  } catch { /* private mode */ }
}

export function clearVoiceSkipFlag() {
  try {
    localStorage.removeItem(SKIP_KEY);
  } catch { /* */ }
}
