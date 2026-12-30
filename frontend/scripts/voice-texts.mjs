// Fixed Navkar recordings only. Aaj ki gatha, chat, quizzes, and other changing text use on-device TTS.
import { navkar } from "../app/_i18n/navkar.ts";
import { speechParts, voiceKey } from "../app/_components/voices.ts";

// sentence -> { file, text, lang }. The Navkar is recorded in both voices.
export const wanted = new Map();
export const entryOf = ({ file }) => file;
export const prayers = [];
export const missing = [];
export const fixed = [];

const addPrayer = (lines, kind) => {
  const parts = lines.flatMap(speechParts);
  const file = voiceKey(parts.join(" "));
  const text = parts.map((part) => /[।॥]$/.test(part) ? part : `${part}।`).join(" ");
  wanted.set(file, { file, text, lang: "hi", prayer: prayers.length });
  prayers.push({ kind, id: `whole${file}`, parts, text });
};

addPrayer(navkar, "navkar");
