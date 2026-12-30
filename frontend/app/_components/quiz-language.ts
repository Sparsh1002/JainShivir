import type { Locale } from "../_i18n/messages";

export type Translations<T> = Partial<Record<Locale, T>>;
export type Asked = { prompt: string; options: string[] };

// Falls back to the original when a translation is missing, so a player never sees an empty question.
export function askedIn(question: Asked & { translations?: Translations<Asked> }, language: Locale): Asked {
  const { prompt, options } = question.translations?.[language] ?? question;
  return { prompt, options };
}

export function titleIn(quiz: { title: string; description?: string; translations?: Translations<{ title: string; description: string }> }, language: Locale) {
  const translated = quiz.translations?.[language];
  return { title: translated?.title || quiz.title, description: translated?.description || quiz.description || "" };
}

const order: Locale[] = ["en", "hi", "hinglish"];
export function availableLanguages(original: Locale, translations?: Translations<unknown>) {
  return order.filter((locale) => locale === original || translations?.[locale]);
}

export const chosenLanguage = (wanted: Locale, original: Locale, available: Locale[]) => available.includes(wanted) ? wanted : original;
