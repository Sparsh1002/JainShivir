"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { accountMessages } from "../_i18n/account-messages";
import { childMessages, type ChildMessages } from "../_i18n/child-messages";
import { guardianPhoneMessages } from "../_i18n/guardian-phone";
import type { Locale } from "../_i18n/messages";
import { profileMessages } from "../_i18n/profile-messages";
import { registrationMessages } from "../_i18n/registration-messages";
import { firstBirthDate } from "./birth-date";
import { ageText, classText, detailsOf, draftOf, schoolClasses, type ChildDetails, type ChildDraft } from "./child-draft";
import { PhotoField, usePhotoDraft, type PhotoDraft } from "./child-photo";
import { DateField } from "./date-field";
import { indiaDay } from "./dates";
import { PhotoCropper } from "./photo-cropper";
import { send } from "./resource";
import { Sheet } from "./sheet";
import { CouldNotLoad, Unsaved } from "./trouble";
import { useLocations, type State } from "./use-locations";
import { useSheetPlace } from "./use-sheet-place";

type Problem = keyof ChildMessages["errors"] | "already" | "name" | "forbidden" | "sessionEnded" | "unavailable";

export function problemOf(status: number, error: string | undefined, text: ChildMessages): Problem {
  if (error && error in text.errors) return error as Problem;
  return status === 409 ? "already" : status === 401 ? "sessionEnded" : status === 404 ? "forbidden" : "unavailable";
}

export function DetailProblem({ problem, locale }: { problem: Problem; locale: Locale }) {
  const text = childMessages[locale];
  const copy = registrationMessages[locale];
  return (
    <p role="alert">{problem === "unavailable" ? <Unsaved>{copy.unavailable}</Unsaved> : problem === "already" ? text.already
      : problem === "name" ? copy.invalid : problem === "forbidden" || problem === "sessionEnded" ? copy[problem] : text.errors[problem]}</p>
  );
}

// Three short parts for registering and for editing. "children" is the guardian's number, which only staff may write.
export function ChildFields({ id, draft, photo, locale, working, birthNeeded = false, onChange, children }: {
  id: string; draft: ChildDraft; photo: PhotoDraft; locale: Locale; working: boolean; birthNeeded?: boolean; onChange: (part: Partial<ChildDraft>) => void; children?: ReactNode;
}) {
  const text = childMessages[locale];
  const copy = registrationMessages[locale];
  const labels = profileMessages[locale];
  const today = indiaDay();
  const states = useLocations<State[]>("", "states");
  const cities = useLocations<string[]>(draft.state ? `?state=${encodeURIComponent(draft.state)}` : "", "cities");
  return (
    <>
      <fieldset className="plain-fieldset child-part">
        <legend>{text.parts.child}</legend>
        <div className="child-top">
          <PhotoField name={draft.displayName} photo={photo} locale={locale} working={working} />
          <div className="plain-fieldset">
            <div className="form-field">
              <label htmlFor={`${id}-name`}>{copy.name}</label>
              <input id={`${id}-name`} enterKeyHint="next" autoCapitalize="words" autoComplete="off" maxLength={120} required value={draft.displayName} disabled={working}
                onChange={(event) => onChange({ displayName: event.target.value })} />
            </div>
            <fieldset className="choice-chips">
              <legend>{text.gender}</legend>
              {(["male", "female"] as const).map((gender) => (
                <label key={gender}><input type="radio" name={`${id}-gender`} value={gender} checked={draft.gender === gender} disabled={working} onChange={() => onChange({ gender })} /><span>{text.genders[gender]}</span></label>
              ))}
            </fieldset>
          </div>
        </div>
        {photo.unreadable && <p role="alert">{accountMessages[locale].photo.unreadable}</p>}
      </fieldset>
      <fieldset className="plain-fieldset child-part">
        <legend>{text.parts.age}</legend>
        <div className="field-row child-row">
          <DateField id={`${id}-birth-date`} label={guardianPhoneMessages[locale].birth} locale={locale} birth="child" required={birthNeeded} min={firstBirthDate} max={today} value={draft.birthDate} disabled={working}
            onChange={(birthDate) => onChange({ birthDate })} />
          <div className="form-field">
            <label htmlFor={`${id}-class`}>{text.schoolClass}</label>
            <select id={`${id}-class`} value={draft.schoolClass} disabled={working} onChange={(event) => onChange({ schoolClass: event.target.value })}>
              <option value="">{text.choose}</option>
              {schoolClasses.map((value) => <option key={value} value={value}>{classText(value, text)}</option>)}
            </select>
          </div>
        </div>
        {draft.birthDate && <p className="role-hint" role="status">{ageText(draft.birthDate, today, text)}</p>}
      </fieldset>
      <fieldset className="plain-fieldset child-part">
        <legend>{text.parts.guardian}</legend>
        <div className="form-field">
          <label htmlFor={`${id}-guardian`}>{text.guardian}</label>
          <input id={`${id}-guardian`} enterKeyHint="next" autoCapitalize="words" autoComplete="off" maxLength={120} value={draft.guardianName} disabled={working}
            onChange={(event) => onChange({ guardianName: event.target.value })} />
        </div>
        {children}
        <div className="field-row child-row">
          <div className="form-field">
            <label htmlFor={`${id}-state`}>{labels.state}</label>
            <select id={`${id}-state`} value={Array.isArray(states.data) ? draft.state : ""} disabled={working || !Array.isArray(states.data)}
              onChange={(event) => onChange({ state: event.target.value, city: "" })}>
              <option value="">{states.data === null ? copy.loading : text.choose}</option>
              {Array.isArray(states.data) && states.data.map(({ code, name, nameHi }) => <option key={code} value={code}>{locale === "hi" ? nameHi : name}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor={`${id}-city`}>{labels.city}</label>
            <select id={`${id}-city`} required={Boolean(draft.state)} value={Array.isArray(cities.data) ? draft.city : ""} disabled={working || !Array.isArray(cities.data)}
              onChange={(event) => onChange({ city: event.target.value })}>
              <option value="">{draft.state && cities.data === null ? copy.loading : text.choose}</option>
              {Array.isArray(cities.data) && cities.data.map((city) => <option key={city}>{city}</option>)}
            </select>
          </div>
        </div>
        {(states.data === "error" || cities.data === "error") && (
          <CouldNotLoad small onRetry={() => {
            if (states.data === "error") states.retry();
            if (cities.data === "error") cities.retry();
          }}>{accountMessages[locale].failed}</CouldNotLoad>
        )}
      </fieldset>
    </>
  );
}

export function CropStep({ photo, locale }: { photo: PhotoDraft; locale: Locale }) {
  return photo.opened && <PhotoCropper photo={photo.opened} copy={accountMessages[locale]} saving={false} onBack={photo.close} onUse={photo.use} />;
}

// Used by staff and by the child's own parent. "savePath" decides who is asking, and the server allows only the fields shown here.
export function ChildEditor({ child, childPath, savePath, parent = false, locale, onSaved, onClose }: {
  child: ChildDetails & { id: string; photo?: string | null }; childPath: string; savePath: string; parent?: boolean; locale: Locale; onSaved: (name: string) => void; onClose: () => void;
}) {
  const [saved, setSaved] = useState(() => draftOf(child));
  const [draft, setDraft] = useState(saved);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const photo = usePhotoDraft({ path: childPath, version: child.photo });
  const text = childMessages[locale];
  const account = accountMessages[locale];
  const details = detailsOf(draft, saved);
  const mayClose = () => !working && ((!Object.keys(details).length && !photo.changed && !photo.opened) || window.confirm(text.leave));
  // The details may be saved already when only the photo failed.
  const leave = () => { if (saved.displayName === child.displayName && !Object.keys(detailsOf(saved, draftOf(child))).length) onClose(); else onSaved(saved.displayName); };
  useSheetPlace(true, () => {
    if (photo.opened) photo.close();
    else if (mayClose()) return leave();
    return false;
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    if ("displayName" in details && !details.displayName) return setProblem("name");
    setWorking(true);
    setProblem(null);
    if (Object.keys(details).length) {
      const { ok, status, data } = await send<{ error?: string }>(savePath, details, "PATCH");
      if (!ok) {
        setWorking(false);
        return setProblem(problemOf(status, data?.error, text));
      }
      setSaved({ ...saved, ...Object.fromEntries(Object.entries(details).map(([name, value]) => [name, value ?? ""])) });
    }
    const kept = await photo.save(childPath);
    setWorking(false);
    if (kept === true) onSaved(details.displayName ?? saved.displayName);
    else setProblem(kept);
  }

  return (
    <Sheet title={photo.opened ? account.photo.crop : text.edit} close={account.close} mayClose={mayClose} onClose={leave}>
      {photo.opened ? <CropStep photo={photo} locale={locale} /> : (
        <form className="sheet-form child-form" onSubmit={(event) => void submit(event)}>
          <ChildFields id={`child-${child.id}`} draft={draft} photo={photo} locale={locale} working={working} onChange={(part) => { setDraft({ ...draft, ...part }); setProblem(null); }} />
          {parent && <p className="role-hint">{text.numberNote}</p>}
          {problem && <DetailProblem problem={problem} locale={locale} />}
          <div className="sheet-actions">
            <button type="submit" aria-busy={working} disabled={working || (Boolean(draft.state) && !draft.city)}>{working ? account.saving : account.save}</button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
