"use client";

import { useState, type FormEvent } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { profileMessages } from "../_i18n/profile-messages";
import { roleMessages } from "../_i18n/role-messages";
import { DateField } from "./date-field";
import { Icon } from "./icon";
import { PeopleSearch, PersonLine, type FoundPerson } from "./people-search";
import { createOnce, fill, send } from "./resource";
import { ShivirSetup } from "./shivir-setup";
import { CouldNotLoad } from "./trouble";
import { useLocations, type State } from "./use-locations";

export type Shivir = { id: string; name: string; place: string | null; state: string | null; city: string | null; startsOn: string | null; endsOn: string | null; archived: boolean; canArchive: boolean };
export type ShivirList = { shivirs: Shivir[]; canCreate: boolean };

// The details and setup of one Shivir. Without "shivir" a new one is being made.
export function ShivirForm({ copy, locale, active, shivir, known, lost, added, onSaved }: {
  copy: LearningMessages; locale: Locale; active: boolean; shivir?: Shivir; known: Shivir[];
  // Kept by the page, so a new Shivir whose answer got lost is not sent a second time.
  lost: { current: boolean };
  // This Shivir was made just now.
  added?: boolean;
  /** "created" is given only for a new Shivir: its id, or null when the first answer was lost. */
  onSaved: (created?: string | null) => void;
}) {
  const [working, setWorking] = useState(false);
  const [feedback, setFeedback] = useState<"saved" | "invalid" | "manager" | "unavailable" | null>(added ? "saved" : null);
  const text = copy.shivirs;

  async function run(path: string, body: object, method = "POST") {
    if (working) return;
    setWorking(true);
    setFeedback(null);
    const adding = !shivir;
    const request = () => send<{ id?: string; error?: string }>(path, body, method);
    const { ok, status, data: created } = adding ? await createOnce(lost, request, async () => {
      const { data: now } = await send<ShivirList>("/admin/shivir-details", undefined, "GET");
      return now && now.shivirs.some(({ id, name }) => name === (body as Shivir).name && !known.some((other) => other.id === id));
    }) : await request();
    setFeedback(ok ? "saved" : created?.error === "invalid_manager" ? "manager" : status === 400 ? "invalid" : "unavailable");
    setWorking(false);
    if (ok) onSaved(adding ? created?.id ?? null : undefined);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const value = (name: string) => String(fields.get(name) ?? "").trim() || null;
    void run(`/admin/shivir-details${shivir ? `/${shivir.id}` : ""}`,
      {
        name: value("name") ?? "", place: value("place"), state: value("state"), city: value("city"), startsOn: value("startsOn"), endsOn: value("endsOn"),
        ...(!shivir && value("managerId") && { managerId: value("managerId") }),
      }, shivir ? "PATCH" : "POST");
  }

  return (
    <div className="staff-registration shivir-editor">
      <form className="staff-form" onSubmit={submit}>
        <fieldset className="plain-fieldset" disabled={working || shivir?.archived}>
          <div className="field-row">
            <div className="form-field"><label htmlFor="details-name">{text.name}</label><input id="details-name" name="name" enterKeyHint="next" autoComplete="off" maxLength={120} required defaultValue={shivir?.name} /></div>
            <div className="form-field"><label htmlFor="details-place">{text.place}</label><input id="details-place" name="place" enterKeyHint="next" autoComplete="off" maxLength={120} defaultValue={shivir?.place ?? ""} /></div>
          </div>
          <LocationFields locale={locale} failed={copy.failed} saved={shivir} />
          <div className="field-row">
            <DateField id="details-starts" label={text.starts} locale={locale} name="startsOn" defaultValue={shivir?.startsOn ?? ""} />
            <DateField id="details-ends" label={text.ends} locale={locale} name="endsOn" defaultValue={shivir?.endsOn ?? ""} />
          </div>
          {!shivir && <ManagerField locale={locale} active={active} />}
        </fieldset>
        <div className="form-actions">
          {!shivir?.archived && <button type="submit" aria-busy={working} disabled={working}>{shivir ? text.save : text.submitCreate}</button>}
          {shivir?.canArchive && <button type="button" className="secondary" disabled={working} onClick={() => {
            if (shivir.archived || window.confirm(text.archiveConfirm)) void run(`/admin/shivir-details/${shivir.id}/archive`, { archived: !shivir.archived });
          }}>{shivir.archived ? text.restore : text.archive}</button>}
        </div>
      </form>
      {feedback && <p role={feedback === "saved" ? "status" : "alert"} className={feedback === "saved" ? "success-message" : undefined}>
        {feedback === "invalid" ? text.invalid : feedback === "manager" ? roleMessages[locale].managerGone : copy[feedback]}</p>}
      {shivir && !shivir.archived && <ShivirSetup shivirId={shivir.id} locale={locale} />}
    </div>
  );
}

// The hidden fields keep the saved city even while the lists are still loading, or could not be loaded.
function LocationFields({ locale, failed, saved }: { locale: Locale; failed: string; saved?: Shivir }) {
  const [state, setState] = useState(saved?.state ?? "");
  const [city, setCity] = useState(saved?.city ?? "");
  const labels = profileMessages[locale];
  const states = useLocations<State[]>("", "states");
  const cities = useLocations<string[]>(state ? `?state=${encodeURIComponent(state)}` : "", "cities");
  const names = Array.isArray(cities.data) ? cities.data : null;
  return (
    <>
      <input type="hidden" name="state" value={state} />
      <input type="hidden" name="city" value={city} />
      <div className="field-row">
        <div className="form-field">
          <label htmlFor="details-state">{labels.state}</label>
          <select id="details-state" value={state} disabled={!Array.isArray(states.data)} onChange={(event) => { setState(event.target.value); setCity(""); }}>
            <option value="">{labels.chooseState}</option>
            {Array.isArray(states.data) && states.data.map(({ code, name, nameHi }) => <option key={code} value={code}>{locale === "hi" ? nameHi : name}</option>)}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="details-city">{labels.city}</label>
          <select id="details-city" required={Boolean(state)} value={names ? city : ""} disabled={!state || !names} onChange={(event) => setCity(event.target.value)}>
            <option value="">{labels.chooseCity}</option>
            {names?.map((name) => <option key={name}>{name}</option>)}
          </select>
        </div>
      </div>
      {(states.data === "error" || cities.data === "error") && (
        <CouldNotLoad small onRetry={() => { if (states.data === "error") states.retry(); if (cities.data === "error") cities.retry(); }}>{failed}</CouldNotLoad>
      )}
    </>
  );
}

function ManagerField({ locale, active }: { locale: Locale; active: boolean }) {
  const [person, setPerson] = useState<FoundPerson | null>(null);
  const text = roleMessages[locale];
  if (!person) return (
    <div className="form-field">
      <PeopleSearch id="details-manager" label={text.manager} locale={locale} active={active}>
        {(people) => (
          <ul className="staff-list">
            {people.filter(({ self }) => !self).map((found) => (
              <li key={found.id}><PersonLine person={found} />
                <button type="button" className="secondary" aria-label={fill(text.chooseFor, { name: found.name })} onClick={() => setPerson(found)}>{text.choose}</button></li>
            ))}
          </ul>
        )}
      </PeopleSearch>
    </div>
  );
  return (
    <div className="form-field" role="group" aria-label={text.manager}>
      <span>{text.manager}</span>
      <input type="hidden" name="managerId" value={person.id} />
      <div className="manager-chosen"><PersonLine person={person} />
        <button type="button" className="round-button" aria-label={fill(text.takeOut, { name: person.name })} onClick={() => setPerson(null)}><Icon name="close" /></button></div>
      <p className="auth-hint">{text.managerHint}</p>
    </div>
  );
}
