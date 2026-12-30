"use client";

import { useState, type FormEvent } from "react";
import { accountMessages } from "../_i18n/account-messages";
import { learningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { phoneMessages } from "../_i18n/phone-messages";
import { setupMessages, type SetupMessages } from "../_i18n/setup-messages";
import { Icon } from "./icon";
import { emptyPhoneDraft, normalizeSignInPhone, phoneDraftAfterInput, showPhone } from "./phone-number";
import { PhoneNumberFields } from "./phone-number-fields";
import { Loading } from "./placeholders";
import { fill, send, useResource } from "./resource";
import { Sheet } from "./sheet";
import { SwitchRow } from "./switch-row";
import { CouldNotLoad, Unsaved } from "./trouble";

type SavedGroup = { id: string; name: string; children: number };
type TapType = { code: string; nameEn: string; nameHi: string; position: number | null; own: boolean; hidden: boolean; used: boolean };
type Contact = { name: string; phone: string };
type Setup = { groups: SavedGroup[]; tapTypes: TapType[]; absenceNotices: boolean; contact: Contact | null };
type Part = "groups" | "tap" | "absence" | "contact";
// "id" is null while a new one is being added.
type Editing = { part: "groups" | "tap" | "contact"; id: string | null } | null;
type Message = { part: Part; text: string; good: boolean } | null;

// The row on the Shivir's page and the sheet it opens. Everything here is optional.
export function ShivirSetup({ shivirId, locale }: { shivirId: string; locale: Locale }) {
  const [open, setOpen] = useState(false);
  const text = setupMessages[locale];
  return (
    <>
      <ul className="link-list">
        <li><button type="button" className="link-row" onClick={() => setOpen(true)}>
          <span className="feature-icon" data-tone="shivir"><Icon name="people" /></span>
          <span className="row-text">{text.open}<small>{text.openHint}</small></span><Icon name="arrow" />
        </button></li>
      </ul>
      {open && <SetupSheet shivirId={shivirId} locale={locale} onClose={() => setOpen(false)} />}
    </>
  );
}

function SetupSheet({ shivirId, locale, onClose }: { shivirId: string; locale: Locale; onClose: () => void }) {
  const base = `/shivirs/${shivirId}`;
  const text = setupMessages[locale];
  const learning = learningMessages[locale];
  const { data, failed, trouble, reload } = useResource<Setup>(`${base}/setup`);
  const [editing, setEditing] = useState<Editing>(null);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const nameOf = ({ nameEn, nameHi }: TapType) => locale === "hi" ? nameHi : nameEn;

  async function run(part: Part, path: string, body?: object, method = "POST") {
    if (working) return;
    setWorking(true);
    setMessage(null);
    const { ok, data: reply } = await send<{ error?: string }>(`${base}${path}`, body, method);
    setWorking(false);
    setMessage({ part, good: ok, text: ok ? text.saved : text.problems[reply?.error as keyof SetupMessages["problems"]] ?? learning.unavailable });
    if (!ok) return;
    setEditing(null);
    reload();
  }
  function edit(next: Editing) {
    setMessage(null);
    setEditing(next);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const fields = new FormData(event.currentTarget);
    const value = (name: string) => String(fields.get(name) ?? "").trim();
    const { part, id } = editing;
    const body = part === "groups" ? { name: value("name") } : { nameEn: value("nameEn"), nameHi: value("nameHi"), position: value("position") ? Number(value("position")) : null };
    void run(part, `/${part === "groups" ? "groups" : "tap-types"}${id ? `/${id}` : ""}`, body, id ? "PATCH" : "POST");
  }

  const note = (part: Part) => message?.part === part && (
    <p role={message.good ? "status" : "alert"} className={message.good ? "success-message" : "inline-notice"}><Unsaved only={learning.unavailable}>{message.text}</Unsaved></p>
  );
  const buttons = (remove?: { label: string; ask: string; path: string }) => (
    <div className="form-actions">
      <button type="submit" aria-busy={working} disabled={working}><Icon name="check" />{text.save}</button>
      <button type="button" className="secondary" disabled={working} onClick={() => edit(null)}>{text.cancel}</button>
      {remove && editing && <button type="button" className="secondary" disabled={working} onClick={() => {
        if (window.confirm(remove.ask)) void run(editing.part, remove.path);
      }}><Icon name="trash" />{remove.label}</button>}
    </div>
  );
  const groupForm = (group?: SavedGroup) => (
    <form className="setup-form" onSubmit={submit}>
      <div className="form-field"><label htmlFor="setup-group">{text.groups.name}</label>
        <input id="setup-group" name="name" enterKeyHint="done" autoComplete="off" maxLength={40} placeholder={text.groups.nameHint} required autoFocus defaultValue={group?.name} /></div>
      {buttons(group && { label: text.groups.remove, ask: fill(text.groups.removeConfirm, { name: group.name }), path: `/groups/${group.id}/remove` })}
    </form>
  );
  const tapForm = (type?: TapType) => (
    <form className="setup-form" onSubmit={submit}>
      <div className="field-row">
        <div className="form-field"><label htmlFor="setup-tap-hi">{text.tap.nameHi}</label>
          <input id="setup-tap-hi" name="nameHi" enterKeyHint="next" autoComplete="off" maxLength={40} placeholder={text.tap.nameHiHint} required readOnly={type?.used} defaultValue={type?.nameHi} /></div>
        <div className="form-field"><label htmlFor="setup-tap-en">{text.tap.nameEn}</label>
          <input id="setup-tap-en" name="nameEn" enterKeyHint="next" autoComplete="off" maxLength={40} placeholder={text.tap.nameEnHint} required readOnly={type?.used} defaultValue={type?.nameEn} /></div>
      </div>
      <div className="form-field"><label htmlFor="setup-tap-place">{text.tap.position}</label>
        <input id="setup-tap-place" name="position" type="number" inputMode="numeric" enterKeyHint="done" min={1} max={99} defaultValue={type?.position ?? ""} /></div>
      {type?.used && <p className="role-hint">{text.tap.fixed}</p>}
      {buttons(type && !type.used ? { label: text.tap.remove, ask: fill(text.tap.removeConfirm, { name: nameOf(type) }), path: `/tap-types/${type.code}/remove` } : undefined)}
    </form>
  );
  const isOpen = (part: "groups" | "tap" | "contact", id: string | null) => editing?.part === part && editing.id === id;

  return (
    <Sheet title={text.open} close={accountMessages[locale].close} onClose={onClose}>
      {!data ? failed
        ? <CouldNotLoad trouble={trouble} onRetry={reload}>{learning.failed}</CouldNotLoad>
        : <Loading label={learning.loading} shape="setup" />
        : (
          <div className="setup">
            <section aria-labelledby="setup-groups">
              <h3 id="setup-groups">{text.groups.heading}</h3>
              <p className="role-hint">{text.groups.hint}</p>
              {data.groups.length ? (
                <ul className="setup-list">
                  {data.groups.map((group) => (
                    <li key={group.id}>
                      {isOpen("groups", group.id) ? groupForm(group) : (
                        <div className="setup-row">
                          <span className="row-text">{group.name}<small>{fill(text.groups.children, { count: group.children })}</small></span>
                          <button type="button" className="round-button" aria-label={`${text.groups.edit}: ${group.name}`} disabled={working} onClick={() => edit({ part: "groups", id: group.id })}><Icon name="pencil" /></button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <p>{text.groups.none}</p>}
              {isOpen("groups", null) ? groupForm()
                : <button type="button" className="secondary" disabled={working} onClick={() => edit({ part: "groups", id: null })}><Icon name="plus" />{text.groups.add}</button>}
              {note("groups")}
            </section>
            <section aria-labelledby="setup-tap">
              <h3 id="setup-tap">{text.tap.heading}</h3>
              <p className="role-hint">{text.tap.hint}</p>
              <ul className="setup-list">
                {data.tapTypes.map((type) => (
                  <li key={type.code}>
                    {isOpen("tap", type.code) ? tapForm(type) : (
                      <div className="setup-row">
                        <span className="row-text">{nameOf(type)}</span>
                        {type.own && <button type="button" className="round-button" aria-label={`${text.tap.edit}: ${nameOf(type)}`} disabled={working} onClick={() => edit({ part: "tap", id: type.code })}><Icon name="pencil" /></button>}
                        <button type="button" role="switch" className="switch-button" aria-checked={!type.hidden} aria-label={fill(text.tap.show, { name: nameOf(type) })} disabled={working}
                          onClick={() => void run("tap", `/tap-types/${type.code}/hidden`, { hidden: !type.hidden })}><span className="switch" aria-hidden="true" /></button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {isOpen("tap", null) ? tapForm()
                : <button type="button" className="secondary" disabled={working} onClick={() => edit({ part: "tap", id: null })}><Icon name="plus" />{text.tap.add}</button>}
              {note("tap")}
            </section>
            <section aria-labelledby="setup-absence">
              <h3 id="setup-absence">{text.absence.heading}</h3>
              <ul className="link-list">
                <SwitchRow icon="bell" tone="family" label={text.absence.label} hint={text.absence.hint} checked={data.absenceNotices} disabled={working}
                  onToggle={() => void run("absence", "/absence-notices", { on: !data.absenceNotices })} />
              </ul>
              {note("absence")}
            </section>
            <section aria-labelledby="setup-contact">
              <h3 id="setup-contact">{text.contact.heading}</h3>
              <p className="role-hint">{text.contact.hint}</p>
              {isOpen("contact", null) ? (
                <ContactForm contact={data.contact} locale={locale} working={working} onCancel={() => edit(null)} onSave={(contact) => void run("contact", "/contact", { contact })} />
              ) : <>
                {data.contact ? <p>{data.contact.name}<br /><bdi>{showPhone(data.contact.phone)}</bdi></p> : <p>{text.contact.none}</p>}
                <button type="button" className="secondary" disabled={working} onClick={() => edit({ part: "contact", id: null })}><Icon name={data.contact ? "pencil" : "plus"} />{data.contact ? text.contact.edit : text.contact.add}</button>
              </>}
              {note("contact")}
            </section>
          </div>
        )}
    </Sheet>
  );
}

function ContactForm({ contact, locale, working, onSave, onCancel }: { contact: Contact | null; locale: Locale; working: boolean; onSave: (contact: Contact | null) => void; onCancel: () => void }) {
  const text = setupMessages[locale];
  const [name, setName] = useState(contact?.name ?? "");
  const [phone, setPhone] = useState(() => phoneDraftAfterInput(emptyPhoneDraft, contact?.phone ?? ""));
  const [wrong, setWrong] = useState(false);
  return (
    <form className="setup-form" onSubmit={(event) => {
      event.preventDefault();
      const number = normalizeSignInPhone(phone);
      if (number) onSave({ name: name.trim(), phone: number });
      else setWrong(true);
    }}>
      <div className="form-field"><label htmlFor="setup-contact-name">{text.contact.name}</label>
        <input id="setup-contact-name" enterKeyHint="next" autoComplete="off" autoCapitalize="words" maxLength={40} required value={name} disabled={working} onChange={(event) => setName(event.target.value)} /></div>
      <PhoneNumberFields id="setup-contact-phone" locale={locale} copy={{ ...phoneMessages[locale], number: text.contact.number, hint: text.contact.numberHint }}
        value={phone} disabled={working} error={wrong ? text.problems.invalid_phone : null} onChange={(value) => { setPhone(value); setWrong(false); }} />
      <div className="form-actions">
        <button type="submit" aria-busy={working} disabled={working}><Icon name="check" />{text.save}</button>
        <button type="button" className="secondary" disabled={working} onClick={onCancel}>{text.cancel}</button>
        {contact && <button type="button" className="secondary" disabled={working} onClick={() => { if (window.confirm(text.contact.removeConfirm)) onSave(null); }}><Icon name="trash" />{text.contact.remove}</button>}
      </div>
    </form>
  );
}
