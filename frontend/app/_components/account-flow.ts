const invitePattern = /^[A-Za-z0-9_-]{43}$/;

export function authScreen(registering: boolean, profilePending: boolean, challenge: string | null) {
  if (challenge) return "code";
  if (!registering) return "login";
  return profilePending ? "profile" : "signup";
}

export function invitationFromHash(hash: string) {
  const code = hash.startsWith("#invite=") ? hash.slice(8) : "";
  return invitePattern.test(code) ? code : null;
}

export function invitationLink(page: URL, code: string) {
  const link = new URL(page.origin);
  link.pathname = page.pathname;
  link.hash = `invite=${code}`;
  return link.href;
}

export function retrySeconds(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? Math.min(value, 900) : 60;
}

export function secondsRemaining(deadline: number, now: number) {
  return Math.max(0, Math.ceil((deadline - now) / 1_000));
}

export function formatWait(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function normalizeOtp(value: string) {
  return value.replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966)).replace(/[\s-]+/g, "");
}
