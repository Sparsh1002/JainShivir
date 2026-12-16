import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";
import type { Locale } from "../_i18n/messages";

export type PhoneDraft = { country: CountryCode; number: string };
export const emptyPhoneDraft: PhoneDraft = { country: "IN", number: "" };

export function normalizeSignInPhone({ country, number }: PhoneDraft) {
  const parsed = parsePhoneNumberFromString(number.trim(), { defaultCountry: country, extract: false });
  return parsed?.country === country && !parsed.ext && parsed.isValid() ? parsed.number : null;
}

export function phoneDraftAfterInput(previous: PhoneDraft, number: string): PhoneDraft {
  if (number.trim().startsWith("+")) {
    const parsed = parsePhoneNumberFromString(number.trim(), { extract: false });
    if (parsed?.country && !parsed.ext && parsed.isValid()) {
      return { country: parsed.country, number: parsed.nationalNumber };
    }
  }
  return { ...previous, number };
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
