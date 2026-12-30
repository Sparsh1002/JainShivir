"use client";

import { useEffect, useState, type FormEvent } from "react";
import { authMessages } from "../_i18n/auth-messages";
import { deleteAccountMessages } from "../_i18n/delete-account-messages";
import type { Locale } from "../_i18n/messages";
import { profileMessages } from "../_i18n/profile-messages";
import { formatWait, isCompleteOtp, normalizeOtp, retrySeconds, secondsRemaining } from "./account-flow";
import { DemoOtpFile } from "./demo-otp-file";
import { forgetBooks } from "./offline-books";
import { OtpBoxes } from "./otp-boxes";
import type { Profile } from "./profile";
import { send, useResource } from "./resource";
import { Sheet } from "./sheet";
import { Unsaved } from "./trouble";

type Session = { user: { id: string } | null; mode?: "email"; demoOtp?: string };
type Problem = "wrongCode" | "lastAdmin" | "unavailable";

// Jaap counts, the sadhana list, and places are kept on this device under the account's id.
function forgetOnDevice(accountId: string) {
  void forgetBooks();
  for (const store of [window.localStorage, window.sessionStorage]) {
    for (const key of Object.keys(store)) if (key.includes(accountId)) store.removeItem(key);
  }
}

export function DeleteAccount({ profile, locale, close, onDeleted, onClose }: {
  profile: Profile; locale: Locale; close: string; onDeleted: () => void; onClose: () => void;
}) {
  const text = deleteAccountMessages[locale];
  const session = useResource<Session>("/auth/session").data;
  const [confirmed, setConfirmed] = useState(false);
  // The server asks for a new code when the last one was entered more than ten minutes ago.
  const [codeNeeded, setCodeNeeded] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [nextCodeAt, setNextCodeAt] = useState(0);
  const [clock, setClock] = useState(0);
  const wait = secondsRemaining(nextCodeAt, clock);
  const waiting = wait > 0;

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [waiting]);

  async function requestCode() {
    // Sending the email or SMS can take longer than other requests.
    const { ok, status, data } = await send<{ challengeId?: string; retryAfterSeconds?: number }>(
      profile.email ? "/auth/otp/start" : "/auth/phone/otp/start", profile.email ? { email: profile.email } : { phone: profile.phone }, "POST", 20_000);
    if (!ok && status !== 429) return setProblem("unavailable");
    const now = Date.now();
    setClock(now);
    setNextCodeAt(now + retrySeconds(data?.retryAfterSeconds) * 1_000);
    if (data?.challengeId) setChallenge(data.challengeId);
  }

  async function remove() {
    const { ok, status, data } = await send<{ error?: string }>("/profile/delete", { confirm: true });
    if (ok) {
      if (session?.user) forgetOnDevice(session.user.id);
      onDeleted();
    } else if (data?.error === "reauth_required") {
      setCodeNeeded(true);
      await requestCode();
    } else setProblem(status === 409 ? "lastAdmin" : "unavailable");
  }

  async function submit(entered = code) {
    if (codeNeeded) {
      const cleaned = normalizeOtp(entered);
      if (!isCompleteOtp(cleaned)) return;
      const { ok, status } = await send("/auth/otp/verify", { challengeId: challenge, code: cleaned });
      if (!ok) {
        setCode("");
        return setProblem(status === 400 || status === 401 ? "wrongCode" : "unavailable");
      }
      setCodeNeeded(false);
      setChallenge(null);
      setCode("");
    }
    await remove();
  }

  async function run(task: () => Promise<void>) {
    if (working) return;
    setWorking(true);
    setProblem(null);
    await task();
    setWorking(false);
  }

  return (
    <Sheet title={text.open} close={close} onClose={onClose}>
      <form className="sheet-form delete-account" onSubmit={(event: FormEvent) => { event.preventDefault(); void run(submit); }}>
        {codeNeeded ? (
          <>
            <p>{text.codeNeeded} <bdi>{profile.email ?? profile.phone}</bdi></p>
            {challenge && (session?.demoOtp ? <p>{profileMessages[locale].demoCode} <code>{session.demoOtp}</code></p>
              : session && session.mode !== "email" && <DemoOtpFile key={challenge} challenge={challenge} copy={authMessages[locale]} />)}
            <OtpBoxes key={challenge} id="delete-account-code" label={text.code} value={code} disabled={working}
              enterKeyHint="done" invalid={problem === "wrongCode"} describedBy={problem ? "delete-account-problem" : undefined}
              onChange={(next) => { setCode(next); setProblem(null); }}
              onComplete={(next) => void run(() => submit(next))} />
            {waiting ? <p>{text.wait} <bdi>{formatWait(wait)}</bdi></p>
              : <button type="button" className="auth-link" disabled={working} onClick={() => void run(requestCode)}>{text.resend}</button>}
          </>
        ) : (
          <>
            <p>{text.warning}</p>
            <h3>{text.deletedHeading}</h3>
            <ul>{text.deleted.map((item) => <li key={item}>{item}</li>)}</ul>
            <h3>{text.keptHeading}</h3>
            <ul>{text.kept.map((item) => <li key={item}>{item}</li>)}</ul>
            <label className="check-field"><input type="checkbox" required checked={confirmed} disabled={working} onChange={(event) => setConfirmed(event.target.checked)} />{text.confirm}</label>
          </>
        )}
        {problem && <p className="inline-notice" role="alert" id="delete-account-problem">{problem === "unavailable" ? <Unsaved>{text[problem]}</Unsaved> : text[problem]}</p>}
        <div className="sheet-actions">
          <button type="button" className="secondary" disabled={working} onClick={onClose}>{text.keep}</button>
          <button type="submit" aria-busy={working} disabled={working || !confirmed || (codeNeeded && (!challenge || !isCompleteOtp(code)))}>{working ? text.working : text.remove}</button>
        </div>
      </form>
    </Sheet>
  );
}
