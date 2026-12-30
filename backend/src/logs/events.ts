// Everything the app may report about its use. A name is an object and what happened to it. Anything else is refused.
// frontend/app/_components/track.ts sends these. Its test compares the two lists.
export const pages = ["start", "home", "shivir", "quizzes", "library", "family", "staff", "dashboard", "guide", "help", "profile", "privacy", "terms", "delete_account"] as const;
export const browsers = ["chrome", "safari", "firefox", "edge", "samsung", "other"] as const;

export const usageEvents: Record<string, Record<string, readonly string[]>> = {
  app_opened: { as: ["installed", "browser"], net: ["online", "offline"], browser: browsers },
  app_installed: {},
  page_opened: { page: pages },
  quiz_started: {},
  quiz_finished: {},
  live_joined: {},
  practice_finished: {},
  book_opened: { net: ["online", "offline"] },
  book_downloaded: {},
  samayik_started: {},
  samayik_finished: {},
  sadhana_marked: {},
  sadhana_finished: {},
  tap_noted: {},
  jaap_mala: {},
  question_asked: {},
  search_used: { page: pages },
  language_changed: { language: ["hi", "en", "hinglish"] },
  look_changed: { look: ["system", "light", "dark"] },
  settings_changed: {},
};
const errorKinds = ["error", "render", "answer"] as const;

const longestWaitSeconds = 7 * 86_400;
const mostEvents = 50;
const mostErrors = 5;

export type UsageEvent = { event: string; props: Record<string, string>; ago: number };
type BrowserError = { kind: string; page: string; ago: number; name: string; message: string; stack: string; requestId: string | null };
export type Batch = { id: string; by: string | null; version: string; browser: string; events: UsageEvent[]; errors: BrowserError[] };

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
type Fields = Record<string, unknown>;

// Exactly these fields, no more and no fewer.
function fields(value: unknown, ...names: string[]): Fields | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const keys = Object.keys(value);
  return keys.length === names.length && keys.every((key) => names.includes(key)) ? value as Fields : null;
}
const isId = (value: unknown) => typeof value === "string" && uuid.test(value);
const isAgo = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= longestWaitSeconds;
const isShort = (value: unknown, most: number) => typeof value === "string" && value.length <= most;
const among = (list: readonly string[], value: unknown) => typeof value === "string" && list.includes(value);

function isEvent(value: unknown) {
  const input = fields(value, "event", "props", "ago");
  const allowed = typeof input?.event === "string" && Object.hasOwn(usageEvents, input.event) ? usageEvents[input.event] : null;
  const props = allowed && fields(input?.props, ...Object.keys(allowed));
  return Boolean(props && isAgo(input?.ago) && Object.entries(allowed).every(([key, values]) => among(values, props[key])));
}

function isError(value: unknown) {
  const input = fields(value, "kind", "page", "ago", "name", "message", "stack", "requestId");
  return Boolean(input && among(errorKinds, input.kind) && among(pages, input.page) && isAgo(input.ago) && isShort(input.name, 60)
    && isShort(input.message, 1_000) && isShort(input.stack, 6_000) && (input.requestId === null || isId(input.requestId)));
}

// Null when anything in it is not on the list. Nothing is stored from a batch like that.
export function readBatch(value: unknown): Batch | null {
  const input = fields(value, "id", "by", "version", "browser", "events", "errors");
  if (!input || !isId(input.id) || !(input.by === null || isId(input.by)) || typeof input.version !== "string" || !/^[a-z0-9.-]{1,20}$/.test(input.version)
    || !among(browsers, input.browser) || !Array.isArray(input.events) || !Array.isArray(input.errors)) return null;
  const { events, errors } = input;
  if (events.length > mostEvents || errors.length > mostErrors || !(events.length + errors.length)) return null;
  return events.every(isEvent) && errors.every(isError) ? input as Batch : null;
}
