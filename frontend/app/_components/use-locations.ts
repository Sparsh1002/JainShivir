"use client";

import { useEffect, useState } from "react";
import { sessionFetch } from "../api-url";

export type State = { code: string; name: string; nameHi: string };

// Use "" for the states, and "?state=MH" for the cities of one state.
export function useLocations<T>(query: string, key: "states" | "cities") {
  const [result, setResult] = useState<{ query: string; data: T | "error" | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (key === "cities" && !query) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await sessionFetch(`/auth/registration/locations${query}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Location lookup failed");
        const data = (await response.json())[key] as T;
        if (!controller.signal.aborted) setResult({ query, data });
      } catch {
        if (!controller.signal.aborted) setResult({ query, data: "error" });
      }
    })();
    return () => controller.abort();
  }, [query, key, attempt]);
  return {
    data: result?.query === query ? result.data : null,
    retry: () => { setResult(null); setAttempt((value) => value + 1); },
  };
}
