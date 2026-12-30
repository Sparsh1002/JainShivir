"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { apiUrl, watchRequests } from "../api-url";
import { createConnection, passing, troubleOfStatus, type Net, type Trouble } from "./connection";

const ask = async (address: string | URL) => {
  const response = await fetch(address, { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(5_000) });
  return { status: response.status };
};
const connection = createConnection({
  askServer: () => ask(apiUrl("/health")),
  // A small file the service worker never answers for.
  askSite: () => ask("/app.webmanifest"),
  joined: () => navigator.onLine,
});

// The last thing that could not be saved and the last that could not be loaded. The message on the page is drawn just after it.
type Failure = { trouble: Trouble };
const last: { read: Failure | null; write: Failure | null } = { read: null, write: null };
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const stop = connection.subscribe(listener);
  return () => {
    listeners.delete(listener);
    stop();
  };
};

// Every request of the app reports here, so nothing has to guess whether there is internet.
if (typeof window !== "undefined") {
  watchRequests((write, problem) => {
    if (typeof problem === "number") {
      connection.answered(problem);
      if (problem < 400) return;
    }
    const kind = write ? "write" : "read";
    const failure: Failure = last[kind] = { trouble: typeof problem === "number" ? troubleOfStatus(problem) : navigator.onLine ? "slow" : "offline" };
    if (typeof problem === "number") return;
    void connection.why(problem).then((trouble) => {
      if (failure.trouble === trouble) return;
      failure.trouble = trouble;
      listeners.forEach((listener) => listener());
    });
  });
}

export const whyFailed = (problem: unknown) => connection.why(problem);
export const lastFailure = (kind: "read" | "write") => last[kind];
export const checkNow = () => connection.check();
export const netNow = () => connection.state();
export const onNet = connection.subscribe;
export const useNet = (): Net => useSyncExternalStore(connection.subscribe, connection.state, () => "online");
export const useFailure = (failure: Failure | null) => useSyncExternalStore(subscribe, () => failure?.trouble ?? null, () => null);

// Runs each time the connection returns.
export function useBack(run: () => void, active = true) {
  const returns = useSyncExternalStore(connection.subscribe, connection.returns, () => 0);
  const seen = useRef(returns);
  const latest = useRef(run);
  useEffect(() => { latest.current = run; });
  useEffect(() => {
    if (!active || seen.current === returns) return;
    seen.current = returns;
    latest.current();
  }, [returns, active]);
}

// Once on every page: looks again while there is no connection, and whenever the phone or the person gives a reason to.
export function useWatchNet() {
  useEffect(() => {
    let timer = 0;
    let running = false;
    async function again() {
      window.clearTimeout(timer);
      if (running || document.visibilityState !== "visible") return;
      running = true;
      const wait = await connection.again();
      running = false;
      window.clearTimeout(timer);
      if (connection.state() !== "online") timer = window.setTimeout(() => void again(), wait);
    }
    const lost = () => { if (connection.state() !== "online" && !running) void again(); };
    const changed = () => void again();
    const shown = () => { if (document.visibilityState === "visible" && connection.state() !== "online") void again(); };
    const stop = connection.subscribe(lost);
    window.addEventListener("online", changed);
    window.addEventListener("offline", changed);
    document.addEventListener("visibilitychange", shown);
    if (!navigator.onLine) changed();
    return () => {
      window.clearTimeout(timer);
      stop();
      window.removeEventListener("online", changed);
      window.removeEventListener("offline", changed);
      document.removeEventListener("visibilitychange", shown);
    };
  }, []);
}

export { passing };
export type { Net, Trouble };
