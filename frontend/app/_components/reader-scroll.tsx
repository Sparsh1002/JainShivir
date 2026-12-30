"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { drawPage, emptyPaper, sharpPixels, usualPixels, wordsOn } from "./reader-book";
import { FoundWords, type Box, type Found, type Free } from "./reader-find";
import { moveInto } from "./reader-locate";
import { leastZoom, limit, mostZoom } from "./reader-math";
import type { ViewProps } from "./reader-pages";
import { fill } from "./resource";

// Drawn only while it is near the screen, so a long book does not fill the phone's memory.
function Page({ book, number, width, zoomed, shape, marked, find, label }: { book: PDFDocumentProxy; number: number; width: number; zoomed: boolean; shape: number; marked: boolean; find: Found | null; label: string }) {
  const paper = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [ratio, setRatio] = useState(shape);
  const [words, setWords] = useState("");

  useEffect(() => {
    const box = paper.current;
    if (!box) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { root: box.closest(".reader-pages"), rootMargin: "50% 0px" });
    observer.observe(box);
    return () => {
      observer.disconnect();
      emptyPaper(box);
    };
  }, []);

  useEffect(() => {
    const box = paper.current;
    if (!box) return;
    if (!near) {
      emptyPaper(box);
      return;
    }
    let current = true;
    const stop = drawPage({ book, number, box, width: width * Math.min(window.devicePixelRatio, 2), most: zoomed ? sharpPixels : usualPixels, onDrawn: setRatio });
    wordsOn(book, number).then((value) => { if (current) setWords(value); }, () => undefined);
    return () => {
      current = false;
      stop();
    };
  }, [book, near, number, width, zoomed]);

  return (
    <section className="reader-page" aria-label={label} style={{ width, height: Math.round(width / ratio) }}>
      <div className="reader-paper" ref={paper} aria-hidden="true" />
      {near && <FoundWords book={book} number={number} find={find} />}
      {marked && <i className="reader-ribbon" />}
      <p className="sr-only">{words}</p>
    </section>
  );
}

// A point in the book, and where on the screen it should stay.
type Spot = { page: number; down: number; across: number; x: number; y: number };

const sheetsIn = (box: HTMLElement) => [...box.querySelectorAll<HTMLElement>(".reader-page")];
// The controls lie over the top of the pages.
const topOf = (box: HTMLElement) => parseFloat(getComputedStyle(box).paddingTop);

// Which part of which page is under this point of the reader.
function spotAt(box: HTMLElement | null, x: number, y: number): Spot | null {
  const all = box ? sheetsIn(box) : [];
  if (!box || !all[0]?.offsetHeight) return null;
  const down = box.scrollTop + y;
  const index = Math.max(0, all.filter((sheet) => sheet.offsetTop <= down).length - 1);
  const sheet = all[index];
  return { page: index + 1, down: (down - sheet.offsetTop) / sheet.offsetHeight, across: (box.scrollLeft + x - sheet.offsetLeft) / sheet.offsetWidth, x, y };
}
const readingSpot = (box: HTMLElement | null) => box && spotAt(box, box.clientWidth / 2, box.clientHeight / 3);

function goTo(box: HTMLElement | null, { page, down, across, x, y }: Spot) {
  const sheet = box && sheetsIn(box)[page - 1];
  if (!box || !sheet) return;
  box.scrollTop = sheet.offsetTop + down * sheet.offsetHeight - y;
  box.scrollLeft = sheet.offsetLeft + across * sheet.offsetWidth - x;
}

// All the pages one below another.
export function ReaderScroll({ ref, book, shape, page, zoom, marks, find, title, text, onPage, onZoom, onTap }: ViewProps) {
  const total = book.numPages;
  const [room, setRoom] = useState(0);
  const pages = useRef<HTMLDivElement>(null);
  const sheets = useRef<HTMLDivElement>(null);
  const keep = useRef<Spot | null>(null);
  const pinching = useRef(false);
  const started = useRef(false);
  const tapTimer = useRef(0);
  const width = Math.floor(Math.min(room, 860) * zoom);

  useEffect(() => {
    if (!pages.current) return;
    // The arrow keys and the space bar scroll the pages at once.
    pages.current.focus({ preventScroll: true });
    const observer = new ResizeObserver(([entry]) => {
      // Turning the phone during a pinch has no steady place to remember.
      if (!pinching.current) keep.current ??= readingSpot(pages.current);
      setRoom(entry.contentRect.width);
    });
    observer.observe(pages.current);
    return () => {
      observer.disconnect();
      window.clearTimeout(tapTimer.current);
    };
  }, []);

  function turnTo(number: number) {
    const sheet = pages.current && sheetsIn(pages.current)[number - 1];
    if (pages.current && sheet) pages.current.scrollTop = sheet.offsetTop - topOf(pages.current);
  }
  // Scrolls the found words into the free part of the screen.
  function aimAt(number: number, spot: Box | null, free: Free, again: boolean) {
    const box = pages.current;
    const sheet = box && sheetsIn(box)[number - 1];
    if (!box || !sheet) return;
    if (!spot) return again ? undefined : turnTo(number);
    const screen = box.getBoundingClientRect();
    const paper = sheet.getBoundingClientRect();
    const top = paper.top + spot.top * paper.height;
    const left = paper.left + spot.left * paper.width;
    const bottom = top + spot.height * paper.height;
    const right = left + spot.width * paper.width;
    if (again && (bottom < screen.top || top > screen.bottom)) return;
    box.scrollTop -= moveInto(top, bottom, free(left, right));
    box.scrollLeft -= moveInto(left, right, { from: screen.left, to: screen.right });
  }
  function resize(next: number, spot = readingSpot(pages.current)) {
    if (limit(next) === zoom) return;
    keep.current = spot;
    onZoom(limit(next));
  }
  useImperativeHandle(ref, () => ({
    turnTo,
    zoomTo: (next) => resize(next),
    aimAt,
    rest: () => undefined,
    step: (by) => {
      if (page + by < 1 || page + by > total) return;
      onPage(page + by, "key");
      turnTo(page + by);
    },
  }));

  // After the size changes, the same words are still under the fingers.
  useLayoutEffect(() => {
    if (!width || !pages.current) return;
    if (!started.current) turnTo(page);
    else if (keep.current) goTo(pages.current, keep.current);
    started.current = true;
    keep.current = null;
    // The page matters only the first time. After that the scrolling decides it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  // Two fingers stretch the drawn pages, which is quick. The pages are drawn again, sharp, when the fingers lift.
  useEffect(() => {
    const box = pages.current;
    const inner = sheets.current;
    if (!box || !inner) return;
    let pinch: { distance: number; x: number; y: number; left: number; top: number; ratio: number; nowX: number; nowY: number } | null = null;
    const measure = (touches: TouchList) => {
      const { left, top } = box.getBoundingClientRect();
      const [one, two] = [touches[0], touches[1]];
      return { distance: Math.max(1, Math.hypot(one.clientX - two.clientX, one.clientY - two.clientY)), x: (one.clientX + two.clientX) / 2 - left, y: (one.clientY + two.clientY) / 2 - top };
    };
    const start = (event: TouchEvent) => {
      if (pinch || event.touches.length !== 2) return;
      if (event.cancelable) event.preventDefault();
      const { distance, x, y } = measure(event.touches);
      pinching.current = true;
      pinch = { distance, x, y, left: box.scrollLeft, top: box.scrollTop, ratio: 1, nowX: x, nowY: y };
      inner.style.transformOrigin = `${box.scrollLeft + x - inner.offsetLeft}px ${box.scrollTop + y - inner.offsetTop}px`;
    };
    const move = (event: TouchEvent) => {
      if (!pinch || event.touches.length < 2) return;
      if (event.cancelable) event.preventDefault();
      const { distance, x, y } = measure(event.touches);
      pinch.ratio = Math.min(mostZoom, Math.max(leastZoom, zoom * distance / pinch.distance)) / zoom;
      pinch.nowX = x;
      pinch.nowY = y;
      inner.style.transform = `translate(${x - pinch.x + box.scrollLeft - pinch.left}px, ${y - pinch.y + box.scrollTop - pinch.top}px) scale(${pinch.ratio})`;
    };
    const stop = () => {
      pinch = null;
      pinching.current = false;
      inner.style.transform = "";
    };
    const end = (event: TouchEvent) => {
      // A third finger that comes and goes does not end it.
      if (!pinch || event.touches.length >= 2) return;
      const { x, y, left, top, ratio, nowX, nowY } = pinch;
      stop();
      const spot = spotAt(box, x + left - box.scrollLeft, y + top - box.scrollTop);
      if (!spot) return;
      const held = { ...spot, x: nowX, y: nowY };
      if (limit(zoom * ratio) === zoom) goTo(box, held);
      else resize(zoom * ratio, held);
    };
    // A trackpad pinch arrives as a wheel with Ctrl held.
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const { left, top } = box.getBoundingClientRect();
      resize(zoom * Math.exp(-event.deltaY / 250), spotAt(box, event.clientX - left, event.clientY - top));
    };
    const block = (event: Event) => event.preventDefault();
    box.addEventListener("touchstart", start, { passive: false });
    box.addEventListener("touchmove", move, { passive: false });
    box.addEventListener("touchend", end);
    box.addEventListener("touchcancel", stop);
    box.addEventListener("wheel", wheel, { passive: false });
    box.addEventListener("gesturestart", block);
    return () => {
      stop();
      box.removeEventListener("touchstart", start);
      box.removeEventListener("touchmove", move);
      box.removeEventListener("touchend", end);
      box.removeEventListener("touchcancel", stop);
      box.removeEventListener("wheel", wheel);
      box.removeEventListener("gesturestart", block);
    };
    // The listeners only need the current zoom. Everything else is read from the page when it is used.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  function onClick(event: MouseEvent) {
    window.clearTimeout(tapTimer.current);
    if (event.detail === 1) tapTimer.current = window.setTimeout(onTap, 260);
  }
  function onDoubleClick(event: MouseEvent<HTMLDivElement>) {
    const { left, top } = event.currentTarget.getBoundingClientRect();
    resize(zoom > leastZoom ? leastZoom : 2, spotAt(pages.current, event.clientX - left, event.clientY - top));
  }
  function onScroll() {
    const box = pages.current;
    if (!box || !started.current || keep.current) return;
    // A short last page never reaches the reading line.
    const now = box.scrollTop > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - 2 ? total : readingSpot(box)?.page;
    if (now && now !== page) onPage(now, "jump");
  }

  return (
    <div className="reader-pages" ref={pages} tabIndex={0} role="group" aria-label={title} onScroll={onScroll} onClick={onClick} onDoubleClick={onDoubleClick}>
      <div ref={sheets}>{width > 0 && Array.from({ length: total }, (_, index) => (
        <Page key={index} book={book} number={index + 1} width={width} zoomed={zoom > leastZoom} shape={shape} marked={marks.includes(index + 1)} find={find} label={fill(text.page, { page: index + 1, total })} />
      ))}</div>
    </div>
  );
}
