"use client";

import { useEffect, useState } from "react";
import { sessionFetch } from "../api-url";
import { passing, useBack, whyFailed, type Trouble } from "./net";

// Loads whenever the view becomes active and keeps the last good data while refreshing.
// "owner" separates people who share a device, so one account's data is never shown to another.
export function useResource<T>(path: string, active = true, owner = "") {
  const key = `${owner} ${path}`;
  const [stored, setStored] = useState<{ key: string; data: T | null; trouble: Trouble | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    async function fail(problem: unknown) {
      const trouble = await whyFailed(problem);
      if (!controller.signal.aborted) setStored((before) => ({ key, data: before?.key === key ? before.data : null, trouble }));
    }
    void (async () => {
      try {
        const response = await sessionFetch(path, { signal: controller.signal });
        if (!response.ok) return await fail(response.status);
        const data = await response.json() as T;
        if (!controller.signal.aborted) setStored({ key, data, trouble: null });
      } catch (error) {
        if (!controller.signal.aborted) await fail(error);
      }
    })();
    return () => controller.abort();
  }, [path, key, active, attempt]);

  const current = stored?.key === key ? stored : null;
  const trouble = current?.trouble ?? null;
  const reload = () => setAttempt((value) => value + 1);
  // Whatever the lost connection kept back loads by itself when it returns.
  useBack(reload, active && passing(trouble));
  return { data: current?.data ?? null, failed: trouble !== null, trouble, reload };
}

// Loads again when another part of the page has changed the same data. The old data stays on screen meanwhile.
export function useReloadOn(revision: number, ...reloads: (() => void)[]) {
  const [seen, setSeen] = useState(revision);
  if (seen === revision) return;
  setSeen(revision);
  for (const reload of reloads) reload();
}

// For lists that change by themselves. Loads again every minute, and when the person comes back to the app.
export function useFresh<T>(path: string, accountId: string | undefined) {
  const resource = useResource<T>(path, Boolean(accountId), accountId);
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (!accountId) return;
    const refresh = () => { if (document.visibilityState === "visible") setBeat((value) => value + 1); };
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [accountId]);
  useEffect(() => {
    if (beat) resource.reload();
    // Only a new beat should reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat]);
  return resource;
}

export type Sent<T> = { ok: boolean; status: number; data: T | null };

// Status 0 means the request never got an answer.
export async function send<T = unknown>(path: string, body?: object, method = "POST", timeoutMs = 10_000): Promise<Sent<T>> {
  try {
    const response = await sessionFetch(path, {
      method,
      ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    }, timeoutMs);
    const json = response.headers.get("content-type")?.includes("json");
    return { ok: response.ok, status: response.status, data: json ? await response.json() as T : null };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

// A new entry whose answer got lost may have been saved all the same. Before it is sent again, the server is asked whether it is there,
// so nothing is ever saved twice. "arrived" gives null when that cannot be found out.
export async function createOnce<T>(lost: { current: boolean }, create: () => Promise<Sent<T>>, arrived: () => Promise<boolean | null>): Promise<Sent<T>> {
  if (lost.current) {
    const there = await arrived();
    if (there === null) return { ok: false, status: 0, data: null };
    lost.current = false;
    if (there) return { ok: true, status: 200, data: null };
  }
  const result = await create();
  lost.current = result.status === 0 || result.status >= 502;
  return result;
}

export function fill(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => key in values ? String(values[key]) : match);
}
