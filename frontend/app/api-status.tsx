"use client";

import { useState } from "react";
import type { ApiMessages } from "./_i18n/messages";
import { apiUrl } from "./api-url";

type Status = "idle" | "checking" | "connected" | "unavailable";

export function ApiStatus({ messages }: { messages: ApiMessages }) {
  const [status, setStatus] = useState<Status>("idle");

  async function checkConnection() {
    setStatus("checking");

    try {
      const response = await fetch(apiUrl("/health"), {
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      });

      if (!response.ok) {
        setStatus("unavailable");
        return;
      }

      const result = await response.json();
      setStatus(result?.status === "ok" ? "connected" : "unavailable");
    } catch {
      setStatus("unavailable");
    }
  }

  return (
    <section className="connection" aria-labelledby="connection-heading">
      <div>
        <h2 id="connection-heading">{messages.heading}</h2>
        <p role="status">{messages[status]}</p>
      </div>
      <button type="button" onClick={checkConnection} disabled={status === "checking"}>
        {messages.button}
      </button>
    </section>
  );
}
