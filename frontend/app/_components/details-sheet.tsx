"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import type { AccountMessages } from "../_i18n/account-messages";
import type { Locale } from "../_i18n/messages";
import { phoneMessages } from "../_i18n/phone-messages";
import { profileMessages } from "../_i18n/profile-messages";
import { firstBirthDate, latestBirthDate } from "./birth-date";
import { DateField } from "./date-field";
import { normalizeEmail } from "./email";
import { normalizeSignInPhone, phoneDraftFromSaved, type PhoneDraft } from "./phone-number";
import { PhoneNumberFields } from "./phone-number-fields";
import type { Profile } from "./profile";
import { fill, send } from "./resource";
import { Sheet } from "./sheet";
import { CouldNotLoad, Unsaved } from "./trouble";
import { useLocations, type State } from "./use-locations";

type DetailField = "name" | "about" | "birthDate" | "place" | "contact";
export type DetailSection = DetailField | "all";
type Problem = keyof AccountMessages["errors"] | "unavailable";
const aboutLimit = 160;

type Draft = {
  displayName: string; about: string; birthDate: string; state: string; city: string;
  contactEmail: string; contactPhone: PhoneDraft;
};

// One detail at a time from its own row, or all of them together.
export function DetailsSheet({ profile, section, copy, locale, verifyPhone, onSaved, onClose }: {
  profile: Profile; section: DetailSection; copy: AccountMessages; locale: Locale; verifyPhone?: ReactNode; onSaved: (profile: Profile) => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState<Draft>({
    displayName: profile.displayName, about: profile.about, birthDate: profile.birthDate ?? "", state: profile.state ?? "", city: profile.city ?? "",
    contactEmail: profile.contactEmail ?? "", contactPhone: phoneDraftFromSaved(profile.contactPhone),
  });
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const labels = profileMessages[locale];
  const phoneCopy = phoneMessages[locale];
  const shows = (field: DetailField) => section === field || section === "all";
  const states = useLocations<State[]>("", "states");
  const cities = useLocations<string[]>(draft.state ? `?state=${encodeURIComponent(draft.state)}` : "", "cities");
  const change = (part: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...part }));
    setProblem(null);
  };
  const missingContact = profile.email ? "contactPhone" as const : "contactEmail" as const;
  const contactVerified = Boolean(profile.email && profile.phone);
  const hasContact = shows("contact") && !contactVerified;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setProblem(null);
    const trimmedEmail = draft.contactEmail.trim();
    const contactEmail = trimmedEmail ? normalizeEmail(trimmedEmail) : null;
    if (trimmedEmail && !contactEmail) {
      setSaving(false);
      setProblem("invalid_email");
      return;
    }
    const typedPhone = draft.contactPhone.number.trim();
    const contactPhone = typedPhone ? normalizeSignInPhone(draft.contactPhone) : null;
    if (typedPhone && !contactPhone) {
      setSaving(false);
      setProblem("invalid_phone");
      return;
    }
    const { ok, data } = await send<Profile & { error?: string }>("/profile", {
      displayName: draft.displayName.trim(), about: draft.about.trim(), birthDate: draft.birthDate || null,
      state: draft.state || null, city: draft.city || null,
      contactEmail, contactPhone,
    });
    setSaving(false);
    if (ok && data) {
      onSaved(data);
      onClose();
    } else setProblem(data?.error && data.error in copy.errors ? data.error as Problem : "unavailable");
  }

  const title = section === "all" ? copy.groups.personal : section === "contact" ? copy.fields[profile.email ? "phone" : "email"] : copy.fields[section];
  const placeFailed = states.data === "error" || cities.data === "error";
  return (
    <Sheet title={title} close={copy.close} onClose={onClose}>
      {(section !== "contact" || hasContact) && <form className="sheet-form" onSubmit={(event) => void save(event)}>
        {shows("name") && (
          <div className="form-field">
            <label htmlFor="profile-name">{copy.fields.name}</label>
            <input id="profile-name" enterKeyHint="done" autoCapitalize="words" autoComplete="name" maxLength={120} required aria-describedby="profile-name-hint" value={draft.displayName}
              readOnly={saving} onChange={(event) => change({ displayName: event.target.value })} />
            <p className="auth-hint" id="profile-name-hint">{copy.hints.name}</p>
          </div>
        )}
        {shows("about") && (
          <div className="form-field">
            <label htmlFor="profile-about">{copy.fields.about}</label>
            <textarea id="profile-about" rows={3} maxLength={aboutLimit} aria-describedby="profile-about-hint" value={draft.about}
              readOnly={saving} onChange={(event) => change({ about: event.target.value })} />
            <p className="auth-hint field-foot" id="profile-about-hint"><span>{copy.hints.about}</span>
              <span>{fill(copy.left, { count: Math.max(0, aboutLimit - draft.about.length) })}</span></p>
          </div>
        )}
        {shows("birthDate") && (
          <DateField id="profile-birth-date" label={copy.fields.birthDate} hint={copy.hints.birthDate} locale={locale} birth="adult" min={firstBirthDate} max={latestBirthDate()}
            value={draft.birthDate} locked={saving} onChange={(birthDate) => change({ birthDate })} />
        )}
        {shows("place") && (
          <div className="field-row">
            <div className="form-field">
              <label htmlFor="profile-state">{labels.state}</label>
              <select id="profile-state" autoComplete="address-level1" value={draft.state} disabled={saving || !Array.isArray(states.data)}
                onChange={(event) => change({ state: event.target.value, city: "" })}>
                <option value="">{states.data === null ? copy.loading : labels.chooseState}</option>
                {Array.isArray(states.data) && states.data.map(({ code, name, nameHi }) => (
                  <option key={code} value={code}>{locale === "hi" ? nameHi : name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="profile-city">{labels.city}</label>
              <select id="profile-city" autoComplete="address-level2" required={Boolean(draft.state)} value={Array.isArray(cities.data) ? draft.city : ""}
                disabled={saving || !Array.isArray(cities.data)} onChange={(event) => change({ city: event.target.value })}>
                <option value="">{draft.state && cities.data === null ? copy.loading : labels.chooseCity}</option>
                {Array.isArray(cities.data) && cities.data.map((city) => <option key={city}>{city}</option>)}
              </select>
            </div>
          </div>
        )}
        {shows("place") && placeFailed && (
          <CouldNotLoad small onRetry={() => {
            if (states.data === "error") states.retry();
            if (cities.data === "error") cities.retry();
          }}>{copy.failed}</CouldNotLoad>
        )}
        {hasContact && missingContact === "contactEmail" && (
          <div className="form-field">
            <label htmlFor="profile-contact">{copy.fields.email}</label>
            <input id="profile-contact" type="email" inputMode="email" enterKeyHint="done" autoCapitalize="none" autoComplete="email" spellCheck={false} dir="ltr" maxLength={254}
              aria-describedby="profile-contact-hint" aria-invalid={problem === "invalid_email" || undefined}
              value={draft.contactEmail} readOnly={saving}
              onChange={(event) => change({ contactEmail: event.target.value })}
              onBlur={() => {
                if (draft.contactEmail.trim() && !normalizeEmail(draft.contactEmail)) setProblem("invalid_email");
              }} />
            <p className="auth-hint" id="profile-contact-hint">{copy.hints.contact}</p>
          </div>
        )}
        {hasContact && missingContact === "contactPhone" && (
          <PhoneNumberFields id="profile-contact" locale={locale} copy={{ ...phoneCopy, number: copy.fields.phone, hint: copy.hints.contact }}
            value={draft.contactPhone} disabled={saving} required={false}
            error={problem === "invalid_phone" ? copy.errors.invalid_phone : null}
            onChange={(contactPhone) => change({ contactPhone })} />
        )}
        {problem && <p role="alert">{problem === "unavailable" ? <Unsaved>{copy.unavailable}</Unsaved> : copy.errors[problem]}</p>}
        <div className="sheet-actions">
          <button type="submit" aria-busy={saving} disabled={saving || (shows("place") && Boolean(draft.state) && !draft.city)}>{saving ? copy.saving : copy.save}</button>
        </div>
      </form>}
      {section === "contact" && verifyPhone}
    </Sheet>
  );
}
