/** Durable storage for voice model bytes. OPFS is the long-lived home; Cache Storage is a fast mirror. */

import { VOICE_MANIFEST_VERSION } from "./manifest";

export type StorageAdapter = {
  kind: "web" | "native";
  get(key: string): Promise<ArrayBuffer | null>;
  put(key: string, bytes: ArrayBuffer): Promise<void>;
  has(key: string): Promise<boolean>;
  /** Byte length on disk / in Cache without loading the full buffer (0 if missing). */
  size?(key: string): Promise<number>;
  remove(key: string): Promise<void>;
  /** Drop Cache buckets / OPFS files from older voice manifest versions. */
  pruneOtherVersions?(keepPrefix: string): Promise<void>;
};

/** Versioned so an upgrade can keep old files until the new set is complete, then prune. */
export const VOICE_CACHE_NAME = `jain-voice-models-${VOICE_MANIFEST_VERSION}`;
const VOICE_CACHE_PREFIX = "jain-voice-models";
/** Legacy unversioned bucket from earlier builds — still readable, then remirrored. */
const LEGACY_VOICE_CACHE = "jain-voice-models";
const OPFS_DIR = "voice-models";

async function openCache(name = VOICE_CACHE_NAME): Promise<Cache | null> {
  try {
    if (typeof caches === "undefined") return null;
    return await caches.open(name);
  } catch {
    return null;
  }
}

async function opfsRoot(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const nav = navigator as Navigator & { storage?: { getDirectory?: () => Promise<FileSystemDirectoryHandle> } };
    if (!nav.storage?.getDirectory) return null;
    const root = await nav.storage.getDirectory();
    return await root.getDirectoryHandle(OPFS_DIR, { create: true });
  } catch {
    return null;
  }
}

function safeName(key: string) {
  return key.replace(/[^a-zA-Z0-9._-]+/g, "_");
}

function cacheUrl(key: string) {
  return `/voice-cache/${encodeURIComponent(key)}`;
}

/** Long-lived response metadata — Cache API keeps entries until we delete them. */
function modelResponse(bytes: ArrayBuffer) {
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Cache-Control": "public, max-age=315360000, immutable",
      "X-Jain-Voice": VOICE_MANIFEST_VERSION,
    },
  });
}

async function readOpfs(key: string): Promise<ArrayBuffer | null> {
  const dir = await opfsRoot();
  if (!dir) return null;
  try {
    const handle = await dir.getFileHandle(safeName(key));
    const file = await handle.getFile();
    if (file.size < 16) return null;
    return file.arrayBuffer();
  } catch {
    return null;
  }
}

async function writeOpfs(key: string, bytes: ArrayBuffer) {
  const dir = await opfsRoot();
  if (!dir) return false;
  try {
    const handle = await dir.getFileHandle(safeName(key), { create: true });
    const writable = await handle.createWritable();
    await writable.write(bytes);
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

async function opfsSize(key: string) {
  const dir = await opfsRoot();
  if (!dir) return 0;
  try {
    const handle = await dir.getFileHandle(safeName(key));
    const file = await handle.getFile();
    return file.size;
  } catch {
    return 0;
  }
}

async function matchAnyCache(key: string): Promise<ArrayBuffer | null> {
  const url = cacheUrl(key);
  for (const name of [VOICE_CACHE_NAME, LEGACY_VOICE_CACHE]) {
    const cache = await openCache(name);
    if (!cache) continue;
    try {
      const hit = await cache.match(url);
      if (!hit) continue;
      const buf = await hit.arrayBuffer();
      if (buf.byteLength >= 16) return buf;
    } catch { /* */ }
  }
  return null;
}

async function cacheSize(key: string) {
  const url = cacheUrl(key);
  for (const name of [VOICE_CACHE_NAME, LEGACY_VOICE_CACHE]) {
    const cache = await openCache(name);
    if (!cache) continue;
    try {
      const hit = await cache.match(url);
      if (!hit) continue;
      const len = Number(hit.headers.get("Content-Length"));
      if (Number.isFinite(len) && len > 0) return len;
      const buf = await hit.arrayBuffer();
      return buf.byteLength;
    } catch { /* */ }
  }
  return 0;
}

export function createWebStorageAdapter(): StorageAdapter {
  return {
    kind: "web",
    async get(key) {
      // OPFS first — durable across Cache eviction and service-worker tidy.
      const fromDisk = await readOpfs(key);
      if (fromDisk) {
        // Only rewrite the Cache mirror when missing or the wrong size (avoid copying ~tens of MB every boot).
        const mirrored = await cacheSize(key);
        if (mirrored !== fromDisk.byteLength) {
          const mirror = await openCache();
          if (mirror) {
            try { await mirror.put(cacheUrl(key), modelResponse(fromDisk.slice(0))); } catch { /* quota */ }
          }
        }
        return fromDisk;
      }
      const fromCache = await matchAnyCache(key);
      if (fromCache) {
        // Promote Cache hits into OPFS so the next visit is permanent-storage first.
        void writeOpfs(key, fromCache.slice(0));
        // Already in Cache — no put needed unless we are repairing a legacy bucket (matchAnyCache may have hit legacy).
        const mirror = await openCache();
        if (mirror && (await cacheSize(key)) !== fromCache.byteLength) {
          try { await mirror.put(cacheUrl(key), modelResponse(fromCache.slice(0))); } catch { /* quota */ }
        }
        return fromCache;
      }
      return null;
    },
    async put(key, bytes) {
      // OPFS first (durable), then Cache mirror (fast next open when OPFS is slow).
      const onDisk = await writeOpfs(key, bytes);
      const cache = await openCache();
      if (cache) {
        try {
          await cache.put(cacheUrl(key), modelResponse(bytes));
          if (onDisk) return;
        } catch { /* quota */ }
      }
      if (!onDisk) throw new Error("Could not save voice model on this device");
    },
    async has(key) {
      if (await opfsSize(key) >= 16) return true;
      return (await cacheSize(key)) >= 16;
    },
    async size(key) {
      const disk = await opfsSize(key);
      if (disk >= 16) return disk;
      return cacheSize(key);
    },
    async remove(key) {
      const url = cacheUrl(key);
      for (const name of [VOICE_CACHE_NAME, LEGACY_VOICE_CACHE]) {
        const cache = await openCache(name);
        if (cache) await cache.delete(url);
      }
      const dir = await opfsRoot();
      if (!dir) return;
      try { await dir.removeEntry(safeName(key)); } catch { /* missing */ }
    },
    async pruneOtherVersions(keepPrefix: string) {
      const keepSafe = safeName(keepPrefix);
      try {
        if (typeof caches !== "undefined") {
          for (const name of await caches.keys()) {
            if (name === LEGACY_VOICE_CACHE) {
              await caches.delete(name);
              continue;
            }
            if (!name.startsWith(VOICE_CACHE_PREFIX + "-")) continue;
            if (name === VOICE_CACHE_NAME) continue;
            await caches.delete(name);
          }
        }
      } catch { /* */ }
      const dir = await opfsRoot();
      const listing = dir as FileSystemDirectoryHandle & { keys?: () => AsyncIterableIterator<string> };
      if (!listing?.keys) return;
      try {
        for await (const name of listing.keys()) {
          const file = String(name);
          // Keys look like "v2_xxxx_tinyasr.wasm" after safeName.
          if (!/^v\d/.test(file)) continue;
          if (file.startsWith(keepSafe)) continue;
          try { await listing.removeEntry(file); } catch { /* */ }
        }
      } catch { /* no async iterator */ }
    },
  };
}

/** Hook for Capacitor / native file storage when a wrapper exists. */
export function createNativeStorageAdapter(hooks: {
  read: (key: string) => Promise<ArrayBuffer | null>;
  write: (key: string, bytes: ArrayBuffer) => Promise<void>;
  exists: (key: string) => Promise<boolean>;
  erase: (key: string) => Promise<void>;
  size?: (key: string) => Promise<number>;
}): StorageAdapter {
  return {
    kind: "native",
    get: hooks.read,
    put: hooks.write,
    has: hooks.exists,
    size: hooks.size,
    remove: hooks.erase,
  };
}

let adapter: StorageAdapter | null = null;

export function getStorageAdapter(): StorageAdapter {
  return adapter ?? (adapter = createWebStorageAdapter());
}

export function setStorageAdapter(next: StorageAdapter) {
  adapter = next;
}
