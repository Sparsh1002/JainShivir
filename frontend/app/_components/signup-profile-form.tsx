"use client";

import { useState, type FormEvent } from "react";
import type { AuthMessages } from "../_i18n/auth-messages";
import { avatarMessages } from "../_i18n/avatar-messages";
import type { Locale } from "../_i18n/messages";
import { phoneMessages } from "../_i18n/phone-messages";
import { profileMessages } from "../_i18n/profile-messages";
import { signupNoticeVersion, signupPolicy } from "../_i18n/signup-policy";
import { normalizeEmail } from "./email";
import { emptyPhoneDraft, normalizeSignInPhone } from "./phone-number";
import { PhoneNumberFields } from "./phone-number-fields";
import { PrivacyNotice } from "./privacy-notice";
import { firstBirthDate, latestBirthDate } from "./birth-date";
import { DateField } from "./date-field";
import { writeLook } from "./avatar";
import { FacePicker } from "./face-picker";
import type { Person } from "./sadhak";
import { CouldNotLoad, Unsaved } from "./trouble";
import { useLocations, type State } from "./use-locations";

export type ProfileFields = {
  displayName: string; birthDate: string; avatar: string; state: string; city: string;
  contactEmail?: string; contactPhone?: string; adultConfirmed: true; noticeVersion: string;
};

export function SignupProfileForm({ locale, copy, chosen, phoneVerified, working, error, close, onBack, onSave }: {
  locale: Locale; copy: AuthMessages; chosen: Person | null; phoneVerified: boolean; working: boolean; error: string | null;
  close: string; onBack: () => void; onSave: (profile: ProfileFields) => void;
}) {
  const labels = profileMessages[locale];
  const policy = signupPolicy[locale];
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [person, setPerson] = useState<Person | null>(chosen);
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState(emptyPhoneDraft);
  const [confirmed, setConfirmed] = useState(false);
  const [phoneError, setPhoneError] = useState(false);
  const [emailError, setEmailError] = useState(false);
  const states = useLocations<State[]>("", "states");
  const cities = useLocations<string[]>(state ? `?state=${encodeURIComponent(state)}` : "", "cities");
  const selectedCity = Array.isArray(cities.data) && cities.data.includes(city) ? city : "";
  const unavailable = states.data === "error" || cities.data === "error";
  const expired = error === "profile_verification_expired";
  const errors: Record<string, string> = {
    invalid_name: copy.invalidRegistration, invalid_birth_date: policy.invalidBirthDate, invalid_avatar: copy.unavailable, invalid_location: labels.invalidLocation,
    invalid_email: copy.invalidEmail, invalid_phone: phoneMessages[locale].invalid, contact_required: phoneMessages[locale].invalid,
    signup_notice_required: policy.updated, profile_verification_expired: labels.expired,
  };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working || expired || !confirmed || !selectedCity || !person) return;
    const contactPhone = phoneVerified ? null : normalizeSignInPhone(phone);
    if (!phoneVerified && !contactPhone) { setPhoneError(true); return; }
    const trimmedEmail = email.trim();
    const contactEmail = phoneVerified && trimmedEmail ? normalizeEmail(trimmedEmail) : null;
    if (phoneVerified && trimmedEmail && !contactEmail) { setEmailError(true); return; }
    onSave({
      displayName: name.trim(), birthDate, avatar: writeLook({ person }, "home"), state, city: selectedCity,
      ...(contactPhone && { contactPhone }), ...(contactEmail && { contactEmail }),
      adultConfirmed: true, noticeVersion: signupNoticeVersion,
    });
  }

  return (
    <form className="signup-profile-form" onSubmit={submit}>
      {!chosen && <FacePicker name={name} text={avatarMessages[locale]} person={person} code={(value) => writeLook({ person: value }, "home")} disabled={working} onPerson={setPerson} />}
      <div className="signup-profile-grid">
        <div className="form-field">
          <label htmlFor="signup-name">{copy.displayName}</label>
          <input id="signup-name" enterKeyHint="next" autoCapitalize="words" autoComplete="name" maxLength={120} required value={name}
            readOnly={working} onChange={(event) => setName(event.target.value)} />
        </div>
        <DateField id="signup-birth-date" label={policy.birthDate} locale={locale} birth="adult" min={firstBirthDate} max={latestBirthDate()} required value={birthDate}
          locked={working} onChange={setBirthDate} />
        <div className="form-field">
          <label htmlFor="signup-state">{labels.state} <span className="auth-hint">({labels.india})</span></label>
          <select id="signup-state" autoComplete="address-level1" required value={state}
            disabled={working || !Array.isArray(states.data)} onChange={(event) => {
              setState(event.target.value);
              setCity("");
            }}>
            <option value="">{labels.chooseState}</option>
            {Array.isArray(states.data) && states.data.map(({ code, name, nameHi }) => (
              <option key={code} value={code}>{locale === "hi" ? nameHi : name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="signup-city">{labels.city}</label>
          <select id="signup-city" autoComplete="address-level2" required value={selectedCity}
            disabled={working || !Array.isArray(cities.data)} onChange={(event) => setCity(event.target.value)}>
            <option value="">{state && cities.data === null ? copy.loading : labels.chooseCity}</option>
            {Array.isArray(cities.data) && cities.data.map((name) => <option key={name}>{name}</option>)}
          </select>
        </div>
      </div>
      {unavailable && <CouldNotLoad small onRetry={() => {
        if (states.data === "error") states.retry();
        if (cities.data === "error") cities.retry();
      }}>{copy.unavailable}</CouldNotLoad>}
      {phoneVerified ? (
        <div className="form-field">
          <label htmlFor="signup-contact-email">{labels.email}</label>
          <input id="signup-contact-email" type="email" inputMode="email" enterKeyHint="done" autoCapitalize="none" autoComplete="email" spellCheck={false} maxLength={254}
            aria-describedby={`signup-alternate-hint${emailError ? " signup-email-error" : ""}`} aria-invalid={emailError || undefined}
            value={email} readOnly={working}
            onChange={(event) => { setEmail(event.target.value); setEmailError(false); }}
            onBlur={() => { if (email.trim() && !normalizeEmail(email)) setEmailError(true); }} />
          {emailError && <p id="signup-email-error" role="alert">{copy.invalidEmail}</p>}
        </div>
      ) : (
        <PhoneNumberFields id="signup-contact-phone" locale={locale} copy={{ ...phoneMessages[locale], number: labels.phone }}
          value={phone} disabled={working} error={phoneError ? phoneMessages[locale].invalid : null}
          onChange={(value) => { setPhone(value); setPhoneError(false); }} />
      )}
      <p className="auth-hint" id="signup-alternate-hint">{labels.alternateHint}</p>
      <div className="auth-policy">
        <label className="signup-acknowledgement">
          <input type="checkbox" required checked={confirmed} disabled={working}
            onChange={(event) => setConfirmed(event.target.checked)} />
          {policy.acknowledgement}
        </label>
        <PrivacyNotice copy={policy} close={close} />
      </div>
      {error && <p role="alert">{errors[error] ?? <Unsaved>{copy.unavailable}</Unsaved>}</p>}
      <button type="submit" className="sign-in-primary" aria-busy={working} disabled={working || unavailable || expired || !selectedCity}>{copy.signUp}</button>
      <button type="button" className="auth-link" disabled={working} onClick={onBack}>{copy.back}</button>
    </form>
  );
}
