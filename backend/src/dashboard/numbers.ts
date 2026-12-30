export type Part = { names: (string | null)[]; children: number; present: number; marked: number };

// Groups that are too small to be shown alone are shown as one. When that is still too small, the next smallest joins them,
// because a single missing group could be worked out from the total.
export function mergeSmall(parts: Part[], fewest: number): Part[] {
  const small = parts.filter(({ children }) => children < fewest);
  if (!small.length) return parts;
  const others = parts.filter((part) => !small.includes(part)).sort((a, b) => a.children - b.children);
  const size = () => small.reduce((total, { children }) => total + children, 0);
  while (others.length && (size() < fewest || small.length < 2)) small.push(others.shift()!);
  if (size() < fewest) return [];
  const together = small.reduce((all, part) => ({
    names: [...all.names, ...part.names], children: all.children + part.children, present: all.present + part.present, marked: all.marked + part.marked,
  }));
  return [...parts.filter((part) => !small.includes(part)), together];
}

const dayMs = 86_400_000;
const move = (date: string, days: number) => new Date(Date.parse(date) + days * dayMs).toISOString().slice(0, 10);
const longestDaily = 31;
const longestWeekly = 26;

// One bar for each day, also the days without a registration. A long time gets one bar for each week, which starts on Monday.
export function registrationSteps(added: { date: string; count: number }[], period: string, today: string) {
  if (period === "today" || !added.length) return { step: "day" as const, points: [] };
  const first = period === "week" ? move(today, -6) : added[0].date;
  const days = Math.round((Date.parse(today) - Date.parse(first)) / dayMs) + 1;
  const weekly = days > longestDaily;
  const monday = (date: string) => move(date, -((new Date(date).getUTCDay() + 6) % 7));
  const start = weekly ? monday(first) : first;
  const points = [];
  for (let date = start; date <= today; date = move(date, weekly ? 7 : 1)) {
    const end = move(date, weekly ? 7 : 1);
    points.push({ date, count: added.reduce((total, row) => row.date >= date && row.date < end ? total + row.count : total, 0) });
  }
  return { step: weekly ? "week" as const : "day" as const, points: points.slice(-longestWeekly - (weekly ? 0 : longestDaily - longestWeekly)) };
}
