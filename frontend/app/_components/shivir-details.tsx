"use client";

import { useRef, useState, type FormEvent } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { DateField } from "./date-field";
import { createOnce, send, useResource } from "./resource";
import { Loading } from "./placeholders";
import { ShivirSetup } from "./shivir-setup";
import { CouldNotLoad } from "./trouble";

type Shivir = { id: string; name: string; place: string | null; startsOn: string | null; endsOn: string | null; archived: boolean; canArchive: boolean };

export function ShivirDetails({ copy, locale, active, onChanged }: { copy: LearningMessages; locale: Locale; active: boolean; onChanged: () => void }) {
  const { data, failed, trouble, reload } = useResource<{ shivirs: Shivir[]; canCreate: boolean }>("/admin/shivir-details", active);
  const [selected, setSelected] = useState("");
  const [working, setWorking] = useState(false);
  const lost = useRef(false);
  const [feedback, setFeedback] = useState<"saved" | "invalid" | "unavailable" | null>(null);
  const text = copy.shivirs;
  const current = selected === "new" ? undefined : data?.shivirs.find(({ id }) => id === selected) ?? data?.shivirs[0];

  async function run(path: string, body: object, method = "POST") {
    if (working) return;
    setWorking(true);
    setFeedback(null);
    const request = () => send<{ id?: string }>(path, body, method);
    const { ok, status, data: created } = selected === "new" || !current ? await createOnce(lost, request, async () => {
      const { data: now } = await send<{ shivirs: Shivir[] }>("/admin/shivir-details", undefined, "GET");
      return now && now.shivirs.some(({ id, name }) => name === (body as Shivir).name && !data?.shivirs.some((known) => known.id === id));
    }) : await request();
    setFeedback(ok ? "saved" : status === 400 ? "invalid" : "unavailable");
    setWorking(false);
    if (!ok) return;
    if (created?.id) setSelected(created.id);
    reload();
    onChanged();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const value = (name: string) => String(fields.get(name) ?? "").trim() || null;
    void run(`/admin/shivir-details${current ? `/${current.id}` : ""}`,
      { name: value("name") ?? "", place: value("place"), startsOn: value("startsOn"), endsOn: value("endsOn") }, current ? "PATCH" : "POST");
  }

  return (
    <section className="staff-registration" aria-labelledby="shivir-details-heading">
      <h2 id="shivir-details-heading">{text.heading}</h2>
      {!data && !failed && <Loading label={copy.loading} shape="form" rows={5} />}
      {failed && !data && <CouldNotLoad trouble={trouble} onRetry={reload}>{copy.failed}</CouldNotLoad>}
      {data && (
        <>
          <div className="form-field">
            <label htmlFor="details-shivir">{copy.studio.shivir}</label>
            <select id="details-shivir" value={selected === "new" ? "new" : current?.id ?? "new"} disabled={working}
              onChange={(event) => { setSelected(event.target.value); setFeedback(null); }}>
              {data.shivirs.map(({ id, name, archived }) => <option key={id} value={id}>{name}{archived ? ` (${text.archived})` : ""}</option>)}
              {data.canCreate && <option value="new">+ {text.create}</option>}
            </select>
          </div>
          {(current || data.canCreate) && (
            <form className="staff-form" key={current?.id ?? "new"} onSubmit={submit}>
              <fieldset className="plain-fieldset" disabled={working || current?.archived}>
                <div className="field-row">
                  <div className="form-field"><label htmlFor="details-name">{text.name}</label><input id="details-name" name="name" enterKeyHint="next" autoComplete="off" maxLength={120} required defaultValue={current?.name} /></div>
                  <div className="form-field"><label htmlFor="details-place">{text.place}</label><input id="details-place" name="place" enterKeyHint="next" autoComplete="off" maxLength={120} defaultValue={current?.place ?? ""} /></div>
                </div>
                <div className="field-row">
                  <DateField id="details-starts" label={text.starts} locale={locale} name="startsOn" defaultValue={current?.startsOn ?? ""} />
                  <DateField id="details-ends" label={text.ends} locale={locale} name="endsOn" defaultValue={current?.endsOn ?? ""} />
                </div>
              </fieldset>
              <div className="form-actions">
                {!current?.archived && <button type="submit" aria-busy={working} disabled={working}>{current ? text.save : text.create}</button>}
                {current?.canArchive && <button type="button" className="secondary" disabled={working} onClick={() => {
                  if (current.archived || window.confirm(text.archiveConfirm)) void run(`/admin/shivir-details/${current.id}/archive`, { archived: !current.archived });
                }}>{current.archived ? text.restore : text.archive}</button>}
              </div>
            </form>
          )}
          {feedback && <p role={feedback === "saved" ? "status" : "alert"} className={feedback === "saved" ? "success-message" : undefined}>
            {feedback === "invalid" ? text.invalid : copy[feedback]}</p>}
          {current && !current.archived && <ShivirSetup key={`setup-${current.id}`} shivirId={current.id} locale={locale} />}
        </>
      )}
    </section>
  );
}
