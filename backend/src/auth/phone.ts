import { parsePhoneNumberFromString } from "libphonenumber-js/max";

export function normalizePhone(input: string) {
  const parsed = parsePhoneNumberFromString(input.trim(), { defaultCountry: "IN", extract: false });
  return parsed?.country && !parsed.ext && parsed.isValid() ? parsed.number : null;
}
