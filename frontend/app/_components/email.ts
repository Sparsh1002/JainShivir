// Same rules as the server's normalizeEmail for normal accounts.
const mailbox = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const domain = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const demoEmail = /^[a-z0-9][a-z0-9._+-]{0,62}@example\.test$/;

export function normalizeEmail(input: string) {
  const email = input.trim().toLowerCase();
  const parts = email.split("@");
  if (parts.length !== 2 || email.length > 254 || parts[0].length > 64 ||
    !mailbox.test(parts[0]) || !domain.test(parts[1])) return null;
  return email;
}

export function normalizeDemoEmail(input: string) {
  const email = input.trim().toLowerCase();
  return demoEmail.test(email) ? email : null;
}

export function normalizeAccountEmail(input: string, localDemo: boolean) {
  return localDemo ? normalizeDemoEmail(input) : normalizeEmail(input);
}
