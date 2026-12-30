import type { Locale } from "../_i18n/messages";

export type LinkedChild = { childId: string; shivirId: string; shivirName: string; displayName: string; today: "present" | "absent" | null };
export type Family = { children: LinkedChild[]; phone: string | null };
export type ChildDay = { date: string; attendance: "present" | "absent" | null; tap: { code: string; labels: Record<Locale, string> } | null };
export type ChildSummary = {
  child: { displayName: string; group: string | null };
  shivir: { name: string; place: string | null; startsOn: string | null; endsOn: string | null; archived: boolean; contact: { name: string; phone: string } | null };
  today: string;
  // "days" holds every day with an entry from the first of this month, or from two weeks ago when that is earlier, until today.
  month: string;
  days: ChildDay[];
  totals: { present: number; absent: number; row: number; bestRow: number; tapDays: number; firstDay: string | null };
  taps: { code: string; labels: Record<Locale, string>; count: number }[];
};

const dayMs = 86_400_000;
const between = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / dayMs);
export const daysBefore = (day: string, days: number) => new Date(Date.parse(day) - days * dayMs).toISOString().slice(0, 10);

export function chooseChild(children: LinkedChild[], chosen: string) {
  return children.find(({ childId }) => childId === chosen) ?? children[0];
}

// Where the Shivir stands today. Without dates it simply runs.
export function shivirPhase({ startsOn, endsOn, archived }: ChildSummary["shivir"], today: string) {
  const last = endsOn ?? startsOn;
  if (archived || (last && today > last)) return { kind: "over" as const };
  if (startsOn && today < startsOn) return { kind: "before" as const, days: between(today, startsOn) };
  return { kind: "running" as const, day: startsOn ? between(startsOn, today) + 1 : null, days: startsOn && last ? between(startsOn, last) + 1 : null };
}

const countOf = (days: ChildDay[], from: string, to: string) => {
  const inside = days.filter(({ date }) => date >= from && date <= to);
  return {
    present: inside.filter(({ attendance }) => attendance === "present").length,
    absent: inside.filter(({ attendance }) => attendance === "absent").length,
    tap: inside.filter(({ tap }) => tap).length,
  };
};

// The last seven days, and how they stand beside the seven before. Only this child's own days are ever compared,
// and only the share of days that were marked, because a week with fewer marked days is not a worse week.
export function weekNumbers(days: ChildDay[], today: string) {
  const now = countOf(days, daysBefore(today, 6), today);
  const before = countOf(days, daysBefore(today, 13), daysBefore(today, 7));
  const marked = now.present + now.absent;
  const share = marked ? now.present / marked : 0;
  const markedBefore = before.present + before.absent;
  return { ...now, marked, all: marked > 0 && now.absent === 0, better: marked > 1 && markedBefore > 1 && share > before.present / markedBefore };
}

export function monthNumbers(days: ChildDay[], month: string) {
  return countOf(days, `${month}-01`, `${month}-31`);
}

const reached = (steps: number[], count: number) => steps.filter((step) => step <= count).at(-1);

// Small stops on the way, only ever reached and never missed. Tap has no steps beyond the first, so that no child is pushed to fast more.
export function milestones({ present, bestRow, tapDays }: ChildSummary["totals"]) {
  const days = reached([1, 5, 10, 25, 50, 100], present);
  const row = reached([3, 7, 15, 30], bestRow);
  return [
    ...(days ? [{ kind: days === 1 ? "first" as const : "days" as const, count: days }] : []),
    ...(row ? [{ kind: "row" as const, count: row }] : []),
    ...(tapDays ? [{ kind: "tap" as const, count: 1 }] : []),
  ];
}

// How many months the calendar starts back from this one. It can go back a year.
export function monthsBack(month: string, today: string) {
  const [year, index] = month.split("-").map(Number);
  const [nowYear, nowIndex] = today.split("-").map(Number);
  return Math.max(0, Math.min(12, (nowYear - year) * 12 + nowIndex - index));
}

export function monthOf(today: string, back: number) {
  const [year, index] = today.split("-").map(Number);
  return new Date(Date.UTC(year, index - 1 - back, 1)).toISOString().slice(0, 7);
}

// A question for the evening. It changes each day and stays the same during the day.
export function askOf<T>(questions: T[], today: string) {
  return questions[Math.floor(Date.parse(today) / dayMs) % questions.length];
}
