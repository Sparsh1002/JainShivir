// Sizes, page pairs, reading time, and saved choices. Nothing here needs a browser, so it is tested on its own.
export const leastZoom = 1;
export const mostZoom = 3;
export const modes = ["pages", "scroll"] as const;
export const papers = ["white", "sepia", "night"] as const;
export const mostDim = 70;
export type Reading = { mode: (typeof modes)[number]; paper: (typeof papers)[number]; dim: number; sound: boolean };
// The space for the page between the controls, and the whole screen.
export type Room = { width: number; height: number; wide: number; tall: number };

export const between = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));
export const limit = (zoom: number) => Math.round(between(zoom, leastZoom, mostZoom) * 100) / 100;

export function parseReading(saved: string | null): Reading {
  let input: Partial<Reading> | null = null;
  try {
    input = JSON.parse(saved ?? "null") as Partial<Reading> | null;
  } catch {
    // Unreadable choices are replaced by the usual ones.
  }
  return {
    mode: modes.find((mode) => mode === input?.mode) ?? "pages",
    paper: papers.find((paper) => paper === input?.paper) ?? "white",
    dim: typeof input?.dim === "number" && Number.isFinite(input.dim) ? between(Math.round(input.dim), 0, mostDim) : 0,
    sound: input?.sound !== false,
  };
}

// Two pages only when that hardly makes them smaller. The whole screen decides, so hiding the controls never changes it.
export const twoPages = ({ wide, tall }: Room, shape: number) => wide > tall && wide >= 2 * shape * tall * 0.9;

// With two pages open, the cover stands alone on the right, as in a printed book.
export const spreadOf = (page: number, double: boolean) => double ? Math.floor(page / 2) : page - 1;
export const pagesIn = (spread: number, double: boolean, total: number) =>
  (double ? [spread * 2, spread * 2 + 1] : [spread + 1]).filter((page) => page >= 1 && page <= total);

// The open pages first, then the ones a turn would show. Never more than five, to keep memory low.
export function pagesToDraw(spread: number, double: boolean, total: number, forward: boolean) {
  const after = pagesIn(spread + 1, double, total);
  const before = pagesIn(spread - 1, double, total).reverse();
  return [...pagesIn(spread, double, total), ...(forward ? [...after, ...before] : [...before, ...after])].slice(0, 5);
}

export function fitPage(shape: number, width: number, height: number) {
  const wide = Math.max(0, Math.floor(Math.min(width, height * shape)));
  return { width: wide, height: Math.round(wide / shape) };
}

export const tapZone = (share: number) => share < 0.25 ? -1 : share > 0.75 ? 1 : 0;

export function turnFor(key: string, shift: boolean) {
  if (key === "ArrowRight" || key === "ArrowDown" || key === "PageDown" || (key === " " && !shift)) return 1;
  if (key === "ArrowLeft" || key === "ArrowUp" || key === "PageUp" || key === " ") return -1;
  return 0;
}

// Pages passed quickly are not reading, and a very long time means the person went away.
export const wasRead = (seconds: number) => seconds >= 3 && seconds <= 300;

// The middle time is used, so one slow page does not spoil it. Null until enough pages have been read.
export function minutesLeft(times: number[], pagesLeft: number) {
  if (times.length < 5 || pagesLeft < 1) return null;
  const sorted = [...times].sort((one, two) => one - two);
  const half = Math.floor(sorted.length / 2);
  const middle = sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
  return Math.max(1, Math.round(middle * pagesLeft / 60));
}

const plain = (text: string) => text.normalize("NFKC").replace(/\s+/g, " ").trim();

// The words around the first match, or null when the page does not have them.
export function findIn(text: string, query: string) {
  const words = plain(text);
  const wanted = plain(query).toLowerCase();
  const at = wanted ? words.toLowerCase().indexOf(wanted) : -1;
  if (at < 0) return null;
  const start = Math.max(0, at - 30);
  const end = at + wanted.length + 50;
  return `${start ? "..." : ""}${words.slice(start, end).trim()}${end < words.length ? "..." : ""}`;
}
