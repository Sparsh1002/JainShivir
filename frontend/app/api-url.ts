export function resolveApiUrl(path: string, pageOrigin: string, configured?: string) {
  const { protocol, hostname } = new URL(pageOrigin);
  if (configured === "/api") return new URL(`/api${path}`, pageOrigin);
  return new URL(path, configured || `${protocol}//${hostname}:4000`);
}

export function apiUrl(path: string) {
  return resolveApiUrl(path, window.location.origin, process.env.NEXT_PUBLIC_API_ORIGIN);
}

export function sessionFetch(path: string, init?: RequestInit, timeoutMs = 5_000) {
  const timeout = AbortSignal.timeout(timeoutMs);
  return fetch(apiUrl(path), {
    ...init,
    credentials: "include",
    cache: "no-store",
    signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  });
}
