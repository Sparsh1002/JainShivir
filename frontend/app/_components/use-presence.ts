"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

function watch(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

const retryEvery = 6_000;
// A quiet look now and then, so "Online" stays true while nobody is asking anything.
const lookEvery = 60_000;

// Whether the server can be reached: the browser's own signal, the last load of the chat's data, and any question that did not get through.
// While it cannot, the data is asked for again until it arrives, so "Online" returns by itself.
export function useConnection<T extends object>(active: boolean, data: T | null, failed: boolean, reload: () => void) {
  const online = useSyncExternalStore(watch, () => navigator.onLine, () => true);
  // Remembers which data was on the page when a question got lost. Anything newer proves the server is back.
  const [lostWith, setLostWith] = useState<{ data: T | null } | null>(null);
  const lost = failed || (lostWith !== null && lostWith.data === data);
  const load = useRef(reload);
  const newest = useRef(data);
  useEffect(() => { load.current = reload; newest.current = data; });

  useEffect(() => {
    if (!active || !online) return;
    const again = () => { if (document.visibilityState === "visible") load.current(); };
    // Right after the internet returns there is no reason to wait.
    const first = lost ? window.setTimeout(again, 300) : undefined;
    const timer = window.setInterval(again, lost ? retryEvery : lookEvery);
    document.addEventListener("visibilitychange", again);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
    };
  }, [active, online, lost]);

  return { online, lost, connected: online && !lost, reportLost: () => setLostWith({ data: newest.current }) };
}
