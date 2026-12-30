export function resolveApiUrl(path: string, pageOrigin: string, configured?: string) {
  const { protocol, hostname } = new URL(pageOrigin);
  if (configured === "/api") return new URL(`/api${path}`, pageOrigin);
  return new URL(path, configured || `${protocol}//${hostname}:4000`);
}

export function apiUrl(path: string) {
  return resolveApiUrl(path, window.location.origin, process.env.NEXT_PUBLIC_API_ORIGIN);
}

export const sessionEndedEvent = "shivir-session-ended";

// Hears how every request ended: the answer's status, or the error when none came. "write" is a request that changes something.
type Watcher = (write: boolean, ending: unknown) => void;
let watcher: Watcher | null = null;
export const watchRequests = (next: Watcher) => { watcher = next; };

// Hears every answer. track.ts records the broken ones.
type Listener = (method: string, path: string, response: Response) => void;
let listener: Listener | null = null;
export const watchAnswers = (next: Listener) => { listener = next; };

// After a login ended, its requests wait until the same person has signed in again and are then sent once more, so nothing is lost.
// Requests of someone who did not come back are never sent.
let logins = 0;
let people = 0;
const waiting = new Set<(same: boolean) => void>();
export function loginReturned(same: boolean) {
  logins++;
  if (!same) people++;
  const all = [...waiting];
  waiting.clear();
  for (const go of all) go(same);
}
const someoneElse = () => new DOMException("Another account signed in", "AbortError");
const untilReturn = (signal?: AbortSignal | null) => new Promise<void>((resolve, reject) => {
  if (signal?.aborted) return reject(signal.reason);
  const go = (same: boolean) => same ? resolve() : reject(someoneElse());
  waiting.add(go);
  signal?.addEventListener("abort", () => {
    waiting.delete(go);
    reject(signal.reason);
  }, { once: true });
});

export async function sessionFetch(path: string, init?: RequestInit, timeoutMs = 10_000): Promise<Response> {
  const [login, person] = [logins, people];
  const timeout = AbortSignal.timeout(timeoutMs);
  const write = Boolean(init?.method && init.method !== "GET");
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      ...init,
      credentials: "include",
      cache: "no-store",
      signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
    });
  } catch (error) {
    // Stopped by the page itself, so it says nothing about the connection.
    if (!init?.signal?.aborted) watcher?.(write, error);
    throw error;
  }
  watcher?.(write, response.status);
  listener?.(init?.method ?? "GET", path, response);
  // Under /auth, 401 can also mean a wrong code.
  if (response.status !== 401 || path.startsWith("/auth/")) return response;
  if (login === logins) {
    // The app prevents this event when it asks the person to sign in again.
    const ended = new Event(sessionEndedEvent, { cancelable: true });
    window.dispatchEvent(ended);
    if (!ended.defaultPrevented) return response;
    await untilReturn(init?.signal);
  }
  if (person !== people) throw someoneElse();
  return sessionFetch(path, init, timeoutMs);
}
