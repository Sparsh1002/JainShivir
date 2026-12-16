"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "../_i18n/messages";
import type { ParentHistoryMessages } from "../_i18n/parent-history-messages";
import { sessionFetch } from "../api-url";
import { formatHistoryDate, type HistoryPage, type LinkedChild } from "./parent-history-model";

export function ParentHistory({ child, copy, locale, sessionEnded, refreshLinks }: {
  child: LinkedChild;
  copy: ParentHistoryMessages;
  locale: Locale;
  sessionEnded: string;
  refreshLinks: () => void;
}) {
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const heading = useRef<HTMLHeadingElement>(null);
  const before = cursors.at(-1) ?? null;
  const path = `/parent/shivirs/${child.shivirId}/children/${child.childId}/history`;

  function navigate(older?: string) {
    heading.current?.focus();
    setCursors((current) => older ? [...current, older] : current.slice(0, -1));
  }

  return (
    <section className="parent-history" aria-labelledby="child-history-heading">
      <h3 ref={heading} id="child-history-heading" tabIndex={-1}>{copy.heading}</h3>
      <HistoryPageView key={before ?? "latest"} url={before ? `${path}?before=${encodeURIComponent(before)}` : path}
        copy={copy} locale={locale} sessionEnded={sessionEnded} refreshLinks={refreshLinks}
        canGoNewer={cursors.length > 1} navigate={navigate} />
    </section>
  );
}

function HistoryPageView({ url, copy, locale, sessionEnded, refreshLinks, canGoNewer, navigate }: {
  url: string;
  copy: ParentHistoryMessages;
  locale: Locale;
  sessionEnded: string;
  refreshLinks: () => void;
  canGoNewer: boolean;
  navigate: (older?: string) => void;
}) {
  const [page, setPage] = useState<HistoryPage | "unavailable" | "linkUnavailable" | "sessionEnded" | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await sessionFetch(url, { signal: controller.signal });
        const data = response.ok ? (await response.json()) as HistoryPage
          : response.status === 404 ? "linkUnavailable"
            : response.status === 401 ? "sessionEnded" : "unavailable";
        if (!controller.signal.aborted) setPage(data);
      } catch {
        if (!controller.signal.aborted) setPage("unavailable");
      }
    })();
    return () => controller.abort();
  }, [url, attempt]);

  const nextBefore = typeof page === "object" ? page?.nextBefore : null;

  return (
    <>
      {page === null ? (
        <p role="status">{copy.loading}</p>
      ) : typeof page === "string" ? (
        <>
          <p role="alert">{page === "sessionEnded" ? sessionEnded : copy[page]}</p>
          {page === "linkUnavailable" && <button type="button" className="secondary" onClick={refreshLinks}>{copy.refreshLinks}</button>}
          {page === "unavailable" && <button type="button" className="secondary" onClick={() => {
            setPage(null);
            setAttempt((value) => value + 1);
          }}>{copy.retry}</button>}
        </>
      ) : page.days.length === 0 ? (
        <p className="parent-history-empty">{copy.empty}</p>
      ) : (
        <ul className="parent-history-days">
          {page.days.map(({ date, attendance, tap }) => (
            <li key={date}>
              <time dateTime={date}>{formatHistoryDate(date, locale)}</time>
              <dl>
                <div>
                  <dt>{copy.attendance}</dt>
                  <dd>{attendance ? copy[attendance] : copy.notRecorded}</dd>
                </div>
                <div>
                  <dt>{copy.tap}</dt>
                  <dd>{tap ? tap.labels[locale] : copy.notRecorded}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
      {page !== "linkUnavailable" && page !== "sessionEnded" && (canGoNewer || nextBefore) && (
        <div className="form-actions">
          {canGoNewer && <button type="button" className="secondary" onClick={() => navigate()}>{copy.newer}</button>}
          {nextBefore && (
            <button type="button" className="secondary" onClick={() => navigate(nextBefore)}>{copy.older}</button>
          )}
        </div>
      )}
    </>
  );
}
