type VoiceFacts = { name: string; lang: string; voiceURI: string };

// Hindi voices read Hinglish and English with an Indian accent, so they are the next choice when an Indian English voice is missing.
const wanted: Record<string, string[]> = { en: ["en-in", "hi-in"], hi: ["hi-in"], hinglish: ["hi-in", "en-in"] };
const code = (lang: string) => lang.replace("_", "-").toLowerCase();
const quality = (name: string) => (/natural|neural|online|premium|enhanced|google/i.test(name) ? 2 : 0) - (/compact|espeak/i.test(name) ? 1 : 0);

// Indian voices this language can use, most natural first.
export function indianVoices<T extends VoiceFacts>(voices: readonly T[], locale: string): T[] {
  const order = wanted[locale] ?? wanted.en;
  return voices.filter(({ lang }) => order.includes(code(lang)))
    .sort((a, b) => order.indexOf(code(a.lang)) - order.indexOf(code(b.lang)) || quality(b.name) - quality(a.name));
}

export function bestVoice<T extends VoiceFacts>(voices: readonly T[], locale: string, chosen = ""): T | undefined {
  const usable = indianVoices(voices, locale);
  return usable.find(({ voiceURI }) => voiceURI === chosen) ?? usable[0];
}

// Most systems do not say whose voice it is, but these names are known.
const names = {
  woman: /heera|neerja|swara|kalpana|lekha|veena|aditi|kajal|ananya|aarohi|isha\b|kavya|sangeeta|google|female|woman|zira|samantha|susan|hazel|aria|jenny/i,
  man: /ravi\b|prabhat|madhur|hemant|rishi|aarav|kunal|rehaan|\bmale|\bman\b|david|mark\b|daniel|george|guy\b/i,
};

// A device voice for a teacher who must sound like a woman or like a man: one known to fit, or else one nobody can tell.
// Null means that this device has only the wrong one. Undefined leaves the choice to the device.
export function fittingVoice<T extends VoiceFacts & { default?: boolean }>(voices: readonly T[], locale: string, speaker: "woman" | "man"): T | null | undefined {
  const wrong = names[speaker === "woman" ? "man" : "woman"];
  const usable = indianVoices(voices, locale);
  const fitting = usable.filter(({ name }) => !wrong.test(name));
  if (usable.length) return fitting.find(({ name }) => names[speaker].test(name)) ?? fitting[0] ?? null;
  return wrong.test(voices.find((voice) => voice.default)?.name ?? "") ? null : undefined;
}

// Where a Navkar recording is. Fixed mantra clips exist in both voices; everything else uses TTS.
export function soundFile(entry: string | undefined, speaker: "woman" | "man") {
  if (!entry?.includes("/")) return entry && `${speaker}/${entry}`;
  return entry.startsWith(`${speaker}/`) ? entry : undefined;
}

const longest = 200;

// Browsers cut off long speech, and a pause after each sentence sounds more natural.
export function speechParts(text: string): string[] {
  return text.split(/(?<=[.!?।॥])\s+|\n+/).flatMap((sentence) => {
    const parts: string[] = [];
    let rest = sentence.trim();
    while (rest.length > longest) {
      const cut = Math.max(rest.lastIndexOf(", ", longest) + 1, 0) || rest.lastIndexOf(" ", longest);
      const end = cut > 0 ? cut : longest;
      parts.push(rest.slice(0, end).trim());
      rest = rest.slice(end).trim();
    }
    return rest ? [...parts, rest] : parts;
  });
}

// The live voice needs about twice as long to make a piece as to say it, and makes several at once. So the first pieces are short,
// and each later one may be longer, because it is made while the ones before it play.
const pieceLengths = [28, 38, 52, 74, 105, 150];
const longestPiece = 190;
const breath = /[,;:—] |\s(?=(?:और|कि|लेकिन|क्योंकि|इसलिए|and|but|because|which|that|aur|ki|lekin|kyunki)\s)/g;

export function livePieces(sentences: string[]): string[] {
  const pieces: string[] = [];
  for (const sentence of sentences) {
    let rest = sentence.trim();
    while (rest) {
      const most = pieceLengths[pieces.length] ?? longestPiece;
      // A word or two left alone would sound chopped.
      if (rest.length <= most + 10) {
        pieces.push(rest);
        break;
      }
      const part = rest.slice(0, most + 1);
      const pause = Math.max(-1, ...Array.from(part.matchAll(breath), ({ index, 0: match }) => index + match.trimEnd().length));
      const cut = pause > most * 0.4 ? pause : part.lastIndexOf(" ");
      const end = cut > 0 ? cut : most;
      pieces.push(rest.slice(0, end).trim());
      rest = rest.slice(end).trim();
    }
  }
  return pieces;
}

/**
 * On-device TTS: keep whole sentences together and only split long paragraphs.
 * Mithi already pipelines clauses inside one synth call — sentence-by-sentence
 * speak() adds a cold start + pause between every stop.
 */
const clientParagraph = 520;

export function clientSpeakPieces(sentences: string[]): string[] {
  const pieces: string[] = [];
  let buf = "";
  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;
    const next = buf ? `${buf} ${sentence}` : sentence;
    if (buf && next.length > clientParagraph) {
      pieces.push(buf);
      buf = sentence;
    } else {
      buf = next;
    }
  }
  if (buf) pieces.push(buf);
  return pieces;
}

// The Navkar is recorded in one go. Neighbouring lines that share that clip are played as one.
const mostLines = 9;
export function joinRecorded(parts: string[], index: Record<string, string>): string[] {
  const joined: string[] = [];
  for (let at = 0; at < parts.length;) {
    let count = Math.min(mostLines, parts.length - at);
    while (count > 1 && !index[voiceKey(parts.slice(at, at + count).join(" "))]) count--;
    joined.push(parts.slice(at, at + count).join(" "));
    at += count;
  }
  return joined;
}

// A short name for a sentence. The recorded speech in public/audio is stored under it.
export function voiceKey(text: string) {
  let one = 0xdeadbeef;
  let two = 0x41c6ce57;
  for (const char of text.trim()) {
    const code = char.codePointAt(0) ?? 0;
    one = Math.imul(one ^ code, 2654435761);
    two = Math.imul(two ^ code, 1597334677);
  }
  one = Math.imul(one ^ (one >>> 16), 2246822507) ^ Math.imul(two ^ (two >>> 13), 3266489909);
  two = Math.imul(two ^ (two >>> 16), 2246822507) ^ Math.imul(one ^ (one >>> 13), 3266489909);
  return (4294967296 * (2097151 & two) + (one >>> 0)).toString(36);
}
