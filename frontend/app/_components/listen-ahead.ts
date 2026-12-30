import type { SpokenLanguage } from "./microphone";

// Asks for the whole text as soon as the person pauses, before the recording itself has ended. So the words are often ready at once.
// Without an answer, the question is written down after the recording, as always.
// A pause this long is probably the end. The recording itself stops later (speech-end.ts).
const probablyOver = 700;
// The recorder can hand over its newest sound a little late, so the last moment before asking must be silence.
const silence = 300;
const speaking = 300;
// While still talking, ask often enough that the draft fills in as they speak.
const partialEvery = 700;
const partialAfter = 400;

type Heard = { text: string; language: SpokenLanguage | null };
// Gives null when the service has no time for it.
type Ask = (signal: AbortSignal) => Promise<Heard | null>;

export function listenAhead(ask: Ask, onPartial?: (heard: Heard) => void) {
  let whole: { left: AbortController; answer: Promise<Heard | null> } | null = null;
  let partial: AbortController | null = null;
  // Until when there was more than the noise of the room. A quiet word after the early text would be missing in it, so that text is not used.
  let sound = 0;
  let missed = false;
  let began: number | null = null;
  let lastPartialAt = 0;

  function stopPartial() {
    partial?.abort();
    partial = null;
  }

  function stop() {
    whole?.left.abort();
    whole = null;
    stopPartial();
  }

  function askPartial(now: number) {
    // One live pass at a time, and wait for it, so words are not thrown away mid-flight.
    if (!onPartial || whole || partial) return;
    const left = new AbortController();
    partial = left;
    lastPartialAt = now;
    void ask(left.signal).then((heard) => {
      if (left.signal.aborted || partial !== left) return;
      partial = null;
      if (heard?.text) onPartial(heard);
    }, () => {
      if (partial === left) partial = null;
    });
  }

  return {
    tick({ quiet, still }: { quiet: number | null; still: boolean }, now: number) {
      if (!still) {
        sound = now;
        if (began === null) began = now;
      }
      if (quiet === null) return;
      if (quiet < speaking) {
        // It was only a pause between words, or they are still talking.
        if (whole) {
          whole.left.abort();
          whole = null;
        }
        missed = false;
        if (began !== null && now - began >= partialAfter && now - lastPartialAt >= partialEvery) {
          askPartial(now);
        }
      } else if (whole && !still) {
        stop();
        missed = true;
      } else if (quiet >= probablyOver && !whole && !missed && now - sound >= silence) {
        stopPartial();
        const left = new AbortController();
        whole = { left, answer: ask(left.signal).catch(() => null) };
      }
    },
    // The whole question, when the pause has turned out to be the end.
    finish: () => whole?.answer ?? null,
    stop,
  };
}
