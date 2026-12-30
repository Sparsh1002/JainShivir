import { useSyncExternalStore } from "react";
import { sessionFetch } from "../api-url";
import { damaged, fingerprint, mayRead, readable, type Owner } from "./offline-rules";
import type { Item } from "./library";
import { netNow, onNet } from "./net";
import { track } from "./track";

// Downloads: PDFs stored on this phone. Each copy belongs to one account. It is deleted when that account signs out or is deleted,
// when somebody else signs in, and when the server says the person may no longer open the book. Videos are never stored.
type KeptBook = { item: Item; size: number; coverUrl: string | null };
// "short": no space. "lost": the connection broke, and it goes on by itself. "blocked": this browser stores nothing, as in a private window.
// "gone": the server no longer gives it. "damaged": the stored file was not whole any more, and is deleted.
export type Problem = "short" | "failed" | "lost" | "blocked" | "gone" | "damaged";
type Kept = { owner: string | null; books: Record<string, KeptBook>; busy: Record<string, number>; problems: Record<string, Problem>; withdrawn: string[]; ready: boolean };
type Row = { account: string; id: string; item: Item; size: number; keptAt: number; cover: ArrayBuffer | null; hash?: string | null };

const ownerKey = "jinalya-books-owner";
const readerCache = "jinalya-reader-";
const day = 24 * 60 * 60 * 1000;
// A login that ended and never came back does not leave books on the phone for ever.
const lockedFor = 30 * day;
// Room for the reader's own files, beside the book.
const spare = 4 * 1024 * 1024;
// Nothing arrived for this long, so the connection counts as broken.
const silence = 20_000;

const nothing: Kept = { owner: null, books: {}, busy: {}, problems: {}, withdrawn: [], ready: false };
let state = nothing;
const listeners = new Set<() => void>();
const stops = new Map<string, AbortController>();
const wakes = new Map<string, () => void>();
function set(changes: Partial<Kept>) {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export const useKept = () => useSyncExternalStore(subscribe, () => state, () => nothing);
export const keptSize = (books: Record<string, KeptBook>) => Object.values(books).reduce((total, { size }) => total + size, 0);
export const without = <T,>(all: Record<string, T>, ids: string[]) => Object.fromEntries(Object.entries(all).filter(([id]) => !ids.includes(id)));
const setProblem = (id: string, problem: Problem | null) => set({ problems: problem ? { ...state.problems, [id]: problem } : without(state.problems, [id]) });

// --- the phone's own database: "books" describes them, "files" holds the PDFs
function openStore() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("jinalya-books", 1);
    request.onupgradeneeded = () => {
      for (const name of ["books", "files"]) request.result.createObjectStore(name, { keyPath: ["account", "id"] });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// One transaction holds the description and the file, so there is never one without the other.
async function inStore<T = undefined>(mode: IDBTransactionMode, work: (books: IDBObjectStore, files: IDBObjectStore) => IDBRequest<T> | void) {
  const store = await openStore();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const change = store.transaction(["books", "files"], mode);
      const request = work(change.objectStore("books"), change.objectStore("files"));
      change.oncomplete = () => resolve(request ? request.result : undefined);
      change.onabort = change.onerror = () => reject(change.error ?? new Error("Not stored"));
    });
  } finally {
    store.close();
  }
}

const readRows = async () => await inStore<Row[]>("readonly", (books) => books.getAll() as IDBRequest<Row[]>) ?? [];

function deleteRows(rows: { account: string; id: string }[]) {
  return inStore("readwrite", (books, files) => {
    for (const { account, id } of rows) for (const store of [books, files]) store.delete([account, id]);
  });
}

const release = (books: KeptBook[]) => books.forEach(({ coverUrl }) => { if (coverUrl) URL.revokeObjectURL(coverUrl); });
const picture = (cover: ArrayBuffer | null) => cover && URL.createObjectURL(new Blob([cover], { type: "image/jpeg" }));

// Another tab stored or deleted something.
const tabs = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("jinalya-books");
const tellTabs = () => tabs?.postMessage("changed");
if (tabs) tabs.onmessage = () => {
  const { owner } = state;
  if (!owner) return;
  if (readOwner()?.id === owner) return void show(owner).catch(() => undefined);
  // Signed out there, so nothing stays on this page either.
  stopAll();
  release(Object.values(state.books));
  set(nothing);
};

// --- whose books these are
function readOwner(): Owner | null {
  try {
    const owner = JSON.parse(localStorage.getItem(ownerKey) ?? "null") as Owner | null;
    return owner && typeof owner.id === "string" ? owner : null;
  } catch {
    return null;
  }
}
function writeOwner(owner: Owner | null) {
  try {
    if (owner) localStorage.setItem(ownerKey, JSON.stringify(owner));
    else localStorage.removeItem(ownerKey);
  } catch {
    // Without storage nothing is kept, so there is nothing to protect.
  }
}

async function show(accountId: string) {
  const rows = await readRows();
  const books = Object.fromEntries(rows.filter(({ account }) => account === accountId).sort((one, two) => two.keptAt - one.keptAt)
    .map(({ id, item, size, cover }) => [id, { item, size, coverUrl: picture(cover) }]));
  if (state.owner !== accountId) return release(Object.values(books));
  const before = Object.values(state.books);
  set({ books, ready: true });
  release(before);
}

// The server just said who is signed in. Copies of any other account are deleted before anything is shown.
// "fresh" is a login made on this phone right now. "now" is when the server said it.
export async function claimBooks(user: { id: string; displayName: string }, staff: boolean, fresh: boolean, now = Date.now()) {
  const before = readOwner();
  const same = before?.id === user.id && !before.lockedAt ? before : null;
  writeOwner({ id: user.id, name: user.displayName, staff, checkedAt: now, seenAt: now, since: !fresh && same?.since ? Math.min(same.since, now) : now });
  if (state.owner !== user.id) {
    release(Object.values(state.books));
    set({ ...nothing, owner: user.id });
  }
  try {
    const others = (await readRows()).filter(({ account }) => account !== user.id);
    if (others.length) await deleteRows(others);
    await show(user.id);
    await checkBooks();
  } catch {
    // Looked at again at the next start, or when the connection returns.
    if (state.owner === user.id) set({ ready: true });
  }
}

// The login ended by itself, and the server said so. The page shows no books until the same person signs in,
// and without internet they stay readable for the days in offline-rules.ts.
export async function lockBooks() {
  const owner = readOwner();
  if (!owner) return;
  stopAll();
  release(Object.values(state.books));
  set(nothing);
  if (!owner.lockedAt) return writeOwner({ ...owner, lockedAt: Date.now() });
  if (Date.now() - owner.lockedAt > lockedFor) await forgetBooks();
}

const stopAll = () => {
  stops.forEach((stop) => stop.abort());
  stops.clear();
};

// Sign-out and account deletion.
export async function forgetBooks() {
  stopAll();
  release(Object.values(state.books));
  set(nothing);
  writeOwner(null);
  tellTabs();
  try {
    await inStore("readwrite", (books, files) => { books.clear(); files.clear(); });
    if ("caches" in window) for (const name of await caches.keys()) if (name.startsWith(readerCache)) await caches.delete(name);
  } catch {
    // Whatever is left is deleted when the next person signs in, before anything is shown.
  }
}

// Somebody signed in on this phone before, even if their days without internet are over.
export const knowsSomebody = () => readOwner() !== null;

export type Remembered = { id: string; name: string; staff: boolean; signedIn: boolean; daysLeft: number };
// For opening the app when the server cannot be asked. Null when nobody signed in here, or too long ago.
export async function openWithoutInternet(): Promise<Remembered | null> {
  const owner = readOwner();
  if (!owner) return null;
  const { now, books, login, daysLeft } = mayRead(owner, Date.now());
  // The latest time ever seen counts, so setting the clock back does not give more days.
  writeOwner({ ...owner, seenAt: now });
  if (!books) return null;
  if (state.owner !== owner.id) set({ ...nothing, owner: owner.id });
  await show(owner.id).catch(() => { if (state.owner === owner.id) set({ ready: true }); });
  return { id: owner.id, name: owner.name ?? "", staff: owner.staff ?? false, signedIn: login, daysLeft };
}

// Asks the server which books are still allowed, and deletes the others. No answer changes nothing.
async function checkBooks() {
  const { owner } = state;
  const ids = Object.keys(state.books);
  if (!owner || !ids.length) return;
  const open = new Set<string>();
  for (let from = 0; from < ids.length; from += 100) {
    const response = await sessionFetch(`/library/open?ids=${ids.slice(from, from + 100).join(",")}`, undefined, 15_000);
    if (!response.ok) return;
    for (const id of (await response.json() as { ids: string[] }).ids) open.add(id);
  }
  const gone = ids.filter((id) => !open.has(id));
  if (state.owner !== owner) return;
  if (gone.length) {
    const titles = gone.flatMap((id) => state.books[id]?.item.title ?? []);
    await removeBooks(gone);
    set({ withdrawn: [...state.withdrawn, ...titles] });
  }
  // A new version of the app has new files, and a stored book needs them too.
  if (open.size) await prepareReader();
}
if (typeof window !== "undefined") onNet(() => { if (netNow() === "online") void checkBooks().catch(() => undefined); });
export const readWithdrawn = () => set({ withdrawn: [] });

// The shelf from the server is newer than the copy's own title, group, and cover. A file of another size is a new edition, which the person downloads again.
export const isOlder = (kept: KeptBook | undefined, item: Item) => Boolean(kept && item.fileSize && kept.item.fileSize !== item.fileSize);
export async function refreshKept(documents: Item[]) {
  const { owner } = state;
  if (!owner) return;
  let changed = false;
  for (const item of documents) {
    const kept = state.books[item.id];
    if (!kept || isOlder(kept, item) || (["title", "description", "category", "language", "shivirName", "cover"] as const).every((key) => kept.item[key] === item[key])) continue;
    const cover = kept.item.cover === item.cover ? undefined : await coverOf(item);
    if (state.owner !== owner) return;
    const next = { ...item, canPublish: false, canRemove: false, ...(cover === null && { cover: kept.item.cover }) };
    await inStore("readwrite", (books) => {
      const found = books.get([owner, item.id]) as IDBRequest<Row | undefined>;
      found.onsuccess = () => { if (found.result) books.put({ ...found.result, item: next, ...(cover && { cover }) }); };
    });
    changed = true;
  }
  if (changed && state.owner === owner) await show(owner);
}

export async function removeBooks(ids: string[]) {
  const { owner, books } = state;
  if (!owner) return;
  await deleteRows(ids.map((id) => ({ account: owner, id })));
  tellTabs();
  if (state.owner !== owner) return;
  set({ books: without(state.books, ids), problems: without(state.problems, ids) });
  release(ids.flatMap((id) => books[id] ?? []));
}

// The bytes of a stored book, or null. A copy that is not whole any more is deleted, and the page says so.
export async function readKept(accountId: string, id: string) {
  const book = state.owner === accountId ? state.books[id] : undefined;
  if (!book) return null;
  try {
    const [row, file] = await Promise.all([
      inStore<Row | undefined>("readonly", (books) => books.get([accountId, id])),
      inStore<{ data: ArrayBuffer } | undefined>("readonly", (_books, files) => files.get([accountId, id])),
    ]);
    if (file && row && !await damaged(file.data, book.item.fileSize, row.hash)) return file.data;
  } catch {
    // The phone could not read its own storage just now. The copy may be fine, so it stays.
    return null;
  }
  await removeBooks([id]).catch(() => undefined);
  setProblem(id, "damaged");
  return null;
}

// --- downloading one more
class NoRoom extends Error {}
class Gone extends Error {}

async function needRoom(size: number) {
  const { quota, usage } = await navigator.storage?.estimate?.().catch(() => undefined) ?? {};
  if (quota !== undefined && usage !== undefined && quota - usage < size * 1.1 + spare) throw new NoRoom();
}

// Rejects when nothing arrives any more, because a dead connection can stay "open" for minutes.
function within<T>(work: Promise<T>, limit: number) {
  let timer = 0;
  return Promise.race([work, new Promise<never>((_resolve, reject) => { timer = window.setTimeout(() => reject(new Error("Silent")), limit); })])
    .finally(() => window.clearTimeout(timer));
}

// Until the connection is back or the person presses Try again.
const waitFor = (id: string, signal: AbortSignal, atMost?: number) => new Promise<void>((resolve) => {
  let timer = 0;
  const stop = onNet(() => { if (netNow() === "online") done(); });
  function done() {
    window.clearTimeout(timer);
    stop();
    wakes.delete(id);
    signal.removeEventListener("abort", done);
    resolve();
  }
  wakes.set(id, done);
  signal.addEventListener("abort", done);
  if (atMost) timer = window.setTimeout(done, atMost);
});

// The whole file goes into memory first, 15 MB at most. If the connection breaks, it goes on from the last byte that arrived.
async function download({ id, fileSize }: Item, signal: AbortSignal, onPart: (share: number) => void) {
  if (!fileSize) throw new Error("No file");
  const data = new Uint8Array(fileSize);
  let at = 0;
  for (let failures = 0; at < fileSize;) {
    const started = at;
    try {
      const response = await sessionFetch(`/library/${id}/file`, { signal, ...(at > 0 && { headers: { Range: `bytes=${at}-` } }) }, 900_000);
      if ([401, 403, 404, 410].includes(response.status)) throw new Gone();
      if (!response.ok || !response.body) throw new Error("No file");
      // A server that ignores the range starts from the beginning.
      if (response.status !== 206) at = 0;
      const parts = response.body.getReader();
      try {
        for (let part = await within(parts.read(), silence); !part.done; part = await within(parts.read(), silence)) {
          // Longer than announced: the file is not the one on the shelf.
          if (at + part.value.length > fileSize) throw new Gone();
          data.set(part.value, at);
          at += part.value.length;
          if (state.problems[id]) setProblem(id, null);
          onPart(at / fileSize);
        }
      } finally {
        void parts.cancel().catch(() => undefined);
      }
      if (at === started) throw new Error("Nothing came");
    } catch (error) {
      if (signal.aborted || error instanceof Gone) throw error;
      failures = at > started ? 1 : failures + 1;
      if (failures > 4) throw error;
      setProblem(id, "lost");
      // With a working connection it was only a hiccup.
      await waitFor(id, signal, netNow() === "online" ? 1_500 * failures : undefined);
      if (signal.aborted) throw error;
    }
  }
  return data;
}

async function coverOf({ id, cover }: Item) {
  if (!cover) return null;
  try {
    const response = await sessionFetch(`/library/${id}/cover`, undefined, 20_000);
    return response.ok ? await response.arrayBuffer() : null;
  } catch {
    return null;
  }
}

// Everything a book needs besides itself: the reader, its page sounds, and the fonts and picture decoders some PDFs ask for.
async function prepareReader() {
  const [{ warmPdf }, { warmTurns }, list] = await Promise.all([import("./reader-pdf"), import("./reader-sound"), fetch("/pdf/files.json", { cache: "no-cache" })]);
  if (!list.ok) throw new Error("No list");
  const { version, files } = await list.json() as { version: string; files: string[] };
  await Promise.all([warmPdf(), warmTurns()]);
  if (!("caches" in window)) return;
  const name = `${readerCache}${version}`;
  const cache = await caches.open(name);
  const kept = new Set((await cache.keys()).map(({ url }) => new URL(url).pathname));
  const missing = files.map((file) => `/pdf/${file}`).filter((file) => !kept.has(file));
  for (let from = 0; from < missing.length; from += 20) await cache.addAll(missing.slice(from, from + 20));
  for (const other of await caches.keys()) if (other.startsWith(readerCache) && other !== name) await caches.delete(other);
}

// One download at a time, also across tabs, so a small phone never holds two books in memory.
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request("jinalya-download", { signal }, work) as Promise<T>;
  const mine = queue.then(() => { signal.throwIfAborted(); return work(); });
  queue = mine.catch(() => undefined);
  return mine;
}

// "ready" gives the bytes when the book is already open, so it is not downloaded twice.
export async function keepBook(item: Item, ready?: () => Promise<Uint8Array>) {
  const { owner } = state;
  if (!owner || item.kind !== "pdf" || !item.fileSize) return;
  if (item.id in state.busy) return wakes.get(item.id)?.();
  if (state.books[item.id] && !isOlder(state.books[item.id], item)) return;
  const stop = new AbortController();
  stops.set(item.id, stop);
  let shown = -1;
  const progress = (share: number) => {
    const percent = Math.min(99, Math.floor(share * 100));
    if (stop.signal.aborted || percent <= shown) return;
    shown = percent;
    set({ busy: { ...state.busy, [item.id]: percent } });
  };
  setProblem(item.id, null);
  progress(0);
  const mine = () => !stop.signal.aborted && state.owner === owner;
  try {
    // A private window or blocked storage says no here, before anything is downloaded.
    const stored = async () => (await inStore<Row | undefined>("readonly", (books) => books.get([owner, item.id])))?.item.fileSize === item.fileSize;
    try {
      await stored();
    } catch {
      setProblem(item.id, "blocked");
      return;
    }
    await inTurn(stop.signal, async () => {
      // Another tab may have finished it while this one waited.
      if (await stored()) return show(owner);
      await needRoom(item.fileSize as number);
      // Asks the browser not to clear this app's storage by itself. It may say no, and the copy still works.
      void navigator.storage?.persist?.().catch(() => undefined);
      const data = ready ? await ready() : await download(item, stop.signal, progress);
      const [cover] = await Promise.all([coverOf(item), prepareReader()]);
      if (data.byteLength !== item.fileSize || !readable(data)) throw new Gone();
      const hash = await fingerprint(data);
      if (!mine()) return;
      const size = data.byteLength + (cover?.byteLength ?? 0);
      // Rights are asked again when there is internet, so the copy carries none.
      const row: Row = { account: owner, id: item.id, item: { ...item, canPublish: false, canRemove: false }, size, keptAt: Date.now(), cover, hash };
      await inStore("readwrite", (books, files) => {
        books.put(row);
        files.put({ account: owner, id: item.id, data: data.buffer.byteLength === data.byteLength ? data.buffer : data.slice().buffer });
      });
      // Stopped or signed out in the last moment.
      if (!mine()) return void await deleteRows([{ account: owner, id: item.id }]);
      tellTabs();
      track("book_downloaded");
      await show(owner);
    });
  } catch (error) {
    if (!mine()) return;
    const short = error instanceof NoRoom || (error instanceof DOMException && error.name === "QuotaExceededError");
    setProblem(item.id, short ? "short" : error instanceof Gone ? "gone" : "failed");
  } finally {
    if (stops.get(item.id) === stop) {
      stops.delete(item.id);
      set({ busy: without(state.busy, [item.id]) });
    }
  }
}

export function stopKeeping(id: string) {
  stops.get(id)?.abort();
  stops.delete(id);
  set({ busy: without(state.busy, [id]), problems: without(state.problems, [id]) });
}
