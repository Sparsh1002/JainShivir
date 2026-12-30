"use client";

import { useRef, useState, type FormEvent } from "react";
import { guardianPhoneMessages } from "../_i18n/guardian-phone";
import type { Locale } from "../_i18n/messages";
import { phoneMessages } from "../_i18n/phone-messages";
import type { RegistrationMessages } from "../_i18n/registration-messages";
import { Avatar } from "./avatar";
import { firstBirthDate } from "./birth-date";
import { DateField } from "./date-field";
import { indiaDay } from "./dates";
import { Icon } from "./icon";
import { emptyPhoneDraft, normalizeSignInPhone, phoneDraftAfterInput, showPhone, type PhoneDraft } from "./phone-number";
import { PhoneNumberFields } from "./phone-number-fields";
import { fill, send, type Sent } from "./resource";
import { Unsaved } from "./trouble";

type Copy = RegistrationMessages;
export type Child = {
  id: string; displayName: string; groupId?: string | null; parentPhone?: string | null; parentSignedIn?: boolean;
  // People who still see this child through a code from before, and whether someone said that it is not their child.
  oldParents?: string[]; refused?: boolean;
};
export type ErrorKey = "invalid" | "unavailable" | "forbidden" | "sessionEnded";
type Answer = { child?: Child; error?: string };

export const cleanName = (value: string) => value.normalize("NFC").trim().replace(/\s+/gu, " ");
export function errorOf(status: number): ErrorKey {
  if (status === 400) return "invalid";
  if (status === 401) return "sessionEnded";
  return status === 404 ? "forbidden" : "unavailable";
}
const alreadyThere = ({ status, data }: Sent<Answer>) => status === 409 && data?.error === "already_registered" ? data.child ?? null : null;

function Problem({ error, copy }: { error: ErrorKey; copy: Copy }) {
  return <p role="alert">{error === "unavailable" ? <Unsaved>{copy.unavailable}</Unsaved> : copy[error]}</p>;
}

export function RegistrationForm({ path, copy, locale, onSaved, onMatch }: {
  path: string; copy: Copy; locale: Locale; onSaved: (child: Child) => void; onMatch: (name: string) => void;
}) {
  const labels = guardianPhoneMessages[locale];
  const [name, setName] = useState("");
  const [phone, setPhone] = useState(emptyPhoneDraft);
  const [confirmed, setConfirmed] = useState(false);
  const [birthDate, setBirthDate] = useState("");
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<ErrorKey | "sameName" | "phone" | "birth" | null>(null);
  // The same name with the same number is already here. Only a birth date can tell a second child apart.
  const [existing, setExisting] = useState<Child | null>(null);
  const pending = useRef<{ key: string; id: string } | null>(null);

  function changed() {
    setProblem(null);
    setExisting(null);
    setBirthDate("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const displayName = cleanName(name);
    const parentPhone = normalizeSignInPhone(phone);
    if (!displayName) return setProblem("invalid");
    if (!parentPhone || !confirmed) return setProblem("phone");

    const allowSameName = problem === "sameName" || Boolean(existing);
    const key = JSON.stringify([displayName, parentPhone, birthDate]);
    if (pending.current?.key !== key) pending.current = { key, id: crypto.randomUUID() };
    setWorking(true);
    const result = await send<Answer>(path, {
      displayName, requestId: pending.current.id, parentPhone, parentPhoneConfirmed: true, allowSameName, ...(birthDate && { birthDate }),
    });
    setWorking(false);
    const there = alreadyThere(result);
    if (there) {
      setProblem(null);
      setExisting(there);
      onMatch(there.displayName);
    } else if (result.status === 409) {
      setProblem("sameName");
      onMatch(displayName);
    } else if (result.ok && result.data?.child) {
      pending.current = null;
      setName("");
      setPhone(emptyPhoneDraft);
      setConfirmed(false);
      changed();
      onSaved(result.data.child);
    } else {
      const reason = result.data?.error;
      setProblem(reason === "parent_phone_required" || reason === "invalid_parent_phone" ? "phone" : reason === "invalid_birth_date" ? "birth" : errorOf(result.status));
    }
  }

  return (
    <form className="staff-form" onSubmit={(event) => void submit(event)}>
      <div className="form-field">
        <label htmlFor="register-child-name">{copy.name}</label>
        <input id="register-child-name" enterKeyHint="next" autoCapitalize="words" autoComplete="off" maxLength={120} required value={name} disabled={working}
          onChange={(event) => { setName(event.target.value); changed(); }} />
      </div>
      <ParentNumber id="register-parent" locale={locale} phone={phone} confirmed={confirmed} working={working} error={problem === "phone"}
        onPhone={(value) => { setPhone(value); setConfirmed(false); changed(); }} onConfirmed={setConfirmed} />
      {existing && (
        <div className="same-child">
          <p role="alert"><Icon name="info" /><span>{fill(labels.already, { name: existing.displayName })}</span></p>
          <p>{labels.twin}</p>
          <DateField id="register-birth-date" label={labels.birth} locale={locale} birth="child" required min={firstBirthDate} max={indiaDay()} value={birthDate} disabled={working}
            onChange={(value) => { setBirthDate(value); setProblem(null); }} />
        </div>
      )}
      {problem === "sameName" ? <p role="alert">{copy.sameName}</p> : problem === "birth" ? <p role="alert">{labels.birthInvalid}</p>
        : problem && problem !== "phone" && <Problem error={problem} copy={copy} />}
      <button type="submit" aria-busy={working} disabled={working}>
        {working ? copy.saving : problem === "sameName" || existing ? copy.confirm : copy.add}
      </button>
    </form>
  );
}

export function RosterChild({ path, child, group, copy, locale, onSaved }: {
  path: string; child: Child; group?: string; copy: Copy; locale: Locale; onSaved: (name: string, what: "updated" | "phone") => void;
}) {
  const labels = guardianPhoneMessages[locale];
  const [open, setOpen] = useState<"name" | "phone" | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const close = () => setOpen(null);
  const old = child.oldParents ?? [];

  async function endOld() {
    if (working || !window.confirm(fill(labels.oldConfirm, { name: child.displayName }))) return;
    setWorking(true);
    setError(null);
    const { ok, status } = await send(`${path}/old-links/remove`);
    setWorking(false);
    if (ok) onSaved(child.displayName, "updated");
    else setError(errorOf(status));
  }

  return (
    <li>
      <div className="person"><Avatar name={child.displayName} /><div>
        <p>{child.displayName}</p>
        {child.parentPhone ? (
          <small className="parent-number"><bdi>{showPhone(child.parentPhone)}</bdi> <span>{child.parentSignedIn ? labels.signedIn : labels.notYet}</span></small>
        ) : <small className="needs-check"><Icon name="info" />{labels.missing}</small>}
        {child.refused && <small className="needs-check"><Icon name="info" />{labels.refused}</small>}
        {group && <span className="card-badge group-name">{group}</span>}
      </div></div>
      {open === null ? (
        <div className="roster-actions form-actions">
          <button type="button" className={child.parentPhone && !child.refused ? "secondary" : undefined} aria-label={`${child.parentPhone ? labels.edit : labels.add}: ${child.displayName}`}
            onClick={() => setOpen("phone")}><Icon name="phone" />{child.parentPhone ? labels.edit : labels.add}</button>
          <button type="button" className="secondary" aria-label={`${copy.edit}: ${child.displayName}`} onClick={() => setOpen("name")}>{copy.edit}</button>
        </div>
      ) : open === "name" ? <NameEditor path={path} child={child} copy={copy} locale={locale} onSaved={(name) => onSaved(name, "updated")} onClose={close} />
        : <NumberEditor path={path} child={child} copy={copy} locale={locale} onSaved={() => onSaved(child.displayName, "phone")} onClose={close} />}
      {old.length > 0 && (
        <div className="old-links">
          <small>{fill(labels.old, { names: old.join(", ") })}</small>
          <button type="button" className="auth-link" aria-busy={working} disabled={working} onClick={() => void endOld()}>{labels.oldRemove}</button>
        </div>
      )}
      {error && <Problem error={error} copy={copy} />}
    </li>
  );
}

function NameEditor({ path, child, copy, locale, onSaved, onClose }: { path: string; child: Child; copy: Copy; locale: Locale; onSaved: (name: string) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(child.displayName);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<ErrorKey | { already: string } | null>(null);
  const id = `child-name-${child.id}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const displayName = cleanName(draft);
    if (working) return;
    if (!displayName) return setProblem("invalid");
    setWorking(true);
    setProblem(null);
    const result = await send<Answer>(path, { displayName }, "PATCH");
    setWorking(false);
    const there = alreadyThere(result);
    if (there) setProblem({ already: there.displayName });
    else if (result.ok) onSaved(result.data?.child?.displayName ?? displayName);
    else setProblem(errorOf(result.status));
  }

  return (
    <form className="staff-form" onSubmit={(event) => void submit(event)}>
      <div className="form-field">
        <label htmlFor={id}>{copy.name}</label>
        <input id={id} enterKeyHint="done" autoCapitalize="words" autoComplete="off" maxLength={120} required value={draft} disabled={working}
          onChange={(event) => { setDraft(event.target.value); setProblem(null); }} />
      </div>
      {typeof problem === "string" ? <Problem error={problem} copy={copy} /> : problem && <p role="alert">{fill(guardianPhoneMessages[locale].already, { name: problem.already })}</p>}
      <div className="form-actions">
        <button type="submit" aria-busy={working} disabled={working}>{working ? copy.saving : copy.save}</button>
        <button type="button" className="secondary" disabled={working} onClick={onClose}>{copy.cancel}</button>
      </div>
    </form>
  );
}

function NumberEditor({ path, child, copy, locale, onSaved, onClose }: { path: string; child: Child; copy: Copy; locale: Locale; onSaved: () => void; onClose: () => void }) {
  const labels = guardianPhoneMessages[locale];
  const [phone, setPhone] = useState(() => phoneDraftAfterInput(emptyPhoneDraft, child.parentPhone ?? ""));
  const [confirmed, setConfirmed] = useState(false);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<ErrorKey | "phone" | { already: string } | null>(null);

  async function save(parentPhone: string | null) {
    if (working) return;
    setWorking(true);
    setProblem(null);
    const result = await send<Answer>(`${path}/parent-phone`, { parentPhone, ...(parentPhone && { parentPhoneConfirmed: true }) }, "PATCH");
    setWorking(false);
    const there = alreadyThere(result);
    if (there) setProblem({ already: there.displayName });
    else if (result.ok) onSaved();
    else setProblem(result.status === 400 ? "phone" : errorOf(result.status));
  }

  return (
    <form className="staff-form" onSubmit={(event) => {
      event.preventDefault();
      const parentPhone = normalizeSignInPhone(phone);
      if (parentPhone && confirmed) void save(parentPhone);
      else setProblem("phone");
    }}>
      <ParentNumber id={`parent-${child.id}`} locale={locale} phone={phone} confirmed={confirmed} working={working} error={problem === "phone"}
        onPhone={(value) => { setPhone(value); setConfirmed(false); setProblem(null); }} onConfirmed={setConfirmed} />
      {typeof problem === "string" ? problem !== "phone" && <Problem error={problem} copy={copy} />
        : problem && <p role="alert">{fill(labels.already, { name: problem.already })}</p>}
      <div className="form-actions">
        <button type="submit" aria-busy={working} disabled={working}>{working ? copy.saving : labels.save}</button>
        <button type="button" className="secondary" disabled={working} onClick={onClose}>{copy.cancel}</button>
        {child.parentPhone && <button type="button" className="auth-link" disabled={working}
          onClick={() => { if (window.confirm(fill(labels.removeConfirm, { name: child.displayName }))) void save(null); }}>{labels.remove}</button>}
      </div>
    </form>
  );
}

// One wrong digit would show the child to a stranger, so the whole number stands there large, to be read out and ticked.
function ParentNumber({ id, locale, phone, confirmed, working, error, onPhone, onConfirmed }: {
  id: string; locale: Locale; phone: PhoneDraft; confirmed: boolean; working: boolean; error: boolean;
  onPhone: (value: PhoneDraft) => void; onConfirmed: (value: boolean) => void;
}) {
  const labels = guardianPhoneMessages[locale];
  const number = normalizeSignInPhone(phone);
  return (
    <div className="form-field">
      <PhoneNumberFields id={id} locale={locale} copy={{ ...phoneMessages[locale], number: labels.label, hint: labels.hint }}
        value={phone} disabled={working} error={error && !number ? labels.invalid : null} onChange={onPhone} />
      {number && (
        <div className="number-check">
          <p><small>{labels.check}</small><strong><bdi>{showPhone(number)}</bdi></strong></p>
          <label className="signup-acknowledgement">
            <input type="checkbox" required disabled={working} checked={confirmed} onChange={(event) => onConfirmed(event.target.checked)} />
            {labels.confirm}
          </label>
        </div>
      )}
    </div>
  );
}
