// Everything that is recorded in the app's own voices. make-voice.mjs records it, and a test checks that no recording is out of date.
// A recording is found by its text, so a changed text is never read by an old recording. Texts with a name or a number to fill in
// can't be recorded.
import { registerHooks } from "node:module";
import { chatMessages } from "../app/_i18n/chat-messages.ts";
import { extraMessages } from "../app/_i18n/extra-messages.ts";
import { gathas } from "../app/_i18n/gathas.ts";
import { navkar } from "../app/_i18n/navkar.ts";
import { teacherMessages } from "../app/_i18n/teacher-messages.ts";
import { inWordsOf, teachers, voiceOf } from "../app/_components/teacher.ts";
import { speechParts, voiceKey } from "../app/_components/voices.ts";

// The backend is written for its build, so its files name each other as .js.
registerHooks({
  resolve: (name, context, next) => next(name.startsWith(".") && name.endsWith(".js") && context.parentURL?.includes("/backend/src/") ? name.replace(/\.js$/, ".ts") : name, context),
});
const { notes } = await import("../../backend/src/companion/notes.ts");
const { refusals } = await import("../../backend/src/companion/guard.ts");
const { found, noVideo, notFound } = await import("../../backend/src/companion/references.ts");
const { unknown } = await import("../../backend/src/companion/service.ts");

// sentence -> { file, text, lang, voice }. Hinglish is the same Hindi in Latin letters, so it uses the Hindi recording.
// "voice" is set when only Sadhu ji (man) or only Sadhvi ji (woman) says the sentence. All others are recorded in both voices.
export const wanted = new Map();
// How recorded.json names a recording. The app reads it with soundFile (voices.ts).
export const entryOf = ({ file, voice }) => voice ? `${voice}/${file}` : file;
// Prayers, each recited in one go.
export const prayers = [];
// Hinglish texts whose sentences do not match the Hindi.
export const missing = [];

const add = (text, lang, voice) => {
  for (const part of speechParts(text)) {
    const key = voiceKey(part), before = wanted.get(key);
    wanted.set(key, { file: key, text: part, lang, voice: before && before.voice !== voice ? undefined : voice });
  }
};
const addPrayer = (lines, kind) => {
  const parts = lines.flatMap(speechParts);
  const file = voiceKey(parts.join(" "));
  const text = parts.map((part) => /[।॥]$/.test(part) ? part : `${part}।`).join(" ");
  wanted.set(file, { file, text, lang: "hi", prayer: prayers.length });
  prayers.push({ kind, id: `whole${file}`, parts, text });
};
const inWords = (texts, teacher) => Object.fromEntries(Object.entries(texts).map(([locale, text]) => [locale, inWordsOf(text, teacher)]));
// A sentence that both teachers say in the same words is added twice, and so belongs to both voices.
function addAll(texts) {
  for (const teacher of teachers) {
    const own = inWords(texts, teacher), voice = voiceOf(teacher);
    if (Object.values(own).some((text) => /[{}]/.test(text))) throw new Error(`This text changes, so it can't be recorded: ${texts.en}`);
    add(own.hi, "hi", voice);
    add(own.en, "en", voice);
    const [hindi, latin] = [speechParts(own.hi), speechParts(own.hinglish)];
    if (hindi.length !== latin.length) return missing.push(own.hinglish.slice(0, 60));
    latin.forEach((part, at) => wanted.set(voiceKey(part), wanted.get(voiceKey(hindi[at]))));
  }
}
const inEach = (messages, pick) => Object.fromEntries(Object.entries(messages).map(([locale, copy]) => [locale, pick(copy)]));

addPrayer(navkar, "navkar");
for (const { lines, meaning } of gathas) {
  addPrayer(lines, "verse");
  addAll(meaning);
}
for (const { text } of notes) addAll(text);
addAll(inEach(extraMessages, ({ comfort }) => comfort.voice.sample));

// What Sadhu ji and Sadhvi ji say in the same words every time, each in the right form. The greeting itself has the person's name, so it is left out.
export const fixed = [
  found, noVideo, notFound, unknown, refusals,
  ...["speak", "type", "honest", "ai", "notes"].map((line) => inEach(chatMessages, ({ first }) => first[line])),
  inEach(teacherMessages, ({ end }) => end.done),
].flatMap((texts) => {
  addAll(texts);
  return teachers.map((teacher) => inWords(texts, teacher));
});
