import { parsePhoneNumberFromString } from "libphonenumber-js/max";

function parse(input: string) {
  const parsed = parsePhoneNumberFromString(input.trim(), { defaultCountry: "IN", extract: false });
  return parsed?.country && !parsed.ext && parsed.isValid() ? parsed : null;
}

export const normalizePhone = (input: string) => parse(input)?.number ?? null;

// A parent signs in with a code by SMS, so a landline could never be verified. Some countries do not tell the two apart.
export function normalizeMobile(input: string) {
  const parsed = parse(input);
  return parsed && ["MOBILE", "FIXED_LINE_OR_MOBILE", undefined].includes(parsed.getType()) ? parsed.number : null;
}
