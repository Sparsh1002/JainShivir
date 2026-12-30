import type { SpokenLanguage } from "./microphone";

// Asks for the whole text as soon as the person pauses, before the recording itself has ended. So the words are often ready at once.
// Without an answer, the question is written down after the recording, as always.
// A pause this long is probably the end. The recording itself stops later (speech-end.ts).
const probablyOver = 700;
// The recorder can hand over its newest sound a little late, so the last moment before asking must be silence.
const silence = 300;
const speaking = 300;

type Heard = { text: string; language: SpokenLanguage | null };
// Gives null when the service has no time for it.
type Ask = (signal: AbortSignal) => Promise<Heard | null>;

export function listenAhead(ask: Ask) {
  let whole: { left: AbortController; answer: Promise<Heard | null> } | null = null;
  // Until when there was more than the noise of the room. A quiet word after the early text would be missing in it, so that text is not used.
  let sound = 0;
  let missed = false;

  function stop() {
    whole?.left.abort();
    whole = null;
  }

  return {
    tick({ quiet, still }: { quiet: number | null; still: boolean }, now: number) {
      if (!still) sound = now;
      if (quiet === null) return;
      if (quiet < speaking) {
        // It was only a pause between words.
        stop();
        missed = false;
      } else if (whole && !still) {
        stop();
        missed = true;
      } else if (quiet >= probablyOver && !whole && !missed && now - sound >= silence) {
        const left = new AbortController();
        whole = { left, answer: ask(left.signal).catch(() => null) };
      }
    },
    // The whole question, when the pause has turned out to be the end.
    finish: () => whole?.answer ?? null,
    stop,
  };
}
