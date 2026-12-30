import type { Teacher } from "./sadhu";

// The AI teacher has two forms. This is the one place that decides which of them a person meets, and the name, the picture, the
// words, and the voice all follow from it.
export type { Teacher } from "./sadhu";
export type Speaker = "woman" | "man";

export const teachers = ["sadhu", "sadhvi"] as const satisfies readonly Teacher[];
export const isTeacher = (value: unknown): value is Teacher => teachers.some((teacher) => teacher === value);
export const voiceOf = (teacher: Teacher): Speaker => teacher === "sadhvi" ? "woman" : "man";

// The switch in the chat wins. Then comes the Jain avatar. "last" is the teacher of the last avatar seen on this device. It counts
// while the profile is loading, and for someone who shows a photo. Everybody else meets Sadhu ji.
export function chooseTeacher({ chosen, avatar, last, unsure }: { chosen?: Teacher; avatar: "shravak" | "shravika" | null; last?: Teacher; unsure: boolean }): Teacher {
  if (chosen) return chosen;
  if (avatar) return avatar === "shravika" ? "sadhvi" : "sadhu";
  return unsure && last ? last : "sadhu";
}

// In the texts, "{his|hers}" holds a word that changes with the teacher, for example "लिख {रहे|रही} हैं". The server does the same (who.ts).
export const inWordsOf = (text: string, teacher: Teacher) => text.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, his: string, hers: string) => teacher === "sadhvi" ? hers : his);

function resolve(value: unknown, teacher: Teacher): unknown {
  if (typeof value === "string") return inWordsOf(value, teacher);
  if (Array.isArray(value)) return value.map((item) => resolve(item, teacher));
  if (typeof value !== "object" || !value) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolve(item, teacher)]));
}

const known = { sadhu: new WeakMap<object, unknown>(), sadhvi: new WeakMap<object, unknown>() };

// All texts of one kind and language, in the words of this teacher. The same texts give the same object every time.
export function wordsOf<Texts extends object>(texts: Texts, teacher: Teacher): Texts {
  if (!known[teacher].has(texts)) known[teacher].set(texts, resolve(texts, teacher));
  return known[teacher].get(texts) as Texts;
}
