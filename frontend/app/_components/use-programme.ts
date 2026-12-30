"use client";

import { useEffect, useState } from "react";
import { shivirClock, type ProgrammeOverview } from "./programme";
import { useFresh } from "./resource";

// Loaded once for Home and the Shivir page. The clock moves on by itself between two loads.
export function useProgramme(accountId: string) {
  const resource = useFresh<ProgrammeOverview>("/programme", accountId);
  const now = resource.data?.now;
  const [shown, setShown] = useState({ now: "", date: "", time: "" });
  useEffect(() => {
    if (!now) return;
    const start = performance.now();
    const timer = window.setInterval(() => {
      const clock = shivirClock(Date.parse(now) + performance.now() - start);
      setShown((before) => before.now === now && before.time === clock.time ? before : { now, ...clock });
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [now]);
  return { ...resource, clock: !now ? null : shown.now === now ? shown : shivirClock(Date.parse(now)) };
}

export type ProgrammeFeed = ReturnType<typeof useProgramme>;
