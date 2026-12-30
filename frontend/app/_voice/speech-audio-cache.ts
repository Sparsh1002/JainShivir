/**
 * Short-lived PCM cache for on-device TTS.
 * Replaying the same text (gatha Listen, chat re-read) skips re-synthesis for ~10 minutes.
 */

export const SPEECH_CACHE_TTL_MS = 10 * 60_000;
const MAX_ENTRIES = 32;
/** ~6 minutes of mono 24 kHz float audio across the whole cache. */
const MAX_SAMPLES = 24_000 * 60 * 6;

export type SpeechCacheKey = {
  text: string;
  locale: string;
  voice: string;
  speed: number;
};

type Entry = {
  key: string;
  chunks: Float32Array[];
  samples: number;
  expires: number;
  touched: number;
};

const store = new Map<string, Entry>();

export function speechCacheKey({ text, locale, voice, speed }: SpeechCacheKey) {
  const rate = Math.round(speed * 100) / 100;
  return `${locale}|${voice}|${rate}|${text}`;
}

function samplesOf(chunks: Float32Array[]) {
  return chunks.reduce((sum, c) => sum + c.length, 0);
}

function copyChunks(chunks: Float32Array[]) {
  return chunks.map((c) => c.slice());
}

function prune(now = Date.now()) {
  for (const [key, entry] of store) {
    if (entry.expires <= now) store.delete(key);
  }
  let total = 0;
  for (const entry of store.values()) total += entry.samples;
  while (store.size > MAX_ENTRIES || total > MAX_SAMPLES) {
    let oldest: Entry | null = null;
    for (const entry of store.values()) {
      if (!oldest || entry.touched < oldest.touched) oldest = entry;
    }
    if (!oldest) break;
    store.delete(oldest.key);
    total -= oldest.samples;
  }
}

/** Returns a fresh copy of cached PCM chunks, or null on miss / expiry. */
export function readSpeechCache(parts: SpeechCacheKey): Float32Array[] | null {
  prune();
  const key = speechCacheKey(parts);
  const entry = store.get(key);
  if (!entry) return null;
  if (entry.expires <= Date.now()) {
    store.delete(key);
    return null;
  }
  entry.touched = Date.now();
  return copyChunks(entry.chunks);
}

/** Store a completed utterance. Partial / aborted synths should not call this. */
export function writeSpeechCache(parts: SpeechCacheKey, chunks: Float32Array[]) {
  if (!chunks.length) return;
  const samples = samplesOf(chunks);
  if (samples < 240) return; // ignore near-empty
  const now = Date.now();
  const key = speechCacheKey(parts);
  store.set(key, {
    key,
    chunks: copyChunks(chunks),
    samples,
    expires: now + SPEECH_CACHE_TTL_MS,
    touched: now,
  });
  prune(now);
}

export function clearSpeechCache() {
  store.clear();
}

/** Test helper. */
export function speechCacheSize() {
  prune();
  return store.size;
}
