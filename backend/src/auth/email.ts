import { normalizeDemoEmail } from "./demo-email.js";

export type AuthMode = "local" | "email";

const mailbox = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const domain = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export function normalizeEmail(input: string, mode: AuthMode) {
  if (mode === "local") return normalizeDemoEmail(input);
  const email = input.trim().toLowerCase();
  const parts = email.split("@");
  if (parts.length !== 2 || email.length > 254 || parts[0].length > 64 ||
    !mailbox.test(parts[0]) || !domain.test(parts[1])) return null;
  return email;
}

export function normalizeAccountName(input: string) {
  const name = input.normalize("NFC").trim().replace(/\s+/gu, " ");
  if (!name || [...name].length > 120 || /\p{Cc}/u.test(name)) return null;
  return name;
}
