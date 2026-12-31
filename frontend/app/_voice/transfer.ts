/** Build a postMessage transfer list that owns the same ArrayBuffers as the message fields. */

export type TransferBag = ArrayBuffer | null | undefined;

/** Collect unique non-null buffers for the transfer list (same reference as in the payload). */
export function transferList(...buffers: TransferBag[]): Transferable[] {
  const seen = new Set<ArrayBuffer>();
  const out: Transferable[] = [];
  for (const buf of buffers) {
    if (!buf || seen.has(buf)) continue;
    seen.add(buf);
    out.push(buf);
  }
  return out;
}

/** Own a detached copy for worker transfer; caller must not keep using the returned buffer after postMessage. */
export function ownCopy(source: ArrayBuffer): ArrayBuffer {
  return source.slice(0);
}
