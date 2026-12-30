// Finding words on a page and moving them into view. Nothing here needs a browser, so it is tested on its own.
export type Range = { from: number; to: number };

// The same letters however they were written: one kind of space, small letters, and joined signs. Each one remembers where it was.
function fold(text: string) {
  let words = "";
  const from: number[] = [];
  const to: number[] = [];
  for (const { 0: letter, index } of text.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    const plain = letter.normalize("NFKC").toLowerCase().replace(/\s+/g, " ");
    if (plain === " " && (!words || words.endsWith(" "))) continue;
    for (let count = 0; count < plain.length; count++) {
      from.push(index);
      to.push(index + letter.length);
    }
    words += plain;
  }
  return { words, from, to };
}

// Every place where these words are, as positions in the text.
export function locate(text: string, query: string) {
  const wanted = fold(query).words.trim();
  const { words, from, to } = fold(text);
  const found: Range[] = [];
  if (!wanted) return found;
  for (let at = words.indexOf(wanted); at >= 0; at = words.indexOf(wanted, at + wanted.length)) {
    found.push({ from: from[at], to: to[at + wanted.length - 1] });
  }
  return found;
}

// How far to move so that something lies in the free part. It stays where it is when it can already be seen.
export function moveInto(start: number, end: number, free: { from: number; to: number }) {
  const edge = Math.min(12, Math.max(0, (free.to - free.from - (end - start)) / 2));
  if (start >= free.from + edge && end <= free.to - edge) return 0;
  return free.from + (free.to - free.from) * 0.4 - (start + end) / 2;
}
