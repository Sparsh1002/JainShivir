"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AttendanceMessages } from "../_i18n/attendance-messages";
import { guardianPhoneMessages } from "../_i18n/guardian-phone";
import { interfaceMessages } from "../_i18n/interface-messages";
import type { Locale } from "../_i18n/messages";
import type { ParentLinkMessages } from "../_i18n/parent-link-messages";
import { phoneMessages } from "../_i18n/phone-messages";
import type { RegistrationMessages } from "../_i18n/registration-messages";
import { sessionFetch } from "../api-url";
import { DailyRosterPanel } from "./attendance-panel";
import { Icon } from "./icon";
import { InviteParent } from "./parent-linking";
import { emptyPhoneDraft, normalizeSignInPhone, phoneDraftAfterInput, type PhoneDraft } from "./phone-number";
import { PhoneNumberFields } from "./phone-number-fields";
import type { ShivirAccess } from "./workspace-access";

type Copy = RegistrationMessages;
type Child = { id: string; displayName: string; parentPhone?: string | null };
type Page = { children: Child[]; nextOffset: number | null };
type ErrorKey = "invalid" | "unavailable" | "forbidden" | "sessionEnded";
type Notice = "added" | "updated";

const pageSize = 30;
const cleanName = (value: string) => value.normalize("NFC").trim().replace(/\s+/gu, " ");
const responseError = (response: Response): ErrorKey => {
  if (response.status === 400) return "invalid";
  if (response.status === 401) return "sessionEnded";
  if (response.status === 404) return "forbidden";
  return "unavailable";
};

function write(path: string, method: "POST" | "PATCH", body: object) {
  return sessionFetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function StaffRegistration({ scopes, copy, invitation, attendance, tap, locale, rosterLocked, onRosterPending }: {
  scopes: ShivirAccess[];
  copy: Copy;
  invitation: ParentLinkMessages;
  attendance: AttendanceMessages;
  tap: AttendanceMessages;
  locale: Locale;
  rosterLocked: boolean;
  onRosterPending: (pending: boolean) => void;
}) {
  const [selectedShivir, setSelectedShivir] = useState("");
  const [tool, setTool] = useState<"registration" | "attendance" | "tap">("registration");

  const shivirId = scopes.find(({ id }) => id === selectedShivir)?.id ?? scopes[0]?.id;
  if (!shivirId) return null;

  const tools = {
    registration: { heading: copy.heading, icon: "register" },
    attendance: { heading: attendance.heading, icon: "attendance" },
    tap: { heading: tap.heading, icon: "book" },
  } as const;
  const active = tools[tool];

  return (
    <section className="staff-registration" aria-labelledby="staff-tool-heading">
      <div className="staff-header">
        <div className="account-heading">
          <span className="feature-icon"><Icon name={active.icon} /></span>
          <div className="staff-title">
            <p>{attendance.staffTools}</p>
            <h2 id="staff-tool-heading">{active.heading}</h2>
          </div>
        </div>
        <div className="form-field">
          <label htmlFor="registration-shivir">{copy.chooseShivir}</label>
          <select id="registration-shivir" value={shivirId} disabled={rosterLocked}
            onChange={(event) => setSelectedShivir(event.target.value)}>
            {scopes.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
          </select>
        </div>
      </div>
      <div className="form-actions staff-tool-switch" role="group" aria-label={attendance.staffTools}>
        {(["registration", "attendance", "tap"] as const).map((value) => (
          <button key={value} type="button"
            aria-pressed={tool === value} disabled={rosterLocked && tool !== value}
            onClick={() => setTool(value)}>
            <Icon name={tools[value].icon} />
            {value === "registration" ? interfaceMessages[locale].childrenTool : tools[value].heading}
          </button>
        ))}
      </div>
      {tool === "registration" ? (
        <Roster key={shivirId} path={`/shivirs/${shivirId}/children`} copy={copy} invitation={invitation} locale={locale} />
      ) : (
        <DailyRosterPanel key={`${shivirId}:${tool}`} shivirId={shivirId} kind={tool} locale={locale}
          copy={tool === "attendance" ? attendance : tap} locked={rosterLocked} onPendingChange={onRosterPending} />
      )}
    </section>
  );
}

function Roster({ path, copy, invitation, locale }: { path: string; copy: Copy; invitation: ParentLinkMessages; locale: Locale }) {
  const [search, setSearch] = useState("");
  const [request, setRequest] = useState({ search: "", offset: 0 });
  const [result, setResult] = useState<{ request: typeof request; data: Page | ErrorKey } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [newChild, setNewChild] = useState<Child | null>(null);
  const page = result?.request === request ? result.data : null;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const query = new URLSearchParams({ search: request.search, offset: String(request.offset) });
      try {
        const response = await sessionFetch(`${path}?${query}`, { signal: controller.signal });
        const data = response.ok ? await response.json() as Page : responseError(response);
        if (!controller.signal.aborted) setResult({ request, data });
      } catch {
        if (!controller.signal.aborted) setResult({ request, data: "unavailable" });
      }
    })();
    return () => controller.abort();
  }, [path, request]);

  function showName(name: string) {
    setSearch(name);
    setRequest({ search: name, offset: 0 });
  }

  function saved(action: Notice, name: string) {
    setNotice(action);
    showName(name);
  }

  return (
    <div className="staff-roster">
      <div className="registration-entry">
        <RegistrationForm path={path} copy={copy} locale={locale} onSaved={(child) => {
          setNewChild(child);
          saved("added", child.displayName);
        }} onMatch={(name) => {
          setNotice(null);
          showName(name);
        }} />
        {notice && <p className="success-message" role="status">
          {copy[notice]} {notice === "added" && newChild && <strong><bdi>{newChild.displayName}</bdi></strong>}
        </p>}
        {notice === "added" && newChild && (
          <div className="roster-actions form-actions">
            <InviteParent key={newChild.id} childPath={`${path}/${newChild.id}`} childName={newChild.displayName} copy={invitation} />
          </div>
        )}
      </div>
      <div className="registration-results">
        <h3>{copy.results}</h3>
        <form className="staff-form" onSubmit={(event) => {
          event.preventDefault();
          setNotice(null);
          setRequest({ search: cleanName(search), offset: 0 });
        }}>
          <label htmlFor="roster-search">{copy.searchLabel}</label>
          <div className="form-actions">
            <input id="roster-search" type="search" value={search} maxLength={120}
              onChange={(event) => setSearch(event.target.value)} />
            <button type="submit" className="secondary">{copy.search}</button>
          </div>
        </form>
        {!page ? (
          <p role="status">{copy.loading}</p>
        ) : typeof page === "string" ? (
          <>
            <p role="alert">{copy[page]}</p>
            {page === "unavailable" && <button type="button" onClick={() => setRequest({ ...request })}>{copy.retry}</button>}
          </>
        ) : (
          <>
            {page.children.length ? (
              <ul className="staff-list">
                {page.children.map((child) =>
                  <RosterChild key={child.id} path={`${path}/${child.id}`} child={child} copy={copy} invitation={invitation} locale={locale}
                    onSaved={(name) => saved("updated", name)} />)}
              </ul>
            ) : <p role="status">{copy.empty}</p>}
            {(request.offset > 0 || page.nextOffset !== null) && (
              <div className="form-actions">
                <button type="button" className="secondary" disabled={!request.offset} onClick={() =>
                  setRequest({ ...request, offset: Math.max(0, request.offset - pageSize) })}>{copy.previous}</button>
                <button type="button" className="secondary" disabled={page.nextOffset === null} onClick={() => {
                  if (page.nextOffset !== null) setRequest({ ...request, offset: page.nextOffset });
                }}>{copy.next}</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function RegistrationForm({ path, copy, locale, onSaved, onMatch }: {
  path: string; copy: Copy; locale: Locale; onSaved: (child: Child) => void; onMatch: (name: string) => void;
}) {
  const [name, setName] = useState("");
  const [working, setWorking] = useState(false);
  const [outcome, setOutcome] = useState<ErrorKey | "sameName" | null>(null);
  const [phone, setPhone] = useState(emptyPhoneDraft);
  const [confirmed, setConfirmed] = useState(false);
  const [phoneError, setPhoneError] = useState(false);
  const pending = useRef<{ name: string; phone: string | null; id: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const displayName = cleanName(name);
    if (!displayName) {
      setOutcome("invalid");
      return;
    }
    const parentPhone = phone.number.trim() ? normalizeSignInPhone(phone) : null;
    if (phone.number.trim() && (!parentPhone || !confirmed)) {
      setPhoneError(true);
      return;
    }

    const allowSameName = outcome === "sameName";
    setWorking(true);
    if (!allowSameName) setOutcome(null);
    try {
      if (pending.current?.name !== displayName || pending.current.phone !== parentPhone) {
        pending.current = { name: displayName, phone: parentPhone, id: crypto.randomUUID() };
      }
      const response = await write(path, "POST", {
        displayName, requestId: pending.current.id, allowSameName,
        ...(parentPhone && { parentPhone, parentPhoneConfirmed: true }),
      });
      if (response.status === 409) {
        setOutcome("sameName");
        onMatch(displayName);
      } else if (response.ok) {
        const { child }: { child: Child } = await response.json();
        pending.current = null;
        setName("");
        setPhone(emptyPhoneDraft);
        setConfirmed(false);
        setPhoneError(false);
        setOutcome(null);
        onSaved(child);
      } else {
        setOutcome(responseError(response));
      }
    } catch {
      setOutcome("unavailable");
    } finally {
      setWorking(false);
    }
  }

  return (
    <form className="staff-form" onSubmit={submit}>
      <div className="form-field">
        <label htmlFor="register-child-name">{copy.name}</label>
        <input id="register-child-name" maxLength={120} required value={name} disabled={working}
          onChange={(event) => { setName(event.target.value); setOutcome(null); }} />
      </div>
      <GuardianPhoneFields id="register-parent" locale={locale} phone={phone} confirmed={confirmed} working={working}
        error={phoneError} onPhone={(value) => { setPhone(value); setConfirmed(false); setPhoneError(false); }}
        onConfirmed={setConfirmed} />
      {outcome && <p role="alert">{copy[outcome]}</p>}
      <button type="submit" disabled={working}>
        {working ? copy.saving : outcome === "sameName" ? copy.confirm : copy.add}
      </button>
    </form>
  );
}

function RosterChild({ path, child, copy, invitation, locale, onSaved }: {
  path: string; child: Child; copy: Copy; invitation: ParentLinkMessages; locale: Locale; onSaved: (name: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const fieldId = `child-name-${child.id}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const displayName = cleanName(draft ?? "");
    if (!displayName) {
      setError("invalid");
      return;
    }
    setWorking(true);
    setError(null);
    try {
      const response = await write(path, "PATCH", { displayName });
      if (!response.ok) setError(responseError(response));
      else {
        const { child: saved }: { child: Child } = await response.json();
        onSaved(saved.displayName);
      }
    } catch {
      setError("unavailable");
    } finally {
      setWorking(false);
    }
  }

  return (
    <li>
      <div>
        <p>{child.displayName}</p>
        <small>{copy.reference}: <code>{child.id.slice(-8)}</code></small>
      </div>
      {draft === null ? (
        <div className="roster-actions form-actions">
          <button type="button" className="secondary" aria-label={`${copy.edit}: ${child.displayName}`}
            onClick={() => setDraft(child.displayName)}>{copy.edit}</button>
          <InviteParent childPath={path} childName={child.displayName} copy={invitation} />
          <GuardianPhoneEditor path={path} child={child} copy={copy} locale={locale} onSaved={() => onSaved(child.displayName)} />
        </div>
      ) : (
        <form className="staff-form" onSubmit={submit}>
          <div className="form-field">
            <label htmlFor={fieldId}>{copy.name}</label>
            <input id={fieldId} maxLength={120} required value={draft} disabled={working}
              onChange={(event) => { setDraft(event.target.value); setError(null); }} />
          </div>
          {error && <p role="alert">{copy[error]}</p>}
          <div className="form-actions">
            <button type="submit" disabled={working}>{working ? copy.saving : copy.save}</button>
            <button type="button" className="secondary" disabled={working} onClick={() => {
              setDraft(null);
              setError(null);
            }}>{copy.cancel}</button>
          </div>
        </form>
      )}
    </li>
  );
}

function GuardianPhoneFields({ id, locale, phone, confirmed, working, error, onPhone, onConfirmed }: {
  id: string; locale: Locale; phone: PhoneDraft; confirmed: boolean; working: boolean; error: boolean;
  onPhone: (value: PhoneDraft) => void; onConfirmed: (value: boolean) => void;
}) {
  const copy = guardianPhoneMessages[locale];
  return (
    <div className="form-field">
      <PhoneNumberFields id={id} locale={locale} copy={{ ...phoneMessages[locale], number: copy.label, hint: copy.hint }}
        value={phone} disabled={working} required={false} error={error ? copy.invalid : null} onChange={onPhone} />
      {phone.number.trim() && (
        <label className="signup-acknowledgement">
          <input type="checkbox" required disabled={working} checked={confirmed}
            onChange={(event) => onConfirmed(event.target.checked)} />
          {copy.confirm}
        </label>
      )}
    </div>
  );
}

function GuardianPhoneEditor({ path, child, copy, locale, onSaved }: {
  path: string; child: Child; copy: Copy; locale: Locale; onSaved: () => void;
}) {
  const labels = guardianPhoneMessages[locale];
  const [phone, setPhone] = useState(() => phoneDraftAfterInput(emptyPhoneDraft, child.parentPhone ?? ""));
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<ErrorKey | "phone" | null>(null);
  const [working, setWorking] = useState(false);

  async function save(remove: boolean) {
    const parentPhone = remove ? null : normalizeSignInPhone(phone);
    if (!remove && (!parentPhone || !confirmed)) {
      setError("phone");
      return;
    }
    setWorking(true);
    setError(null);
    try {
      const response = await write(`${path}/parent-phone`, "PATCH", {
        parentPhone, ...(parentPhone && { parentPhoneConfirmed: true }),
      });
      if (response.ok) onSaved();
      else setError(responseError(response));
    } catch {
      setError("unavailable");
    } finally {
      setWorking(false);
    }
  }

  return (
    <details className="account-disclosure">
      <summary>{labels.edit}</summary>
      <form className="staff-form" onSubmit={(event) => { event.preventDefault(); void save(false); }}>
        <GuardianPhoneFields id={`parent-${child.id}`} locale={locale} phone={phone} confirmed={confirmed} working={working}
          error={error === "phone"} onPhone={(value) => { setPhone(value); setConfirmed(false); setError(null); }}
          onConfirmed={setConfirmed} />
        {error && error !== "phone" && <p role="alert">{copy[error]}</p>}
        <div className="form-actions">
          <button type="submit" disabled={working}>{working ? copy.saving : copy.save}</button>
          {child.parentPhone && (
            <button type="button" className="secondary" disabled={working} onClick={() => void save(true)}>{labels.remove}</button>
          )}
        </div>
      </form>
    </details>
  );
}
