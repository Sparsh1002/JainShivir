// Shows an answer word by word at a calm, even pace, however unevenly it arrives. A long wait behind the text makes it go a little
// faster, never in jumps, so a long answer does not take forever.
const perWord = 82; // milliseconds for a word of ordinary length
const sentencePause = 130;
const linePause = 170;
const calmUntil = 40; // words that may wait before it goes faster
const fastest = 1.9;
const beat = 16;

// The next piece to show: one whole word, with the marks and punctuation that belong to it. Letters and their signs stay together,
// because only spaces divide. Returns the end of the piece, or "from" when the word is still arriving.
export function wordEnd(text: string, from: number, whole: boolean) {
  const [piece] = /^\s*(?:[-*•]\s+)?\S+(?:[ \t]*\[\[[a-z-]*\]\]\S*)*/.exec(text.slice(from)) ?? [""];
  const end = from + piece.length;
  if (whole) return piece ? end : text.length;
  // Without a space after it, more of the same word can still come. A lone "-" waits for the first word of its line.
  return piece && end < text.length && !/^\s*[-*•]$/.test(piece) && !/^\s*\[\[?[a-z-]*\]?$/.test(text.slice(end)) ? end : from;
}

// How long to rest after a piece, before any hurry: longer words take longer, and a sentence ends with a small breath.
export function restAfter(piece: string, next: string) {
  const letters = piece.replace(/\[\[[a-z-]*\]\]|[\s\p{M}*]/gu, "").length;
  if (!letters) return 0;
  const word = perWord * Math.min(1.5, 0.7 + letters / 16);
  return word + (/^\s*\n/.test(next) ? linePause : /[.!?।॥]["'”’)*]*(?:\s*\[\[[a-z-]*\]\])*$/.test(piece) ? sentencePause : 0);
}

export const hurry = (waitingWords: number) => Math.min(fastest, 1 + Math.max(0, waitingWords - calmUntil) / 60);

export type Reveal = ReturnType<typeof startReveal>;

export function startReveal(put: (text: string) => void, atOnce = false) {
  let text = "";
  let shown = 0;
  let whole = false;
  let everything = atOnce;
  let due = Date.now();
  let speed = 1;
  let settle: (() => void) | undefined;

  function step() {
    const now = Date.now();
    let end = shown;
    // A tab in the background runs this rarely, so the time that passed decides, not the number of steps.
    while (now >= due) {
      const next = wordEnd(text, end, whole);
      if (next <= end) {
        // Nothing to show yet. The time spent waiting is not made up for later.
        due = now;
        break;
      }
      const target = hurry(text.slice(next).split(/\s+/).length - 1);
      speed += (target - speed) * 0.12;
      due = Math.max(due, now - 1_000) + restAfter(text.slice(end, next), text.slice(next)) / speed;
      end = next;
    }
    if (end > shown) {
      shown = end;
      put(text.slice(0, shown));
    }
    if (whole && shown >= text.length) stop();
  }

  const timer = atOnce ? undefined : setInterval(step, beat);
  function stop() {
    clearInterval(timer);
    settle?.();
  }
  function showAll() {
    if (shown < text.length) put(text);
    shown = text.length;
  }

  return {
    // The whole text so far, not only the new part.
    show(next: string) {
      text = next;
      if (everything) showAll();
    },
    restart() {
      text = "";
      shown = 0;
      due = 0;
    },
    // The person does not want to wait. What has arrived is shown now, and the rest as it comes.
    skip() {
      everything = true;
      showAll();
      if (whole) stop();
    },
    // Ends when the last word is on the screen, or at once when the person taps Stop.
    finish(signal: AbortSignal) {
      whole = true;
      if (everything || signal.aborted || shown >= text.length) return Promise.resolve(stop());
      return new Promise<void>((resolve) => {
        settle = resolve;
        signal.addEventListener("abort", stop, { once: true });
      });
    },
    stop,
  };
}
