"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { AccountMessages } from "../_i18n/account-messages";
import type { AuthMessages } from "../_i18n/auth-messages";
import type { Locale } from "../_i18n/messages";
import { phoneMessages } from "../_i18n/phone-messages";
import { profileMessages } from "../_i18n/profile-messages";
import { sessionFetch } from "../api-url";
import { formatWait, isCompleteOtp, normalizeOtp, retrySeconds, secondsRemaining } from "./account-flow";
import { DemoOtpFile } from "./demo-otp-file";
import { normalizeEmail } from "./email";
import { OtpBoxes } from "./otp-boxes";
import { emptyPhoneDraft, normalizeSignInPhone, phoneDraftFromSaved } from "./phone-number";
import { PhoneNumberFields } from "./phone-number-fields";
import type { Profile } from "./profile";
import { Sheet } from "./sheet";
import { Unsaved } from "./trouble";

export type ContactChannel = "email" | "phone";
type Hint = "invalid" | "same" | "taken" | "invalidCode" | "unavailable";

export function ContactChange({ channel, profile, copy, auth, locale, localDemo, demoOtp, phoneEnabled, close, onSaved, onClose }: {
  channel: ContactChannel;
  profile: Profile;
  copy: AccountMessages;
  auth: AuthMessages;
  locale: Locale;
  localDemo: boolean;
  demoOtp?: string;
  phoneEnabled: boolean;
  close: string;
  onSaved: () => void;
  onClose: () => void;
}) {
  const phoneCopy = phoneMessages[locale];
  const change = copy.contactChange;
  const current = channel === "email" ? profile.email : profile.phone;
  const replacing = Boolean(current);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState(() => phoneDraftFromSaved(profile.contactPhone));
  const [challenge, setChallenge] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [working, setWorking] = useState(false);
  const [hint, setHint] = useState<Hint | null>(null);
  const [timing, setTiming] = useState<{ key: string; until: number } | null>(null);
  const [clock, setClock] = useState(0);
  const busy = useRef(false);
  const id = useId();

  const destination = channel === "email" ? normalizeEmail(email) : normalizeSignInPhone(phone);
  const destinationKey = destination ?? "";
  const wait = timing && timing.key === destinationKey ? secondsRemaining(timing.until, clock) : 0;
  const waiting = wait > 0;
  const title = replacing
    ? (channel === "email" ? change.changeEmail : change.changePhone)
    : (channel === "email" ? change.addEmail : change.addPhone);

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [waiting]);

  async function submit(code = otp) {
    if (busy.current || (!challenge && waiting)) return;
    if (channel === "phone" && !phoneEnabled) {
      setHint("unavailable");
      return;
    }
    if (!destination) {
      setHint("invalid");
      return;
    }
    if (current && destination === current) {
      setHint("same");
      return;
    }
    const cleaned = normalizeOtp(code);
    if (challenge && !isCompleteOtp(cleaned)) return;

    busy.current = true;
    setWorking(true);
    setHint(null);
    try {
      const response = await sessionFetch(`/auth/contact/${challenge ? "verify" : "start"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(challenge
          ? { challengeId: challenge, code: cleaned }
          : channel === "email" ? { email: destination } : { phone: destination }),
      }, 12_000);
      if (challenge && response.ok) {
        onSaved();
        onClose();
        return;
      }
      if (!challenge && (response.ok || response.status === 429)) {
        const reply = await response.json() as { challengeId?: string; retryAfterSeconds?: number };
        const now = Date.now();
        setClock(now);
        setTiming({ key: destinationKey, until: now + retrySeconds(reply.retryAfterSeconds) * 1_000 });
        if (reply.challengeId && response.ok) {
          setOtp("");
          setChallenge(reply.challengeId);
        }
        return;
      }
      if (challenge && (response.status === 400 || response.status === 401)) setOtp("");
      if (response.status === 400 || response.status === 409) {
        const { error } = await response.json().catch(() => ({})) as { error?: string };
        setHint(error === "same_contact" ? "same" : error === "contact_taken" ? "taken" : "invalid");
        return;
      }
      setHint(challenge && response.status === 401 ? "invalidCode" : "unavailable");
    } catch {
      setHint("unavailable");
    } finally {
      busy.current = false;
      setWorking(false);
    }
  }

  const hintText = hint === "invalid" ? (channel === "email" ? copy.errors.invalid_email : phoneCopy.invalid)
    : hint === "same" ? change.same
      : hint === "invalidCode" ? auth.invalidCode
        : hint === "taken" ? change.taken
          : null;

  return (
    <Sheet title={title} close={close} onClose={onClose}>
      <form className="sheet-form contact-change" onSubmit={(event: FormEvent) => { event.preventDefault(); void submit(); }}>
        {current && <p>{change.current}: <strong><bdi>{current}</bdi></strong></p>}
        <p>{channel === "email" ? change.emailIntro : change.phoneIntro}</p>
        {challenge ? (
          <>
            <p>{channel === "email" ? auth.checkEmail : phoneCopy.checkSms} <strong><bdi>{destination}</bdi></strong></p>
            {demoOtp ? <p>{profileMessages[locale].demoCode} <code>{demoOtp}</code></p>
              : localDemo ? <DemoOtpFile key={challenge} challenge={challenge} copy={auth} /> : null}
            <OtpBoxes key={challenge} id={`${id}-code`} label={auth.code} value={otp} disabled={working}
              invalid={hint === "invalidCode"} describedBy={hint === "invalidCode" ? `${id}-error` : undefined}
              onChange={(next) => { setOtp(next); setHint(null); }}
              onComplete={(next) => void submit(next)} />
          </>
        ) : channel === "email" ? (
          <div className="form-field">
            <label htmlFor={`${id}-email`}>{copy.fields.email}</label>
            <input id={`${id}-email`} type="email" inputMode="email" enterKeyHint="go" autoComplete="email" autoCapitalize="none" spellCheck={false}
              maxLength={254} required value={email} readOnly={working}
              aria-invalid={hint === "invalid" || hint === "same" || undefined}
              onChange={(event) => { setEmail(event.target.value); setClock(Date.now()); setHint(null); }}
              onBlur={() => {
                if (!email.trim()) return;
                if (!normalizeEmail(email)) setHint("invalid");
                else if (current && normalizeEmail(email) === current) setHint("same");
              }} />
          </div>
        ) : (
          <PhoneNumberFields id={id} locale={locale} copy={phoneCopy} value={phone} disabled={working}
            error={hint === "invalid" || hint === "same" ? (hint === "same" ? change.same : phoneCopy.invalid) : null}
            onChange={(value) => { setPhone(value); setClock(Date.now()); setHint(null); }} />
        )}
        {hintText && <p id={`${id}-error`} className="inline-notice" role="alert">{hintText}</p>}
        {hint === "unavailable" && <p className="inline-notice" role="alert"><Unsaved>{auth.unavailable}</Unsaved></p>}
        <div className="sheet-actions">
          {challenge && <button type="button" className="secondary" disabled={working} onClick={() => { setChallenge(null); setOtp(""); setHint(null); }}>{auth.back}</button>}
          <button type="submit" aria-busy={working}
            disabled={working || (!challenge && waiting) || (Boolean(challenge) && !isCompleteOtp(otp))}>
            {challenge ? change.verify : auth.requestCode}
          </button>
        </div>
        {waiting && !challenge && <p>{auth.availableIn} <bdi>{formatWait(wait)}</bdi></p>}
        {working && <p role="status">{auth.working}</p>}
      </form>
    </Sheet>
  );
}
