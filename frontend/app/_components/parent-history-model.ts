import type { Locale } from "../_i18n/messages";

export type LinkedChild = { childId: string; shivirId: string; shivirName: string; displayName: string };
export type HistoryDay = {
  date: string;
  attendance: "present" | "absent" | null;
  tap: { code: string; labels: Record<Locale, string> } | null;
};
export type HistoryPage = { days: HistoryDay[]; nextBefore: string | null };

export function selectLinkedChild(children: LinkedChild[], selectedId: string) {
  return children.find(({ childId }) => childId === selectedId) ?? children[0];
}

const dateOptions = { dateStyle: "long", timeZone: "UTC" } as const;
const englishDate = new Intl.DateTimeFormat("en-IN", dateOptions);
const hindiDate = new Intl.DateTimeFormat("hi-IN", dateOptions);

export function formatHistoryDate(date: string, locale: Locale) {
  return (locale === "hi" ? hindiDate : englishDate).format(new Date(`${date}T00:00:00Z`));
}
