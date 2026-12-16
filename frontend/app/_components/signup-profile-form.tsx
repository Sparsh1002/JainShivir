"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { AuthMessages } from "../_i18n/auth-messages";
import type { Locale } from "../_i18n/messages";
import { phoneMessages } from "../_i18n/phone-messages";
import { profileMessages } from "../_i18n/profile-messages";
import { signupNoticeVersion, signupPolicy } from "../_i18n/signup-policy";
import { sessionFetch } from "../api-url";
import { emptyPhoneDraft, normalizeSignInPhone } from "./phone-number";
import { PhoneNumberFields } from "./phone-number-fields";
import { PrivacyNotice } from "./privacy-notice";

type State = { code: string; name: string; nameHi: string };
type Loaded<T> = T | "error" | null;
export type ProfileFields = {
  displayName: string; age: number; state: string; city: string;
  contactEmail?: string; contactPhone?: string; adultConfirmed: true; noticeVersion: string;
};

function useLocations<T>(query: string, key: "states" | "cities") {
  const [result, setResult] = useState<{ query: string; data: Loaded<T> } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (key === "cities" && !query) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await sessionFetch(`/auth/registration/locations${query}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Location lookup failed");
        const data = (await response.json())[key] as T;
        if (!controller.signal.aborted) setResult({ query, data });
      } catch {
        if (!controller.signal.aborted) setResult({ query, data: "error" });
      }
    })();
    return () => controller.abort();
  }, [query, key, attempt]);
  return {
    data: result?.query === query ? result.data : null,
    retry: () => { setResult(null); setAttempt((value) => value + 1); },
  };
}

export function SignupProfileForm({ locale, copy, phoneVerified, working, error, close, onBack, onSave }: {
  locale: Locale; copy: AuthMessages; phoneVerified: boolean; working: boolean; error: string | null;
  close: string; onBack: () => void; onSave: (profile: ProfileFields) => void;
}) {
  const labels = profileMessages[locale];
  const policy = signupPolicy[locale];
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState(emptyPhoneDraft);
  const [confirmed, setConfirmed] = useState(false);
  const [phoneError, setPhoneError] = useState(false);
  const states = useLocations<State[]>("", "states");
  const cities = useLocations<string[]>(state ? `?state=${encodeURIComponent(state)}` : "", "cities");
  const selectedCity = Array.isArray(cities.data) && cities.data.includes(city) ? city : "";
  const unavailable = states.data === "error" || cities.data === "error";
  const expired = error === "profile_verification_expired";
  const errors: Record<string, string> = {
    invalid_name: copy.invalidRegistration, invalid_age: labels.invalidAge, invalid_location: labels.invalidLocation,
    invalid_email: copy.invalidEmail, invalid_phone: phoneMessages[locale].invalid, contact_required: phoneMessages[locale].invalid,
    signup_notice_required: policy.updated, profile_verification_expired: labels.expired,
  };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working || expired || !confirmed || !selectedCity) return;
    const contactPhone = phoneVerified ? null : normalizeSignInPhone(phone);
    if (!phoneVerified && !contactPhone) { setPhoneError(true); return; }
    onSave({
      displayName: name.trim(), age: Number(age), state, city: selectedCity,
      ...(contactPhone && { contactPhone }), ...(phoneVerified && email.trim() && { contactEmail: email.trim() }),
      adultConfirmed: true, noticeVersion: signupNoticeVersion,
    });
  }

  return (
    <form className="signup-profile-form" onSubmit={submit}>
      <div className="signup-profile-grid">
        <div className="form-field">
          <label htmlFor="signup-name">{copy.displayName}</label>
          <input id="signup-name" autoComplete="name" maxLength={120} required value={name}
            readOnly={working} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="signup-age">{labels.age}</label>
          <input id="signup-age" type="number" inputMode="numeric" min={18} max={125} step={1} required value={age}
            readOnly={working} onChange={(event) => setAge(event.target.value)} />
        </div>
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
      {unavailable && <div className="form-actions">
        <p role="alert">{copy.unavailable}</p>
        <button type="button" className="secondary" onClick={() => {
          if (states.data === "error") states.retry();
          if (cities.data === "error") cities.retry();
        }}>{copy.retry}</button>
      </div>}
      {phoneVerified ? (
        <div className="form-field">
          <label htmlFor="signup-contact-email">{labels.email}</label>
          <input id="signup-contact-email" type="email" autoComplete="email" maxLength={254} aria-describedby="signup-alternate-hint"
            value={email} readOnly={working} onChange={(event) => setEmail(event.target.value)} />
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
      {error && <p role="alert">{errors[error] ?? copy.unavailable}</p>}
      <button type="submit" className="sign-in-primary" disabled={working || unavailable || expired || !selectedCity}>{copy.signUp}</button>
      <button type="button" className="auth-link" disabled={working} onClick={onBack}>{copy.back}</button>
    </form>
  );
}
