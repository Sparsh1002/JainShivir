/** Size / magic-byte checks so corrupted model files are rejected and re-downloaded. */

import { VOICE_ASSETS, type VoiceAssetId } from "./manifest";

/** Smallest acceptable stored size — estimates in the manifest are approximate. */
export function minBytesFor(id: VoiceAssetId) {
  const estimate = VOICE_ASSETS[id].bytes;
  // JSON is tiny; magic-byte check matters more than the size estimate.
  if (id.endsWith(".json")) return 2;
  if (id.endsWith(".wasm")) return Math.max(8_000, Math.floor(estimate * 0.5));
  if (id.includes("mithi.writer_mem")) return Math.max(1_000, Math.floor(estimate * 0.3));
  if (id.includes("old2new")) return Math.max(1_000, Math.floor(estimate * 0.3));
  // Large packs / ONNX — allow wide variance after gzip inflate, but reject tiny truncations.
  return Math.max(1_024, Math.floor(estimate * 0.12));
}

function startsWith(bytes: Uint8Array, ascii: string) {
  if (bytes.length < ascii.length) return false;
  for (let i = 0; i < ascii.length; i++) {
    if (bytes[i] !== ascii.charCodeAt(i)) return false;
  }
  return true;
}

/** True when the buffer looks like a usable copy of this asset (not empty / truncated / wrong type). */
export function looksIntact(id: VoiceAssetId, buf: ArrayBuffer | null | undefined): buf is ArrayBuffer {
  if (!buf || buf.byteLength < minBytesFor(id)) return false;
  const bytes = new Uint8Array(buf);
  if (id.endsWith(".wasm")) return startsWith(bytes, "\0asm");
  if (id.endsWith(".json")) {
    const first = bytes[0];
    return first === 0x7b || first === 0x5b; // { or [
  }
  if (id.endsWith(".npy")) return startsWith(bytes, "\x93NUMPY");
  // ONNX / tzf / bin / model: size floor is the main guard (formats vary).
  return true;
}

/** Cheap fingerprint for inventory — size + tips of the file, not a full hash. */
export function fingerprint(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  const tip = (from: number, len: number) => {
    let h = 2166136261;
    const end = Math.min(bytes.length, from + len);
    for (let i = from; i < end; i++) {
      h ^= bytes[i]!;
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }
  const tailFrom = Math.max(0, bytes.length - 2048);
  return `${bytes.length}:${tip(0, 2048)}:${tip(tailFrom, 2048)}`;
}

/** Stable short stamp of the whole asset table — changes when any URL / size estimate changes. */
export function voiceContentStamp(assets = VOICE_ASSETS) {
  let h = 2166136261;
  for (const id of Object.keys(assets).sort() as VoiceAssetId[]) {
    const row = `${id}|${assets[id].url}|${assets[id].bytes}`;
    for (let i = 0; i < row.length; i++) {
      h ^= row.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
  }
  return (h >>> 0).toString(36);
}
