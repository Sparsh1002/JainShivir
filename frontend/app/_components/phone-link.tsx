"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { AuthMessages } from "../_i18n/auth-messages";
import type { Locale } from "../_i18n/messages";
import type { PhoneMessages } from "../_i18n/phone-messages";
import { profileMessages } from "../_i18n/profile-messages";
import { sessionFetch } from "../api-url";
import { formatWait, isCompleteOtp, normalizeOtp, retrySeconds, secondsRemaining } from "./account-flow";
import { DemoOtpFile } from "./demo-otp-file";
import { OtpBoxes } from "./otp-boxes";
import { emptyPhoneDraft, normalizeSignInPhone } from "./phone-number";
import { PhoneNumberFields } from "./phone-number-fields";
import { Unsaved } from "./trouble";

type Hint = "invalid" | "invalidLink" | "unavailable" | "taken";

// Folded under its name on Profile. "plain" shows it open, where it is the one step to take.
export function PhoneLink({ copy, auth, locale, localDemo, demoOtp, plain, onLinked }: {
  copy: PhoneMessages; auth: AuthMessages; locale: Locale; localDemo: boolean; demoOtp?: string; plain?: boolean; onLinked?: () => void;
}) {
  const [phone, setPhone] = useState(emptyPhoneDraft);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [linked, setLinked] = useState(false);
  const [working, setWorking] = useState(false);
  const [hint, setHint] = useState<Hint | null>(null);
  const [timing, setTiming] = useState<{ phone: string; until: number } | null>(null);
  const [clock, setClock] = useState(0);
  const busy = useRef(false);
  const id = useId();
  const destination = normalizeSignInPhone(phone);
  const wait = timing && timing.phone === destination ? secondsRemaining(timing.until, clock) : 0;
  const waiting = wait > 0;

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [waiting]);

  async function submit(code = otp) {
    if (busy.current || (!challenge && waiting)) return;
    if (!destination) {
      setHint("invalid");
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
        body: JSON.stringify(challenge ? { challengeId: challenge, code: cleaned } : { phone: destination }),
      }, 12_000);
      if (challenge && response.ok) {
        setLinked(true);
        onLinked?.();
      } else if (!challenge && (response.ok || response.status === 429)) {
        const reply = await response.json() as { challengeId?: string; retryAfterSeconds?: number };
        const now = Date.now();
        setClock(now);
        setTiming({ phone: destination, until: now + retrySeconds(reply.retryAfterSeconds) * 1_000 });
        if (reply.challengeId && response.ok) {
          setOtp("");
          setChallenge(reply.challengeId);
        }
      } else {
        if (challenge && (response.status === 400 || response.status === 401)) setOtp("");
        setHint(challenge && (response.status === 400 || response.status === 401)
          ? "invalidLink"
          : response.status === 409 ? "taken"
            : response.status === 400 ? "invalid" : "unavailable");
      }
    } catch {
      setHint("unavailable");
    } finally {
      busy.current = false;
      setWorking(false);
    }
  }

  const step = (
    <>
      {linked ? <p className="success-message" role="status">{copy.linked}</p> : (
        <form className="staff-form" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void submit(); }}>
          {challenge ? (
            <>
              {demoOtp ? <p>{profileMessages[locale].demoCode} <code>{demoOtp}</code></p>
                : localDemo ? <DemoOtpFile key={challenge} challenge={challenge} copy={auth} /> : <p>{copy.checkSms}</p>}
              <OtpBoxes key={challenge} id={`${id}-code`} label={auth.code} value={otp} disabled={working}
                invalid={hint === "invalidLink"} describedBy={hint === "invalidLink" ? `${id}-code-error` : undefined}
                onChange={(next) => { setOtp(next); setHint(null); }}
                onComplete={(next) => void submit(next)} />
              {hint === "invalidLink" && <p id={`${id}-code-error`} role="alert">{copy.invalidLink}</p>}
            </>
          ) : (
            <>
              {!plain && <p>{copy.addIntro}</p>}
              <PhoneNumberFields id={id} copy={copy} locale={locale} value={phone} disabled={working}
                error={hint === "invalid" ? copy.invalid : undefined} onChange={(value) => {
                  setPhone(value);
                  setClock(Date.now());
                  setHint(null);
                }} />
            </>
          )}
          <div className="form-actions">
            <button type="submit" aria-busy={working} disabled={working || (!challenge && waiting) || (Boolean(challenge) && !isCompleteOtp(otp))}>{challenge ? copy.verify : auth.requestCode}</button>
            {challenge && <button type="button" className="secondary" disabled={working} onClick={() => {
              setChallenge(null);
              setOtp("");
              setHint(null);
            }}>{auth.back}</button>}
          </div>
          {waiting && !challenge && <p>{auth.availableIn} <bdi>{formatWait(wait)}</bdi></p>}
          {working && <p role="status">{auth.working}</p>}
          {hint && hint !== "invalid" && hint !== "invalidLink" && (
            <p className="inline-notice" role="alert">{hint === "unavailable" ? <Unsaved>{auth.unavailable}</Unsaved> : copy[hint]}</p>
          )}
        </form>
      )}
    </>
  );
  return plain ? <div className="phone-link">{step}</div> : <details className="account-disclosure phone-link"><summary>{copy.add}</summary>{step}</details>;
}
