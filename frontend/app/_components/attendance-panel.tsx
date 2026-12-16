"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import type { AttendanceMessages } from "../_i18n/attendance-messages";
import type { Locale } from "../_i18n/messages";
import { sessionFetch } from "../api-url";
import {
  attendanceBatch, attendanceDraftLocked, attendanceReducer, confirmsAttendanceBatch, initialAttendanceState, isEventDate,
  selectedStatus, shivirToday, type AttendanceMark, type AttendancePage, type AttendanceStatus,
} from "./attendance-state";

type Copy = AttendanceMessages;
const choices = [
  { value: "present", label: "present" },
  { value: "absent", label: "absent" },
  { value: null, label: "unmarked" },
] as const;
type RosterKind = "attendance" | "tap";

export function DailyRosterPanel({ shivirId, kind, locale, copy, locked, onPendingChange }: {
  shivirId: string; kind: RosterKind; locale: Locale; copy: Copy; locked: boolean;
  onPendingChange: (pending: boolean) => void;
}) {
  const [date, setDate] = useState(shivirToday);
  const [offsets, setOffsets] = useState([0]);
  const heading = useRef<HTMLHeadingElement>(null);
  const offset = offsets[offsets.length - 1];
  const validDate = isEventDate(date);

  function navigate(next?: number) {
    heading.current?.focus();
    setOffsets((current) => next === undefined ? current.slice(0, Math.max(1, current.length - 1)) : [...current, next]);
  }

  return (
    <div className="attendance-panel">
      <div className="attendance-heading">
        <h3 ref={heading} tabIndex={-1}>{copy.roster}</h3>
        <div className="form-field attendance-date">
          <label htmlFor="attendance-date">{copy.date}</label>
          <input id="attendance-date" type="date" min="0001-01-01" max="9999-12-31"
            value={date} disabled={locked} aria-invalid={!validDate} onChange={(event) => {
              setDate(event.target.value);
              setOffsets([0]);
            }} />
        </div>
      </div>
      {validDate ? (
        <RosterEntries key={`${date}:${offset}`} path={`/shivirs/${shivirId}/${kind}/${date}`}
          kind={kind} locale={locale} offset={offset} copy={copy} onPendingChange={onPendingChange} navigate={navigate} />
      ) : <p role="status">{copy.chooseDate}</p>}
    </div>
  );
}

function RosterEntries({ path, kind, locale, offset, copy, onPendingChange, navigate }: {
  path: string; kind: RosterKind; locale: Locale; offset: number;
  copy: Copy; onPendingChange: (pending: boolean) => void;
  navigate: (next?: number) => void;
}) {
  const [state, dispatch] = useReducer(attendanceReducer, initialAttendanceState);
  const [loadVersion, setLoadVersion] = useState(0);
  const saving = useRef(false);
  const batch = attendanceBatch(state);
  const pending = batch.length > 0;
  const conflictRows = new Map(state.conflicts.map((mark) => [mark.childId, mark]));
  const canSave = !state.conflicts.length && state.feedback !== "sessionEnded" && state.feedback !== "rosterChanged";
  const catalog = state.page?.catalog ?? [];
  function labelFor(status: AttendanceStatus) {
    if (status === null) return copy.unmarked;
    if (kind === "tap") return catalog.find(({ code }) => code === status)?.labels[locale] ?? status;
    return status === "present" ? copy.present : copy.absent;
  }

  useEffect(() => {
    onPendingChange(pending);
    if (!pending) return;

    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => {
      window.removeEventListener("beforeunload", warnBeforeLeaving);
      onPendingChange(false);
    };
  }, [pending, onPendingChange]);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await sessionFetch(`${path}?offset=${offset}`, { signal: controller.signal });
        if (!response.ok) {
          if (!controller.signal.aborted) dispatch({
            type: "loadFailed",
            error: response.status === 401 ? "sessionEnded" : response.status === 404 ? "noAccess" : "loadFailed",
          });
          return;
        }
        const page: AttendancePage = await response.json();
        if (!Array.isArray(page?.children) || (kind === "tap" && !Array.isArray(page.catalog))) {
          throw new Error("Missing roster data");
        }
        if (!controller.signal.aborted) dispatch({ type: "loaded", page });
      } catch {
        if (!controller.signal.aborted) dispatch({ type: "loadFailed", error: "loadFailed" });
      }
    })();
    return () => controller.abort();
  }, [path, kind, offset, loadVersion]);

  function reload() {
    dispatch({ type: "reset" });
    setLoadVersion((version) => version + 1);
  }

  async function save() {
    if (!canSave || !pending || saving.current) return;
    saving.current = true;
    dispatch({ type: "saving" });
    try {
      const response = await sessionFetch(path, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marks: batch }),
      });
      if (response.status === 409) {
        const { conflicts }: { conflicts: AttendanceMark[] } = await response.json();
        if (!Array.isArray(conflicts) || !conflicts.length) throw new Error("Missing conflicting marks");
        dispatch({ type: "conflict", conflicts });
      } else if (response.ok) {
        const { marks }: { marks: unknown } = await response.json();
        if (!confirmsAttendanceBatch(batch, marks)) throw new Error("Incomplete roster confirmation");
        dispatch({ type: "saved", marks });
      } else {
        dispatch({
          type: "saveFailed",
          error: response.status === 401 ? "sessionEnded" : response.status === 404 ? "rosterChanged" : "saveFailed",
        });
      }
    } catch {
      dispatch({ type: "saveFailed", error: "saveFailed" });
    } finally {
      saving.current = false;
    }
  }

  return (
    <>
      {state.loadError ? (
        <>
          <p role="alert">{copy[state.loadError]}</p>
          {state.loadError === "loadFailed" && <button type="button" className="secondary" onClick={reload}>{copy.retryLoad}</button>}
        </>
      ) : !state.page ? <p role="status">{copy.loading}</p> : state.page.children.length ? (
        <>
          <p className="attendance-help">{copy.instructions}</p>
          <ul className="attendance-list">
            {state.page.children.map((row) => {
              const conflict = conflictRows.get(row.childId);
              const reference = row.childId.slice(-8);
              const childLabel = `${row.displayName}, ${copy.reference}: ${reference}`;
              const selected = selectedStatus(state, row);
              return (
                <li className="attendance-row" key={row.childId}>
                  <div>
                    <p className="attendance-name">{row.displayName}</p>
                    <small>{copy.reference}: <code>{reference}</code> · {copy.savedMark}: {labelFor(row.status)}</small>
                    {conflict && <p className="attendance-conflict">{copy.latest}: {labelFor(conflict.status)}</p>}
                  </div>
                  {kind === "tap" ? (
                    <select className="tap-select" aria-label={`${copy.heading}: ${childLabel}`}
                      value={selected ?? ""} disabled={attendanceDraftLocked(state)}
                      onChange={(event) => dispatch({
                        type: "choose", childId: row.childId, status: event.target.value || null,
                      })}>
                      <option value="">{copy.unmarked}</option>
                      {catalog.map(({ code, labels }) => <option value={code} key={code}>{labels[locale]}</option>)}
                    </select>
                  ) : (
                    <fieldset className="attendance-choices" disabled={attendanceDraftLocked(state)}>
                      <legend className="attendance-legend">{childLabel}</legend>
                      {choices.map(({ value, label }) => (
                        <label key={label}>
                          <input type="radio" name={`attendance-${row.childId}`} checked={selected === value}
                            onChange={() => dispatch({ type: "choose", childId: row.childId, status: value })} />
                          {copy[label]}
                        </label>
                      ))}
                    </fieldset>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      ) : <p role="status">{copy.empty}</p>}

      {(offset > 0 || state.page?.nextOffset != null) && (
        <div className="form-actions attendance-pagination">
          <button type="button" className="secondary" disabled={offset === 0 || pending}
            onClick={() => navigate()}>{copy.previous}</button>
          <button type="button" className="secondary" disabled={state.page?.nextOffset == null || pending}
            onClick={() => { if (state.page?.nextOffset != null) navigate(state.page.nextOffset); }}>{copy.next}</button>
        </div>
      )}

      {(pending || state.feedback) && (
        <div className={pending ? "attendance-save attendance-save-pending" : "attendance-save"}>
          {state.conflicts.length > 0 && <p role="alert">{copy.conflict}</p>}
          {state.feedback && (
            <p role={state.feedback === "saved" || state.feedback === "reviewed" ? "status" : "alert"}
              className={state.feedback === "saved" ? "success-message" : undefined}>{copy[state.feedback]}</p>
          )}
          {pending && (
            <>
              <p className="attendance-help">{copy.pending}</p>
              {state.saving && <p role="status">{copy.saving}</p>}
              <div className="form-actions">
                {state.conflicts.length ? (
                  <button type="button" onClick={() => dispatch({ type: "review" })}>{copy.review}</button>
                ) : canSave && (
                  <button type="button" disabled={state.saving} onClick={() => void save()}>
                    {state.feedback === "saveFailed" ? copy.retrySave : copy.save}
                  </button>
                )}
                <button type="button" className="secondary" disabled={state.saving} onClick={reload}>{copy.discard}</button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
