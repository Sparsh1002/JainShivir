import type { Locale } from "../companion/notes.js";

export type { Locale };
export type QuestionText = { prompt: string; options: string[]; explanation: string };
export type QuizText = { title: string; description: string };
export type Translations<T> = Partial<Record<Locale, T>>;

// Staff can save a half-finished translation. Players only ever receive the finished ones.
export function finishedText(translations: Translations<QuestionText>): Translations<QuestionText> {
  return Object.fromEntries(Object.entries(translations).filter(([, { prompt, options }]) => prompt && options.every(Boolean)));
}

// An explanation gives the answer away, so it is left out until the answer is shown.
export function playerText(translations: Translations<QuestionText>) {
  return Object.fromEntries(Object.entries(finishedText(translations)).map(([locale, { prompt, options }]) => [locale, { prompt, options }]));
}
