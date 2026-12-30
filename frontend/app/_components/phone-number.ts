// The small number table is enough here, because the server checks every number against the full one.
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/min";
import type { Locale } from "../_i18n/messages";

export type PhoneDraft = { country: CountryCode; number: string };
export const emptyPhoneDraft: PhoneDraft = { country: "IN", number: "" };
export const phoneDigitLimit = 10;

export function nationalPhoneDigits(number: string) {
  return number
    .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966))
    .replace(/\D+/g, "")
    .slice(0, phoneDigitLimit);
}

export function phoneDraftFromSaved(value: string | null | undefined): PhoneDraft {
  if (!value?.trim()) return emptyPhoneDraft;
  const parsed = parsePhoneNumberFromString(value.trim());
  if (parsed?.country) return { country: parsed.country, number: nationalPhoneDigits(parsed.nationalNumber) };
  return { ...emptyPhoneDraft, number: nationalPhoneDigits(value) };
}

export function normalizeSignInPhone({ country, number }: PhoneDraft) {
  const digits = nationalPhoneDigits(number);
  if (digits.length !== phoneDigitLimit) return null;
  const parsed = parsePhoneNumberFromString(digits, { defaultCountry: country, extract: false });
  return parsed?.country === country && !parsed.ext && parsed.isValid() ? parsed.number : null;
}

// With its country code and in groups, so that it can be read out and compared.
export const showPhone = (number: string) => parsePhoneNumberFromString(number)?.formatInternational() ?? number;

export function phoneDraftAfterInput(previous: PhoneDraft, number: string): PhoneDraft {
  if (number.trim().startsWith("+")) {
    const parsed = parsePhoneNumberFromString(number.trim(), { extract: false });
    if (parsed?.country && !parsed.ext) {
      const national = nationalPhoneDigits(parsed.nationalNumber);
      if (national.length === phoneDigitLimit && parsed.isValid()) {
        return { country: parsed.country, number: national };
      }
    }
  }
  return { ...previous, number: nationalPhoneDigits(number) };
}

export function phoneCountries(locale: Locale) {
  const language = locale === "hi" ? "hi-IN" : "en-IN";
  const names = new Intl.DisplayNames(language, { type: "region" });
  const collator = new Intl.Collator(language);

  return getCountries().map((country) => ({
    country,
    name: names.of(country) ?? country,
    dialCode: `+${getCountryCallingCode(country)}`,
  })).sort((a, b) => collator.compare(a.name, b.name));
}
