export const sadhanaItems = ["navkarsi", "navkar", "samayik", "swadhyay", "chauvihar", "pratikraman"] as const;
export type SadhanaItem = typeof sadhanaItems[number];
// One day's finished items: the names above, a person's own niyam as "own:" and its words, or a tap as "tap:" and its kind.
export type SadhanaDays = Record<string, string[]>;

// Families share phones, so each account has its own record. It waits here after sign-out, and deleting the account removes every key with its id.
export const sadhanaKeys = (accountId: string) => ({ days: `shivir-sadhana:${accountId}`, list: `shivir-sadhana-list:${accountId}` });

const daysKept = 400;
const ownMark = "own:";
const tapMark = "tap:";
// Saved with a day on which the whole list was done, so changing the list later does not undo it.
const wholeList = "all";
export const tapKinds = ["navkarsi", "porsi", "sadhPorsi", "purimaddh", "avaddh", "ekasana", "ayambil", "upvas", "chauvihar"] as const;
export type TapKind = typeof tapKinds[number];
export const ownLimit = 4;
export const ownLength = 40;

export const isKnown = (item: string): item is SadhanaItem => (sadhanaItems as readonly string[]).includes(item);
export const ownText = (item: string) => item.slice(ownMark.length);
const isOwn = (item: unknown): item is string => typeof item === "string" && item.startsWith(ownMark) && item.length > ownMark.length && item.length <= ownMark.length + ownLength;
// Navkarsi and Chauvihar are on the daily list too, so they are one entry and never noted twice.
const tapItem = (kind: TapKind) => isKnown(kind) ? kind : tapMark + kind;
const tapItems: readonly string[] = tapKinds.map(tapItem);
const valid = (item: unknown): item is string => typeof item === "string" && (item === wholeList || isKnown(item) || isOwn(item) || tapItems.includes(item));

// Dates are plain "2026-12-27" text, so they sort and compare as they are.
export function restoreSadhana(saved: string | null): SadhanaDays {
  try {
    const value: unknown = JSON.parse(saved ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([day, items]) => /^\d{4}-\d\d-\d\d$/.test(day) && Array.isArray(items))
      .sort(([a], [b]) => b.localeCompare(a)).slice(0, daysKept).map(([day, items]) => [day, [...new Set((items as unknown[]).filter(valid))]]));
  } catch {
    return {};
  }
}

export function toggleSadhana(days: SadhanaDays, day: string, item: string): SadhanaDays {
  const done = days[day] ?? [];
  return { ...days, [day]: done.includes(item) ? done.filter((value) => value !== item) : [...done, item] };
}

// The items a person keeps on the list. Everything is on it until they choose.
export function restoreList(saved: string | null): string[] {
  try {
    const value: unknown = JSON.parse(saved ?? "null");
    if (!Array.isArray(value)) return [...sadhanaItems];
    const list = [...sadhanaItems.filter((item) => value.includes(item)), ...[...new Set(value.filter(isOwn))].slice(0, ownLimit)];
    return list.length ? list : [...sadhanaItems];
  } catch {
    return [...sadhanaItems];
  }
}

export function addOwn(list: string[], text: string) {
  const item = ownMark + text.trim().replace(/\s+/g, " ").slice(0, ownLength);
  return !isOwn(item) || list.includes(item) || list.filter(isOwn).length >= ownLimit ? list : [...list, item];
}

export function doneOn(days: SadhanaDays, day: string, list: string[]) {
  const done = days[day] ?? [];
  return done.includes(wholeList) ? list.length : done.filter((item) => list.includes(item)).length;
}

// Today is judged again whenever an item or the list changes.
export function markWhole(days: SadhanaDays, day: string, list: string[]): SadhanaDays {
  const done = (days[day] ?? []).filter((item) => item !== wholeList);
  return { ...days, [day]: list.every((item) => done.includes(item)) ? [...done, wholeList] : done };
}

export const tapsOn = (days: SadhanaDays, day: string) => tapKinds.filter((kind) => days[day]?.includes(tapItem(kind)));

// How many of these days have each kind, without the kinds that have none.
export const tapTotals = (days: SadhanaDays, on: string[]) => tapKinds
  .map((kind) => ({ kind, count: on.filter((day) => days[day]?.includes(tapItem(kind))).length })).filter(({ count }) => count > 0);

export const isWhole = (days: SadhanaDays, day: string) => days[day]?.includes(wholeList) ?? false;

// A tap that is also on the list can finish that day's list or open it again. "whole" brings back the mark of a day when a change is undone.
export function toggleTap(days: SadhanaDays, day: string, kind: TapKind, list: string[], whole = false): SadhanaDays {
  const item = tapItem(kind);
  const next = toggleSadhana(days, day, item);
  if (!list.includes(item)) return next;
  const marked = markWhole(next, day, list);
  return next[day].includes(item) && (whole || isWhole(days, day)) && !isWhole(marked, day) ? { ...marked, [day]: [...marked[day], wholeList] } : marked;
}

// Oldest first, and today last.
export function lastDays(today: string, count: number) {
  const end = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: count }, (_, index) => new Date(end - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10));
}

// The month "back" months before today's: its days, and how many empty places come before the first one in a week that starts on Monday.
export function monthDays(today: string, back: number) {
  const [year, month] = today.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 - back, 1));
  const count = new Date(Date.UTC(year, month - back, 0)).getUTCDate();
  return { blanks: (first.getUTCDay() + 6) % 7, days: Array.from({ length: count }, (_, index) => new Date(first.getTime() + index * 86_400_000).toISOString().slice(0, 10)) };
}