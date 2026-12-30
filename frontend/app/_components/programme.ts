export type ProgrammeItem = { id: string; date: string; startsAt: string; endsAt: string | null; title: string; note: string };
type ProgrammeShivir = { id: string; name: string; member: boolean; canEdit: boolean; days: string[]; items: ProgrammeItem[] };
export type ProgrammeOverview = { now: string; today: string; shivirs: ProgrammeShivir[] };
export type Clock = { date: string; time: string };

const dayMs = 86_400_000;

// Shivirs are held in India. The moment comes from the server, so a phone with another time zone or a wrong clock shows the same.
export function shivirClock(moment: number): Clock {
  const local = new Date(moment + 5.5 * 3_600_000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

export const dayAfter = (date: string, days = 1) => new Date(Date.parse(date) + days * dayMs).toISOString().slice(0, 10);

// Without an end time, an item lasts until the next one starts, but never longer than two hours.
function endOf({ startsAt, endsAt }: ProgrammeItem, items: ProgrammeItem[]) {
  if (endsAt) return endsAt;
  const [hours, minutes] = startsAt.split(":");
  const longest = `${String(Number(hours) + 2).padStart(2, "0")}:${minutes}`;
  return items.map((item) => item.startsAt).filter((start) => start > startsAt).concat(longest).sort()[0];
}

// What is on now, and what starts next. Several items can run at the same time.
export function dayState(items: ProgrammeItem[], time: string) {
  const later = items.filter(({ startsAt }) => startsAt > time).map(({ startsAt }) => startsAt).sort();
  return {
    now: items.filter((item) => item.startsAt <= time && time < endOf(item, items)),
    next: items.filter(({ startsAt }) => startsAt === later[0]),
    over: items.filter((item) => endOf(item, items) <= time),
  };
}

// The one line on Home. Nothing for a day without a programme, and nothing once the day is over.
export function programmeLine(shivirs: ProgrammeShivir[], { date, time }: Clock) {
  const items = shivirs.filter(({ member }) => member).flatMap((shivir) => shivir.items.filter((item) => item.date === date));
  const { now, next } = dayState(items, time);
  if (next[0]) return { kind: "next" as const, item: next[0] };
  return now.length ? { kind: "now" as const, item: now[now.length - 1] } : null;
}

// Today, unless today is empty and something is still to come. A Shivir that is over opens on today.
export function firstDay(days: string[], today: string) {
  return days.includes(today) ? today : days.find((day) => day > today) ?? today;
}
