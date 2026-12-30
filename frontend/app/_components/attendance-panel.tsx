"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import type { AttendanceMessages } from "../_i18n/attendance-messages";
import { extraMessages } from "../_i18n/extra-messages";
import type { Locale } from "../_i18n/messages";
import { setupMessages } from "../_i18n/setup-messages";
import { sessionFetch } from "../api-url";
import { Avatar } from "./avatar";
import {
  attendanceBatch, attendanceDraftLocked, attendanceReducer, confirmsAttendanceBatch, initialAttendanceState, isEventDate,
  selectedStatus, shivirToday, tapChoices, type AttendanceMark, type AttendancePage, type AttendanceStatus,
} from "./attendance-state";
import { GroupFilter, useGroupFilter } from "./child-groups";
import { DateField } from "./date-field";
import { groupQuery, type Group } from "./group-choice";
import { Icon } from "./icon";
import { Loading } from "./placeholders";
import { fill } from "./resource";
import { CouldNotLoad, Unsaved } from "./trouble";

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
  const filter = useGroupFilter(shivirId);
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
        <div className="attendance-date">
          <DateField id="attendance-date" label={copy.date} locale={locale} required quick={[0, -1]} value={date} disabled={locked} onChange={(day) => {
            setDate(day);
            setOffsets([0]);
          }} />
        </div>
      </div>
      <GroupFilter filter={filter} locale={locale} disabled={locked} onChoose={(group) => { filter.choose(group); setOffsets([0]); }} />
      {validDate ? (
        <RosterEntries key={`${date}:${offset}:${filter.group}`} path={`/shivirs/${shivirId}/${kind}/${date}`}
          kind={kind} locale={locale} offset={offset} group={filter.group} onGroups={filter.listed} copy={copy} onPendingChange={onPendingChange} navigate={navigate} />
      ) : <p role="status">{copy.chooseDate}</p>}
    </div>
  );
}

function RosterEntries({ path, kind, locale, offset, group, onGroups, copy, onPendingChange, navigate }: {
  path: string; kind: RosterKind; locale: Locale; offset: number; group: string; onGroups: (groups?: Group[]) => void;
  copy: Copy; onPendingChange: (pending: boolean) => void;
  navigate: (next?: number) => void;
}) {
  const [state, dispatch] = useReducer(attendanceReducer, initialAttendanceState);
  const [loadVersion, setLoadVersion] = useState(0);
  const [find, setFind] = useState("");
  const saving = useRef(false);
  const batch = attendanceBatch(state);
  const pending = batch.length > 0;
  const conflictRows = new Map(state.conflicts.map((mark) => [mark.childId, mark]));
  const canSave = !state.conflicts.length && state.feedback !== "sessionEnded" && state.feedback !== "rosterChanged";
  const catalog = state.page?.catalog ?? [];
  const extra = extraMessages[locale].attendance;
  const children = state.page?.children ?? [];
  const shown = children.filter(({ displayName }) => displayName.toLowerCase().includes(find.trim().toLowerCase()));
  const unmarked = children.filter((row) => selectedStatus(state, row) === null);
  const countOf = (status: AttendanceStatus) => children.filter((row) => selectedStatus(state, row) === status).length;
  const counts = kind === "tap"
    ? [{ label: extra.marked, count: children.length - unmarked.length, look: "present" }, { label: extra.unmarked, count: unmarked.length, look: "unmarked" }]
    : [{ label: copy.present, count: countOf("present"), look: "present" }, { label: copy.absent, count: countOf("absent"), look: "absent" },
      { label: copy.unmarked, count: unmarked.length, look: "unmarked" }];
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
        const response = await sessionFetch(`${path}?offset=${offset}${groupQuery(group)}`, { signal: controller.signal });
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
        if (controller.signal.aborted) return;
        dispatch({ type: "loaded", page });
        onGroups(page.groups);
      } catch {
        if (!controller.signal.aborted) dispatch({ type: "loadFailed", error: "loadFailed" });
      }
    })();
    return () => controller.abort();
  }, [path, kind, offset, group, onGroups, loadVersion]);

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
          error: response.status === 401 ? "sessionEnded" : response.status === 404 || response.status === 400 ? "rosterChanged" : "saveFailed",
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
      {state.loadError === "loadFailed" ? <CouldNotLoad onRetry={reload}>{copy[state.loadError]}</CouldNotLoad>
      : state.loadError ? <p role="alert">{copy[state.loadError]}</p> : !state.page ? <Loading label={copy.loading} shape={kind} rows={4} /> : state.page.children.length ? (
        <>
          <p className="attendance-help">{copy.instructions}</p>
          <dl className="roster-counts" aria-label={extra.summary}>
            {counts.map(({ label, count, look }) => <div key={look} data-look={look}><dt>{label}</dt><dd>{count}</dd></div>)}
          </dl>
          <div className="roster-tools">
            <div className="search-field"><Icon name="search" />
              <input type="search" enterKeyHint="search" aria-label={extra.find} placeholder={extra.find} value={find} onChange={(event) => setFind(event.target.value)} /></div>
            {kind === "attendance" && !find.trim() && unmarked.length > 0 && (
              <button type="button" className="secondary" disabled={attendanceDraftLocked(state)}
                onClick={() => { for (const { childId } of unmarked) dispatch({ type: "choose", childId, status: "present" }); }}><Icon name="check" />{extra.allPresent}</button>
            )}
          </div>
          {shown.length === 0 && <p role="status">{extra.noMatch}</p>}
          <ul className="attendance-list">
            {shown.map((row) => {
              const conflict = conflictRows.get(row.childId);
              const same = row.sameName && [fill(copy.sameName, { number: row.sameName.number, total: row.sameName.total }), row.sameName.phoneEnd && fill(copy.phoneEnd, { end: row.sameName.phoneEnd })].filter(Boolean).join(", ");
              const childLabel = same ? `${row.displayName}, ${same}` : row.displayName;
              const selected = selectedStatus(state, row);
              return (
                <li className="attendance-row" key={row.childId}>
                  <div className="person"><Avatar name={row.displayName} /><div>
                    <p className="attendance-name">{row.displayName}</p>
                    {same && <p className="same-name">{same}</p>}
                    <small>{copy.savedMark}: {labelFor(row.status)}</small>
                    {conflict && <p className="attendance-conflict">{copy.latest}: {labelFor(conflict.status)}</p>}
                  </div></div>
                  {kind === "tap" ? (
                    <select className="tap-select" aria-label={`${copy.heading}: ${childLabel}`}
                      value={selected ?? ""} disabled={attendanceDraftLocked(state)}
                      onChange={(event) => dispatch({
                        type: "choose", childId: row.childId, status: event.target.value || null,
                      })}>
                      <option value="">{copy.unmarked}</option>
                      {tapChoices(catalog, row).map(({ code, labels }) => <option value={code} key={code}>{labels[locale]}</option>)}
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
      ) : <p role="status">{group ? setupMessages[locale].groups.empty : copy.empty}</p>}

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
              className={state.feedback === "saved" ? "success-message" : undefined}>{state.feedback === "saveFailed" ? <Unsaved>{copy[state.feedback]}</Unsaved> : copy[state.feedback]}</p>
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
