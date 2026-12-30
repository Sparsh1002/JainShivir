"use client";

import { offlineMessages } from "../_i18n/offline-messages";
import type { Locale } from "../_i18n/messages";
import { BookProgress, sizeText } from "./book-cover";
import { Icon } from "./icon";
import type { Item } from "./library";
import { netNow } from "./net";
import { isOlder, keepBook, removeBooks, stopKeeping, useKept } from "./offline-books";
import { fill } from "./resource";

const canDownload = (item: Item) => item.kind === "pdf" && Boolean(item.fileSize);

// Where the download of one book stands. The button on the cover, this row, and the Downloads page all read it here.
export function useDownload(item: Item) {
  const { books, busy, problems } = useKept();
  const kept = books[item.id];
  const percent = busy[item.id];
  const problem = problems[item.id] ?? null;
  const state = percent !== undefined ? problem === "lost" ? "lost" : "busy" : problem ? "problem" : kept ? isOlder(kept, item) ? "old" : "done" : "none";
  return { state, kept, percent: percent ?? 0, problem } as const;
}

// Without internet a removed book cannot come back, so that is asked first.
export function removeDownload(item: Item, locale: Locale) {
  if (netNow() !== "online" && !window.confirm(fill(offlineMessages[locale].removeOffline, { title: item.title }))) return;
  void removeBooks([item.id]).catch(() => undefined);
}

// One book's download, with everything that can be done about it. "ready" gives the bytes of a book that is already open.
export function KeepRow({ item, locale, ready }: { item: Item; locale: Locale; ready?: () => Promise<Uint8Array> }) {
  const text = offlineMessages[locale];
  const { state, kept, percent, problem } = useDownload(item);
  if (!canDownload(item)) return null;
  const size = sizeText(item.fileSize ?? 0);
  const start = () => void keepBook(item, ready);
  const wrong = problem && fill(text.problems[problem], { size, percent });
  return (
    <li className="keep-row" aria-live="polite">
      {state === "done" || state === "old" ? (
        <div className="link-row"><span className="feature-icon" data-tone={state === "done" ? "shivir" : "staff"}><Icon name={state === "done" ? "check" : "turn"} /></span>
          <span className="row-text">{state === "done" ? text.done : text.update}<small>{fill(state === "done" ? text.doneHint : text.updateHint, { size: state === "done" ? sizeText(kept?.size ?? 0) : size })}</small></span>
          {state === "old" && <button type="button" onClick={start}><Icon name="download" />{text.updateNow}</button>}
          <button type="button" className="secondary" onClick={() => removeDownload(item, locale)}><Icon name="trash" />{text.remove}</button></div>
      ) : state === "busy" || state === "lost" ? (
        <div className="link-row"><span className="feature-icon" data-tone={state === "lost" ? "staff" : "library"}><Icon name={state === "lost" ? "offline" : "download"} /></span>
          <span className="row-text">{state === "lost" ? wrong : percent ? fill(text.busy, { percent }) : text.waiting}<BookProgress at={percent} total={100} /></span>
          {state === "lost" && <button type="button" onClick={start}><Icon name="turn" />{text.again}</button>}
          <button type="button" className="secondary" onClick={() => stopKeeping(item.id)}>{text.cancel}</button></div>
      ) : problem && problem !== "damaged" ? (
        <div className="link-row"><span className="feature-icon" data-tone="staff"><Icon name="info" /></span>
          <span className="row-text" role="alert">{wrong}</span>
          <button type="button" onClick={start}><Icon name="turn" />{text.again}</button></div>
      ) : (
        <>
          {problem && <p role="alert">{wrong}</p>}
          <button type="button" className="link-row" onClick={start}><span className="feature-icon" data-tone="library"><Icon name="download" /></span>
            <span className="row-text">{text.download}<small>{fill(text.downloadHint, { size })}</small></span></button>
        </>
      )}
    </li>
  );
}

// The round button on a cover. A tap starts the download. Afterwards it shows how far it is, and opens the rest of the choices.
export function DownloadButton({ item, locale, onMore }: { item: Item; locale: Locale; onMore?: () => void }) {
  const text = offlineMessages[locale];
  const { state, percent } = useDownload(item);
  if (!canDownload(item) || (!onMore && state === "none")) return null;
  const words = { none: text.download, busy: fill(text.busy, { percent }), lost: text.again, problem: text.again, done: text.done, old: text.update }[state];
  const face = (
    <span className="download-face" data-state={state}>
      {state === "busy" ? <><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.500" /><circle cx="18" cy="18" r="15.500" pathLength="100" strokeDasharray={`${Math.max(4, percent)} 100`} /></svg><small>{percent}</small></>
        : <Icon name={state === "done" ? "check" : state === "none" ? "download" : state === "old" ? "turn" : state === "lost" ? "offline" : "info"} />}
    </span>
  );
  // On Home the shelf only shows what is on the phone.
  if (!onMore) return <span className="download-mark" role="img" aria-label={words}>{face}</span>;
  return (
    <button type="button" className="download-mark" aria-label={state === "none" ? fill(text.downloadOne, { title: item.title }) : fill(text.state, { title: item.title, state: words })}
      onClick={() => state === "none" ? void keepBook(item) : onMore()}>{face}</button>
  );
}
