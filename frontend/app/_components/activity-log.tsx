"use client";

import { useState } from "react";
import { activityMessages, type ActivityMessages } from "../_i18n/activity-messages";
import { learningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { Avatar } from "./avatar";
import { Loading } from "./placeholders";
import { momentText } from "./dates";
import { send, useResource } from "./resource";
import { CouldNotLoad, Unsaved } from "./trouble";

type Event = { id: string; at: string; action: string; name: string | null; shivirName: string | null; subject: string | null };
type Page = { scopes: { id: string; name: string }[]; events: Event[]; next: string | null };

// For the main admin and Shivir admins. The server decides which Shivirs they may read.
export function ActivityLog({ locale, active }: { locale: Locale; active: boolean }) {
  const text = activityMessages[locale];
  const copy = learningMessages[locale];
  const [shivirId, setShivirId] = useState("");
  const path = `/admin/activity${shivirId && `?shivirId=${shivirId}`}`;
  const { data, failed, trouble, reload } = useResource<Page>(path, active);
  const [older, setOlder] = useState<{ first: Page; pages: Page[] } | null>(null);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState(false);
  // Older pages belong to the first page they were loaded after, so a refresh or another Shivir starts again.
  const pages = data ? [data, ...(older?.first === data ? older.pages : [])] : [];
  const last = pages.at(-1);

  async function loadOlder() {
    if (!data || !last?.next) return;
    setWorking(true);
    const result = await send<Page>(`${path}${shivirId ? "&" : "?"}before=${last.next}`, undefined, "GET");
    setWorking(false);
    setProblem(!result.ok);
    if (result.ok && result.data) setOlder({ first: data, pages: [...pages.slice(1), result.data] });
  }

  return (
    <section className="staff-registration" aria-labelledby="activity-heading">
      <div className="staff-header">
        <div className="staff-title"><h2 id="activity-heading">{text.heading}</h2><p>{text.intro}</p></div>
        {data && data.scopes.length > 1 && (
          <div className="form-field"><label htmlFor="activity-scope">{text.scope}</label>
            <select id="activity-scope" value={shivirId} onChange={(event) => setShivirId(event.target.value)}>
              <option value="">{text.all}</option>{data.scopes.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select></div>
        )}
      </div>
      {!data && !failed && <Loading label={copy.loading} shape="activity" rows={5} />}
      {failed && !data && <CouldNotLoad trouble={trouble} onRetry={reload}>{copy.failed}</CouldNotLoad>}
      {data?.events.length === 0 && <p>{text.none}</p>}
      <ul className="activity-list">
        {pages.flatMap(({ events }) => events).map(({ id, at, action, name, shivirName, subject }) => (
          <li key={id} data-warn={action === "sign_in_failed" || undefined}>
            <Avatar name={name ?? text.unknown} />
            <div><p><strong>{name ?? text.unknown}</strong> {text.actions[action as keyof ActivityMessages["actions"]] ?? action}{subject && `: ${subject}`}</p>
              <small>{momentText(at, locale)}{shivirName && `. ${shivirName}`}</small></div>
          </li>
        ))}
      </ul>
      {problem && <p role="alert"><Unsaved>{copy.unavailable}</Unsaved></p>}
      {data && (
        <div className="form-actions">
          {last?.next && <button type="button" className="secondary" disabled={working} onClick={() => void loadOlder()}>{working ? copy.loading : text.older}</button>}
          <button type="button" className="auth-link" onClick={reload}>{text.refresh}</button>
        </div>
      )}
    </section>
  );
}
