"use client";

import { useRef, useState, type FormEvent } from "react";
import { accountMessages } from "../_i18n/account-messages";
import { childMessages } from "../_i18n/child-messages";
import { guardianPhoneMessages } from "../_i18n/guardian-phone";
import type { Locale } from "../_i18n/messages";
import { phoneMessages } from "../_i18n/phone-messages";
import type { RegistrationMessages } from "../_i18n/registration-messages";
import { ChildEditor, ChildFields, CropStep, DetailProblem, problemOf } from "./child-details";
import { ageText, classText, cleanName, detailsOf, emptyChild, type ChildDetails, type ChildDraft } from "./child-draft";
import { ChildFace, usePhotoDraft } from "./child-photo";
import { indiaDay } from "./dates";
import { Icon } from "./icon";
import { emptyPhoneDraft, normalizeSignInPhone, phoneDraftAfterInput, showPhone, type PhoneDraft } from "./phone-number";
import { PhoneNumberFields } from "./phone-number-fields";
import { fill, send, type Sent } from "./resource";
import { Sheet } from "./sheet";
import { Unsaved } from "./trouble";
import { useSheetPlace } from "./use-sheet-place";

type Copy = RegistrationMessages;
export type Child = ChildDetails & {
  id: string; photo?: string | null; groupId?: string | null; parentPhone?: string | null; parentSignedIn?: boolean;
  // People who still see this child through a code from before, and whether someone said that it is not their child.
  oldParents?: string[]; refused?: boolean;
};
export type ErrorKey = "invalid" | "unavailable" | "forbidden" | "sessionEnded";
type Answer = { child?: Child; error?: string };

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
  const text = childMessages[locale];
  const [draft, setDraft] = useState(emptyChild);
  const photo = usePhotoDraft({ path, version: null });
  const [phone, setPhone] = useState(emptyPhoneDraft);
  const [confirmed, setConfirmed] = useState(false);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<Parameters<typeof DetailProblem>[0]["problem"] | "sameName" | "phone" | null>(null);
  // The same name with the same number is already here. Only a birth date can tell a second child apart.
  const [existing, setExisting] = useState<Child | null>(null);
  const [photoLost, setPhotoLost] = useState(false);
  const pending = useRef<{ key: string; id: string } | null>(null);
  useSheetPlace(photo.opened !== null, photo.close);

  // Another name or number is another question about who is already here. The other details leave the answer as it is.
  function changed() {
    setProblem(null);
    setExisting(null);
    setPhotoLost(false);
  }
  function change(part: Partial<ChildDraft>) {
    setDraft({ ...draft, ...part });
    if ("displayName" in part) changed();
    else if (problem !== "sameName") setProblem(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const displayName = cleanName(draft.displayName);
    const parentPhone = normalizeSignInPhone(phone);
    if (!displayName) return setProblem("name");
    if (!parentPhone || !confirmed) return setProblem("phone");

    const allowSameName = problem === "sameName" || Boolean(existing);
    const details = detailsOf(draft);
    const key = JSON.stringify([details, parentPhone]);
    if (pending.current?.key !== key) pending.current = { key, id: crypto.randomUUID() };
    setWorking(true);
    const result = await send<Answer>(path, {
      ...details, requestId: pending.current.id, parentPhone, parentPhoneConfirmed: true, allowSameName,
    });
    // The photo belongs to a child, so it follows once the child is there.
    const photoSaved = !result.ok || !result.data?.child || await photo.save(`${path}/${result.data.child.id}`) === true;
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
      setDraft(emptyChild);
      photo.reset();
      setPhone(emptyPhoneDraft);
      setConfirmed(false);
      changed();
      setPhotoLost(!photoSaved);
      onSaved(result.data.child);
    } else {
      const reason = result.data?.error;
      setProblem(reason === "parent_phone_required" || reason === "invalid_parent_phone" ? "phone" : problemOf(result.status, reason, text));
    }
  }

  return (
    <>
      <form className="staff-form child-form" onSubmit={(event) => void submit(event)}>
        <ChildFields id="register-child" draft={draft} photo={photo} locale={locale} working={working} birthNeeded={Boolean(existing)} onChange={change}>
          <ParentNumber id="register-parent" locale={locale} phone={phone} confirmed={confirmed} working={working} error={problem === "phone"}
            onPhone={(value) => { setPhone(value); setConfirmed(false); changed(); }} onConfirmed={setConfirmed} />
        </ChildFields>
        {existing && (
          <div className="same-child">
            <p role="alert"><Icon name="info" /><span>{fill(labels.already, { name: existing.displayName })}</span></p>
            {!draft.birthDate && <p>{labels.twin}</p>}
          </div>
        )}
        {problem === "sameName" ? <p role="alert">{copy.sameName}</p> : problem && problem !== "phone" && <DetailProblem problem={problem} locale={locale} />}
        {photoLost && <p role="alert">{text.photoLater}</p>}
        <button type="submit" aria-busy={working} disabled={working || (Boolean(draft.state) && !draft.city)}>
          {working ? copy.saving : problem === "sameName" || existing ? copy.confirm : copy.add}
        </button>
      </form>
      {photo.opened && (
        <Sheet title={accountMessages[locale].photo.crop} close={accountMessages[locale].close} onClose={photo.close}><CropStep photo={photo} locale={locale} /></Sheet>
      )}
    </>
  );
}

export function RosterChild({ path, child, group, copy, locale, onSaved }: {
  path: string; child: Child; group?: string; copy: Copy; locale: Locale; onSaved: (name: string, what: "updated" | "phone") => void;
}) {
  const labels = guardianPhoneMessages[locale];
  const text = childMessages[locale];
  const facts = [child.birthDate && ageText(child.birthDate, indiaDay(), text), child.schoolClass && classText(child.schoolClass, text), child.guardianName].filter(Boolean);
  const [open, setOpen] = useState<"details" | "phone" | null>(null);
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
      <div className="person"><ChildFace name={child.displayName} path={path} version={child.photo} /><div>
        <p>{child.displayName}</p>
        {facts.length > 0 && <small className="child-facts">{facts.join(" · ")}</small>}
        {child.parentPhone ? (
          <small className="parent-number"><bdi>{showPhone(child.parentPhone)}</bdi> <span>{child.parentSignedIn ? labels.signedIn : labels.notYet}</span></small>
        ) : <small className="needs-check"><Icon name="info" />{labels.missing}</small>}
        {child.refused && <small className="needs-check"><Icon name="info" />{labels.refused}</small>}
        {group && <span className="card-badge group-name">{group}</span>}
      </div></div>
      {open !== "phone" ? (
        <div className="roster-actions form-actions">
          <button type="button" className={child.parentPhone && !child.refused ? "secondary" : undefined} aria-label={`${child.parentPhone ? labels.edit : labels.add}: ${child.displayName}`}
            onClick={() => setOpen("phone")}><Icon name="phone" />{child.parentPhone ? labels.edit : labels.add}</button>
          <button type="button" className="secondary" aria-label={`${copy.edit}: ${child.displayName}`} onClick={() => setOpen("details")}>{copy.edit}</button>
        </div>
      ) : <NumberEditor path={path} child={child} copy={copy} locale={locale} onSaved={() => onSaved(child.displayName, "phone")} onClose={close} />}
      {open === "details" && <ChildEditor child={child} childPath={path} savePath={path} locale={locale} onSaved={(name) => { close(); onSaved(name, "updated"); }} onClose={close} />}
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
