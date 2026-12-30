"use client";

import { useState, type FormEvent } from "react";
import type { Locale } from "../_i18n/messages";
import { rosterExportMessages } from "../_i18n/roster-export-messages";
import { sessionFetch } from "../api-url";
import { isEventDate, shivirToday } from "./attendance-state";
import { DateField } from "./date-field";
import { Icon } from "./icon";
import { dayAfter } from "./programme";
import { CouldNotLoad } from "./trouble";
import type { ShivirAccess } from "./workspace-access";

type Problem = "range" | "none" | "access" | "often" | "failed";
const mostDays = 31;
const problems: Record<number, Problem> = { 400: "range", 404: "access", 409: "none", 429: "often" };

function validRange(from: string, to: string) {
  return isEventDate(from) && isEventDate(to) && from <= to && to <= dayAfter(from, mostDays - 1);
}

// The Shivir's own days so far. Without dates, or for a long one, the last days up to today.
function usualRange({ startsOn, endsOn }: Pick<ShivirAccess, "startsOn" | "endsOn">, today: string) {
  const to = endsOn && endsOn < today ? endsOn : today;
  const from = startsOn && startsOn <= to ? startsOn : dayAfter(to, -6);
  return { from: validRange(from, to) ? from : dayAfter(to, 1 - mostDays), to };
}

export function RosterExport({ shivir, locale }: { shivir: ShivirAccess; locale: Locale }) {
  const text = rosterExportMessages[locale];
  const [range, setRange] = useState(() => usualRange(shivir, shivirToday()));
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState<Problem | "saved" | null>(null);

  // Fetched rather than linked, so a problem is explained here, and the name is right even when the API has its own address.
  async function download(event: FormEvent) {
    event.preventDefault();
    if (working) return;
    if (!validRange(range.from, range.to)) return setResult("range");
    setWorking(true);
    setResult(null);
    try {
      const response = await sessionFetch(`/shivirs/${shivir.id}/roster-export?${new URLSearchParams({ ...range, locale })}`, undefined, 30_000);
      if (response.ok) {
        const url = URL.createObjectURL(await response.blob());
        const name = `${shivir.name}, ${text.file}, ${range.from} - ${range.to}`.replace(/[\\/:*?"<>|]/g, " ").trim();
        Object.assign(document.createElement("a"), { href: url, download: `${name}.csv` }).click();
        window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
        setResult("saved");
      } else setResult(problems[response.status] ?? "failed");
    } catch {
      setResult("failed");
    }
    setWorking(false);
  }
  const change = (part: Partial<typeof range>) => { setRange({ ...range, ...part }); setResult(null); };

  return (
    <details className="account-disclosure roster-export">
      <summary><Icon name="download" />{text.open}</summary>
      <form onSubmit={(event) => void download(event)}>
        <div className="programme-times">
          <DateField id="export-from" label={text.from} locale={locale} required value={range.from} onChange={(from) => change({ from })} />
          <DateField id="export-to" label={text.to} locale={locale} required quick={[0, -1]} value={range.to} onChange={(to) => change({ to })} />
        </div>
        <button type="submit" aria-busy={working} disabled={working}><Icon name="download" />{text.download}</button>
        {result === "failed" ? <CouldNotLoad small>{text.problems.failed}</CouldNotLoad> : result && <p role={result === "saved" ? "status" : "alert"} className={result === "saved" ? "success-message" : undefined}>{result === "saved" ? text.saved : text.problems[result]}</p>}
        <p className="role-hint">{text.hint}</p>
      </form>
    </details>
  );
}
