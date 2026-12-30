/** Build live caption text without doubling finalized Web Speech rows. */

type SpeechResult = ArrayLike<{ transcript: string }> & { isFinal?: boolean };

export function transcriptFromSpeechResults(results: ArrayLike<SpeechResult>) {
  let final = "";
  let interim = "";
  for (let i = 0; i < results.length; i++) {
    const piece = (results[i][0]?.transcript ?? "").trim();
    if (!piece) continue;
    if (results[i].isFinal) {
      // Some Android Web Speech engines send cumulative finals ("what", "what is", …).
      if (!final) final = piece;
      else if (piece.startsWith(final)) final = piece;
      else if (final.startsWith(piece)) { /* keep the longer cumulative final */ }
      else final = `${final} ${piece}`.trim();
    } else {
      interim += (results[i][0]?.transcript ?? "");
    }
  }
  return `${final} ${interim}`.replace(/\s+/g, " ").trim();
}

/** Apply one TinyASR worker chunk. Prefer event list; never also re-append top-level committed (that doubled text). */
export function applyAsrChunk(
  state: { committed: string; partial: string },
  message: {
    ev?: { type: string; words?: { text: string; join?: boolean }[]; open?: { text: string; join?: boolean }[]; tail?: { text: string; join?: boolean }[] }[];
    reset?: boolean;
  },
) {
  if (message.reset) {
    state.committed = "";
    state.partial = "";
  }
  for (const e of message.ev ?? []) {
    if (e.type === "commit") {
      // A commit without a following partial left the old open words in place → "namaste ji namaste ji".
      state.committed = `${state.committed} ${wordsJoin(e.words)}`.trim();
      state.partial = "";
    }
    if (e.type === "partial") state.partial = wordsJoin([...(e.open || []), ...(e.tail || [])]);
  }
  return `${state.committed} ${state.partial}`.replace(/\s+/g, " ").trim();
}

function wordsJoin(words: { text: string; join?: boolean }[] | undefined) {
  if (!words?.length) return "";
  return words.map((w, i) => (i && !w.join ? " " : "") + w.text).join("");
}
