"use client";

import { animate, motion, useMotionValue, useTransform, type MotionValue } from "motion/react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState, type PointerEvent, type Ref } from "react";
import type { ViewerMessages } from "../_i18n/viewer-messages";
import { useCalm } from "./device-preferences";
import { drawPage, emptyPaper, sharpPixels, usualPixels, wordsOn } from "./reader-book";
import { FoundWords, type Box, type Found, type Free } from "./reader-find";
import { moveInto } from "./reader-locate";
import { between, fitPage, leastZoom, limit, mostZoom, pagesIn, pagesToDraw, spreadOf, tapZone, type Room } from "./reader-math";
import { fill } from "./resource";

// "hand" is a swipe or a tap on the page, "key" is a button or the keyboard, and "jump" goes anywhere without a page turn.
export type Turn = "hand" | "key" | "jump";
export type ReaderView = { step: (by: number) => void; turnTo: (page: number) => void; zoomTo: (zoom: number) => void; aimAt: (page: number, spot: Box | null, free: Free, again: boolean) => void; rest: () => void };
export type ViewProps = {
  ref: Ref<ReaderView>; book: PDFDocumentProxy; shape: number; page: number; zoom: number; marks: number[]; find: Found | null; title: string; text: ViewerMessages;
  onPage: (page: number, turn: Turn) => void; onZoom: (zoom: number) => void; onTap: () => void;
};

const turning = { duration: 0.42, ease: [0.3, 0.1, 0.2, 1] } as const;
const settling = { duration: 0.22, ease: "easeOut" } as const;
const doubleTap = 260;

type Point = { x: number; y: number };
type Hold =
  | { kind: "wait" | "turn" | "pan" | "still"; at: Point; from: number; pan: Point; trail: { x: number; time: number }[] }
  | { kind: "pinch"; ids: number[]; distance: number; scale: number; under: Point };

const distance = (one: Point, two: Point) => Math.max(1, Math.hypot(one.x - two.x, one.y - two.y));
const middle = (one: Point, two: Point) => ({ x: (one.x + two.x) / 2, y: (one.y + two.y) / 2 });

// One page of the book. "position" counts the turned pages, and a page moves only while it goes from lying open to turned.
function Leaf({ book, number, spread, double, open, position, away, size, zoom, marked, find, label, onShape }: {
  book: PDFDocumentProxy; number: number; spread: number; double: boolean; open: boolean; position: MotionValue<number>; away: number;
  size: { width: number; height: number }; zoom: number; marked: boolean; find: Found | null; label: string; onShape: (page: number, shape: number) => void;
}) {
  const paper = useRef<HTMLDivElement>(null);
  const drawn = useRef(0);
  const [words, setWords] = useState("");
  const side = !double ? "one" : number % 2 ? "right" : "left";
  const wide = Math.round(size.width * Math.min(window.devicePixelRatio, 2) * zoom);
  const shape = useEffectEvent((value: number) => onShape(number, value));

  // 0 while the page is still to come, 1 once the page before it has turned.
  const arrived = (at: number) => between(at - spread + 1, 0, 1);
  const gone = (at: number) => between(at - spread, 0, 1);
  const transform = useTransform(position, (at) => side === "one"
    ? `perspective(1600px) translateX(${-gone(at) * away}px) rotateY(${-24 * Math.sin(gone(at) * Math.PI)}deg)`
    : `perspective(2400px) rotateY(${side === "right" ? -180 * gone(at) : 180 * (1 - arrived(at))}deg)`);
  const visibility = useTransform(position, (at) => arrived(at) > 0 && gone(at) < 1 ? "visible" : "hidden");
  // The page below lies in the shadow of the one that turns, and the turning page bends.
  const shade = useTransform(position, (at) => (1 - arrived(at)) * (side === "left" ? 0 : 0.2));
  const curl = useTransform(position, (at) => Math.sin((side === "left" ? 1 - arrived(at) : gone(at)) * Math.PI));

  useEffect(() => {
    const box = paper.current;
    return () => {
      emptyPaper(box);
      drawn.current = 0;
    };
  }, []);

  useEffect(() => {
    // Drawn again only to become sharper, or to give back the memory of a page that is no longer enlarged.
    const enough = drawn.current >= wide * 0.95 && drawn.current <= wide * 1.6;
    if (!paper.current || !wide || enough) return;
    return drawPage({
      book, number, width: wide, box: paper.current, most: zoom > leastZoom ? sharpPixels : usualPixels,
      // The next pages wait until the page turn is over, so it stays smooth.
      wait: open ? 0 : 450,
      onDrawn: (value) => { drawn.current = wide; shape(value); },
    });
  }, [book, number, wide, zoom, open]);

  useEffect(() => {
    if (!open) return;
    let current = true;
    wordsOn(book, number).then((value) => { if (current) setWords(value); }, () => undefined);
    return () => { current = false; };
  }, [book, number, open]);

  return (
    <motion.section className="reader-leaf" data-side={side} aria-label={label} aria-hidden={!open}
      style={{ ...size, top: -size.height / 2, left: side === "one" ? -size.width / 2 : side === "left" ? -size.width : 0, zIndex: side === "left" ? number : 100_000 - number, transform, visibility }}>
      <div className="reader-paper" ref={paper} aria-hidden="true" />
      {open && <FoundWords book={book} number={number} find={find} />}
      {marked && <i className="reader-ribbon" />}
      <motion.i className="reader-shade" style={{ opacity: shade }} />
      <motion.i className="reader-curl" style={{ opacity: curl }} />
      {open && <p className="sr-only">{words}</p>}
    </motion.section>
  );
}

// One page at a time, or two on a wide screen, turned with a finger, a tap, or the keyboard.
export function ReaderPages({ ref, book, shape, page, zoom, marks, find, title, text, room, double, onRoom, onPage, onZoom, onTap }: ViewProps & { room: Room | null; double: boolean; onRoom: (room: Room) => void }) {
  const total = book.numPages;
  const spread = spreadOf(page, double);
  const last = spreadOf(total, double);
  const calm = useCalm();
  const [shapes, setShapes] = useState<Record<number, number>>({});
  const [forward, setForward] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, Point>());
  const hold = useRef<Hold | null>(null);
  const tapped = useRef<{ timer: number; time: number; at: Point } | null>(null);
  const shown = useRef({ spread, double });
  const position = useMotionValue(spread);
  const scale = useMotionValue(leastZoom);
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const sizeOf = (number: number) => room ? fitPage(shapes[number] ?? shape, double ? room.width / 2 : room.width, room.height) : { width: 0, height: 0 };
  const seen = pagesIn(spread, double, total);
  const sizes = seen.map(sizeOf);
  const pageWidth = Math.max(...sizes.map(({ width }) => width));
  const away = double ? pageWidth * 2 : (room?.wide ?? 0) / 2 + pageWidth / 2 + 40;

  // A cover or a last page that stands alone is kept in the middle.
  const aloneAt = (at: number) => double ? (total % 2 ? 0 : between(at - last + 1, 0, 1)) - (1 - between(at, 0, 1)) : 0;
  const view = useTransform(() => {
    return `translate(${x.get() + aloneAt(position.get()) * pageWidth / 2 * scale.get()}px, ${y.get()}px) scale(${scale.get()})`;
  });

  useEffect(() => {
    if (!area.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const { clientWidth: wide, clientHeight: tall } = stage.current ?? document.documentElement;
      onRoom({ width: entry.contentRect.width, height: entry.contentRect.height, wide, tall });
    });
    observer.observe(area.current);
    return () => observer.disconnect();
  }, [onRoom]);

  // A turn to the next or previous page is animated. Anything further just opens.
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = { spread, double };
    if (calm || before.double !== double || Math.abs(before.spread - spread) !== 1) {
      position.jump(spread);
      return;
    }
    position.set(between(position.get(), spread - 1, spread + 1));
    animate(position, spread, turning);
  }, [spread, double, calm, position]);

  useEffect(() => () => window.clearTimeout(tapped.current?.timer), []);

  function edges(by: number) {
    const wide = double && sizes.length > 1 ? pageWidth * 2 : pageWidth;
    const high = Math.max(...sizes.map(({ height }) => height));
    return { x: Math.max(0, (wide * by - (room?.width ?? 0)) / 2), y: Math.max(0, (high * by - (room?.height ?? 0)) / 2) };
  }
  function place(to: number, left: number, top: number) {
    const most = edges(to);
    for (const [value, end] of [[scale, to], [x, between(left, -most.x, most.x)], [y, between(top, -most.y, most.y)]] as const) {
      if (calm) value.jump(end);
      else animate(value, end, settling);
    }
    onZoom(limit(to));
  }
  // The words under this point stay under it.
  function zoomAt(to: number, at: Point = { x: 0, y: 0 }) {
    const by = limit(to) / scale.get();
    place(limit(to), at.x - (at.x - x.get()) * by, at.y - (at.y - y.get()) * by);
  }
  function turnTo(next: number, how: Turn) {
    const to = spreadOf(next, double);
    if (to === spread) return;
    setForward(to > spread);
    // A new page always opens at its full size.
    for (const [value, start] of [[scale, leastZoom], [x, 0], [y, 0]] as const) value.jump(start);
    onZoom(leastZoom);
    onPage(pagesIn(to, double, total)[0], how);
  }
  // Opens the page and moves the found words into the free part of the screen. The page may be lifted past its edge for that.
  function aimAt(number: number, spot: Box | null, free: Free, again: boolean) {
    const to = spreadOf(number, double);
    if (to !== spread && again) return;
    turnTo(number, "jump");
    const box = area.current?.getBoundingClientRect();
    if (!spot || !box) return;
    const by = scale.get();
    const { width, height } = sizeOf(number);
    const from = { x: by > leastZoom ? x.get() : 0, y: by > leastZoom ? y.get() : 0 };
    const left = box.left + box.width / 2 + from.x + ((double ? number % 2 ? 0 : -1 : -0.5) + aloneAt(to) / 2 + spot.left) * width * by;
    const right = left + spot.width * width * by;
    const top = box.top + box.height / 2 + from.y + (spot.top - 0.5) * height * by;
    const goal = { x: from.x + (by > leastZoom ? moveInto(left, right, { from: box.left, to: box.right }) : 0), y: from.y + moveInto(top, top + spot.height * height * by, free(left, right)) };
    for (const [value, end] of [[x, goal.x], [y, goal.y]] as const) {
      if (calm) value.jump(end);
      else animate(value, end, settling);
    }
  }
  const step = (by: number, how: Turn) => {
    if (spread + by >= 0 && spread + by <= last) turnTo(pagesIn(spread + by, double, total)[0], how);
  };
  const settle = () => { if (position.get() !== spread) animate(position, spread, settling); };

  useImperativeHandle(ref, () => ({ step: (by) => step(by, "key"), turnTo: (next) => turnTo(next, "jump"), zoomTo: zoomAt, aimAt, rest: () => place(scale.get(), x.get(), y.get()) }));

  // Measured from the middle of the page area, where the book is.
  function pointOf({ clientX, clientY }: { clientX: number; clientY: number }): Point {
    const box = area.current?.getBoundingClientRect();
    return box ? { x: clientX - box.left - box.width / 2, y: clientY - box.top - box.height / 2 } : { x: 0, y: 0 };
  }

  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.button > 0) return;
    const at = pointOf(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId, at);
    if (fingers.current.size === 1) {
      position.stop();
      hold.current = { kind: "wait", at, from: position.get(), pan: { x: x.get(), y: y.get() }, trail: [] };
    } else if (fingers.current.size === 2) {
      settle();
      for (const value of [scale, x, y]) value.stop();
      const [one, two] = [...fingers.current.values()];
      const centre = middle(one, two);
      const by = scale.get();
      hold.current = { kind: "pinch", ids: [...fingers.current.keys()], distance: distance(one, two), scale: by, under: { x: (centre.x - x.get()) / by, y: (centre.y - y.get()) / by } };
    }
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const now = hold.current;
    if (!now || !fingers.current.has(event.pointerId)) return;
    const at = pointOf(event);
    fingers.current.set(event.pointerId, at);
    if (now.kind === "pinch") {
      const [one, two] = now.ids.map((id) => fingers.current.get(id));
      if (!one || !two) return;
      const centre = middle(one, two);
      const by = between(now.scale * distance(one, two) / now.distance, leastZoom, mostZoom);
      scale.set(by);
      x.set(centre.x - now.under.x * by);
      y.set(centre.y - now.under.y * by);
      return;
    }
    if (now.kind === "wait") {
      if (distance(now.at, at) < 8) return;
      now.kind = zoom > leastZoom ? "pan" : Math.abs(at.x - now.at.x) > Math.abs(at.y - now.at.y) ? "turn" : "still";
      if (now.kind === "turn") setForward(at.x < now.at.x);
      now.at = at;
    }
    if (now.kind === "pan") {
      const most = edges(scale.get());
      x.set(between(now.pan.x + at.x - now.at.x, -most.x, most.x));
      y.set(between(now.pan.y + at.y - now.at.y, -most.y, most.y));
    }
    if (now.kind === "turn") {
      now.trail = [...now.trail.filter(({ time }) => event.timeStamp - time < 100), { x: at.x, time: event.timeStamp }];
      // The last page lifts a little and falls back.
      if (!calm) position.set(between(now.from - (at.x - now.at.x) / away, Math.max(0, spread - 1), Math.min(last + 0.05, spread + 1)));
    }
  }

  function up(event: PointerEvent<HTMLDivElement>) {
    const now = hold.current;
    if (!fingers.current.delete(event.pointerId) || !now) return;
    if (now.kind === "pinch") {
      // A third finger that comes and goes does not end it.
      if (!now.ids.includes(event.pointerId)) return;
      place(scale.get(), x.get(), y.get());
      hold.current = null;
      return;
    }
    hold.current = null;
    const at = pointOf(event);
    if (event.type === "pointercancel") settle();
    else if (now.kind === "wait") tap(event, at);
    else if (now.kind === "turn") {
      const moved = at.x - now.at.x;
      const [first] = now.trail;
      const speed = first && event.timeStamp > first.time ? (at.x - first.x) / (event.timeStamp - first.time) : 0;
      const by = moved < 0 ? 1 : -1;
      const wanted = (Math.abs(moved) > (room?.wide ?? 0) * 0.25 && speed * by < 0.2) || speed * by < -0.35;
      if (wanted && spread + by >= 0 && spread + by <= last) step(by, "hand");
      else settle();
    }
  }

  function tap(event: PointerEvent<HTMLDivElement>, at: Point) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const zone = zoom > leastZoom ? 0 : tapZone((event.clientX - left) / width);
    const before = tapped.current;
    tapped.current = null;
    window.clearTimeout(before?.timer);
    settle();
    if (zone) step(zone, "hand");
    else if (before && event.timeStamp - before.time < doubleTap && distance(before.at, at) < 40) zoomAt(zoom > leastZoom ? leastZoom : 2, at);
    else tapped.current = { time: event.timeStamp, at, timer: window.setTimeout(onTap, doubleTap) };
  }

  // A trackpad pinch arrives as a wheel with Ctrl held. A plain wheel turns one page for each push.
  const pushed = useRef(0);
  const wheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault();
    if (event.ctrlKey) {
      const by = between(scale.get() * Math.exp(-event.deltaY / 250), leastZoom, mostZoom);
      const at = pointOf(event);
      const ratio = by / scale.get();
      const most = edges(by);
      scale.set(by);
      x.set(between(at.x - (at.x - x.get()) * ratio, -most.x, most.x));
      y.set(between(at.y - (at.y - y.get()) * ratio, -most.y, most.y));
      onZoom(limit(by));
    } else if (zoom > leastZoom) {
      const most = edges(scale.get());
      x.set(between(x.get() - event.deltaX, -most.x, most.x));
      y.set(between(y.get() - event.deltaY, -most.y, most.y));
    } else {
      const push = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (event.timeStamp - pushed.current > 180 && Math.abs(push) > 4) step(push > 0 ? 1 : -1, "hand");
      pushed.current = event.timeStamp;
    }
  });
  useEffect(() => {
    const box = stage.current;
    const onWheel = (event: WheelEvent) => wheel(event);
    box?.addEventListener("wheel", onWheel, { passive: false });
    return () => box?.removeEventListener("wheel", onWheel);
  }, []);

  return (
    <div className="reader-stage" ref={stage} tabIndex={0} role="group" aria-label={title} data-zoomed={zoom > leastZoom || undefined}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div className="reader-area" ref={area}>
        <motion.div className="reader-book" style={{ transform: view }}>
          {room && pagesToDraw(spread, double, total, forward).map((number) => (
            <Leaf key={number} book={book} number={number} spread={spreadOf(number, double)} double={double} open={seen.includes(number)} position={position} away={away}
              size={sizeOf(number)} zoom={seen.includes(number) ? zoom : leastZoom} marked={marks.includes(number)} find={find} label={fill(text.page, { page: number, total })}
              onShape={(changed, value) => setShapes((all) => all[changed] === value ? all : { ...all, [changed]: value })} />
          ))}
        </motion.div>
      </div>
    </div>
  );
}
