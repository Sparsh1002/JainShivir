import type { SpokenLanguage } from "../_components/microphone";

/** Prefer a starting pack from UI locale and any text already in the box. */
export function preferSpokenLanguage(locale: string, draft = ""): SpokenLanguage {
  if (/[\u0900-\u097F]/.test(draft)) return "hi";
  if (/[A-Za-z]{3,}/.test(draft)) return "en";
  const tag = locale.toLowerCase();
  if (tag.startsWith("en")) return "en";
  // Hinglish UI is mostly Roman — start English and let LID flip to Hindi when needed.
  if (tag.startsWith("hinglish") || tag === "hi-Latn") return "en";
  return "hi";
}

/** Script of live text can disagree with the active pack (English heard on Hindi pack, etc.). */
export function scriptSuggestsLanguage(text: string): SpokenLanguage | null {
  const sample = text.slice(-96);
  const indic = (sample.match(/[\u0900-\u097F]/g) || []).length;
  const latin = (sample.match(/[A-Za-z]/g) || []).length;
  if (indic >= 3 && indic > latin * 1.1) return "hi";
  if (latin >= 5 && latin > indic * 1.3) return "en";
  return null;
}

export type LidScores = { en: number; hi: number };

/** Pick en/hi from TinyLID probs; ignore unrelated languages. */
export function languageFromLidScores(scores: LidScores, prefer: SpokenLanguage, margin = 0.08): SpokenLanguage {
  const lead = Math.abs(scores.en - scores.hi);
  if (lead < margin) return prefer;
  return scores.en >= scores.hi ? "en" : "hi";
}

export function lidScoresFromProbs(langs: string[], probs: ArrayLike<number>): LidScores {
  let en = 0;
  let hi = 0;
  for (let i = 0; i < probs.length; i++) {
    const code = (langs[i] || "").toLowerCase();
    const p = probs[i] ?? 0;
    if (code.startsWith("en")) en = Math.max(en, p);
    if (code.startsWith("hi") || code.startsWith("mr") || code.startsWith("ur")) hi = Math.max(hi, p);
  }
  return { en, hi };
}
