import { parsePhoneNumberFromString } from "libphonenumber-js/max";

const nationalDigits = 10;

function parse(input: string) {
  const parsed = parsePhoneNumberFromString(input.trim(), { defaultCountry: "IN", extract: false });
  return parsed?.country && !parsed.ext && parsed.isValid() && parsed.nationalNumber.length === nationalDigits
    ? parsed
    : null;
}

export const normalizePhone = (input: string) => parse(input)?.number ?? null;

// Sign-in codes go to WhatsApp on a mobile number. Some countries do not tell mobile and landline apart.
export function normalizeMobile(input: string) {
  const parsed = parse(input);
  return parsed && ["MOBILE", "FIXED_LINE_OR_MOBILE", undefined].includes(parsed.getType()) ? parsed.number : null;
}
