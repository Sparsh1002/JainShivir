/** Smooth live ASR text: avoid flicker when the model rewrites a partial. */

export function mergeSpokenDraft(typed: string, spoken: string, previous: string, max = 600, final = false) {
  const next = `${typed} ${spoken}`.trim().slice(0, max);
  // Final transcripts always win — they can be shorter (corrected) or a language flip.
  if (final) return next;
  if (!previous) return next;
  if (next === previous) return previous;

  const typedPrefix = typed.trim();
  const prevSpoken = typedPrefix && previous.startsWith(typedPrefix)
    ? previous.slice(typedPrefix.length).trimStart()
    : previous;
  const nextSpoken = typedPrefix && next.startsWith(typedPrefix)
    ? next.slice(typedPrefix.length).trimStart()
    : next;

  // Growing partials feel stable. A brief shorter prefix keeps the longer line.
  if (nextSpoken.startsWith(prevSpoken)) return next;
  if (prevSpoken.startsWith(nextSpoken)) {
    if (prevSpoken.length > nextSpoken.length + 4) return previous;
    return next;
  }

  // Small mid-sentence edits (language / casing) — keep the longer stable form briefly.
  const shared = commonPrefixLength(prevSpoken, nextSpoken);
  if (shared >= Math.min(8, Math.floor(prevSpoken.length * 0.55))) return next;

  // Hard rewrite (language pack switch): accept it, but only when it is not a tiny shrink.
  if (nextSpoken.length + 6 < prevSpoken.length) return previous;
  return next;
}

function commonPrefixLength(a: string, b: string) {
  const n = Math.min(a.length, b.length);
  let i = 0;
  while (i < n && a[i] === b[i]) i++;
  return i;
}
