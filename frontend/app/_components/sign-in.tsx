"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { AttendanceMessages } from "../_i18n/attendance-messages";
import type { AuthMessages } from "../_i18n/auth-messages";
import type { Locale } from "../_i18n/messages";
import type { ParentHistoryMessages } from "../_i18n/parent-history-messages";
import type { ParentLinkMessages } from "../_i18n/parent-link-messages";
import type { PhoneMessages } from "../_i18n/phone-messages";
import { profileMessages } from "../_i18n/profile-messages";
import type { RegistrationMessages } from "../_i18n/registration-messages";
import { signupPolicy } from "../_i18n/signup-policy";
import type { StaffRoleMessages } from "../_i18n/staff-role-messages";
import type { WorkspaceRoleMessages } from "../_i18n/workspace-roles";
import { sessionFetch } from "../api-url";
import { authScreen, formatWait, invitationFromHash, normalizeOtp, retrySeconds, secondsRemaining } from "./account-flow";
import { DemoOtpFile } from "./demo-otp-file";
import { Icon } from "./icon";
import { ParentAccess } from "./parent-linking";
import { PhoneLink } from "./phone-link";
import { emptyPhoneDraft, normalizeSignInPhone } from "./phone-number";
import { PhoneNumberFields } from "./phone-number-fields";
import { SignupProfileForm, type ProfileFields } from "./signup-profile-form";
import { StaffAccess } from "./staff-access";
import { StaffRegistration } from "./staff-registration";
import { workspaceAccess, type ShivirAccess } from "./workspace-access";
import { WorkspaceNavigation } from "./workspace-navigation";

type Session = "loading" | "disabled" | "unavailable" | {
  user: { id: string; displayName: string } | null;
  mode?: "email";
  canManageStaff?: boolean;
  phoneEnabled?: boolean;
  phoneLinked?: boolean;
  demoOtp?: string;
};
type Feedback = "invalidEmail" | "invalidDemoEmail" | "invalidRegistration" | "invalidPhone" | "invalidCode" | "unavailable";

async function readSession(signal?: AbortSignal): Promise<Session> {
  const response = await sessionFetch("/auth/session", { signal });
  if (response.status === 404) return "disabled";
  if (!response.ok) return "unavailable";
  return response.json();
}

function post(path: string, body?: object) {
  return sessionFetch(`/auth/${path}`, {
    method: "POST",
    ...(body && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  }, path.endsWith("/start") ? 20_000 : undefined);
}

export function SignIn({
  copy, phoneCopy, registration, invitation, parentHistory, staffAccess, attendance, tap, locale, workspaceTitle, roleCopy, welcome,
}: {
  copy: AuthMessages;
  phoneCopy: PhoneMessages;
  registration: RegistrationMessages;
  invitation: ParentLinkMessages;
  parentHistory: ParentHistoryMessages;
  staffAccess: StaffRoleMessages;
  attendance: AttendanceMessages;
  tap: AttendanceMessages;
  locale: Locale;
  workspaceTitle: string;
  roleCopy: WorkspaceRoleMessages;
  welcome: ReactNode;
}) {
  const [session, setSession] = useState<Session>("loading");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState(emptyPhoneDraft);
  const [method, setMethod] = useState<"email" | "phone">("email");
  const [registering, setRegistering] = useState(false);
  const [profilePending, setProfilePending] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [invitationCode, setInvitationCode] = useState("");
  const [challenge, setChallenge] = useState<string | null>(null);
  const [receivedInvite, setReceivedInvite] = useState<{ code: string; version: number } | null>(null);
  const [retryTimes, setRetryTimes] = useState(() => new Map<string, number>());
  const [clock, setClock] = useState(0);
  const [resent, setResent] = useState(false);
  const [linkWarning, setLinkWarning] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [working, setWorking] = useState(false);
  const [rosterLocked, setRosterLocked] = useState(false);
  const [sessionCheck, setSessionCheck] = useState(0);
  const [accessRevision, setAccessRevision] = useState(0);
  const [phoneLinkRevision, setPhoneLinkRevision] = useState(0);
  const [scopes, setScopes] = useState<{ accountId: string; shivirs: ShivirAccess[] | null } | null>(null);
  const otpField = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const busy = useRef(false);
  const user = typeof session === "object" ? session.user : null;
  const accountId = user?.id;
  const canManageStaff = typeof session === "object" && session.canManageStaff;
  const localDemo = typeof session === "object" && session.mode !== "email";
  const demoOtp = typeof session === "object" ? session.demoOtp : undefined;
  const phoneEnabled = typeof session === "object" && session.phoneEnabled;
  const phoneLinked = typeof session === "object" && session.phoneLinked;
  const phoneSignIn = Boolean(phoneEnabled) && method === "phone";
  const normalizedPhone = normalizeSignInPhone(phone);
  const policy = signupPolicy[locale];
  const profileCopy = profileMessages[locale];
  const receiverKey = phoneSignIn ? normalizedPhone ?? "" : email.trim().toLowerCase();
  const deadline = retryTimes.get(receiverKey) ?? 0;
  const wait = secondsRemaining(deadline, clock);
  const cooldownActive = wait > 0;
  const screen = authScreen(registering, profilePending, challenge);
  const title = screen === "code" ? copy.verifyHeading : screen === "profile" ? profileCopy.heading : registering ? copy.signUp : copy.heading;
  const step = screen === "code" ? 2 : screen === "profile" ? 3 : 1;
  const errorText = feedback === "invalidPhone" ? phoneCopy.invalid : feedback ? copy[feedback] : null;
  const currentScopes = scopes?.accountId === accountId ? scopes : null;
  const access = currentScopes?.shivirs ? workspaceAccess(currentScopes.shivirs, Boolean(canManageStaff)) : null;

  useEffect(() => {
    const controller = new AbortController();
    function receiveInvite() {
      const code = invitationFromHash(window.location.hash);
      if (!code) return;
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      setReceivedInvite((previous) => ({ code, version: (previous?.version ?? 0) + 1 }));
      setInvitationCode(code);
    }

    window.addEventListener("hashchange", receiveInvite);
    void readSession(controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) {
          receiveInvite();
          setSession(result);
        }
      },
      () => {
        if (!controller.signal.aborted) {
          receiveInvite();
          setSession("unavailable");
        }
      },
    );
    return () => {
      controller.abort();
      window.removeEventListener("hashchange", receiveInvite);
    };
  }, [sessionCheck]);

  useEffect(() => {
    if (!cooldownActive) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [cooldownActive, deadline]);

  useEffect(() => {
    if (!accountId) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await sessionFetch("/shivirs", { signal: controller.signal });
        if (!response.ok) throw new Error("Could not read memberships");
        const { shivirs } = await response.json() as { shivirs: ShivirAccess[] };
        if (!Array.isArray(shivirs)) throw new Error("Missing membership data");
        if (!controller.signal.aborted) setScopes({ accountId, shivirs });
      } catch {
        if (!controller.signal.aborted) setScopes({ accountId, shivirs: null });
      }
    })();
    return () => controller.abort();
  }, [accountId, accessRevision]);

  useEffect(() => {
    if (moveFocus.current) {
      if (screen === "code" && !user && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
        otpField.current?.focus();
      } else {
        heading.current?.focus();
      }
      moveFocus.current = false;
    }
  }, [screen, challenge, user]);

  async function run(action: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setWorking(true);
    setFeedback(null);
    try {
      await action();
    } catch {
      setFeedback("unavailable");
    } finally {
      busy.current = false;
      setWorking(false);
    }
  }

  function requestCode() {
    if (busy.current || cooldownActive) return;
    if (phoneSignIn && !normalizedPhone) {
      setFeedback("invalidPhone");
      return;
    }
    setResent(false);
    void run(async () => {
      const invite = invitationCode.trim();
      const response = registering
        ? await post("registration/contact/start", {
          ...(phoneSignIn ? { phone: normalizedPhone } : { email, ...(invite && { invitationCode: invite }) }),
        })
        : phoneSignIn ? await post("phone/otp/start", { phone: normalizedPhone }) : await post("otp/start", { email });
      if (response.ok || response.status === 429) {
        const { challengeId, retryAfterSeconds } = await response.json() as { challengeId?: string; retryAfterSeconds?: number };
        const now = Date.now();
        setClock(now);
        setRetryTimes((previous) => {
          const next = new Map([...previous].filter(([, until]) => until > now));
          next.set(receiverKey, now + retrySeconds(retryAfterSeconds) * 1_000);
          return next;
        });
        if (challengeId && response.ok) {
          moveFocus.current = true;
          setResent(challenge !== null);
          setChallenge(challengeId);
        } else if (response.ok) setFeedback("unavailable");
        return;
      }

      if (response.status === 400) {
        const { error } = await response.json() as { error?: string };
        setFeedback(error === "demo_email_required" ? "invalidDemoEmail"
          : error === "invalid_phone" ? "invalidPhone"
            : error === "invalid_email" || !registering ? "invalidEmail" : "invalidRegistration");
      } else setFeedback("unavailable");
    });
  }

  async function enterWorkspace(invitationNotLinked: boolean) {
    setLinkWarning(invitationNotLinked);
    if (registering) setReceivedInvite(null);
    const result = await readSession().catch(() => "unavailable" as const);
    setChallenge(null);
    setProfilePending(false);
    if (typeof result === "string" || !result.user) {
      setSession("unavailable");
      return;
    }
    moveFocus.current = true;
    setSession(result);
    setInvitationCode("");
  }

  function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = normalizeOtp(String(new FormData(event.currentTarget).get("code") ?? ""));
    void run(async () => {
      const response = await post("otp/verify", { challengeId: challenge, code });
      if (!response.ok) {
        setFeedback(response.status === 401 ? "invalidCode" : "unavailable");
        return;
      }
      const outcome = response.status === 200 ? await response.json() as { next?: string; childLink?: string } : null;
      if (outcome?.next === "profile") {
        moveFocus.current = true;
        setChallenge(null);
        setProfilePending(true);
        setProfileError(null);
        return;
      }
      await enterWorkspace(outcome?.childLink === "not_linked");
    });
  }

  function saveProfile(fields: ProfileFields) {
    if (busy.current) return;
    setProfileError(null);
    void run(async () => {
      const response = await post("registration/profile", fields);
      if (!response.ok) {
        const { error } = await response.json() as { error?: string };
        setProfileError(error ?? "unavailable");
        return;
      }
      const outcome = response.status === 200 ? await response.json() as { childLink?: string } : null;
      await enterWorkspace(outcome?.childLink === "not_linked");
    });
  }

  function signOut() {
    void run(async () => {
      const response = await post("sign-out");
      if (response.ok) {
        moveFocus.current = true;
        setEmail("");
        setPhone(emptyPhoneDraft);
        setRegistering(false);
        setProfilePending(false);
        setLinkWarning(false);
        setReceivedInvite(null);
        setInvitationCode("");
        setScopes(null);
        setSession((current) => typeof current === "object" ? { ...current, user: null } : current);
      } else setFeedback("unavailable");
    });
  }

  if (user) {
    const refreshAccess = () => setAccessRevision((value) => value + 1);
    const organizerScopes = access?.organizerShivirs ?? [];
    const parentAccess = <ParentAccess copy={invitation} historyCopy={parentHistory} locale={locale}
      initialInvitation={receivedInvite?.code} initialLinkWarning={linkWarning} onLinked={refreshAccess}
      key={`parent-${user.id}-${receivedInvite?.version ?? 0}-${phoneLinkRevision}`} />;
    const familySection = <div className="workspace-anchor" id="workspace-family" tabIndex={-1}>{parentAccess}</div>;
    return (
      <div className="workspace-shell">
        <WorkspaceNavigation locale={locale} organizer={organizerScopes.length > 0} staff={Boolean(canManageStaff)} />
        <div className="page-stack workspace-content">
          <section className="workspace-header" aria-labelledby="workspace-heading">
            <div className="workspace-title">
              <h1 id="workspace-heading" ref={heading} tabIndex={-1}>{workspaceTitle}</h1>
              <p>{copy.signedInAs} <strong>{user.displayName}</strong></p>
              {access && (
                <ul className="workspace-roles" aria-label={roleCopy.label}>
                  {access.roles.map((role) => <li key={role}>{roleCopy.roles[role]}</li>)}
                </ul>
              )}
            </div>
            <button type="button" className="secondary" onClick={signOut}
              disabled={working || rosterLocked}>{copy.signOut}</button>
            {errorText && <p className="inline-notice" role="alert">{errorText}</p>}
          </section>
          {currentScopes?.shivirs === null && (
            <div className="form-actions">
              <p className="staff-feedback" role="alert">{roleCopy.unavailable}</p>
              <button type="button" className="secondary" onClick={refreshAccess}>{copy.retry}</button>
            </div>
          )}
          {receivedInvite && familySection}
          {organizerScopes.length > 0 && (
            <div className="workspace-anchor" id="workspace-shivir" tabIndex={-1}>
              <StaffRegistration scopes={organizerScopes} copy={registration} invitation={invitation} attendance={attendance}
                tap={tap} locale={locale} rosterLocked={rosterLocked} onRosterPending={setRosterLocked} key={`staff-${user.id}`} />
            </div>
          )}
          {canManageStaff && (
            <div className="workspace-anchor" id="workspace-staff" tabIndex={-1}>
              <StaffAccess copy={staffAccess} key={`roles-${user.id}`} />
            </div>
          )}
          {!receivedInvite && familySection}
          {phoneEnabled && !phoneLinked && <PhoneLink copy={phoneCopy} auth={copy} locale={locale}
            localDemo={localDemo} demoOtp={demoOtp} onLinked={() => { refreshAccess(); setPhoneLinkRevision((value) => value + 1); }}
            key={`phone-${user.id}`} />}
        </div>
      </div>
    );
  }

  function backToDetails() {
    moveFocus.current = true;
    setChallenge(null);
    setProfilePending(false);
    setProfileError(null);
    setFeedback(null);
  }

  const waitHint = cooldownActive && screen !== "signup"
    ? <p className="otp-wait" id="otp-wait">{copy.availableIn} <bdi>{formatWait(wait)}</bdi></p>
    : null;
  const sendCodeButton = (
    <button type="submit" className="sign-in-primary" disabled={working || cooldownActive}
      aria-describedby={waitHint ? "otp-wait" : undefined}>{copy.requestCode}<Icon name="arrow" /></button>
  );
  const contactError = screen === "login" || screen === "signup"
    ? feedback === "invalidPhone" ? phoneCopy.invalid
      : feedback === "invalidEmail" || feedback === "invalidDemoEmail" ? copy[feedback] : null
    : null;
  const codeError = screen === "code" && feedback === "invalidCode" ? copy.invalidCode : null;

  return (
    <div className="entry-layout auth-entry">
      {welcome}
      <section className="sign-in" id="sign-in" aria-labelledby="sign-in-heading" data-auth-screen={screen}>
        {typeof session === "object" && (registering || challenge || localDemo) && (
          <div className="entry-heading">
            {(registering || challenge) && (
              <p className="auth-step">{copy.step.replace("{step}", String(step)).replace("{total}", registering ? "3" : "2")}</p>
            )}
            {localDemo && <span className="demo-badge">{copy.demo}</span>}
          </div>
        )}
        <h1 id="sign-in-heading" ref={heading} tabIndex={-1}>{title}</h1>
        {typeof session === "string" ? (
          <>
            <p className={session === "loading" ? "session-loading" : undefined} role="status">{copy[session]}</p>
            {session !== "loading" && (
              <button type="button" className="secondary" onClick={() => {
                setSession("loading");
                setSessionCheck((check) => check + 1);
              }}>{copy.retry}</button>
            )}
          </>
        ) : screen === "code" ? (
          <form onSubmit={verifyCode}>
            <p>{phoneSignIn ? phoneCopy.codeFor : copy.codeFor} <strong><bdi>{phoneSignIn ? normalizedPhone : email.trim()}</bdi></strong></p>
            {demoOtp ? <p id="otp-instructions">{profileCopy.demoCode} <code>{demoOtp}</code></p> : localDemo && challenge ? (
              <DemoOtpFile key={challenge} id="otp-instructions" challenge={challenge} copy={copy} />
            ) : <p id="otp-instructions">{phoneSignIn ? phoneCopy.checkSms : copy.checkEmail}</p>}
            <div className="form-field">
              <label htmlFor="otp-code">{copy.code}</label>
              <input key={challenge} ref={otpField} id="otp-code" name="code" inputMode="numeric" autoComplete="one-time-code" dir="ltr"
                readOnly={working}
                onChange={(event) => {
                  event.currentTarget.value = normalizeOtp(event.currentTarget.value);
                  if (codeError) setFeedback(null);
                }}
                onPaste={(event) => {
                  if (working) return;
                  const pasted = normalizeOtp(event.clipboardData.getData("text"));
                  if (/^[0-9]{6}$/.test(pasted)) {
                    event.preventDefault();
                    event.currentTarget.value = pasted;
                    if (codeError) setFeedback(null);
                  }
                }}
                aria-describedby={`otp-instructions${codeError ? " otp-error" : ""}`} aria-invalid={Boolean(codeError)}
                pattern="[0-9]{6}" maxLength={6} required />
              {codeError && <p id="otp-error" role="alert">{codeError}</p>}
            </div>
            <button type="submit" className="sign-in-primary" disabled={working}>{registering ? copy.continue : copy.verify}</button>
            <div className="auth-secondary-actions">
              <button type="button" className="auth-link" disabled={working || cooldownActive}
                aria-describedby={waitHint ? "otp-wait" : undefined} onClick={requestCode}>{copy.resend}</button>
              <button type="button" className="auth-link" disabled={working} onClick={backToDetails}>
                {phoneSignIn ? phoneCopy.change : copy.startOver}
              </button>
            </div>
            {waitHint}
            {resent && <p role="status">{copy.resendRequested}</p>}
          </form>
        ) : screen === "profile" ? (
          <>
            <p>{profileCopy.verified}: <strong><bdi>{phoneSignIn ? normalizedPhone : email.trim()}</bdi></strong></p>
            <SignupProfileForm locale={locale} copy={copy} phoneVerified={phoneSignIn} working={working}
              error={profileError} close={invitation.close} onBack={backToDetails} onSave={saveProfile} />
          </>
        ) : (
          <>
            {phoneEnabled && (
              <fieldset className="auth-methods" disabled={working}>
                <legend>{phoneCopy.methods}</legend>
                <div className="auth-method-options">
                  {(["email", "phone"] as const).map((value) => (
                    <label key={value}>
                      <input type="radio" name="sign-in-method" value={value} checked={method === value}
                        onChange={() => {
                          setMethod(value);
                          setClock(Date.now());
                          setFeedback(null);
                        }} />
                      <span>{phoneCopy[value]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <p id="account-info">{receivedInvite ? registering && phoneSignIn ? policy.useEmailForInvite : invitation.linkReady
              : demoOtp ? profileCopy.demoContact
                : registering ? phoneSignIn ? phoneCopy.signupIntro : localDemo ? copy.demoSignupHint : copy.signUpIntro
                : phoneSignIn ? localDemo ? phoneCopy.demoHint : phoneCopy.intro
                  : localDemo ? copy.demoEmailHint : copy.emailIntro}</p>
            <form onSubmit={(event) => {
              event.preventDefault();
              requestCode();
            }}>
              {phoneSignIn ? (
                <PhoneNumberFields id="sign-in-phone" copy={phoneCopy} locale={locale} value={phone}
                  disabled={working} error={contactError} onChange={(value) => {
                    setPhone(value);
                    setClock(Date.now());
                    setFeedback(null);
                  }} />
              ) : (
                <div className="form-field">
                  <label htmlFor="demo-email">{copy.email}</label>
                  <input id="demo-email" name="email" type="email" autoComplete="email" autoCapitalize="none" maxLength={254}
                    aria-describedby={`account-info${contactError ? " auth-contact-error" : ""}`}
                    aria-invalid={Boolean(contactError)} value={email} readOnly={working}
                    onChange={(event) => { setEmail(event.target.value); setClock(Date.now()); setFeedback(null); }} required />
                  {contactError && <p id="auth-contact-error" role="alert">{contactError}</p>}
                </div>
              )}
              {registering && !phoneSignIn && <details className="account-disclosure">
                <summary>{policy.invite}</summary>
                <div className="form-field">
                  <label htmlFor="registration-invitation">{copy.invitationCode}</label>
                  <input id="registration-invitation" dir="ltr" autoComplete="off" autoCapitalize="none"
                    spellCheck={false} maxLength={80} readOnly={working} value={invitationCode}
                    onChange={(event) => { setInvitationCode(event.target.value); setFeedback(null); }} />
                </div>
              </details>}
              {sendCodeButton}
              {waitHint}
            </form>
            <div className="auth-footer">
              <p>{registering ? copy.alreadyRegistered : copy.newHere}</p>
              <button type="button" className="auth-link" disabled={working} onClick={() => {
                moveFocus.current = true;
                setRegistering(!registering);
                setProfilePending(false);
                setFeedback(null);
              }}>{registering ? copy.heading : copy.signUp}</button>
            </div>
          </>
        )}
        {working && <p role="status">{copy.working}</p>}
        {errorText && !contactError && !codeError && <p role="alert">{errorText}</p>}
      </section>
    </div>
  );
}
