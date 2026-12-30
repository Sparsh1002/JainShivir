import type { Locale } from "./notes.js";

type Way = "simple" | "deeper" | "story";

// The three ways the newest answer can be opened further. The app sends these exact sentences, and its tests compare them with its own copy.
export const ways: Record<Way, Record<Locale, string>> = {
  simple: { en: "Explain it more simply.", hi: "इसे और सरल शब्दों में समझाइए।", hinglish: "Ise aur saral shabdon mein samjhaiye." },
  deeper: { en: "Take me a little deeper.", hi: "इसे थोड़ा गहराई से समझाइए।", hinglish: "Ise thoda gehraai se samjhaiye." },
  story: { en: "Explain it with a story.", hi: "इसे किसी कहानी से समझाइए।", hinglish: "Ise kisi kahani se samjhaiye." },
};

const sentences = new Set(Object.values(ways).flatMap((way) => Object.values(way)));

// True only for one of our own sentences, letter for letter, so nothing a person wrote can pass as one.
export const isWay = (question: string) => sentences.has(question);
