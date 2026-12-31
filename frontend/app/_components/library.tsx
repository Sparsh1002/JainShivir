"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { ExtraMessages } from "../_i18n/extra-messages";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { connectionMessages } from "../_i18n/connection-messages";
import { offlineMessages } from "../_i18n/offline-messages";
import { viewerMessages, type ViewerMessages } from "../_i18n/viewer-messages";
import { apiUrl, sessionFetch } from "../api-url";
import { stopMusic } from "./ambience";
import { BookCard, BookCover, BookProgress, categoryTones } from "./book-cover";
import { BookSheet } from "./book-sheet";
import { Downloads } from "./downloads";
import { toHinglish } from "./hinglish";
import { Icon } from "./icon";
import { useNet } from "./net";
import { refreshKept, useKept } from "./offline-books";
import { readPlace, readPlaces, savePlace } from "./places";
import type { Reader } from "./reader";
import { coverOfFile, sendCover } from "./reader-pdf";
import { fill, send, useResource } from "./resource";
import { Empty, Loading } from "./placeholders";
import { Sheet } from "./sheet";
import { useShivirFilter } from "./shivir-filter";
import { CouldNotLoad, Unsaved } from "./trouble";

type Text = LearningMessages["library"];
type Language = keyof Text["languages"];
type Category = keyof Text["categories"];
export type Item = {
  id: string; title: string; description: string; language: Language; category: Category; kind: "pdf" | "video" | "youtube"; videoId: string | null; fileSize: number | null;
  // The version of its cover picture. Null when it has none.
  cover: string | null; published: boolean; shivirName: string; canPublish: boolean; canRemove: boolean;
  // Null for an item that is for everyone. A book kept on the phone from before does not have it.
  shivirId?: string | null;
};
export type Shelf = { documents: Item[]; uploadScopes: { id: string; name: string }[] };
const kinds = ["all", "pdf", "video"] as const;
const megabyte = 1024 * 1024;
const fileUrl = (item: Item) => apiUrl(`/library/${item.id}/file`).href;
const savedKey = "shivir-saved-books";

function readSaved(accountId: string): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(savedKey) ?? "null") as { accountId?: string; ids?: string[] } | null;
    return value?.accountId === accountId && Array.isArray(value.ids) ? value.ids : [];
  } catch {
    return [];
  }
}

// A video brings its own sound.
function open(item: Item, show: (item: Item) => void) {
  if (item.kind !== "pdf") stopMusic();
  show(item);
}

// Started books and videos, the one opened last first.
const started = (items: Item[], accountId: string) => Object.entries(readPlaces(accountId)).flatMap(([id, place]) => {
  const item = items.find((other) => other.id === id);
  return item ? [{ item, place }] : [];
});
// The downloads also hear about new titles and covers.
function useShelf(active: boolean, accountId: string) {
  const shelf = useResource<Shelf>("/library", active, accountId);
  const { data } = shelf;
  useEffect(() => { if (data) void refreshKept(data.documents).catch(() => undefined); }, [data]);
  return shelf;
}
const downloadsPlace = "#library/downloads";

// Home shows this shelf, so the reader is a download of its own. It comes while the phone is idle, or when a book opens.
let readerHere: typeof Reader | null = null;
export const loadReader = async () => readerHere ??= (await import("./reader")).Reader;

function Book(props: Parameters<typeof Reader>[0]) {
  const [Shown, setShown] = useState(() => readerHere);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    void loadReader().then((reader) => { if (current) setShown(() => reader); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, []);
  if (Shown) return <Shown {...props} />;
  return failed ? <Sheet title={props.item.title} close={props.close} onClose={props.onClose}><CouldNotLoad /></Sheet> : null;
}

// Books and videos both open inside the app, and start again where the person stopped.
export function OpenedItem({ item, locale, text, viewer, accountId, close, onClose }: { item: Item; locale: Locale; text: Text; viewer: ViewerMessages; accountId: string; close: string; onClose: () => void }) {
  return item.kind === "pdf" ? <Book item={item} locale={locale} accountId={accountId} text={viewer} close={close} onClose={onClose} />
    : <Player item={item} text={text} viewer={viewer} accountId={accountId} close={close} onClose={onClose} />;
}

function Player({ item, text, viewer, accountId, close, onClose }: { item: Item; text: Text; viewer: ViewerMessages; accountId: string; close: string; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const net = useNet();
  // A video that is playing goes on with what it has. A new one cannot start.
  const lost = failed || (net !== "online" && !ready);
  function begin(video: HTMLVideoElement) {
    const place = readPlace(accountId, item.id);
    if (place && place.at < video.duration - 5) video.currentTime = place.at;
  }
  // Saved every few seconds, and forgotten once the end is reached.
  function remember(video: HTMLVideoElement) {
    const at = Math.floor(video.currentTime);
    if (at < 5 || at % 4) return;
    savePlace(accountId, item.id, at < video.duration - 10 ? { at, total: Math.floor(video.duration) } : null);
  }
  return (
    <Sheet title={item.title} close={close} full onClose={onClose}>
      {lost ? <CouldNotLoad trouble={net === "online" ? "broken" : net} onRetry={() => { setFailed(false); setReady(false); }}>{text.videoFailed}</CouldNotLoad> : <div className="player" aria-busy={!ready}>
        {item.kind === "youtube"
          ? <iframe src={`https://www.youtube-nocookie.com/embed/${item.videoId}?rel=0`} title={item.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" {...({ credentialless: "" } as object)} onLoad={() => setReady(true)} />
          : <video src={fileUrl(item)} controls autoPlay playsInline controlsList="nodownload" crossOrigin="use-credentials"
              onLoadedMetadata={(event) => begin(event.currentTarget)} onLoadedData={() => setReady(true)} onSuspend={() => setReady(true)}
              onTimeUpdate={(event) => remember(event.currentTarget)} onError={() => { setReady(true); setFailed(true); }} />}
        {!ready && <i className="bone player-wait" aria-hidden="true" />}
      </div>}
      {item.description && <p>{item.description}</p>}
      <p className="role-hint">{item.shivirName}{item.kind === "youtube" && `. ${text.youtubeNote} ${viewer.youtubeHelp}`}</p>
      {item.kind === "youtube" && <a className="auth-link" href={`https://www.youtube.com/watch?v=${item.videoId}`} target="_blank" rel="noreferrer"><Icon name="video" />{viewer.onYouTube}</a>}
    </Sheet>
  );
}

// The newest items on Home, so nobody has to look for them. A book that was started comes first.
export function LibraryShelf({ copy, locale, accountId, active, onAll }: { copy: LearningMessages; locale: Locale; accountId: string; active: boolean; onAll: () => void }) {
  const { data, failed } = useShelf(active, accountId);
  const { books } = useKept();
  // Without internet the shelf still has the downloads.
  const documents = data?.documents ?? (failed ? Object.values(books).map(({ item }) => item) : []);
  const [watching, setWatching] = useState<Item | null>(null);
  const published = documents.filter((item) => item.published);
  const items = [...new Set([...started(published, accountId).slice(0, 2).map(({ item }) => item), ...published])].slice(0, 6);
  const text = copy.library;
  const viewer = viewerMessages[locale];
  if (!data && !failed) return <Loading shape="shelf" rows={4} />;
  if (!items.length) return null;
  return (
    <section className="shelf" aria-labelledby="shelf-heading">
      <header><h2 id="shelf-heading">{text.shelf}</h2><button type="button" className="auth-link" onClick={onAll}>{text.seeAll}<Icon name="arrow" /></button></header>
      <ul tabIndex={0} aria-labelledby="shelf-heading">
        {items.map((item) => (
          <BookCard key={item.id} item={item} locale={locale} accountId={accountId} note={text.categories[item.category]} onOpen={(opened) => open(opened, setWatching)} />
        ))}
      </ul>
      {watching && <OpenedItem item={watching} locale={locale} text={text} viewer={viewer} accountId={accountId} close={copy.back} onClose={() => setWatching(null)} />}
    </section>
  );
}

export function Library({ copy, extra, locale, accountId, active }: { copy: LearningMessages; locale: Locale; extra: ExtraMessages["library"]; accountId: string; active: boolean }) {
  const { data, failed, trouble, reload } = useShelf(active, accountId);
  const documents = data?.documents ?? [];
  const { books } = useKept();
  const count = Object.keys(books).length;
  // Null until the person or the connection chooses.
  const [part, setPart] = useState<"library" | "downloads" | null>(() => window.location.hash === downloadsPlace ? "downloads" : null);
  if (!part && failed && !data && count) setPart("downloads");
  const page = part ?? "library";
  useEffect(() => {
    const arrive = () => {
      if (window.location.hash === downloadsPlace) setPart("downloads");
      else if (window.location.hash === "#library") setPart("library");
    };
    window.addEventListener("hashchange", arrive);
    return () => window.removeEventListener("hashchange", arrive);
  }, []);
  function turnTo(next: "library" | "downloads") {
    setPart(next);
    window.history.replaceState(window.history.state, "", next === "downloads" ? downloadsPlace : "#library");
  }
  const [working, setWorking] = useState(false);
  const lost = useRef(false);
  const [feedback, setFeedback] = useState<"uploaded" | "invalidFile" | "invalidLink" | "unavailable" | null>(null);
  const [source, setSource] = useState<"file" | "youtube">("file");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<typeof kinds[number]>("all");
  const [filter, setFilter] = useState<Category | "all" | "saved">("all");
  const [saved, setSaved] = useState(() => readSaved(accountId));
  const [watching, setWatching] = useState<Item | null>(null);
  const [managed, setManaged] = useState<string | null>(null);
  const text = copy.library;
  const viewer = viewerMessages[locale];
  const words = search.trim().toLowerCase().split(/\s+/);
  const byShivir = useShivirFilter(documents, copy);
  const shown = documents.filter((item) => byShivir.matches(item) && (kind === "all" || (kind === "pdf") === (item.kind === "pdf"))
    && (filter === "all" || (filter === "saved" ? saved.includes(item.id) : item.category === filter))
    && words.every((word) => `${item.title} ${toHinglish(item.title)} ${item.description} ${item.shivirName}`.toLowerCase().includes(word)));
  const filters = ["all", "saved", ...(Object.keys(categoryTones) as Category[]).filter((category) => documents.some((item) => item.category === category))] as const;

  function keep(id: string) {
    const ids = saved.includes(id) ? saved.filter((other) => other !== id) : [...saved, id];
    setSaved(ids);
    try {
      localStorage.setItem(savedKey, JSON.stringify({ accountId, ids }));
    } catch {
      // Saved items still work on this page when storage is disabled.
    }
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const file = fields.get("file");
    fields.delete("file");
    const details = Object.fromEntries([...fields].map(([key, value]) => [key, String(value)]));
    const pdf = file instanceof File && file.type === "application/pdf";
    if (source === "file" && (!(file instanceof File) || !file.size || file.size > (pdf ? 15 : 60) * megabyte || !["application/pdf", "video/mp4", "video/webm"].includes(file.type))) {
      setFeedback("invalidFile");
      return;
    }
    setWorking(true);
    setFeedback(null);
    try {
      // A phone on a slow connection can need several minutes for a video.
      if (lost.current) {
        const { data: now } = await send<Shelf>("/library", undefined, "GET");
        if (!now) throw new Error("Not known");
        lost.current = false;
        if (now.documents.some((item) => item.title === details.title.trim() && (source === "youtube" ? item.kind === "youtube" : item.fileSize === (file as File).size))) {
          setFeedback("uploaded");
          form.reset();
          return reload();
        }
      }
      const [response, cover] = await Promise.all([source === "youtube"
        ? await sessionFetch("/library/youtube", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(details) })
        : await sessionFetch(`/library?${new URLSearchParams(details)}`, { method: "POST", headers: { "Content-Type": (file as File).type }, body: file as File }, 900_000), pdf && source === "file" ? coverOfFile(file) : null]);
      if (response.ok && cover) await sendCover((await response.json() as { id: string }).id, cover);
      setFeedback(response.ok ? "uploaded" : [400, 413].includes(response.status) ? source === "youtube" ? "invalidLink" : "invalidFile" : "unavailable");
      if (response.ok) {
        form.reset();
        reload();
      }
    } catch {
      // It may have arrived although no answer came back. The next try looks first.
      lost.current = true;
      setFeedback("unavailable");
    } finally {
      setWorking(false);
    }
  }

  async function act(path: string, body?: object) {
    setWorking(true);
    setFeedback(null);
    const { ok } = await send(path, body);
    if (!ok) {
      // The message is on the page, behind the sheet.
      setFeedback("unavailable");
      setManaged(null);
    }
    setWorking(false);
    reload();
  }

  const message = feedback && <p role={feedback === "uploaded" ? "status" : "alert"} className={feedback === "uploaded" ? "success-message" : undefined}>
    {feedback === "unavailable" ? <Unsaved>{copy.unavailable}</Unsaved> : text[feedback]}</p>;

  const managing = documents.find(({ id }) => id === managed);
  const plain = kind === "all" && filter === "all" && !byShivir.filtered && !search.trim();
  const reading = plain ? started(documents, accountId).slice(0, 3) : [];
  const offline = offlineMessages[locale];

  return (
    <section className="staff-registration section-plain" aria-labelledby="library-heading">
      <h2 className="sr-only" id="library-heading">{text.heading}</h2>
      <div className="segmented home-tabs library-tabs" role="group" aria-label={offline.tabs.label}>
        {(["library", "downloads"] as const).map((value) => (
          <button type="button" key={value} aria-pressed={page === value} onClick={() => turnTo(value)}><Icon name={value === "library" ? "book" : "download"} />{offline.tabs[value]}{value === "downloads" && count > 0 && <span className="tab-count">{count}</span>}</button>
        ))}
      </div>
      {page === "downloads" ? <>
        {failed && !data && count > 0 && <p className="downloads-away" role="status"><Icon name="offline" />{offline.storage.away}</p>}
        <Downloads locale={locale} accountId={accountId} documents={documents} onOpen={(item) => open(item, setWatching)} onBrowse={() => turnTo("library")} />
      </> : <>
      {!data && !failed && <Loading label={copy.loading} shape={Object.keys(readPlaces(accountId)).length ? "libraryStarted" : "library"} rows={6} />}
      {failed && !data && <CouldNotLoad trouble={trouble} onRetry={reload} action={count > 0 && <button type="button" onClick={() => turnTo("downloads")}><Icon name="download" />{connectionMessages[locale].toDownloads}</button>}>{copy.failed}</CouldNotLoad>}
      {data?.documents.length === 0 && <Empty>{text.none}</Empty>}
      {reading.length > 0 && (
        <section className="reading-now" aria-labelledby="reading-heading">
          <h3 id="reading-heading">{offline.continue}</h3>
          <ul>
            {reading.map(({ item, place }) => (
              <li key={item.id}><button type="button" className="reading-card" onClick={() => open(item, setWatching)}><BookCover item={item} small />
                <span><strong>{item.title}</strong><BookProgress {...place} /><small>{item.kind === "pdf" ? fill(offline.of, { page: place.at, total: place.total }) : viewer.resumeVideo}</small></span></button></li>
            ))}
          </ul>
        </section>
      )}
      {documents.length > 0 && (
        <div className="finder">
          <div className="segmented" role="group" aria-label={text.category}>
            {kinds.map((value) => <button type="button" key={value} aria-pressed={kind === value} onClick={() => setKind(value)}>{text.kinds[value]}</button>)}
          </div>
          <div className="search-field"><Icon name="search" />
            <input type="search" enterKeyHint="search" aria-label={extra.search} placeholder={extra.search} value={search} onChange={(event) => setSearch(event.target.value)} /></div>
          {byShivir.control}
          <div className="choice-chips">
            {filters.map((value) => (
              <label key={value}><input type="radio" name="library-filter" checked={filter === value} onChange={() => setFilter(value)} />
                <span>{value === "all" || value === "saved" ? extra[value] : text.categories[value]}</span></label>
            ))}
          </div>
          <p className="sr-only" role="status">{fill(extra.results, { count: shown.length })}</p>
        </div>
      )}
      {documents.length > 0 && shown.length === 0 && <Empty>{extra.noMatch}</Empty>}
      {shown.length > 0 && (
        <ul className="book-shelf" aria-label={offline.shelf}>
          {shown.map((item) => <BookCard key={item.id} item={item} locale={locale} accountId={accountId} note={item.published ? text.categories[item.category] : text.draft}
            onOpen={(opened) => open(opened, setWatching)} onMore={({ id }) => setManaged(id)} />)}
        </ul>
      )}
      {data && data.uploadScopes.length > 0 ? (
        <details className="account-disclosure">
          <summary>{text.upload}</summary>
          <form className="staff-form" onSubmit={(event) => void upload(event)}>
            <p>{text.uploadIntro}</p>
            <fieldset className="choice-chips"><legend>{text.source}</legend>
              {(["file", "youtube"] as const).map((value) => (
                <label key={value}><input type="radio" name="library-source" checked={source === value} onChange={() => { setSource(value); setFeedback(null); }} /><span>{text.sources[value]}</span></label>
              ))}
            </fieldset>
            {source === "file"
              ? <div className="form-field"><label htmlFor="library-file">{text.file}</label><input id="library-file" name="file" type="file" accept="application/pdf,video/mp4,video/webm" required /></div>
              : <div className="form-field"><label htmlFor="library-link">{text.link}</label><input id="library-link" name="link" type="url" inputMode="url" enterKeyHint="next" autoCapitalize="none" autoComplete="off" maxLength={200} placeholder="https://youtu.be/..." dir="ltr" required aria-describedby="library-link-hint" /><small id="library-link-hint">{text.linkHint}</small></div>}
            <div className="field-row">
              <div className="form-field"><label htmlFor="library-title">{text.title}</label><input id="library-title" name="title" enterKeyHint="next" autoComplete="off" maxLength={160} required /></div>
              <div className="form-field"><label htmlFor="library-shivir">{copy.studio.shivir}</label>
                <select id="library-shivir" name="shivirId">{data.uploadScopes.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></div>
            </div>
            <div className="form-field"><label htmlFor="library-description">{text.description}</label><textarea id="library-description" name="description" rows={2} maxLength={600} /></div>
            <div className="field-row">
              <div className="form-field"><label htmlFor="library-language">{text.language}</label>
                <select id="library-language" name="language" defaultValue="hi">{Object.entries(text.languages).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
              <div className="form-field"><label htmlFor="library-category">{text.category}</label>
                <select id="library-category" name="category">{Object.entries(text.categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
            </div>
            <button type="submit" aria-busy={working} disabled={working}>{working ? text.uploading : text.send}</button>
          </form>
          {message}
        </details>
      ) : message}
      </>}
      {managing && <BookSheet item={managing} copy={copy} extra={extra} locale={locale} accountId={accountId} saved={saved.includes(managing.id)} working={working}
        onSave={() => keep(managing.id)} onOpen={() => { setManaged(null); open(managing, setWatching); }} onClose={() => setManaged(null)}
        onPublish={(published) => void act(`/library/${managing.id}/publish`, { published })}
        onRemove={() => { if (window.confirm(`${text.removeConfirm}\n${managing.title}`)) void act(`/library/${managing.id}/remove`); }} />}
      {watching && <OpenedItem item={watching} locale={locale} text={text} viewer={viewer} accountId={accountId} close={copy.back} onClose={() => setWatching(null)} />}
    </section>
  );
}
