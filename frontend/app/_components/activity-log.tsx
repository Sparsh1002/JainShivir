"use client";

import { Fragment, useEffect, useState } from "react";
import { activityMessages, type ActivityMessages } from "../_i18n/activity-messages";
import { learningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { Avatar } from "./avatar";
import { DateField } from "./date-field";
import { fullDay, indiaDay, momentText } from "./dates";
import { Icon } from "./icon";
import { Empty, Loading } from "./placeholders";
import { fill, useResource } from "./resource";
import { CouldNotLoad } from "./trouble";

type Area = keyof ActivityMessages["areas"];
type Outcome = keyof ActivityMessages["outcomes"];
type Entry = {
  id: string; at: string; action: string; area: Area; outcome: Outcome; detail: string | null; requestId: string | null;
  name: string | null; avatar: string | null; target: string | null; shivirName: string | null;
};
type Page = {
  events: Entry[]; total: number; page: number; pageSize: number; until: string;
  options: { areas: Area[]; actions: { code: string; area: Area }[]; outcomes: Outcome[] };
};

const noFilters = { q: "", area: "", action: "", outcome: "", from: "", to: "" };
type Filters = typeof noFilters;
const pageSizes = [10, 25, 50, 100];
const beforeSignIn = ["code_request", "sign_in_failed"];

const grouped = (value: number) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const daysAgo = (days: number) => indiaDay(Date.now() - days * 86_400_000);
// The same clock the date filters use, with seconds.
function exactTime(at: string, locale: Locale) {
  const india = new Date(Date.parse(at) + 5.5 * 3_600_000).toISOString();
  return `${fullDay(india.slice(0, 10), locale)}, ${india.slice(11, 19)}`;
}
// The first, the last, and the pages next to this one. null stands for the ones left out.
function pageList(page: number, pages: number) {
  const near = [...new Set([1, page - 1, page, page + 1, pages])].filter((value) => value >= 1 && value <= pages).sort((a, b) => a - b);
  return near.flatMap((value, index) => {
    const gap = index ? value - near[index - 1] : 1;
    return gap === 1 ? [value] : gap === 2 ? [value - 1, value] : [null, value];
  });
}

// The whole app's audit log, for super admins: who did what, to what, when, and whether it worked.
export function ActivityLog({ locale, active }: { locale: Locale; active: boolean }) {
  const text = activityMessages[locale];
  const copy = learningMessages[locale];
  const [filters, setFilters] = useState(noFilters);
  const [typed, setTyped] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  // The newest entry when the first page was shown, so rows do not move while turning pages.
  const [until, setUntil] = useState("");
  const [open, setOpen] = useState("");

  function change(next: Partial<Filters>) {
    setFilters((before) => ({ ...before, ...next }));
    setPage(1);
    setUntil("");
  }
  useEffect(() => {
    const q = typed.trim();
    if (q === filters.q) return;
    const timer = window.setTimeout(() => change({ q }), 300);
    return () => window.clearTimeout(timer);
  }, [typed, filters.q]);

  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  for (const [key, value] of Object.entries({ ...filters, until })) if (value) params.set(key, value);
  const { data, failed, trouble, reload } = useResource<Page>(`/admin/activity?${params}`, active);
  // The rows stay on screen while the next ones load.
  const [last, setLast] = useState<Page | null>(null);
  if (data && data !== last) setLast(data);
  const view = data ?? (failed ? null : last);
  const loading = !data && !failed;

  const used = [filters.q, filters.area, filters.action, filters.outcome, filters.from || filters.to].filter(Boolean).length;
  const clear = () => { setTyped(""); change(noFilters); };
  const refresh = () => { setPage(1); setUntil(""); reload(); };
  const turn = (next: number) => { if (view) setUntil(view.until); setPage(next); setOpen(""); };
  const ranges = [
    { label: text.today, from: daysAgo(0), to: daysAgo(0) },
    { label: text.week, from: daysAgo(6), to: daysAgo(0) },
    { label: text.month, from: daysAgo(29), to: daysAgo(0) },
    { label: text.always, from: "", to: "" },
  ];
  const actionName = (code: string) => text.actions[code as keyof ActivityMessages["actions"]] ?? code;
  const actions = (view?.options.actions ?? [])
    .filter(({ area }) => !filters.area || area === filters.area)
    .sort((a, b) => actionName(a.code).localeCompare(actionName(b.code), locale === "hi" ? "hi" : "en"));
  const pages = view ? Math.max(1, Math.ceil(view.total / view.pageSize)) : 1;
  const columns = [text.when, text.person, text.action, text.area, text.target, text.result];

  function row(entry: Entry) {
    const { id, at, action, area, outcome, detail, requestId, avatar, target, shivirName } = entry;
    const name = entry.name ?? (beforeSignIn.includes(action) ? text.signedOut : text.unknown);
    const [change, role] = detail?.split(":") ?? [];
    const roleName = text.roles[role as keyof ActivityMessages["roles"]] ?? role;
    const did = detail ? fill(change === "grant" ? text.gave : text.took, { role: roleName }) : actionName(action);
    const where = shivirName ?? (role === "shivir_admin" ? text.everyShivir : null);
    const shown = open === id;
    return (
      <Fragment key={id}>
        <tr className="audit-row" data-outcome={outcome} data-open={shown || undefined} onClick={() => setOpen(shown ? "" : id)}>
          <td data-label={text.when}>
            {/* The click reaches the row, which opens and closes the details. */}
            <button type="button" className="auth-link audit-when" aria-expanded={shown} aria-controls={shown ? `audit-${id}` : undefined}>{momentText(at, locale)}</button>
          </td>
          <td data-label={text.person}><span className="audit-person"><Avatar name={name} face={{ avatar, photo: null }} /><bdi>{name}</bdi></span></td>
          <td data-label={text.action}>{did}</td>
          <td data-label={text.area}>{text.areas[area]}</td>
          <td data-label={text.target}>
            {target && <bdi>{target}</bdi>}
            {where && <small>{where}</small>}
            {!target && !where && <span aria-hidden="true">–</span>}
          </td>
          <td data-label={text.result}><span className="card-badge audit-result" data-outcome={outcome}>{text.outcomes[outcome]}</span></td>
        </tr>
        {shown && (
          <tr className="audit-detail" id={`audit-${id}`}>
            <td colSpan={columns.length}>
              <dl>
                <div><dt>{text.exactTime}</dt><dd>{exactTime(at, locale)}</dd></div>
                <div><dt>{text.code}</dt><dd><code>{action}{detail && ` ${detail}`}</code></dd></div>
                <div><dt>{text.requestId}</dt><dd>{requestId ? <code>{requestId}</code> : text.noRequest}</dd></div>
              </dl>
            </td>
          </tr>
        )}
      </Fragment>
    );
  }

  const step = (to: number, label: string, mark: string) => (
    <li><button type="button" className="secondary" aria-label={label} title={label} disabled={loading || to < 1 || to > pages || to === view?.page} onClick={() => turn(to)}>{mark}</button></li>
  );

  return (
    <section className="staff-registration audit" aria-labelledby="activity-heading">
      <div className="staff-header">
        <div className="staff-title"><h2 id="activity-heading">{text.heading}</h2><p>{text.intro}</p></div>
        <button type="button" className="secondary" onClick={refresh}><Icon name="turn" />{text.refresh}</button>
      </div>

      <div className="audit-toolbar" role="search">
        <div className="audit-filters">
          <div className="form-field audit-search">
            <label htmlFor="audit-search">{text.search}</label>
            <div className="search-field">
              <Icon name="search" />
              <input id="audit-search" type="search" enterKeyHint="search" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={100}
                placeholder={text.searchHint} value={typed} onChange={(event) => setTyped(event.target.value)} />
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="audit-area">{text.area}</label>
            <select id="audit-area" value={filters.area} onChange={(event) => change({ area: event.target.value, action: "" })}>
              <option value="">{text.anyArea}</option>
              {view?.options.areas.map((area) => <option key={area} value={area}>{text.areas[area]}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="audit-action">{text.action}</label>
            <select id="audit-action" value={filters.action} onChange={(event) => change({ action: event.target.value })}>
              <option value="">{text.anyAction}</option>
              {actions.map(({ code }) => <option key={code} value={code}>{actionName(code)}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="audit-result">{text.result}</label>
            <select id="audit-result" value={filters.outcome} onChange={(event) => change({ outcome: event.target.value })}>
              <option value="">{text.anyResult}</option>
              {view?.options.outcomes.map((outcome) => <option key={outcome} value={outcome}>{text.outcomes[outcome]}</option>)}
            </select>
          </div>
        </div>
        <div className="audit-dates">
          <div className="audit-ranges" role="group" aria-label={text.dates}>
            {ranges.map(({ label, from, to }) => (
              <button key={label} type="button" className="secondary" aria-pressed={filters.from === from && filters.to === to} onClick={() => change({ from, to })}>{label}</button>
            ))}
          </div>
          <DateField id="audit-from" label={text.from} locale={locale} value={filters.from} max={filters.to || daysAgo(0)} onChange={(from) => change({ from })} />
          <DateField id="audit-to" label={text.to} locale={locale} value={filters.to} min={filters.from || undefined} max={daysAgo(0)} onChange={(to) => change({ to })} />
          {used > 0 && (
            <div className="audit-clear">
              <span className="card-badge">{fill(text.filtersOn, { count: used })}</span>
              <button type="button" className="auth-link" onClick={clear}><Icon name="close" />{text.clear}</button>
            </div>
          )}
        </div>
      </div>

      {!view && loading && <Loading label={copy.loading} shape="activity" rows={6} />}
      {failed && !data && <CouldNotLoad trouble={trouble} onRetry={reload}>{copy.failed}</CouldNotLoad>}
      {view?.total === 0 && (
        <Empty>{used ? text.noMatch : text.none}{used > 0 && <> <button type="button" className="auth-link" onClick={clear}>{text.clear}</button></>}</Empty>
      )}
      {view && view.total > 0 && (
        <>
          <div className="audit-scroll" aria-busy={loading} tabIndex={0} role="region" aria-labelledby="activity-heading">
            <table className="audit-table">
              <thead><tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
              <tbody>{view.events.map(row)}</tbody>
            </table>
          </div>
          <div className="audit-footer">
            <p role="status">{loading ? copy.loading : fill(text.showing, {
              first: grouped((view.page - 1) * view.pageSize + 1), last: grouped((view.page - 1) * view.pageSize + view.events.length), total: grouped(view.total),
            })}</p>
            <label className="audit-size">{text.perPage}
              <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}>
                {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <nav aria-label={text.pages}>
              <ul className="audit-pages">
                {step(1, text.firstPage, "«")}
                {step(view.page - 1, text.previousPage, "‹")}
                {pageList(view.page, pages).map((number, index) => number === null
                  ? <li key={`gap-${index}`} className="audit-gap" aria-hidden="true">…</li>
                  : <li key={number}><button type="button" className="secondary" aria-label={fill(text.pageNumber, { page: number })} aria-current={number === view.page ? "page" : undefined}
                    disabled={loading} onClick={() => turn(number)}>{grouped(number)}</button></li>)}
                {step(view.page + 1, text.nextPage, "›")}
                {step(pages, text.lastPage, "»")}
              </ul>
            </nav>
          </div>
        </>
      )}
    </section>
  );
}
