"use client";

import { useEffect, useState } from "react";
import { activityMessages } from "../_i18n/activity-messages";
import { experienceMessages } from "../_i18n/experience-messages";
import { feedbackMessages } from "../_i18n/feedback-messages";
import { learningMessages } from "../_i18n/learning-messages";
import { languages, type Locale } from "../_i18n/messages";
import { sessionFetch } from "../api-url";
import { shivirToday } from "./attendance-state";
import { DateField } from "./date-field";
import { indiaDay, momentText } from "./dates";
import { feedbackCategories, type FeedbackCategory } from "./feedback-draft";
import { feedbackLooks } from "./feedback-sheet";
import { Icon } from "./icon";
import { Empty, Loading } from "./placeholders";
import { fill, useResource } from "./resource";
import { wordsOf } from "./teacher";
import { CouldNotLoad, Unsaved } from "./trouble";
import { useTeacher } from "./use-teacher";

// The profile uses this too, for the copy of a person's own messages.
export type Message = {
  id: string; at: string; name: string; category: FeedbackCategory; message: string; status: "new" | "seen" | "done";
  version: string; page: string; device: "phone" | "web"; locale: Locale; theme: "light" | "dark"; requestId: string | null;
};
type Page = { messages: Message[]; total: number; page: number; pageSize: number; until: string; screens: string[] };

const noFilters = { q: "", category: "", screen: "", device: "", language: "", from: "", to: "" };
type Filters = typeof noFilters;
const pageSizes = [10, 25, 50, 100];

const grouped = (value: number) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const daysAgo = (days: number) => indiaDay(Date.now() - days * 86_400_000);
// The first, the last, and the pages next to this one. null stands for the ones left out.
function pageList(page: number, pages: number) {
  const near = [...new Set([1, page - 1, page, page + 1, pages])].filter((value) => value >= 1 && value <= pages).sort((a, b) => a - b);
  return near.flatMap((value, index) => {
    const gap = index ? value - near[index - 1] : 1;
    return gap === 1 ? [value] : gap === 2 ? [value - 1, value] : [null, value];
  });
}

// Only for super admins. The server decides who that is, and everybody else does not see that this exists.
export function FeedbackList({ locale, active }: { locale: Locale; active: boolean }) {
  const { data, failed, trouble, reload } = useResource<{ canRead: boolean }>("/feedback/access", active);
  if (data) return data.canRead ? <Messages locale={locale} active={active} /> : null;
  return failed
    ? <CouldNotLoad trouble={trouble} onRetry={reload}>{feedbackMessages[locale].list.failed}</CouldNotLoad>
    : <Loading label={learningMessages[locale].loading} shape="activity" rows={4} />;
}

function Messages({ locale, active }: { locale: Locale; active: boolean }) {
  const all = feedbackMessages[locale];
  const text = all.list;
  const shared = activityMessages[locale];
  const copy = learningMessages[locale];
  const screenNames: Partial<Record<string, string>> = { ...wordsOf(experienceMessages[locale], useTeacher()).nav, ...text.screens };
  const [filters, setFilters] = useState(noFilters);
  const [typed, setTyped] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  // The newest message when the first page was shown, so messages do not move while turning pages.
  const [until, setUntil] = useState("");
  const [open, setOpen] = useState<string[]>([]);
  const [downloading, setDownloading] = useState(false);
  const [problem, setProblem] = useState(false);

  function change(next: Partial<Filters>) {
    setFilters((before) => ({ ...before, ...next }));
    setPage(1);
    setUntil("");
    setProblem(false);
  }
  useEffect(() => {
    const q = typed.trim();
    if (q === filters.q) return;
    const timer = window.setTimeout(() => change({ q }), 300);
    return () => window.clearTimeout(timer);
  }, [typed, filters.q]);

  const chosen = Object.entries(filters).filter(([, value]) => value);
  const params = new URLSearchParams([...chosen, ["page", String(page)], ["pageSize", String(pageSize)], ...(until ? [["until", until]] : [])]);
  const { data, failed, trouble, reload } = useResource<Page>(`/admin/feedback?${params}`, active);
  // The messages stay on screen while the next ones load.
  const [last, setLast] = useState<Page | null>(null);
  if (data && data !== last) setLast(data);
  const view = data ?? (failed ? null : last);
  const loading = !data && !failed;

  const used = [filters.q, filters.category, filters.screen, filters.device, filters.language, filters.from || filters.to].filter(Boolean).length;
  const clear = () => { setTyped(""); change(noFilters); };
  const refresh = () => { setPage(1); setUntil(""); reload(); };
  const turn = (next: number) => { if (view) setUntil(view.until); setPage(next); };
  const ranges = [
    { label: shared.today, from: daysAgo(0), to: daysAgo(0) },
    { label: shared.week, from: daysAgo(6), to: daysAgo(0) },
    { label: shared.month, from: daysAgo(29), to: daysAgo(0) },
    { label: shared.always, from: "", to: "" },
  ];
  const pages = view ? Math.max(1, Math.ceil(view.total / view.pageSize)) : 1;

  async function download() {
    setDownloading(true);
    setProblem(false);
    try {
      const response = await sessionFetch(`/admin/feedback/export?${new URLSearchParams([...chosen, ["locale", locale]])}`, undefined, 30_000);
      if (!response.ok) return setProblem(true);
      const url = URL.createObjectURL(await response.blob());
      Object.assign(document.createElement("a"), { href: url, download: `${text.file}, ${shivirToday()}.csv` }).click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setProblem(true);
    } finally {
      setDownloading(false);
    }
  }

  const select = (key: "category" | "screen" | "device" | "language", label: string, any: string, options: [string, string][]) => (
    <div className="form-field">
      <label htmlFor={`feedback-${key}`}>{label}</label>
      <select id={`feedback-${key}`} value={filters[key]} onChange={(event) => change({ [key]: event.target.value })}>
        <option value="">{any}</option>{options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
      </select>
    </div>
  );

  function card({ id, at, name, category, message, version, page: screen, device, locale: language, theme, requestId }: Message) {
    const [icon, tone] = feedbackLooks[category];
    const long = message.length > 280 || message.split("\n").length > 4;
    const shown = open.includes(id);
    const facts = [
      [text.screen, screenNames[screen] ?? screen], [text.device, text[device]], [text.language, languages[language].label], [text.look, text[theme]], [text.appVersion, version],
      ...(requestId ? [[text.request, requestId]] : []),
    ];
    return (
      <li key={id} data-tone={tone}>
        <span className="feature-icon"><Icon name={icon} /></span>
        <div>
          <header><h3>{all.categories[category]}</h3><time dateTime={at}>{momentText(at, locale)}</time></header>
          <p className="feedback-from"><bdi>{name}</bdi></p>
          <p className="feedback-text" id={`feedback-${id}`} dir="auto" data-clamped={(long && !shown) || undefined}>{message}</p>
          {long && (
            <button type="button" className="auth-link" aria-expanded={shown} aria-controls={`feedback-${id}`}
              onClick={() => setOpen(shown ? open.filter((other) => other !== id) : [...open, id])}>{shown ? text.less : text.more}</button>
          )}
          <dl className="feedback-facts">{facts.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl>
        </div>
      </li>
    );
  }

  const step = (to: number, label: string, mark: string) => (
    <li><button type="button" className="secondary" aria-label={label} title={label} disabled={loading || to < 1 || to > pages || to === view?.page} onClick={() => turn(to)}>{mark}</button></li>
  );

  return (
    <section className="staff-registration audit" aria-labelledby="feedback-heading">
      <div className="staff-header">
        <div className="staff-title"><h2 id="feedback-heading">{text.heading}</h2><p>{text.intro}</p></div>
        {view && view.total > 0 && <button type="button" className="secondary" aria-busy={downloading} disabled={downloading} onClick={() => void download()}><Icon name="download" />{text.download}</button>}
        <button type="button" className="secondary" onClick={refresh}><Icon name="turn" />{shared.refresh}</button>
      </div>

      <div className="audit-toolbar" role="search">
        <div className="audit-filters feedback-filters">
          <div className="form-field audit-search">
            <label htmlFor="feedback-search">{shared.search}</label>
            <div className="search-field">
              <Icon name="search" />
              <input id="feedback-search" type="search" enterKeyHint="search" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={100}
                placeholder={text.searchHint} value={typed} onChange={(event) => setTyped(event.target.value)} />
            </div>
          </div>
          {select("category", text.category, text.anyCategory, feedbackCategories.map((name) => [name, all.categories[name]]))}
          {select("screen", text.screen, text.anyScreen, (view?.screens ?? []).map((name) => [name, screenNames[name] ?? name]))}
          {select("device", text.device, text.anyDevice, (["phone", "web"] as const).map((name) => [name, text[name]]))}
          {select("language", text.language, text.anyLanguage, (["en", "hi", "hinglish"] as const).map((name) => [name, languages[name].label]))}
        </div>
        <div className="audit-dates">
          <div className="audit-ranges" role="group" aria-label={shared.dates}>
            {ranges.map(({ label, from, to }) => (
              <button key={label} type="button" className="secondary" aria-pressed={filters.from === from && filters.to === to} onClick={() => change({ from, to })}>{label}</button>
            ))}
          </div>
          <DateField id="feedback-from" label={shared.from} locale={locale} value={filters.from} max={filters.to || daysAgo(0)} onChange={(from) => change({ from })} />
          <DateField id="feedback-to" label={shared.to} locale={locale} value={filters.to} min={filters.from || undefined} max={daysAgo(0)} onChange={(to) => change({ to })} />
          {used > 0 && (
            <div className="audit-clear">
              <span className="card-badge">{fill(shared.filtersOn, { count: used })}</span>
              <button type="button" className="auth-link" onClick={clear}><Icon name="close" />{shared.clear}</button>
            </div>
          )}
        </div>
      </div>

      {problem && <p role="alert"><Unsaved>{text.unavailable}</Unsaved></p>}
      {!view && loading && <Loading label={copy.loading} shape="activity" rows={4} />}
      {failed && !data && <CouldNotLoad trouble={trouble} onRetry={reload}>{text.failed}</CouldNotLoad>}
      {view?.total === 0 && (
        <Empty>{used ? shared.noMatch : text.none}{used > 0 && <> <button type="button" className="auth-link" onClick={clear}>{shared.clear}</button></>}</Empty>
      )}
      {view && view.total > 0 && (
        <>
          <ul className="feedback-list" aria-busy={loading}>{view.messages.map(card)}</ul>
          <div className="audit-footer">
            <p role="status">{loading ? copy.loading : fill(shared.showing, {
              first: grouped((view.page - 1) * view.pageSize + 1), last: grouped((view.page - 1) * view.pageSize + view.messages.length), total: grouped(view.total),
            })}</p>
            <label className="audit-size">{shared.perPage}
              <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}>
                {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <nav aria-label={shared.pages}>
              <ul className="audit-pages">
                {step(1, shared.firstPage, "«")}
                {step(view.page - 1, shared.previousPage, "‹")}
                {pageList(view.page, pages).map((number, index) => number === null
                  ? <li key={`gap-${index}`} className="audit-gap" aria-hidden="true">…</li>
                  : <li key={number}><button type="button" className="secondary" aria-label={fill(shared.pageNumber, { page: number })} aria-current={number === view.page ? "page" : undefined}
                    disabled={loading} onClick={() => turn(number)}>{grouped(number)}</button></li>)}
                {step(view.page + 1, shared.nextPage, "›")}
                {step(pages, shared.lastPage, "»")}
              </ul>
            </nav>
          </div>
        </>
      )}
    </section>
  );
}
