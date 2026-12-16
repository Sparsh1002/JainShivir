"use client";

import { useMemo } from "react";
import type { Locale } from "../_i18n/messages";
import type { PhoneMessages } from "../_i18n/phone-messages";
import { phoneCountries, phoneDraftAfterInput, type PhoneDraft } from "./phone-number";

export function PhoneNumberFields({ id, locale, copy, value, disabled, error, required = true, onChange }: {
  id: string;
  locale: Locale;
  copy: PhoneMessages;
  value: PhoneDraft;
  disabled: boolean;
  error?: string | null;
  required?: boolean;
  onChange: (value: PhoneDraft) => void;
}) {
  const countries = useMemo(() => phoneCountries(locale), [locale]);
  const dialCode = countries.find(({ country }) => country === value.country)?.dialCode;

  return (
    <div className="form-field phone-number-fields">
      <label htmlFor={`${id}-number`}>{copy.number}</label>
      <div className="phone-number-row">
        <div className="phone-country">
          <span className="phone-country-display" aria-hidden="true"><bdi>{dialCode}</bdi></span>
          <select id={`${id}-country`} aria-label={copy.country} value={value.country} disabled={disabled} onChange={(event) => {
            const selected = countries.find(({ country }) => country === event.target.value);
            if (selected) onChange({ ...value, country: selected.country });
          }}>
            {countries.map(({ country, name, dialCode }) => (
              <option key={country} value={country}>{name} ({dialCode})</option>
            ))}
          </select>
        </div>
        <input id={`${id}-number`} type="tel" autoComplete="tel-national" dir="ltr" maxLength={32}
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`} aria-invalid={Boolean(error)}
          value={value.number} readOnly={disabled} required={required}
          onChange={(event) => onChange(phoneDraftAfterInput(value, event.target.value))} />
      </div>
      <small id={`${id}-hint`} className="phone-number-hint">{copy.hint}</small>
      {error && <p id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}
