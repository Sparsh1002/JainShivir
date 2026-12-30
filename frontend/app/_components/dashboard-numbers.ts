export type Period = "today" | "week" | "all";
type Phase = "before" | "during" | "after" | "open";
type DashboardShivir = { id: string; name: string; startsOn: string | null; endsOn: string | null; phase: Phase; organizer: boolean };
type DayMark = { date: string; present: number; marked: number };
export type NamedChild = { shivirId: string; childId: string; name: string };
export type AbsentChild = NamedChild & { group: string | null; days: number; since: string };
type NowPart = { id: string | null; name: string | null; children: number; present: number; marked: number };
type HardQuestion = { quiz: string; prompt: string; answer: string; answers: number; wrong: number; quizTexts: Record<string, string>; texts: Record<string, { prompt: string; answer: string }> };
export type DashboardData = {
  at: string; today: string; period: Period; platform: boolean; shivirs: DashboardShivir[]; chosen: string | null;
  now: { children: number; present: number; marked: number; parts: NowPart[] };
  tasks: { noNumber: number; unnumbered: NamedChild[]; noGroup: number; books: number };
  absent: { count: number; unnamed: number; children: AbsentChild[] };
  attendance: { present: number; marked: number; dayCount: number; days: DayMark[]; groups: { names: (string | null)[]; children: number; present: number; marked: number }[] };
  registrations: { added: number; step: "day" | "week"; points: { date: string; count: number }[] };
  parents: { joined: number; waiting: number; noNumber: number };
  tap: { entries: number; children: number; days: number; types: { code: string; labels: { en: string; hi: string; hinglish: string }; count: number }[] };
  quizzes: { quizzes: number; people: number; average: number | null; hard: HardQuestion[] };
  app: { healthy: boolean; usage: { event: string; count: number | null }[] | null };
};

// 199 of 200 is not everyone, and 1 of 300 is not nobody.
export function percent(part: number, whole: number) {
  if (!whole) return 0;
  const exact = part / whole * 100;
  return part === whole ? 100 : part === 0 ? 0 : Math.min(99, Math.max(1, Math.round(exact)));
}

export const showNumber = (value: number) => value.toLocaleString("en-IN");

export function counted(texts: readonly [string, string], n: number) {
  return texts[n === 1 ? 0 : 1].replace("{n}", showNumber(n));
}

// The children who can be here today. In a view of several Shivirs, those that are over or not started would only look like missing children.
export function runningNow({ now, shivirs, chosen }: Pick<DashboardData, "now" | "shivirs" | "chosen">) {
  const running = chosen ? [] : now.parts.filter(({ id }) => shivirs.some((shivir) => shivir.id === id && ["during", "open"].includes(shivir.phase)));
  if (!running.length) return now;
  const sum = (key: "children" | "present" | "marked") => running.reduce((total, part) => total + part[key], 0);
  return { ...now, children: sum("children"), present: sum("present"), marked: sum("marked") };
}

// The days with the most and the fewest children. Null when the days say too little, or are all the same.
export function bestAndLeast(days: DayMark[]) {
  if (days.length < 3) return null;
  const rate = ({ present, marked }: DayMark) => present / marked;
  const best = days.reduce((found, day) => rate(day) > rate(found) ? day : found);
  const least = days.reduce((found, day) => rate(day) < rate(found) ? day : found);
  return percent(best.present, best.marked) === percent(least.present, least.marked) ? null : { best: best.date, least: least.date };
}

type TodayState = "nobody" | "before" | "after" | "notTaken" | "here";

// What matters most right now, in this order. Several Shivirs together only count as "before" or "after" when all of them are.
export function todayState(phases: Phase[], { children, marked }: { children: number; marked: number }): TodayState {
  if (phases.length && phases.every((phase) => phase === "after")) return "after";
  if (!children) return "nobody";
  if (marked) return "here";
  if (phases.length && phases.every((phase) => phase !== "during" && phase !== "open")) return "before";
  return "notTaken";
}
