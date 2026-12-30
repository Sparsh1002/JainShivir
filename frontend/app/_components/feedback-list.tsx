"use client";

import { useState } from "react";
import { experienceMessages } from "../_i18n/experience-messages";
import { feedbackMessages } from "../_i18n/feedback-messages";
import { languages, type Locale } from "../_i18n/messages";
import { sessionFetch } from "../api-url";
import { shivirToday } from "./attendance-state";
import { momentText } from "./dates";
import { feedbackCategories, type FeedbackCategory } from "./feedback-draft";
import { feedbackLooks } from "./feedback-sheet";
import { Icon } from "./icon";
import { Loading } from "./placeholders";
import { fill, send, useResource } from "./resource";
import { wordsOf } from "./teacher";
import { CouldNotLoad, Unsaved } from "./trouble";
import { useTeacher } from "./use-teacher";

const statuses = ["new", "seen", "done"] as const;
type Status = typeof statuses[number];
export type Message = {
  id: string; at: string; name: string; category: FeedbackCategory; message: string; status: Status;
  version: string; page: string; device: "phone" | "web"; locale: Locale; theme: "light" | "dark"; requestId: string | null;
};
type Page = { messages: Message[]; next: string | null };

// Only for main admins. The server decides who that is, and everybody else does not see that this exists.
export function FeedbackList({ locale, active }: { locale: Locale; active: boolean }) {
  const { data } = useResource<{ canRead: boolean }>("/feedback/access", active);
  return data?.canRead ? <Messages locale={locale} active={active} /> : null;
}

function Messages({ locale, active }: { locale: Locale; active: boolean }) {
  const all = feedbackMessages[locale];
  const text = all.list;
  const pages: Partial<Record<string, string>> = wordsOf(experienceMessages[locale], useTeacher()).nav;
  const [filter, setFilter] = useState<{ category: string; status: string }>({ category: "", status: "" });
  const query = new URLSearchParams(Object.entries(filter).filter(([, value]) => value));
  const path = (more: Record<string, string> = {}) => {
    const part = new URLSearchParams([...query, ...Object.entries(more)]).toString();
    return `/admin/feedback${part && `?${part}`}`;
  };
  const { data, failed, trouble, reload } = useResource<Page>(path(), active);
  // Older pages belong to the first page they were loaded after, so a refresh or another filter starts again.
  const [older, setOlder] = useState<{ first: Page; pages: Page[] } | null>(null);
  const [changed, setChanged] = useState<{ first: Page; status: Record<string, Status> } | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [problem, setProblem] = useState(false);
  const shown = data ? [data, ...(older?.first === data ? older.pages : [])] : [];
  const marks = changed?.first === data ? changed?.status ?? {} : {};
  const last = shown.at(-1);

  async function run(name: string, task: () => Promise<boolean>) {
    if (working) return;
    setWorking(name);
    setProblem(false);
    setProblem(!await task().catch(() => false));
    setWorking(null);
  }
  const loadOlder = (first: Page, before: string) => run("older", async () => {
    const result = await send<Page>(path({ before }), undefined, "GET");
    if (result.ok && result.data) setOlder({ first, pages: [...shown.slice(1), result.data] });
    return result.ok;
  });
  const mark = (first: Page, id: string, status: Status) => run(id, async () => {
    const { ok } = await send(`/admin/feedback/${id}/status`, { status });
    if (ok) setChanged({ first, status: { ...marks, [id]: status } });
    return ok;
  });
  const download = () => run("download", async () => {
    const response = await sessionFetch(`/admin/feedback/export?${new URLSearchParams([...query, ["locale", locale]])}`, undefined, 30_000);
    if (!response.ok) return false;
    const url = URL.createObjectURL(await response.blob());
    Object.assign(document.createElement("a"), { href: url, download: `${text.file}, ${shivirToday()}.csv` }).click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  });

  return (
    <section className="staff-registration" aria-labelledby="feedback-heading">
      <div className="staff-header">
        <div className="staff-title"><h2 id="feedback-heading">{text.heading}</h2><p>{text.intro}</p></div>
        <div className="form-field"><label htmlFor="feedback-category">{text.category}</label>
          <select id="feedback-category" value={filter.category} onChange={(event) => setFilter({ ...filter, category: event.target.value })}>
            <option value="">{text.all}</option>{feedbackCategories.map((name) => <option key={name} value={name}>{all.categories[name]}</option>)}
          </select></div>
        <div className="form-field"><label htmlFor="feedback-status">{text.status}</label>
          <select id="feedback-status" value={filter.status} onChange={(event) => setFilter({ ...filter, status: event.target.value })}>
            <option value="">{text.all}</option>{statuses.map((name) => <option key={name} value={name}>{text.statuses[name]}</option>)}
          </select></div>
      </div>
      {!data && !failed && <Loading label={text.loading} shape="activity" rows={4} />}
      {failed && !data && <CouldNotLoad trouble={trouble} onRetry={reload}>{text.failed}</CouldNotLoad>}
      {data?.messages.length === 0 && <p>{text.none}</p>}
      {data && <ul className="feedback-list">
        {shown.flatMap(({ messages }) => messages).map((item) => {
          const status = marks[item.id] ?? item.status;
          const [icon, tone] = feedbackLooks[item.category];
          return (
            <li key={item.id} data-tone={tone}>
              <span className="feature-icon"><Icon name={icon} /></span>
              <div>
                <header><h3>{all.categories[item.category]}</h3><span className="card-badge" data-good={status === "done" || undefined}>{text.statuses[status]}</span></header>
                <p className="feedback-text" dir="auto">{item.message}</p>
                <small><bdi>{item.name}</bdi>, {momentText(item.at, locale)}</small>
                <small>{[pages[item.page] ?? item.page, text[item.device], languages[item.locale].label, text[item.theme], fill(text.version, { version: item.version })].join(", ")}</small>
                {item.requestId && <small>{text.request}: <code>{item.requestId}</code></small>}
                <div className="form-actions">
                  {status === "new" && <button type="button" className="secondary" disabled={working !== null} onClick={() => void mark(data, item.id, "seen")}>{text.see}</button>}
                  {status !== "done" && <button type="button" className="secondary" disabled={working !== null} onClick={() => void mark(data, item.id, "done")}><Icon name="check" />{text.finish}</button>}
                  {status === "done" && <button type="button" className="auth-link" disabled={working !== null} onClick={() => void mark(data, item.id, "seen")}>{text.reopen}</button>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>}
      {problem && <p role="alert"><Unsaved>{text.unavailable}</Unsaved></p>}
      {data && (
        <div className="form-actions">
          {last?.next && <button type="button" className="secondary" disabled={working !== null} onClick={() => void loadOlder(data, last.next!)}>{working === "older" ? text.loading : text.older}</button>}
          {data.messages.length > 0 && <button type="button" className="secondary" aria-busy={working === "download"} disabled={working !== null} onClick={() => void download()}><Icon name="download" />{text.download}</button>}
          <button type="button" className="auth-link" onClick={reload}>{text.refresh}</button>
        </div>
      )}
    </section>
  );
}
