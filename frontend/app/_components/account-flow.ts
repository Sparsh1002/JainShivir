export function authScreen(registering: boolean, profilePending: boolean, challenge: string | null) {
  if (challenge) return "code";
  if (!registering) return "login";
  return profilePending ? "profile" : "signup";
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

// Hindi numerals and SMS text are fine; only the six digits are kept.
export function normalizeOtp(value: string) {
  return value
    .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966))
    .replace(/\D+/g, "")
    .slice(0, 6);
}

export function isCompleteOtp(value: string) {
  return /^\d{6}$/.test(value);
}
