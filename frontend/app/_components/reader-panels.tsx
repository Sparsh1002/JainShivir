"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useRef, useState, type FormEvent, type SyntheticEvent, type ReactNode } from "react";
import type { ViewerMessages } from "../_i18n/viewer-messages";
import { useDevicePreferences } from "./device-preferences";
import { Icon } from "./icon";
import { drawPage, emptyPaper, type Chapter } from "./reader-book";
import { between, leastZoom, modes, mostDim, mostZoom, papers, type Reading } from "./reader-math";
import { fill } from "./resource";
import { Sheet } from "./sheet";
import { SwitchRow } from "./switch-row";

type Panel = { text: ViewerMessages; close: string; onClose: () => void };
type Going = Panel & { book: PDFDocumentProxy; page: number; onGo: (page: number) => void };

// Closing the dialog itself gives the focus back to the button that opened it.
const closeSheet = (event: SyntheticEvent<HTMLElement>) => event.currentTarget.closest("dialog")?.close();

// A small picture of a page, drawn when it is scrolled into view and dropped when it leaves.
function Thumbnail({ book, number, shape }: { book: PDFDocumentProxy; number: number; shape: number }) {
  const paper = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const box = paper.current;
    if (!box) return;
    let stop: (() => void) | undefined;
    const drop = () => {
      stop?.();
      emptyPaper(box);
    };
    const observer = new IntersectionObserver(([{ isIntersecting }]) => {
      drop();
      // The short wait skips the pages that only fly past.
      if (isIntersecting) stop = drawPage({ book, number, box, width: box.clientWidth * 1.5, wait: 120 });
    }, { root: box.closest(".reader-thumbs") });
    observer.observe(box);
    return () => {
      observer.disconnect();
      drop();
    };
  }, [book, number]);
  return <span className="reader-paper" ref={paper} style={{ aspectRatio: shape }} aria-hidden="true" />;
}

export function GoToSheet({ book, page, shape, text, close, onGo, onClose }: Going & { shape: number }) {
  const grid = useRef<HTMLUListElement>(null);
  const total = book.numPages;

  useEffect(() => {
    grid.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "center" });
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const wanted = Math.round(Number(new FormData(event.currentTarget).get("page")));
    if (!wanted) return;
    onGo(between(wanted, 1, total));
    closeSheet(event);
  }

  return (
    <Sheet title={text.goTo} close={close} onClose={onClose}>
      <form className="reader-ask" onSubmit={submit} noValidate>
        <label htmlFor="reader-page-number">{text.pageNumber} <small>1-{total}</small></label>
        <input id="reader-page-number" name="page" type="number" inputMode="numeric" min={1} max={total} placeholder={String(page)} autoComplete="off" enterKeyHint="go" />
        <button type="submit" className="secondary">{text.go}</button>
      </form>
      <ul className="reader-thumbs" ref={grid}>
        {Array.from({ length: total }, (_, index) => index + 1).map((number) => (
          <li key={number}>
            <button type="button" className="link-row" aria-current={number === page ? "page" : undefined} aria-label={fill(text.page, { page: number, total })} onClick={(event) => { onGo(number); closeSheet(event); }}>
              <Thumbnail book={book} number={number} shape={shape} />{number}</button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

// One place in a list. "depth" moves smaller chapters in.
function PlaceRow({ label, hint, depth = 0, current, onPick }: { label: string; hint?: string; depth?: number; current?: boolean; onPick: () => void }) {
  return (
    <button type="button" className="link-row" style={{ paddingInlineStart: `${1 + depth}rem` }} aria-current={current || undefined} onClick={(event) => { onPick(); closeSheet(event); }}>
      <span className="row-text">{label}{hint && <small>{hint}</small>}</span>
    </button>
  );
}

type Tab = "contents" | "bookmarks";

export function ListsSheet({ book, page, chapters, marks, text, close, onGo, onMarks, onClose }: Going & { chapters: Chapter[]; marks: number[]; onMarks: (marks: number[]) => void }) {
  const tabs: Tab[] = [...(chapters.length ? ["contents" as const] : []), "bookmarks"];
  const [chosen, setChosen] = useState<Tab | null>(null);
  const tab = chosen ?? tabs[0];
  // The chapter that is being read now.
  const now = chapters.findLast((chapter) => chapter.page <= page);
  const heading = tabs.length === 1 ? text.bookmarks : text[tab];

  return (
    <Sheet title={heading} close={close} onClose={onClose}>
      {tabs.length > 1 && (
        <div className="segmented" role="group" aria-label={text.lists}>
          {tabs.map((value) => <button type="button" key={value} aria-pressed={tab === value} onClick={() => setChosen(value)}>{text[value]}</button>)}
        </div>
      )}
      {tab === "contents" && (
        <ul className="link-list reader-list">
          {chapters.map((chapter, index) => <li key={index}><PlaceRow label={chapter.title} depth={chapter.depth} current={chapter === now} onPick={() => onGo(chapter.page)} /><span aria-hidden="true">{chapter.page}</span></li>)}
        </ul>
      )}
      {tab === "bookmarks" && (marks.length
        ? <ul className="link-list reader-list">
            {marks.map((number) => (
              <li key={number}><PlaceRow label={fill(text.page, { page: number, total: book.numPages })} onPick={() => onGo(number)} />
                <button type="button" className="round-button" aria-label={fill(text.removeMarkOn, { page: number })} onClick={() => onMarks(marks.filter((other) => other !== number))}><Icon name="trash" /></button></li>
            ))}
          </ul>
        : <p className="reader-note">{text.noMarks}</p>)}
    </Sheet>
  );
}

export function ZoomButtons({ zoom, text, onZoom }: { zoom: number; text: ViewerMessages; onZoom: (zoom: number) => void }) {
  return (
    <span className="reader-sizes" role="group" aria-label={text.zoom}>
      <button type="button" className="round-button" aria-label={text.smaller} disabled={zoom <= leastZoom} onClick={() => onZoom(zoom / 1.25)}><Icon name="minus" /></button>
      <output>{Math.round(zoom * 100)}%</output>
      <button type="button" className="round-button" aria-label={text.larger} disabled={zoom >= mostZoom} onClick={() => onZoom(zoom * 1.25)}><Icon name="plus" /></button>
    </span>
  );
}

export function SettingsSheet({ keep, reading, zoom, text, close, onChange, onZoom, onClose }: Panel & { keep: ReactNode; reading: Reading; zoom: number; onChange: (changes: Partial<Reading>) => void; onZoom: (zoom: number) => void }) {
  const { sound } = useDevicePreferences();
  return (
    <Sheet title={text.settings} close={close} onClose={onClose}>
      <div className="reader-choice">
        <h3 id="reader-layout">{text.layout}</h3>
        <div className="segmented" role="group" aria-labelledby="reader-layout">
          {modes.map((mode) => <button type="button" key={mode} aria-pressed={reading.mode === mode} onClick={() => onChange({ mode })}>{text.modes[mode]}</button>)}
        </div>
      </div>
      <div className="reader-choice">
        <h3 id="reader-paper">{text.paper}</h3>
        <div className="segmented" role="group" aria-labelledby="reader-paper">
          {papers.map((paper) => <button type="button" key={paper} aria-pressed={reading.paper === paper} onClick={() => onChange({ paper })}><i className="reader-swatch" data-paper={paper} />{text.papers[paper]}</button>)}
        </div>
      </div>
      <div className="reader-row"><h3>{text.zoom}</h3><ZoomButtons zoom={zoom} text={text} onZoom={onZoom} /></div>
      <label className="reader-row"><span>{text.dim}</span>
        <input type="range" min={0} max={mostDim} step={5} value={reading.dim} aria-valuetext={`${reading.dim}%`} onChange={(event) => onChange({ dim: Number(event.target.value) })} /></label>
      <ul className="link-list">
        <SwitchRow icon={reading.sound && sound ? "sound" : "mute"} tone="quizzes" label={text.turnSound} hint={sound ? text.turnSoundHint : text.soundsOff} checked={reading.sound} onToggle={() => onChange({ sound: !reading.sound })} />
        {keep}
      </ul>
    </Sheet>
  );
}
