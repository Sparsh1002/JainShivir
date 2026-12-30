"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import type { ViewerMessages } from "../_i18n/viewer-messages";
import { Icon } from "./icon";
import { search, wordsOn, type Match } from "./reader-book";
import { locate, type Range } from "./reader-locate";
import { between } from "./reader-math";
import type { ReaderView } from "./reader-pages";
import { fill } from "./resource";

// Part of a page, as shares of its width and height.
export type Box = { left: number; top: number; width: number; height: number };
// The words being looked for, and the place that is shown now: the page, and which one on that page.
export type Found = { query: string; page: number; nth: number };
// The free part of the screen between these two sides.
export type Free = (left: number, right: number) => Range;

// A PDF often cuts one word into several pieces. Pieces in the same line become one box.
function joined(boxes: Box[]) {
  const lines: Box[] = [];
  for (const box of boxes) {
    const line = lines.at(-1);
    const middle = box.top + box.height / 2;
    if (!line || middle < line.top || middle > line.top + line.height) {
      lines.push({ ...box });
      continue;
    }
    const right = Math.max(line.left + line.width, box.left + box.width);
    const bottom = Math.max(line.top + line.height, box.top + box.height);
    line.left = Math.min(line.left, box.left);
    line.top = Math.min(line.top, box.top);
    line.width = right - line.left;
    line.height = bottom - line.top;
  }
  return lines;
}

// Where the words are on the page. Words that go on in the next line have more than one box.
async function boxesOn(book: PDFDocumentProxy, number: number, query: string): Promise<Box[][]> {
  const page = await book.getPage(number);
  const { items, styles } = await page.getTextContent();
  const sheet = page.getViewport({ scale: 1 });
  const pen = document.createElement("canvas").getContext("2d");
  let text = "";
  const parts = items.flatMap((item) => {
    if (!("str" in item)) return [];
    const from = text.length;
    text += item.str + (item.hasEOL ? " " : "");
    return [{ item, from }];
  });
  return locate(text, query).map((range) => joined(parts.flatMap(({ item, from }) => {
    const { str, width, transform, fontName } = item;
    const start = between(range.from - from, 0, str.length);
    const end = between(range.to - from, 0, str.length);
    if (end <= start || !width || !pen) return [];
    // The letters are measured, because they are not equally wide.
    pen.font = `100px ${styles[fontName]?.fontFamily || "sans-serif"}`;
    const share = (letters: number) => pen.measureText(str.slice(0, letters)).width / (pen.measureText(str).width || 1);
    const [a, b, c, d, x, y] = transform as number[];
    const along = Math.hypot(a, b) || 1;
    const corners = [share(start), share(end)].flatMap((at) => [-0.25, 0.95].map((up) =>
      sheet.convertToViewportPoint(x + a / along * width * at + c * up, y + b / along * width * at + d * up) as [number, number]));
    const across = corners.map(([left]) => left / sheet.width);
    const down = corners.map(([, top]) => top / sheet.height);
    const left = Math.min(...across);
    const top = Math.min(...down);
    return [{ left, top, width: Math.max(...across) - left, height: Math.max(...down) - top }];
  })));
}

// The marks over the found words of one page.
export function FoundWords({ book, number, find }: { book: PDFDocumentProxy; number: number; find: Found | null }) {
  const [places, setPlaces] = useState<{ query: string; boxes: Box[][] } | null>(null);
  const query = find?.query;
  useEffect(() => {
    if (!query) return;
    let current = true;
    boxesOn(book, number, query).then((boxes) => { if (current) setPlaces({ query, boxes }); }, () => undefined);
    return () => { current = false; };
  }, [book, number, query]);

  if (!find || places?.query !== find.query) return null;
  const percent = (share: number) => `${share * 100}%`;
  return places.boxes.flatMap((boxes, nth) => boxes.map(({ left, top, width, height }, part) => (
    <i key={`${nth}-${part}`} className="reader-found" data-now={(find.page === number && find.nth === nth) || undefined}
      style={{ left: percent(left), top: percent(top), width: percent(width), height: percent(height) }} />
  )));
}

type Result = { query: string; matches: Match[]; places: { page: number; nth: number }[] };

// The words around a match, with the match itself marked.
function Words({ words, query }: { words: string; query: string }) {
  const [first] = locate(words, query);
  return first ? <>{words.slice(0, first.from)}<mark>{words.slice(first.from, first.to)}</mark>{words.slice(first.to)}</> : words;
}

// Find, as one bar at the top of the reader. It searches while the person types, and Enter goes to the next place.
export function FindBar({ book, page, searchable, view, text, close, onFind, onClose }: {
  book: PDFDocumentProxy; page: number; searchable: boolean; view: RefObject<ReaderView | null>; text: ViewerMessages; close: string; onFind: (found: Found | null) => void; onClose: () => void;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const looking = useRef<AbortController | null>(null);
  const typing = useRef(0);
  const asked = useRef("");
  const [result, setResult] = useState<Result | null>(null);
  const [searching, setSearching] = useState(false);
  const [now, setNow] = useState(0);
  const [moves, setMoves] = useState(0);
  // A phone held sideways has no room for the list and the page together.
  const [listed, setListed] = useState(() => window.innerHeight >= 480);
  const total = result?.places.length ?? 0;
  const place = result?.places[now];

  const leave = useEffectEvent(onClose);
  const forget = useEffectEvent(() => {
    onFind(null);
    view.current?.rest();
  });
  const free: Free = (left, right) => {
    const screen = window.visualViewport;
    const top = bar.current?.querySelector("form")?.getBoundingClientRect().bottom ?? 0;
    const below = bar.current?.getBoundingClientRect();
    const controls = bar.current?.parentElement?.querySelector(".reader-bar");
    const end = screen ? screen.offsetTop + screen.height : window.innerHeight;
    return {
      from: below && below.left < right && below.right > left ? below.bottom : top,
      to: controls && getComputedStyle(controls).visibility === "visible" ? Math.min(end, controls.getBoundingClientRect().top) : end,
    };
  };
  // Brings the found words into the free part. "again" is for a change of the free part, which must not call the person back from another page.
  const aim = useEffectEvent(async (again: boolean) => {
    if (!result || !place) return;
    const boxes = await boxesOn(book, place.page, result.query).catch(() => []);
    if (bar.current) view.current?.aimAt(place.page, boxes[place.nth]?.[0] ?? null, free, again);
  });

  useEffect(() => { if (moves) void aim(false); }, [moves]);
  useEffect(() => { void aim(true); }, [listed]);
  useEffect(() => {
    const box = list.current;
    const row = box?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !row) return;
    const { top, bottom } = box.getBoundingClientRect();
    const at = row.getBoundingClientRect();
    if (at.top < top) box.scrollTop -= top - at.top;
    else if (at.bottom > bottom) box.scrollTop += at.bottom - bottom;
  }, [result, now, listed]);

  // Android makes the page shorter for the keyboard. The book keeps the height it had, so its pages do not shrink and grow.
  useLayoutEffect(() => {
    const dialog = bar.current?.closest("dialog");
    if (!dialog) return;
    let wide = window.innerWidth;
    let tall = window.innerHeight;
    const hold = () => dialog.style.setProperty("--find-height", `${tall}px`);
    const resize = () => {
      tall = window.innerWidth === wide ? Math.max(tall, window.innerHeight) : Math.max(window.innerHeight, document.activeElement === field.current ? wide : 0);
      wide = window.innerWidth;
      hold();
    };
    hold();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      // The keyboard needs a moment to go.
      window.setTimeout(() => { if (!dialog.querySelector(".reader-find")) dialog.style.removeProperty("--find-height"); }, 450);
    };
  }, []);

  useEffect(() => {
    const box = field.current;
    const dialog = bar.current?.closest("dialog");
    box?.focus();
    let timer = 0;
    const moved = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void aim(true), 200);
    };
    const key = (event: KeyboardEvent) => {
      const again = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f";
      if (!again && event.key !== "Escape") return;
      event.preventDefault();
      if (again) box?.select();
      else leave();
    };
    // The phone's back gesture closes the bar first, and the book after that.
    const back = (event: Event) => {
      if (event.target !== dialog || !event.cancelable) return;
      event.preventDefault();
      leave();
    };
    document.addEventListener("keydown", key);
    dialog?.addEventListener("cancel", back);
    window.visualViewport?.addEventListener("resize", moved);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(typing.current);
      looking.current?.abort();
      document.removeEventListener("keydown", key);
      dialog?.removeEventListener("cancel", back);
      window.visualViewport?.removeEventListener("resize", moved);
      forget();
      if (!document.activeElement || document.activeElement === document.body) dialog?.querySelector<HTMLElement>(".reader-tools button")?.focus({ preventScroll: true });
    };
  }, []);

  function show(at: number, { query, places }: Result) {
    setNow(at);
    setMoves((before) => before + 1);
    onFind({ query, ...places[at] });
  }
  async function look() {
    window.clearTimeout(typing.current);
    const query = field.current?.value.trim() ?? "";
    looking.current?.abort();
    asked.current = query;
    if (!query) {
      setSearching(false);
      setResult(null);
      return onFind(null);
    }
    const { signal } = looking.current = new AbortController();
    setSearching(true);
    const matches = await search(book, query, signal).catch(() => []);
    const places: Result["places"] = [];
    for (const match of matches) {
      if (signal.aborted) return;
      const count = Math.max(1, locate(await wordsOn(book, match.page), query).length);
      for (let nth = 0; nth < count; nth++) places.push({ page: match.page, nth });
    }
    if (signal.aborted) return;
    const next = { query, matches, places };
    setSearching(false);
    setResult(next);
    if (!places.length) return onFind(null);
    // The first place from the open page on, as when reading further.
    show(Math.max(0, places.findIndex((one) => one.page >= page)), next);
  }
  function type() {
    window.clearTimeout(typing.current);
    typing.current = window.setTimeout(() => void look(), 350);
  }
  function step(by: number) {
    if (field.current?.value.trim() !== asked.current) return void look();
    if (result && total) show((now + by + total) % total, result);
  }
  // Going from place to place needs the page more than the keyboard.
  function press(by: number) {
    field.current?.blur();
    step(by);
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    step(1);
  }

  const note = !searchable ? text.noWords : searching && !result ? text.searching : result && !total ? text.notFound : "";
  return (
    <div className="reader-find" ref={bar} data-keeps-keyboard onContextMenu={(event) => event.stopPropagation()}>
      <form className="reader-find-bar" role="search" onSubmit={submit}>
        <input ref={field} type="search" aria-label={text.searchBook} placeholder={text.searchWords} maxLength={80} autoComplete="off" autoCapitalize="none" enterKeyHint="search" disabled={!searchable} onChange={type}
          onKeyDown={(event) => { if (event.key === "Enter" && event.shiftKey) { event.preventDefault(); step(-1); } }} />
        {result && total > 0 && <>
          <button type="button" className="round-button reader-find-count" aria-expanded={listed} aria-label={`${fill(text.matchOf, { at: now + 1, total })}. ${text.matchList}`} onClick={() => setListed(!listed)}>{now + 1}/{total}<Icon name="list" /></button>
          <button type="button" className="round-button" aria-label={text.previousMatch} onClick={() => press(-1)}><Icon name="up" /></button>
          <button type="button" className="round-button" aria-label={text.nextMatch} onClick={() => press(1)}><Icon name="down" /></button>
        </>}
        <button type="button" className="round-button" aria-label={close} onClick={onClose}><Icon name="close" /></button>
      </form>
      <p className="sr-only" role="status">{note || (place ? `${fill(text.matchOf, { at: now + 1, total })}. ${fill(text.page, { page: place.page, total: book.numPages })}` : "")}</p>
      {note && <p className="reader-find-note" aria-hidden="true">{note}</p>}
      {listed && result && total > 0 && (
        <ul className="link-list reader-find-list" ref={list}>{result.matches.map((match) => (
          <li key={match.page}><button type="button" className="link-row" aria-current={match.page === place?.page || undefined}
            onClick={() => {
              field.current?.blur();
              show(result.places.findIndex((one) => one.page === match.page), result);
              // On a phone the page gets the room, and the count opens the list again.
              if (window.innerWidth < 768) setListed(false);
            }}>
            <span className="row-text"><Words words={match.words} query={result.query} /></span><small aria-label={fill(text.page, { page: match.page, total: book.numPages })}>{match.page}</small></button></li>
        ))}</ul>
      )}
    </div>
  );
}
