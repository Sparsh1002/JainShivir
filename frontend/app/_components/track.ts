import { apiUrl, watchAnswers } from "../api-url";

// Tells the server which parts of the app are used and what broke, for the owner's records. Never what anybody typed, said, or read.
// backend/src/logs/events.ts holds the same list, and refuses everything else. Nothing here may slow the app down or show a problem.
type Look = "system" | "light" | "dark";
type Net = "online" | "offline";
export const usageEvents = {
  app_opened: ["as", "net", "browser"], app_installed: [], page_opened: ["page"], quiz_started: [], quiz_finished: [], live_joined: [], practice_finished: [],
  book_opened: ["net"], book_downloaded: [], samayik_started: [], samayik_finished: [], sadhana_marked: [], sadhana_finished: [], tap_noted: [], jaap_mala: [],
  question_asked: [], search_used: ["page"], language_changed: ["language"], look_changed: ["look"], settings_changed: [],
} as const;
type UsageEvent = keyof typeof usageEvents;
type Kind = "error" | "render" | "answer";
type Fault = { kind: Kind; page: string; name: string; message: string; stack: string; requestId: string | null };
type At<T> = T & { at: number };
type Batch = { id: string; by: string | null; version: string; browser: string; events: At<{ event: UsageEvent; props: Record<string, string> }>[]; errors: At<Fault>[] };

const prefix = "jinalya-records-";
const localeKey = "jinalya-records-language";
const openedKey = "jinalya-records-opened";
const mostEvents = 20;
const mostErrors = 5;
const mostBatches = 20;
const wait = 30_000;
// A little less than the server accepts.
const longest = 6.9 * 86_400_000;

let events: Batch["events"] = [];
let errors: Batch["errors"] = [];
let owner: string | null = null;
let page = "start";
// For feedback, which is written in the profile: the page before it, and the last request the server could not answer.
let before = "start";
let refused: { requestId: string; page: string; at: number } | null = null;
let version = "dev";
let timer: ReturnType<typeof setTimeout> | undefined;
let sending = false;
const onTheWay = new Set<string>();
let faults = 0;
const seen = new Map<string, number>();
// Used when this browser stores nothing.
const memory = new Map<string, string>();

// The key names the account, so deleting an account from this phone takes its batches along.
function keep(batch: Batch) {
  const [key, text] = [`${prefix}${batch.by ?? "nobody"}-${batch.id}`, JSON.stringify(batch)];
  try {
    localStorage.setItem(key, text);
  } catch {
    memory.set(key, text);
  }
}
function drop(key: string) {
  memory.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // It was only in memory.
  }
}
function kept() {
  const all = new Map(memory);
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(prefix)) all.set(key, localStorage.getItem(key) ?? "");
  } catch {
    // As above.
  }
  return [...all].flatMap(([key, text]) => {
    try {
      const batch = JSON.parse(text) as Batch;
      if (Array.isArray(batch.events) && Array.isArray(batch.errors)) return [{ key, batch }];
    } catch {
      // Not readable any more.
    }
    drop(key);
    return [];
  });
}

export function browserFamily(agent: string) {
  if (/SamsungBrowser/.test(agent)) return "samsung";
  if (/Edg(e|A|iOS)?\//.test(agent)) return "edge";
  if (/Firefox|FxiOS/.test(agent)) return "firefox";
  if (/Chrome|CriOS/.test(agent)) return "chrome";
  return /Safari/.test(agent) ? "safari" : "other";
}

// What waits becomes a batch with its own number, so the server counts it once even when it arrives twice.
function seal() {
  if (!events.length && !errors.length) return;
  // Missing on an address without https.
  const id = crypto.randomUUID?.();
  const batch = { id, by: owner, version, browser: browserFamily(navigator.userAgent), events, errors };
  events = [];
  errors = [];
  if (id && kept().length < mostBatches) keep(batch);
}

// True when the batch is done with. As plain text it needs no permission request first, for which a closing page has no time.
async function deliver(key: string, batch: Batch) {
  if (onTheWay.has(key)) return true;
  const now = Date.now();
  const recent = <T,>(list: At<T>[]) => list.filter(({ at }) => now - at < longest).map(({ at, ...rest }) => ({ ...rest, ago: Math.max(0, Math.round((now - at) / 1_000)) }));
  const body = { ...batch, events: recent(batch.events), errors: recent(batch.errors) };
  if (body.events.length + body.errors.length) {
    onTheWay.add(key);
    try {
      const { status } = await fetch(apiUrl("/app-records"), {
        method: "POST", body: JSON.stringify(body), credentials: "include", cache: "no-store", keepalive: true, signal: AbortSignal.timeout(10_000),
      });
      // The server is away or busy. What it refuses would be refused again, so that goes.
      if (status >= 500 || status === 429) return false;
    } catch {
      return false;
    } finally {
      onTheWay.delete(key);
    }
  }
  drop(key);
  return true;
}

// One after another, and what fails is sent with the next ones. A page that is being left has no time to wait, so there all go at once.
async function send(leaving = false) {
  clearTimeout(timer);
  timer = undefined;
  seal();
  if (!navigator.onLine) return;
  if (leaving) {
    await Promise.all(kept().map(({ key, batch }) => deliver(key, batch)));
    return;
  }
  if (sending) return;
  sending = true;
  for (const { key, batch } of kept()) if (!await deliver(key, batch)) break;
  sending = false;
}

function soon() {
  if (events.length >= mostEvents || errors.length >= mostErrors) void send();
  else timer ??= setTimeout(() => void send(), wait);
}

export function track(event: UsageEvent, props: Record<string, string> = {}) {
  if (typeof window === "undefined") return;
  events.push({ event, props, at: Date.now() });
  soon();
}

export const openedBook = (net: string) => track("book_opened", { net: net === "online" ? "online" : "offline" });

// Only these are worded by the browser. Any other message could repeat something a person typed.
const worded = /^(TypeError|ReferenceError|RangeError|SyntaxError|EvalError|URIError|ChunkLoadError|InvariantError)$/;
// A lost connection, a stopped request, and add-ons of the browser are not faults of the app.
const harmless = /ResizeObserver loop|^Script error|Failed to fetch|Load failed|NetworkError|network connection was lost/i;

function add(fault: Fault) {
  const key = `${fault.kind} ${fault.page} ${fault.name} ${fault.message}`;
  const count = (seen.get(key) ?? 0) + 1;
  seen.set(key, count);
  if (count > 3 || ++faults > 20) return;
  errors.push({ ...fault, at: Date.now() });
  soon();
}

export function reportError(kind: Exclude<Kind, "answer">, problem: unknown) {
  const { name = "", message = "", stack = "" } = (typeof problem === "object" && problem ? problem : {}) as Partial<Error>;
  if (/^(AbortError|TimeoutError|NotAllowedError)$/.test(name) || harmless.test(message) || /-extension:\/\//.test(stack)) return;
  const places = String(stack).split("\n").filter((line) => /^\s*at |@/.test(line) && /:\d+/.test(line)).slice(0, 15);
  add({ kind, page, name: String(name).slice(0, 60), message: worded.test(name) ? String(message).slice(0, 300) : "", stack: places.join("\n").slice(0, 3_000), requestId: null });
}

// Three things the server already hears about, so their pages need no line of their own.
const answered: Record<string, UsageEvent> = { "/companion/ask": "question_asked", "/companion/practice": "practice_finished", "/live/join": "live_joined" };
function onAnswer(method: string, path: string, response: Response) {
  if (response.status >= 500) {
    const requestId = response.headers.get("X-Request-Id");
    if (requestId) refused = { requestId, page, at: Date.now() };
    add({ kind: "answer", page, name: "Answer", message: "", stack: "", requestId });
  }
  else if (response.ok && method === "POST" && Object.hasOwn(answered, path)) track(answered[path]);
}

export function openedPage(next: string) {
  if (next === page) return;
  before = page;
  page = next;
  track("page_opened", { page });
}

// What is sent along with feedback. An error counts for ten minutes, because after that the message is hardly about it.
export function feedbackContext() {
  const recent = refused && Date.now() - refused.at < 10 * 60_000 ? refused : null;
  return {
    version, page: recent?.page ?? (page === "profile" && before !== "start" ? before : page), requestId: recent?.requestId ?? null,
    device: window.matchMedia("(hover: none) and (pointer: coarse)").matches ? "phone" as const : "web" as const,
  };
}

// Gives back what to do when the person leaves. Whatever still waits then no longer says whose it was.
export function trackAccount(accountId: string) {
  if (owner !== accountId) seal();
  owner = accountId;
  return () => {
    seal();
    owner = null;
    page = "start";
    before = "start";
    refused = null;
    for (const { key, batch } of kept()) if (batch.by) {
      drop(key);
      keep({ ...batch, by: null });
    }
  };
}

// Once for every page of the site.
export function startTracking() {
  const stop = new AbortController();
  const { signal } = stop;
  const path = window.location.pathname;
  const policy = (["privacy", "terms", "delete-account"] as const).find((name) => path.includes(`/${name}`));
  void globalThis.caches?.keys().then((names) => {
    const found = names.filter((name) => name.startsWith("jinalya-app-")).at(-1)?.slice(12);
    if (found && /^[a-z0-9.-]{1,20}$/.test(found)) version = found;
  }).catch(() => undefined);

  try {
    const locale = path.startsWith("/en") ? "en" : path.startsWith("/hinglish") ? "hinglish" : "hi";
    const before = localStorage.getItem(localeKey);
    localStorage.setItem(localeKey, locale);
    if (before && before !== locale) track("language_changed", { language: locale });
    // Changing the language loads the page again. That is not a new visit.
    if (!sessionStorage.getItem(openedKey)) {
      sessionStorage.setItem(openedKey, "1");
      const installed = window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && navigator.standalone === true);
      track("app_opened", { as: installed ? "installed" : "browser", net: (navigator.onLine ? "online" : "offline") satisfies Net, browser: browserFamily(navigator.userAgent) });
    }
  } catch {
    // Without storage a visit cannot be told from a reload, so neither is counted.
  }
  if (policy) openedPage(policy.replace("-", "_"));

  watchAnswers(onAnswer);
  window.addEventListener("error", ({ error }) => reportError("error", error), { signal });
  window.addEventListener("unhandledrejection", ({ reason }) => reportError("error", reason), { signal });
  window.addEventListener("appinstalled", () => track("app_installed"), { signal });
  window.addEventListener("shivir:theme", () => track("look_changed", { look: (document.documentElement.dataset.themePreference ?? "system") as Look }), { signal });
  window.addEventListener("online", () => void send(), { signal });
  // That somebody searched, once they are done. The words are not read.
  document.addEventListener("change", ({ target }) => { if (target instanceof HTMLInputElement && target.type === "search") track("search_used", { page }); }, { signal });
  // The last moment in which a phone lets a page send anything.
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") void send(true); }, { signal });
  window.addEventListener("pagehide", () => void send(true), { signal });
  if (kept().length) soon();
  return () => stop.abort();
}
