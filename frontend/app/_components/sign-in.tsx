"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { AttendanceMessages } from "../_i18n/attendance-messages";
import type { AuthMessages } from "../_i18n/auth-messages";
import type { Locale } from "../_i18n/messages";
import type { PhoneMessages } from "../_i18n/phone-messages";
import { profileMessages } from "../_i18n/profile-messages";
import type { RegistrationMessages } from "../_i18n/registration-messages";
import { shellMessages } from "../_i18n/shell-messages";
import { avatarMessages } from "../_i18n/avatar-messages";
import { signInMessages } from "../_i18n/sign-in-messages";
import type { StaffRoleMessages } from "../_i18n/staff-role-messages";
import type { WorkspaceRoleMessages } from "../_i18n/workspace-roles";
import { loginCoverMessages } from "../_i18n/login-cover-messages";
import { loginReturned, sessionEndedEvent, sessionFetch } from "../api-url";
import { authScreen, formatWait, isCompleteOtp, normalizeOtp, retrySeconds, secondsRemaining } from "./account-flow";
import { allowMusic, armMusic } from "./ambience";
import { Ambient, TouchLight } from "./ambient";
import { forgetCompanion } from "./companion-store";
import { writeLook } from "./avatar";
import { DemoOtpFile } from "./demo-otp-file";
import { normalizeAccountEmail } from "./email";
import { FacePicker } from "./face-picker";
import { Icon } from "./icon";
import { OtpBoxes, type OtpBoxesHandle } from "./otp-boxes";
import { emptyPhoneDraft, normalizeSignInPhone } from "./phone-number";
import { PhoneNumberFields } from "./phone-number-fields";
import { returningKey } from "./device-boot";
import { getPreferences } from "./device-preferences";
import { netNow, useBack } from "./net";
import { claimBooks, knowsSomebody, lockBooks, openWithoutInternet, type Remembered } from "./offline-books";
import { Loading } from "./placeholders";
import { confirmedTime } from "./offline-rules";
import { LoginCover } from "./login-cover";
import { rememberRoom } from "./quiz-list";
import { Sadhak, type Person } from "./sadhak";
import { SectionGuard } from "./section-guard";
import { Sheet } from "./sheet";
import type { ProfileFields } from "./signup-profile-form";
import { AppSkeleton } from "./skeleton";
import { Unsaved } from "./trouble";
import type { Arrival } from "./workspace";
import { placeFromHash } from "./workspace-access";

// The signed-in app is a separate download that starts as soon as this page works.
const loadWorkspace = () => import("./workspace");
const Workspace = dynamic(() => loadWorkspace().then((file) => file.Workspace));
const SignupProfileForm = dynamic(() => import("./signup-profile-form").then((file) => file.SignupProfileForm));
const OfflineShelf = dynamic(() => import("./offline-shelf").then((file) => file.OfflineShelf));
const HelpCenter = dynamic(() => import("./help-center").then((file) => file.HelpCenter));

type Session = "loading" | "disabled" | "unavailable" | {
  user: { id: string; displayName: string } | null;
  mode?: "email";
  canManageStaff?: boolean;
  quizAdmin?: boolean;
  libraryAdmin?: boolean;
  centralAdmin?: boolean;
  superAdmin?: boolean;
  phoneEnabled?: boolean;
  phoneLinked?: boolean;
  demoOtp?: string;
  // Without internet the server cannot be asked. This is the person who signed in here within the last 24 hours.
  remembered?: true;
};
// How often a page that stays open asks whether the login still holds, and how soon after a start without an answer.
const confirmEvery = 60 * 60 * 1000;
const confirmSoon = 10_000;
// Remembered for the first paint of the next start. No answer from the server changes nothing.
function rememberSignedIn(signedIn: boolean) {
  const { dataset } = document.documentElement;
  if (signedIn) dataset.returning = getPreferences().menu;
  else delete dataset.returning;
  try {
    if (signedIn) localStorage.setItem(returningKey, "1");
    else localStorage.removeItem(returningKey);
  } catch {
    // Without storage, the next start shows the sign-in page first.
  }
}
type Feedback = "invalidEmail" | "invalidDemoEmail" | "invalidRegistration" | "invalidPhone" | "invalidCode" | "unavailable";

// When the server last answered who is signed in, for the days that downloads stay readable.
let answeredAt: number | undefined;
async function readSession(signal?: AbortSignal): Promise<Session> {
  const response = await sessionFetch("/auth/session", { signal });
  if (response.status === 404) return "disabled";
  if (!response.ok) return "unavailable";
  answeredAt = confirmedTime(Date.now(), response.headers.get("date"));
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
  copy, phoneCopy, registration, staffAccess, attendance, tap, locale, roleCopy, welcome,
}: {
  copy: AuthMessages;
  phoneCopy: PhoneMessages;
  registration: RegistrationMessages;
  staffAccess: StaffRoleMessages;
  attendance: AttendanceMessages;
  tap: AttendanceMessages;
  locale: Locale;
  roleCopy: WorkspaceRoleMessages;
  welcome: ReactNode;
}) {
  const [session, setSession] = useState<Session>("loading");
  // The login is over. The app stays under the page that asks to sign in again, so the same person finds everything unsaved.
  const [ended, setEnded] = useState(false);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState(emptyPhoneDraft);
  const [method, setMethod] = useState<"phone" | "email" | null>(null);
  const [registering, setRegistering] = useState(false);
  const [person, setPerson] = useState<Person | null>(null);
  const [profilePending, setProfilePending] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [retryTimes, setRetryTimes] = useState(() => new Map<string, number>());
  const [clock, setClock] = useState(0);
  const [resent, setResent] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [working, setWorking] = useState(false);
  const [arrived, setArrived] = useState<Arrival | null>(null);
  const [helpOpen, setHelpOpen] = useState<"trouble" | "help" | null>(null);
  const [sessionCheck, setSessionCheck] = useState(0);
  // The person whose downloads can be read while the server cannot be reached.
  const [offlineReader, setOfflineReader] = useState<Remembered | null>(null);
  const otpField = useRef<OtpBoxesHandle>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const busy = useRef(false);
  const user = typeof session === "object" ? session.user : null;
  const localDemo = typeof session === "object" && session.mode !== "email";
  const demoOtp = typeof session === "object" ? session.demoOtp : undefined;
  const phoneEnabled = typeof session === "object" && session.phoneEnabled;
  const chosenMethod = method ?? "phone";
  const phoneSignIn = Boolean(phoneEnabled) && chosenMethod === "phone";
  const normalizedPhone = normalizeSignInPhone(phone);
  const close = shellMessages[locale].close;
  const profileCopy = profileMessages[locale];
  const help = signInMessages[locale];
  const receiverKey = phoneSignIn ? normalizedPhone ?? "" : email.trim().toLowerCase();
  const deadline = retryTimes.get(receiverKey) ?? 0;
  const wait = secondsRemaining(deadline, clock);
  const cooldownActive = wait > 0;
  const screen = authScreen(registering, profilePending, challenge);
  const title = ended && screen === "login" ? loginCoverMessages[locale].title : screen === "code" ? copy.verifyHeading : screen === "profile" ? profileCopy.heading : registering ? copy.signUp : copy.heading;
  const step = screen === "code" ? 2 : screen === "profile" ? 3 : 1;
  const errorText = feedback === "invalidPhone" ? phoneCopy.invalid : feedback ? copy[feedback] : null;
  const hasUser = typeof session === "object" ? Boolean(session.user) : null;
  useEffect(() => { if (hasUser !== null) rememberSignedIn(hasUser && !ended); }, [hasUser, ended]);
  const userId = user?.id;
  const userName = user?.displayName ?? "";
  const manages = typeof session === "object" && Boolean(session.canManageStaff);
  const remembered = typeof session === "object" && Boolean(session.remembered);
  const freshLogin = useRef(false);
  const confirmedAt = useRef(0);
  useEffect(() => {
    if (ended) return void lockBooks();
    // Only an answer from the server decides whose downloads these are.
    if (hasUser === null || remembered) return;
    confirmedAt.current = Date.now();
    void (userId ? claimBooks({ id: userId, displayName: userName }, manages, freshLogin.current, answeredAt) : lockBooks());
    freshLogin.current = false;
  }, [hasUser, remembered, userId, userName, manages, ended]);
  // Nothing about the last person may stand in the form.
  const clearForm = useCallback(() => {
    moveFocus.current = true;
    setEmail("");
    setPhone(emptyPhoneDraft);
    setRegistering(false);
    setPerson(null);
    setChallenge(null);
    setProfilePending(false);
    setFeedback(null);
    setHelpOpen(null);
  }, []);
  const comeBack = useCallback(() => {
    clearForm();
    moveFocus.current = false;
    setEnded(false);
    loginReturned(true);
  }, [clearForm]);
  useEffect(() => {
    if (!userId) return;
    const cover = (event: Event) => {
      event.preventDefault();
      if (ended) return;
      clearForm();
      setEnded(true);
    };
    window.addEventListener(sessionEndedEvent, cover);
    return () => window.removeEventListener(sessionEndedEvent, cover);
  }, [userId, ended, clearForm]);
  // The page that is open stays as it is, unless the server says that the login ended. No answer changes nothing.
  const asking = useRef(false);
  const confirmLogin = useCallback(async () => {
    if (!userId || asking.current || netNow() !== "online" || document.visibilityState !== "visible") return;
    asking.current = true;
    const result = await readSession().catch(() => "unavailable" as const);
    asking.current = false;
    if (typeof result === "string") return;
    confirmedAt.current = Date.now();
    if (result.user?.id === userId) {
      setSession(result);
      // Signed in again in another tab.
      if (ended) comeBack();
      else void claimBooks(result.user, Boolean(result.canManageStaff), false, answeredAt);
    } else if (!ended) window.dispatchEvent(new Event(sessionEndedEvent, { cancelable: true }));
    // A remembered login never heard which ways of signing in the server offers.
    else setSession((current) => typeof current === "object" ? { ...result, user: current.user, canManageStaff: current.canManageStaff, phoneLinked: current.phoneLinked } : current);
  }, [userId, ended, comeBack]);
  useBack(() => void confirmLogin(), Boolean(userId));
  useEffect(() => {
    if (!userId) return;
    const look = () => { if (ended || Date.now() - confirmedAt.current > confirmEvery) void confirmLogin(); };
    if (ended && remembered) look();
    const timer = window.setInterval(look, remembered ? confirmSoon : confirmEvery);
    document.addEventListener("visibilitychange", look);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [userId, remembered, ended, confirmLogin]);
  useEffect(() => {
    const controller = new AbortController();
    const arrive = (arrival: Omit<Arrival, "id">) => setArrived((previous) => ({ ...arrival, id: (previous?.id ?? 0) + 1 }));
    function readAddress(event?: HashChangeEvent) {
      const { hash } = window.location;
      // Phone notifications about notices open the panel under the bell.
      if (hash === "#notices") {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
        arrive({ view: "home", bell: true });
        return;
      }
      // The open section is kept in the address, so refresh, the back button, and a language change all stay where you were.
      const opened = placeFromHash(hash) ?? (event && !hash ? { view: "home" as const } : null);
      if (opened) {
        arrive(opened);
        return;
      }
      const live = /^#live=([0-9A-Z]{6})$/i.exec(hash);
      if (live) {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
        arrive({ view: "quizzes", liveCode: live[1] });
      }
    }

    window.addEventListener("hashchange", readAddress);
    void (async () => {
      const result = await readSession(controller.signal).catch(() => "unavailable" as const);
      const reader = result === "unavailable" && !controller.signal.aborted ? await openWithoutInternet() : null;
      if (controller.signal.aborted) return;
      readAddress();
      setOfflineReader(reader);
      setSession(reader?.signedIn ? { user: { id: reader.id, displayName: reader.name }, canManageStaff: reader.staff, remembered: true } : result);
    })();
    return () => {
      controller.abort();
      window.removeEventListener("hashchange", readAddress);
    };
  }, [sessionCheck]);

  useEffect(() => armMusic(), []);

  // The page is already usable, so the rest of the app can download while someone types a number.
  useEffect(() => void loadWorkspace().catch(() => undefined), []);

  const signedIn = Boolean(user);
  useEffect(() => { if (!signedIn) allowMusic(true); }, [signedIn]);

  // Someone tapped a notification while the app was already open.
  useEffect(() => {
    const worker = navigator.serviceWorker as ServiceWorkerContainer | undefined;
    const openPage = ({ data }: MessageEvent) => { if (typeof data?.open === "string" && (data.open === "#notices" || placeFromHash(data.open))) window.location.hash = data.open; };
    worker?.addEventListener("message", openPage);
    return () => worker?.removeEventListener("message", openPage);
  }, []);

  useEffect(() => {
    if (!cooldownActive) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [cooldownActive, deadline]);

  useEffect(() => {
    if (moveFocus.current) {
      if (screen === "code" && (!user || ended) && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
        otpField.current?.focus();
      } else {
        heading.current?.focus();
      }
      moveFocus.current = false;
    }
  }, [screen, challenge, user, ended]);

  useEffect(() => { setOtp(""); }, [challenge]);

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
    const normalizedEmail = phoneSignIn ? null : normalizeAccountEmail(email, localDemo);
    if (!phoneSignIn && !normalizedEmail) {
      setFeedback(localDemo ? "invalidDemoEmail" : "invalidEmail");
      return;
    }
    setResent(false);
    void run(async () => {
      const response = registering
        ? await post("registration/contact/start", phoneSignIn ? { phone: normalizedPhone } : { email: normalizedEmail })
        : phoneSignIn ? await post("phone/otp/start", { phone: normalizedPhone }) : await post("otp/start", { email: normalizedEmail });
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

  async function enterWorkspace() {
    let result = await readSession().catch(() => "unavailable" as const);
    if (ended && typeof result === "string") result = await readSession().catch(() => "unavailable" as const);
    setChallenge(null);
    setProfilePending(false);
    if (typeof result === "string" || !result.user) {
      // The covered app is not given up for one lost answer.
      if (ended) setFeedback("unavailable");
      else setSession("unavailable");
      return;
    }
    freshLogin.current = true;
    if (ended && result.user.id === userId) {
      setSession(result);
      return comeBack();
    }
    // Someone else: everything of the last person goes in the same step that shows the new one.
    if (ended) forgetPerson();
    setArrived((previous) => ({ ...previous, id: (previous?.id ?? 0) + 1, focus: true }));
    setSession(result);
  }

  function verifyCode(code = otp) {
    const cleaned = normalizeOtp(code);
    if (!isCompleteOtp(cleaned) || busy.current) return;
    void run(async () => {
      const response = await post("otp/verify", { challengeId: challenge, code: cleaned });
      if (!response.ok) {
        setFeedback(response.status === 401 ? "invalidCode" : "unavailable");
        setOtp("");
        return;
      }
      const outcome = response.status === 200 ? await response.json() as { next?: string } : null;
      if (outcome?.next === "profile") {
        moveFocus.current = true;
        setChallenge(null);
        setProfilePending(true);
        setProfileError(null);
        return;
      }
      await enterWorkspace();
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
      await enterWorkspace();
    });
  }

  function forgetPerson() {
    setArrived(null);
    setEnded(false);
    rememberRoom(null);
    forgetCompanion();
    loginReturned(false);
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  }

  function leaveAccount() {
    clearForm();
    forgetPerson();
    // A remembered login never heard which ways of signing in the server offers.
    if (remembered) checkAgain();
    else setSession((current) => typeof current === "object" ? { ...current, user: null } : current);
  }

  function checkAgain() {
    setSession("loading");
    setSessionCheck((check) => check + 1);
  }
  useBack(checkAgain, session === "unavailable");

  const guard = { failed: copy.unavailable, retry: copy.retry };
  const app = user && typeof session === "object" && (
    <div className="signed-in" inert={ended} data-ended={ended || undefined}>
      <SectionGuard text={guard}><Suspense fallback={<AppSkeleton label={copy.loading} locale={locale} shown />}>
        <Workspace copy={copy} phoneCopy={phoneCopy} registration={registration} staffAccess={staffAccess}
          attendance={attendance} tap={tap} locale={locale} roleCopy={roleCopy} user={user}
          canManageStaff={Boolean(session.canManageStaff)}
          quizAdmin={Boolean(session.quizAdmin)} libraryAdmin={Boolean(session.libraryAdmin)}
          centralAdmin={Boolean(session.centralAdmin)} superAdmin={Boolean(session.superAdmin)}
          localDemo={localDemo} demoOtp={demoOtp} phoneEnabled={Boolean(phoneEnabled)} phoneLinked={Boolean(session.phoneLinked)}
          arrived={arrived} ended={ended} onLeave={leaveAccount} key={user.id} />
      </Suspense></SectionGuard>
    </div>
  );
  // The app keeps its place in the page in both cases, so covering it does not start it again.
  if (app && !ended) return <>{app}{null}</>;

  if (session === "unavailable") {
    return <SectionGuard text={guard}><Suspense fallback={<Loading label={copy.loading} shape="shelf" rows={3} />}><OfflineShelf locale={locale} reader={offlineReader} before={knowsSomebody()} onRetry={checkAgain} /></Suspense></SectionGuard>;
  }

  function backToDetails() {
    moveFocus.current = true;
    setChallenge(null);
    setOtp("");
    setProfilePending(false);
    setProfileError(null);
    setFeedback(null);
  }

  const waitHint = cooldownActive && screen !== "signup"
    ? <p className="otp-wait" id="otp-wait">{copy.availableIn} <bdi>{formatWait(wait)}</bdi></p>
    : null;
  const sendCodeButton = (
    <button type="submit" className="sign-in-primary" aria-busy={working} disabled={working || cooldownActive}
      aria-describedby={waitHint ? "otp-wait" : undefined}>{copy.requestCode}<Icon name="arrow" /></button>
  );
  const contactError = screen === "login" || screen === "signup"
    ? feedback === "invalidPhone" ? phoneCopy.invalid
      : feedback === "invalidEmail" || feedback === "invalidDemoEmail" ? copy[feedback] : null
    : null;
  const codeError = screen === "code" && feedback === "invalidCode" ? copy.invalidCode : null;

  const form = (
    <>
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
        {ended && screen === "login" && <p className="login-cover-note" role="alert">{loginCoverMessages[locale].ended} <strong>{loginCoverMessages[locale].other}</strong></p>}
        {typeof session === "string" ? (
          <>
            {session === "loading" ? <Loading label={copy.loading} shape="signin" /> : <p role="status">{copy[session]}</p>}
            {session !== "loading" && (
              <button type="button" className="secondary" onClick={checkAgain}>{copy.retry}</button>
            )}
          </>
        ) : screen === "code" ? (
          <form onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); verifyCode(); }}>
            <p>{phoneSignIn ? phoneCopy.codeFor : copy.codeFor} <strong><bdi>{phoneSignIn ? normalizedPhone : email.trim()}</bdi></strong></p>
            {demoOtp ? <p id="otp-instructions">{profileCopy.demoCode} <code>{demoOtp}</code></p> : localDemo && challenge ? (
              <DemoOtpFile key={challenge} id="otp-instructions" challenge={challenge} copy={copy} />
            ) : <p id="otp-instructions">{phoneSignIn ? phoneCopy.checkSms : copy.checkEmail}</p>}
            <p className="group-note"><Icon name="shield" />{help.neverShare}</p>
            <OtpBoxes key={challenge} ref={otpField} id="otp-code" label={copy.code} value={otp} disabled={working}
              invalid={Boolean(codeError)} describedBy={`otp-instructions${codeError ? " otp-error" : ""}`}
              onChange={(next) => { setOtp(next); if (codeError) setFeedback(null); }}
              onComplete={(next) => verifyCode(next)} />
            {codeError && <p id="otp-error" role="alert">{codeError}</p>}
            <button type="submit" className="sign-in-primary" aria-busy={working} disabled={working || !isCompleteOtp(otp)}>{registering ? copy.continue : copy.verify}</button>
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
            <SectionGuard text={guard}><Suspense fallback={<Loading label={copy.loading} shape="form" rows={4} />}>
              <SignupProfileForm locale={locale} copy={copy} chosen={person} phoneVerified={phoneSignIn} working={working}
                error={profileError} close={close} onBack={backToDetails} onSave={saveProfile} />
            </Suspense></SectionGuard>
          </>
        ) : (
          <>
            {phoneEnabled && (
              <fieldset className="auth-methods" disabled={working}>
                <legend>{phoneCopy.methods}</legend>
                <div className="auth-method-options">
                  {(["phone", "email"] as const).map((value) => (
                    <label key={value}>
                      <input type="radio" name="sign-in-method" value={value} checked={chosenMethod === value}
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
            <p id="account-info">{demoOtp ? profileCopy.demoContact
                : registering ? phoneSignIn ? phoneCopy.signupIntro : localDemo ? copy.demoSignupHint : copy.signUpIntro
                : phoneSignIn ? localDemo ? phoneCopy.demoHint : phoneCopy.intro
                  : localDemo ? copy.demoEmailHint : copy.emailIntro}</p>
            <form onSubmit={(event) => {
              event.preventDefault();
              requestCode();
            }}>
              {registering && <FacePicker name="" text={avatarMessages[locale]} person={person} code={(value) => writeLook({ person: value }, "home")} disabled={working} onPerson={setPerson} />}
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
                  <input id="demo-email" name="email" type="email" inputMode="email" enterKeyHint="go" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254}
                    aria-describedby={`account-info${contactError ? " auth-contact-error" : ""}`}
                    aria-invalid={Boolean(contactError)} value={email} readOnly={working}
                    onChange={(event) => { setEmail(event.target.value); setClock(Date.now()); setFeedback(null); }}
                    onBlur={() => {
                      if (!email.trim()) return;
                      if (!normalizeAccountEmail(email, localDemo)) setFeedback(localDemo ? "invalidDemoEmail" : "invalidEmail");
                    }} required />
                  {contactError && <p id="auth-contact-error" role="alert">{contactError}</p>}
                </div>
              )}
              {sendCodeButton}
              {waitHint}
            </form>
            <div className="auth-footer">
              <div className="auth-footer-switch">
                <p>{registering ? copy.alreadyRegistered : copy.newHere}</p>
                <button type="button" className="auth-link" disabled={working} onClick={() => {
                  moveFocus.current = true;
                  setRegistering(!registering);
                  setProfilePending(false);
                  setFeedback(null);
                }}>{registering ? copy.heading : copy.signUp}</button>
              </div>
              <div className="auth-footer-links">
                {!registering && <button type="button" className="auth-link" onClick={() => setHelpOpen("trouble")}><Icon name="lock" />{help.trouble}</button>}
                <button type="button" className="auth-link" onClick={() => setHelpOpen("help")}><Icon name="help" />{help.open}</button>
              </div>
            </div>
          </>
        )}
        {working && <p role="status">{copy.working}</p>}
        {errorText && !contactError && !codeError && <p role="alert">{feedback === "unavailable" ? <Unsaved whole>{errorText}</Unsaved> : errorText}</p>}
      </section>
      {helpOpen === "help" && <Sheet title={help.open} close={close} onClose={() => setHelpOpen(null)}><SectionGuard text={guard}><Suspense fallback={<Loading label={copy.loading} shape="help" />}><HelpCenter locale={locale} /></Suspense></SectionGuard></Sheet>}
      {helpOpen === "trouble" && (
        <Sheet title={help.trouble} close={close} onClose={() => setHelpOpen(null)}>
          <p>{help.intro}</p>
          <div className="faq">{help.items.map(({ q, a }, index) => <details key={q} open={index === 0}><summary><span className="feature-icon" data-tone="library"><Icon name="help" /></span><span>{q}</span></summary><p>{a}</p></details>)}</div>
          {phoneEnabled && <button type="button" className="gold" onClick={() => { setMethod(phoneSignIn ? "email" : "phone"); setChallenge(null); setFeedback(null); setClock(Date.now()); setHelpOpen(null); }}>{phoneSignIn ? help.useEmail : help.usePhone}</button>}
        </Sheet>
      )}
    </>
  );
  if (app) return <>{app}<LoginCover>{form}</LoginCover></>;

  // The styles show one of the two while the session is checked: the app's outline for someone who was signed in, or this page.
  return (
    <>
    {session === "loading" && <AppSkeleton label={copy.loading} locale={locale} />}
    <div className="entry-layout auth-entry">
      <Ambient scene="entry" />
      <TouchLight />
      {welcome}
      {screen === "login" && (
        <div className="auth-hero"><Sadhak look={{ person: "man" }} pose="vandan" /><span><Image src="/brand/emblem.webp" width={336} height={336} alt="" unoptimized priority /></span><Sadhak look={{ person: "woman" }} pose="vandan" /></div>
      )}
      {form}
    </div>
    </>
  );
}
