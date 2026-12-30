import type { Locale } from "../_i18n/messages";

export type Wording = { prompt: string; options: string[]; explanation: string };
// "seconds" is null when the question takes the quiz's usual time.
export type Question = Wording & { correctOption: number; seconds: number | null; translations: Partial<Record<Locale, Wording>> };
type QuizTimes = { mode: "scheduled" | "live"; title: string; opensAt: string; closesAt: string | null; questions: Question[]; elimination?: "off" | "wrong" | "lowest"; roundQuestions?: number };
export type Issue = { kind: "noTitle" | "badTime" | "noQuestions" | "roundShort" } | { kind: "badQuestion"; index: number } | { kind: "tooLong"; index: number; locale: Locale };

export const blankWording = (): Wording => ({ prompt: "", options: ["", "", "", ""], explanation: "" });
export const blankQuestion = (): Question => ({ ...blankWording(), correctOption: 0, seconds: null, translations: {} });
export const isBlank = ({ prompt, options }: Wording) => !prompt.trim() && options.every((option) => !option.trim());

// Blank options are dropped, so the marked answer and every translation have to move with them.
export function packQuestion({ prompt, options, correctOption, explanation, seconds, translations }: Question): Question | null {
  const filled = options.map((text, index) => ({ text: text.trim(), index })).filter(({ text }) => text);
  const correct = filled.findIndex(({ index }) => index === correctOption);
  if (!prompt.trim() || filled.length < 2 || correct < 0 || new Set(filled.map(({ text }) => text)).size !== filled.length) return null;
  return {
    prompt, options: filled.map(({ text }) => text), correctOption: correct, explanation, seconds: seconds ?? null,
    translations: Object.fromEntries(Object.entries(translations).filter(([, value]) => value && !isBlank(value))
      .map(([locale, value]) => [locale, { ...value, options: filled.map(({ index }) => value.options[index] ?? "") }])),
  };
}

// The editor always shows four option boxes, in every language.
export function unpackQuestion(question: Question): Question {
  const four = (options: string[]) => [...options, "", "", "", ""].slice(0, 4);
  return {
    ...question, options: four(question.options),
    translations: Object.fromEntries(Object.entries(question.translations ?? {}).map(([locale, value]) => [locale, { ...value, options: four(value.options) }])),
  };
}

// The same limits as the server. A translation can come out longer than the text it was made from.
const tooLong = ({ prompt, options, explanation }: Wording) =>
  prompt.trim().length > 400 || options.some((option) => option.trim().length > 160) || explanation.trim().length > 600;

export function isTranslated(question: Question, locale: Locale) {
  const value = question.translations[locale];
  return Boolean(value?.prompt.trim() && question.options.every((option, index) => !option.trim() || value.options[index]?.trim()));
}

export function findIssues({ mode, title, opensAt, closesAt, questions, elimination, roundQuestions = 0 }: QuizTimes, now: number): Issue[] {
  const issues: Issue[] = [];
  if (!title.trim()) issues.push({ kind: "noTitle" });
  if (!opensAt || (mode === "scheduled" && (!closesAt || Date.parse(closesAt) <= Math.max(now, Date.parse(opensAt))))) issues.push({ kind: "badTime" });
  if (!questions.length) issues.push({ kind: "noQuestions" });
  else if (elimination === "lowest" && questions.length <= roundQuestions) issues.push({ kind: "roundShort" });
  questions.forEach((question, index) => {
    if (!packQuestion(question)) issues.push({ kind: "badQuestion", index });
    for (const [locale, wording] of Object.entries(question.translations)) if (wording && tooLong(wording)) issues.push({ kind: "tooLong", index, locale: locale as Locale });
  });
  return issues;
}

// Only text that exists is sent for translation, then put back in the same places.
export function textsOf(question: Wording) {
  return [question.prompt, ...question.options, question.explanation].map((text) => text.trim()).filter(Boolean);
}
export function withTexts(question: Wording, texts: string[]): Wording {
  const rest = [...texts];
  const take = (original: string) => original.trim() ? rest.shift() ?? "" : "";
  return { prompt: take(question.prompt), options: question.options.map(take), explanation: take(question.explanation) };
}
