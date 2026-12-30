// Where this person stopped in each book and video. Kept on this device only.
export type Place = { at: number; total: number };
const storageKey = "shivir-places";
const most = 60;

function readAll(accountId: string): Record<string, Place> {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "null") as { accountId?: string; places?: Record<string, Place> } | null;
    return value?.accountId === accountId && value.places ? value.places : {};
  } catch {
    return {};
  }
}

// The one read last comes first.
export const readPlaces = readAll;
export const readPlace = (accountId: string, id: string): Place | null => readAll(accountId)[id] ?? null;

export function savePlace(accountId: string, id: string, place: Place | null) {
  try {
    const others = Object.entries(readAll(accountId)).filter(([key]) => key !== id);
    const places = Object.fromEntries([...(place ? [[id, place] as const] : []), ...others].slice(0, most));
    localStorage.setItem(storageKey, JSON.stringify({ accountId, places }));
  } catch {
    // Reading still works, and starts from the beginning next time.
  }
}

// Bookmarked pages of each book. They have their own key, so places saved earlier stay as they are,
// and each account has its own, so a family that shares a phone does not lose them.
const marksKey = "shivir-bookmarks";
type Marks = Record<string, Record<string, number[]>>;

function readAllMarks(): Marks {
  try {
    const value = JSON.parse(localStorage.getItem(marksKey) ?? "null") as Marks | null;
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

export function readMarks(accountId: string, id: string): number[] {
  const pages: unknown = readAllMarks()[accountId]?.[id];
  return Array.isArray(pages) ? pages.filter((page): page is number => Number.isInteger(page) && page > 0) : [];
}

export function saveMarks(accountId: string, id: string, pages: number[]) {
  try {
    const all = readAllMarks();
    const books = { ...all[accountId], [id]: pages };
    if (!pages.length) delete books[id];
    localStorage.setItem(marksKey, JSON.stringify({ ...all, [accountId]: books }));
  } catch {
    // Bookmarks still work until the book is closed.
  }
}
