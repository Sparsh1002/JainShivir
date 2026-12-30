import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { findIn } from "./reader-math";

// Phones refuse to draw a canvas much larger than the sharp one, and several of them must fit in memory.
export const usualPixels = 4_000_000;
export const sharpPixels = 6_000_000;

// A canvas keeps its memory on some phones until it is made empty.
function release(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

export function emptyPaper(box: HTMLElement | null) {
  box?.querySelectorAll("canvas").forEach(release);
  box?.replaceChildren();
}

// The earlier drawing stays until the new one is ready, so changing the size does not flash.
export function drawPage({ book, number, width, most = usualPixels, wait = 0, box, onDrawn }: {
  book: PDFDocumentProxy; number: number; width: number; most?: number; wait?: number; box: HTMLElement; onDrawn?: (shape: number) => void;
}) {
  let current = true;
  let drawing: RenderTask | undefined;
  const canvas = document.createElement("canvas");
  async function draw() {
    const page = await book.getPage(number);
    if (!current) return;
    const size = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(width / size.width, Math.sqrt(most / (size.width * size.height))) });
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    drawing = page.render({ canvas, viewport });
    await drawing.promise;
    if (!current) return;
    emptyPaper(box);
    box.append(canvas);
    onDrawn?.(size.width / size.height);
    // Scanned books hold very large pictures. They are read again if the page is drawn again.
    page.cleanup();
  }
  const timer = window.setTimeout(() => void draw().catch(() => undefined), wait);
  return () => {
    current = false;
    window.clearTimeout(timer);
    drawing?.cancel();
    if (!canvas.isConnected) release(canvas);
  };
}

const kept = new WeakMap<PDFDocumentProxy, Map<number, string>>();

export async function wordsOn(book: PDFDocumentProxy, number: number) {
  const pages = kept.get(book) ?? new Map<number, string>();
  kept.set(book, pages);
  const known = pages.get(number);
  if (known !== undefined) return known;
  const { items } = await (await book.getPage(number)).getTextContent();
  const words = items.map((item) => "str" in item ? item.str + (item.hasEOL ? " " : "") : "").join("");
  pages.set(number, words);
  return words;
}

// A scanned book is only pictures. A few pages are enough to tell, because a cover often has no words.
export async function hasWords(book: PDFDocumentProxy) {
  const total = book.numPages;
  for (const number of new Set([1, 2, 3, Math.ceil(total / 2), total])) {
    if (number <= total && (await wordsOn(book, number)).trim().length > 20) return true;
  }
  return false;
}

export type Match = { page: number; words: string };

export async function search(book: PDFDocumentProxy, query: string, signal: AbortSignal) {
  const found: Match[] = [];
  for (let page = 1; page <= book.numPages && !signal.aborted; page++) {
    const words = findIn(await wordsOn(book, page), query);
    if (words) found.push({ page, words });
  }
  return found;
}

export type Chapter = { title: string; page: number; depth: number };
type Outline = Awaited<ReturnType<PDFDocumentProxy["getOutline"]>>;

// The contents a PDF brings with it. Entries that do not lead to a page are left out.
export async function readContents(book: PDFDocumentProxy) {
  const chapters: Chapter[] = [];
  async function add(entries: Outline, depth: number) {
    for (const { title, dest, items } of entries ?? []) {
      try {
        const target = typeof dest === "string" ? await book.getDestination(dest) : dest;
        const place: unknown = target?.[0];
        const index = typeof place === "number" ? place : place ? await book.getPageIndex(place as Parameters<typeof book.getPageIndex>[0]) : -1;
        if (index >= 0 && index < book.numPages && title.trim()) chapters.push({ title: title.trim(), page: index + 1, depth });
      } catch {
        // One broken entry does not hide the others.
      }
      if (depth < 2) await add(items as Outline, depth + 1);
    }
  }
  await add(await book.getOutline(), 0);
  return chapters;
}
