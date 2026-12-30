"use client";

import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Locale } from "../_i18n/messages";
import { offlineMessages } from "../_i18n/offline-messages";
import type { ViewerMessages } from "../_i18n/viewer-messages";
import { sessionFetch } from "../api-url";
import { useDevicePreferences } from "./device-preferences";
import { Icon } from "./icon";
import { KeepRow, useDownload } from "./keep-row";
import type { Item } from "./library";
import { netNow, whyFailed, type Trouble } from "./net";
import { readKept } from "./offline-books";
import { Loading } from "./placeholders";
import { readMarks, readPlace, saveMarks, savePlace } from "./places";
import { hasWords, readContents, type Chapter } from "./reader-book";
import { leastZoom, minutesLeft, pagesIn, parseReading, spreadOf, turnFor, twoPages, wasRead, type Reading, type Room } from "./reader-math";
import { drawCover, openPdf, sendCover } from "./reader-pdf";
import { ReaderPages, type ReaderView, type Turn, type ViewProps } from "./reader-pages";
import { FindBar, type Found } from "./reader-find";
import { GoToSheet, ListsSheet, SettingsSheet, ZoomButtons } from "./reader-panels";
import { ReaderScroll } from "./reader-scroll";
import { loadTurns, playTurn } from "./reader-sound";
import { fill } from "./resource";
import { useScreenOn } from "./samayik-timer";
import { Sheet } from "./sheet";
import { openedBook } from "./track";
import { CouldNotLoad } from "./trouble";

const readingKey = "shivir-reader";

function readReading() {
  try {
    return parseReading(localStorage.getItem(readingKey));
  } catch {
    return parseReading(null);
  }
}

async function download(id: string) {
  const response = await sessionFetch(`/library/${id}/file`, {}, 180_000);
  if (!response.ok) throw response.status;
  return response.arrayBuffer();
}

// A PDF read inside the app. A copy kept on this phone opens without internet and without using data.
export function Reader({ item, locale, accountId, text, close, onClose }: { item: Item; locale: Locale; accountId: string; text: ViewerMessages; close: string; onClose: () => void }) {
  const { id, title } = item;
  // A book from before there were covers gets its cover when somebody who looks after it opens it.
  const coverless = !item.cover && item.canRemove;
  const [book, setBook] = useState<{ file: PDFDocumentProxy; shape: number } | null>(null);
  const [extras, setExtras] = useState<{ chapters: Chapter[]; searchable: boolean | null }>({ chapters: [], searchable: null });
  const [failed, setFailed] = useState<Trouble | null>(null);
  const damaged = useDownload(item).problem === "damaged";
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(leastZoom);
  const [room, setRoom] = useState<Room | null>(null);
  const [reading, setReading] = useState(readReading);
  const [marks, setMarks] = useState(() => readMarks(accountId, id));
  const [quiet, setQuiet] = useState(false);
  const [panel, setPanel] = useState<"pages" | "lists" | "find" | "settings" | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [aim, setAim] = useState<number | null>(null);
  const [times, setTimes] = useState<number[]>([]);
  const view = useRef<ReaderView>(null);
  const finding = panel === "find";
  const aiming = useRef(0);
  const { awake } = useDevicePreferences();
  useScreenOn(book !== null && awake);

  const total = book?.file.numPages ?? 0;
  const double = reading.mode === "pages" && book !== null && room !== null && twoPages(room, book.shape);
  const seen = pagesIn(spreadOf(page, double), double, total);
  const end = seen.at(-1) ?? page;
  const marked = seen.some((number) => marks.includes(number));
  const left = minutesLeft(times, total - end);
  const progress = fill(text.progress, { page: seen.length > 1 ? seen.join("-") : page, total, percent: Math.round(end / total * 100) });

  useEffect(() => {
    let current = true;
    let task: PDFDocumentLoadingTask | undefined;
    void (async () => {
      const data = await readKept(accountId, id) ?? await download(id);
      if (!current) return;
      const opening = await openPdf(data);
      if (!current) return void opening.destroy();
      task = opening;
      const file = await task.promise;
      const { width: across, height } = (await file.getPage(1)).getViewport({ scale: 1 });
      if (!current) return;
      const place = readPlace(accountId, id);
      setPage(place && place.at <= file.numPages ? place.at : 1);
      setBook({ file, shape: across / height });
      openedBook(netNow());
      const [chapters, searchable] = await Promise.all([readContents(file).catch(() => []), hasWords(file).catch(() => false)]);
      if (current) setExtras({ chapters, searchable });
      if (current && coverless) void drawCover(file).then((picture) => sendCover(id, picture)).catch(() => undefined);
    })().catch(async (problem: unknown) => {
      // A status or a lost connection. Anything else is a file that cannot be opened.
      const trouble = typeof problem === "number" || problem instanceof TypeError || (problem instanceof DOMException && problem.name === "TimeoutError") ? await whyFailed(problem) : "broken";
      if (current) setFailed(trouble);
    });
    return () => {
      current = false;
      void task?.destroy();
    };
  }, [id, accountId, attempt, coverless]);

  // How long each page was open. The clock starts again when the person comes back to the app.
  useEffect(() => {
    if (!book) return;
    let since = Date.now();
    const again = () => { since = Date.now(); };
    document.addEventListener("visibilitychange", again);
    return () => {
      document.removeEventListener("visibilitychange", again);
      const seconds = (Date.now() - since) / 1000 / (double ? 2 : 1);
      if (wasRead(seconds)) setTimes((before) => [...before, seconds].slice(-30));
    };
  }, [book, page, double]);

  useEffect(() => () => window.clearTimeout(aiming.current), []);
  useEffect(() => { if (reading.sound && reading.mode === "pages") loadTurns(); }, [reading.sound, reading.mode]);

  function change(changes: Partial<Reading>) {
    const next = { ...reading, ...changes };
    setReading(next);
    if (changes.mode) setZoom(leastZoom);
    try {
      localStorage.setItem(readingKey, JSON.stringify(next));
    } catch {
      // The choice still applies until the book is closed.
    }
  }
  function changeMarks(next: number[]) {
    setMarks(next);
    saveMarks(accountId, id, next);
  }
  function show(next: number, turn: Turn) {
    setPage(next);
    savePlace(accountId, id, next > 1 ? { at: next, total } : null);
    if (turn !== "jump" && reading.mode === "pages" && reading.sound) playTurn(next < page);
    if (turn === "hand" && !finding) setQuiet(true);
  }
  function openFind() {
    setQuiet(false);
    setPanel("find");
  }
  // Moving the slider passes many pages. Only the one where it rests is opened.
  function slide(next: number) {
    setAim(next);
    window.clearTimeout(aiming.current);
    aiming.current = window.setTimeout(() => {
      setAim(null);
      view.current?.turnTo(next);
    }, 200);
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (!book || (panel && !finding) || event.altKey) return;
    // The browser's own search cannot see the words of a book.
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
      event.preventDefault();
      return openFind();
    }
    if (event.ctrlKey || event.metaKey) return;
    // Shown before the focus moves, so the controls can receive it.
    if (event.key === "Tab" && quiet) flushSync(() => setQuiet(false));
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("input") || (event.key === " " && target?.closest("button"))) return;
    const by = reading.mode === "pages" || event.key === "ArrowLeft" || event.key === "ArrowRight" ? turnFor(event.key, event.shiftKey) : 0;
    const goal = { Home: 1, End: total }[event.key];
    if (by) view.current?.step(by);
    else if (goal && reading.mode === "pages") view.current?.turnTo(goal);
    else if (event.key === "+" || event.key === "=") view.current?.zoomTo(zoom * 1.25);
    else if (event.key === "-") view.current?.zoomTo(zoom / 1.25);
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, []);

  const turnButton = (by: 1 | -1, className: string) => (
    <button type="button" className={`round-button ${className}`} aria-label={by > 0 ? text.next : text.previous} disabled={by > 0 ? end >= total : page <= 1} onClick={() => view.current?.step(by)}><Icon name={by > 0 ? "arrow" : "back"} /></button>
  );
  const shared: Omit<ViewProps, "book" | "shape"> = { ref: view, page, zoom, marks, find: found, title, text, onPage: show, onZoom: setZoom, onTap: () => { if (!finding) setQuiet(!quiet); } };
  const panelProps = { text, close, onClose: () => setPanel(null) };
  const zoomTo = (next: number) => view.current?.zoomTo(next);

  return (
    // React also reports the closing of a small sheet here, and the reader must stay open then.
    <Sheet title={title} close={close} full onClose={() => { if (!panel || finding) onClose(); }}>
      <div className="reader" data-paper={reading.paper} data-quiet={quiet || undefined} data-finding={(finding && book !== null) || undefined} onContextMenu={(event) => event.preventDefault()}>
        {!book && !failed && <Loading label={text.opening} shape="page" />}
        {failed && <div className="reader-failed">{damaged && <p role="status">{offlineMessages[locale].problems.damaged}</p>}
          <CouldNotLoad trouble={failed} onRetry={() => { setFailed(null); setAttempt(attempt + 1); }}>{text.failed}</CouldNotLoad></div>}
        {book && (
          <>
            <div className="reader-tools">
              <button type="button" className="round-button" aria-label={text.searchBook} onClick={openFind}><Icon name="search" /></button>
              <button type="button" className="round-button reader-mark" aria-label={marked ? text.removeMark : text.addMark} aria-pressed={marked}
                onClick={() => changeMarks(marked ? marks.filter((number) => !seen.includes(number)) : [...marks, page].sort((one, two) => one - two))}><Icon name="bookmark" /></button>
            </div>
            {finding && <FindBar book={book.file} page={page} searchable={extras.searchable !== false} view={view} text={text} close={close} onFind={setFound} onClose={() => setPanel(null)} />}
            {reading.mode === "pages"
              ? <ReaderPages {...shared} book={book.file} shape={book.shape} room={room} double={double} onRoom={setRoom} />
              : <ReaderScroll {...shared} book={book.file} shape={book.shape} />}
            {reading.mode === "pages" && <>{turnButton(-1, "reader-side")}{turnButton(1, "reader-side")}</>}
            {zoom > leastZoom && <span className="reader-zoom" aria-hidden="true">{Math.round(zoom * 100)}%</span>}
            <p className="sr-only" role="status">{fill(text.page, { page, total })}</p>
            <div className="reader-bar">
              <button type="button" className="round-button" aria-label={text.lists} onClick={() => setPanel("lists")}><Icon name="list" /></button>
              <button type="button" className="round-button reader-place" aria-label={`${text.goTo}: ${progress}`} onClick={() => setPanel("pages")}>
                <strong>{aim ? fill(text.page, { page: aim, total }) : progress}</strong>{left !== null && <small>{fill(text.timeLeft, { count: left })}</small>}</button>
              <ZoomButtons zoom={zoom} text={text} onZoom={zoomTo} />
              <button type="button" className="round-button" aria-label={text.settings} onClick={() => setPanel("settings")}><Icon name="letters" /></button>
              <div className="reader-slider">
                {turnButton(-1, "")}
                <input type="range" aria-label={text.goTo} aria-valuetext={fill(text.page, { page: aim ?? page, total })} min={1} max={total} value={aim ?? page} disabled={total < 2} onChange={(event) => slide(Number(event.target.value))} />
                {turnButton(1, "")}
              </div>
            </div>
          </>
        )}
        <div className="reader-dim" style={{ opacity: reading.dim / 100 }} />
      </div>
      {book && panel === "pages" && <GoToSheet {...panelProps} book={book.file} shape={book.shape} page={page} onGo={(next) => view.current?.turnTo(next)} />}
      {book && panel === "lists" && <ListsSheet {...panelProps} chapters={extras.chapters} book={book.file} page={page} marks={marks} onMarks={changeMarks} onGo={(next) => view.current?.turnTo(next)} />}
      {panel === "settings" && <SettingsSheet {...panelProps} keep={book && <KeepRow item={item} locale={locale} ready={() => book.file.getData()} />} reading={reading} zoom={zoom} onChange={change} onZoom={zoomTo} />}
    </Sheet>
  );
}
