"use client";

import { useMemo, useState } from "react";
import type { Locale } from "../_i18n/messages";
import type { PhoneMessages } from "../_i18n/phone-messages";
import { normalizeSignInPhone, phoneCountries, phoneDigitLimit, phoneDraftAfterInput, type PhoneDraft } from "./phone-number";
import { Sheet } from "./sheet";

// Where most Jain families live. The rest follow in alphabetical order.
const common = ["IN", "US", "GB", "AE", "CA", "AU", "SG", "KE"];

export function PhoneNumberFields({ id, locale, copy, value, disabled, error, required = true, onChange, onInvalid }: {
  id: string;
  locale: Locale;
  copy: PhoneMessages;
  value: PhoneDraft;
  disabled: boolean;
  error?: string | null;
  required?: boolean;
  onChange: (value: PhoneDraft) => void;
  onInvalid?: () => void;
}) {
  const countries = useMemo(() => phoneCountries(locale), [locale]);
  const [choosing, setChoosing] = useState(false);
  const [localError, setLocalError] = useState(false);
  const dialCode = countries.find(({ country }) => country === value.country)?.dialCode;
  const shownError = error || (localError ? copy.invalid : null);

  return (
    <div className="form-field phone-number-fields">
      <label htmlFor={`${id}-number`}>{copy.number}</label>
      <div className="phone-number-row">
        <button type="button" className="phone-country" disabled={disabled} aria-haspopup="dialog" aria-label={`${copy.country}: ${dialCode}`} onClick={() => setChoosing(true)}>
          <span className="phone-country-display"><bdi>{dialCode}</bdi></span>
        </button>
        <input id={`${id}-number`} type="tel" inputMode="numeric" enterKeyHint="done" autoComplete="tel-national" dir="ltr"
          maxLength={phoneDigitLimit} pattern={`[0-9]{${phoneDigitLimit}}`}
          aria-describedby={`${id}-hint${shownError ? ` ${id}-error` : ""}`} aria-invalid={Boolean(shownError) || undefined}
          value={value.number} readOnly={disabled} required={required}
          onChange={(event) => {
            setLocalError(false);
            onChange(phoneDraftAfterInput(value, event.target.value));
          }}
          onBlur={() => {
            if (!value.number.trim() || normalizeSignInPhone(value)) return;
            setLocalError(true);
            onInvalid?.();
          }} />
      </div>
      <small id={`${id}-hint`} className="phone-number-hint">{copy.hint}</small>
      {shownError && <p id={`${id}-error`} role="alert">{shownError}</p>}
      {choosing && <CountrySheet copy={copy} countries={countries} chosen={value.country} onClose={() => setChoosing(false)}
        onChoose={(country) => { setChoosing(false); setLocalError(false); onChange({ ...value, country }); }} />}
    </div>
  );
}

// Half the screen, with search by name, letters, or dial code. The system's own list would cover everything.
function CountrySheet({ copy, countries, chosen, onChoose, onClose }: {
  copy: PhoneMessages; countries: ReturnType<typeof phoneCountries>; chosen: PhoneDraft["country"]; onChoose: (country: PhoneDraft["country"]) => void; onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const english = useMemo(() => new Intl.DisplayNames("en", { type: "region" }), []);
  const wanted = search.trim().toLowerCase();
  const first = common.flatMap((code) => countries.find(({ country }) => country === code) ?? []);
  const shown = wanted ? countries.filter(({ country, name, dialCode }) => `${name} ${english.of(country)} ${country}`.toLowerCase().includes(wanted) || dialCode.replace("+", "").startsWith(wanted.replace("+", "")))
    : [...first, ...countries.filter(({ country }) => !common.includes(country))];
  return (
    <Sheet title={copy.country} close={copy.close} onClose={onClose}>
      <div className="country-search"><input type="search" enterKeyHint="search" aria-label={copy.search} placeholder={copy.search} value={search} autoComplete="off" onChange={(event) => setSearch(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          if (shown[0] && wanted) onChoose(shown[0].country);
        }} /></div>
      <ul className="country-list">
        {shown.map(({ country, name, dialCode }, index) => (
          <li key={country} data-last={!wanted && index === first.length - 1 || undefined}>
            <button type="button" aria-pressed={country === chosen} onClick={() => onChoose(country)}>{name}<bdi>{dialCode}</bdi></button>
          </li>
        ))}
      </ul>
      {!shown.length && <p role="status">{copy.noCountry}</p>}
    </Sheet>
  );
}
