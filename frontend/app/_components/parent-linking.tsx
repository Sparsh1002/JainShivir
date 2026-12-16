"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { Locale } from "../_i18n/messages";
import type { ParentHistoryMessages } from "../_i18n/parent-history-messages";
import type { ParentLinkMessages } from "../_i18n/parent-link-messages";
import { sessionFetch } from "../api-url";
import { invitationLink } from "./account-flow";
import { Icon } from "./icon";
import { ParentHistory } from "./parent-history";
import { selectLinkedChild, type LinkedChild } from "./parent-history-model";

type Copy = ParentLinkMessages;
type LinkedResult = LinkedChild[] | "disabled" | "unavailable" | "sessionEnded";
type IssueError = "invalidEmail" | "sessionEnded" | "cannotInvite" | "unavailable";
type ClaimStatus = "invalidCode" | "sessionEnded" | "unavailable" | "linked";

function post(path: string, payload: object) {
  return sessionFetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function InviteParent({ childPath, childName, copy }: { childPath: string; childName: string; copy: Copy }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<IssueError | null>(null);
  const [clipboardStatus, setClipboardStatus] = useState<"copied" | "linkCopied" | "copyFailed" | null>(null);
  const panelId = useId();
  const fieldId = useId();
  const helpId = useId();
  const generatedCode = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (code) generatedCode.current?.focus();
  }, [code]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorking(true);
    setError(null);
    try {
      const response = await post(`${childPath}/parent-invitations`, { parentEmail: email });
      if (response.ok) {
        const invitation: { code: string } = await response.json();
        setCode(invitation.code);
      } else {
        setError(response.status === 400 ? "invalidEmail" : response.status === 401 ? "sessionEnded"
          : response.status === 404 ? "cannotInvite" : "unavailable");
      }
    } catch {
      setError("unavailable");
    } finally {
      setWorking(false);
    }
  }

  async function copyInvitation(format: "link" | "code") {
    try {
      const text = format === "link" ? invitationLink(new URL(window.location.href), code) : code;
      await navigator.clipboard.writeText(text);
      setClipboardStatus(format === "link" ? "linkCopied" : "copied");
    } catch {
      generatedCode.current?.focus();
      setClipboardStatus("copyFailed");
    }
  }

  return (
    <>
      <button type="button" className="secondary" aria-expanded={open} aria-controls={open ? panelId : undefined}
        aria-label={`${open ? copy.close : copy.invite}: ${childName}`} disabled={working} onClick={() => {
          setOpen(!open);
          setCode("");
          setError(null);
          setClipboardStatus(null);
        }}>{open ? copy.close : copy.invite}</button>
      {open && (
        <div className="invitation-panel" id={panelId}>
          {code ? (
            <div className="staff-form">
              <p id={helpId}>{copy.share}</p>
              <div className="form-field">
                <label htmlFor={fieldId}>{copy.code}</label>
                <input ref={generatedCode} id={fieldId} aria-describedby={helpId} value={code} readOnly dir="ltr"
                  spellCheck={false} onFocus={(event) => event.currentTarget.select()} />
              </div>
              <div className="form-actions">
                <button type="button" onClick={() => void copyInvitation("link")}>{copy.copyLink}</button>
                <button type="button" className="secondary" onClick={() => void copyInvitation("code")}>{copy.copy}</button>
              </div>
              {clipboardStatus && <p role="status">{copy[clipboardStatus]}</p>}
            </div>
          ) : (
            <form className="staff-form" onSubmit={submit}>
              <div className="form-field">
                <label htmlFor={fieldId}>{copy.email}</label>
                <input id={fieldId} type="email" autoComplete="off" maxLength={254} required
                  disabled={working} value={email} onChange={(event) => setEmail(event.target.value)} />
              </div>
              {error && <p role="alert">{copy[error]}</p>}
              <button type="submit" disabled={working}>{working ? copy.loading : copy.create}</button>
            </form>
          )}
        </div>
      )}
    </>
  );
}

export function ParentAccess({ copy, historyCopy, locale, initialInvitation, initialLinkWarning = false, onLinked }: {
  copy: Copy;
  historyCopy: ParentHistoryMessages;
  locale: Locale;
  initialInvitation?: string;
  initialLinkWarning?: boolean;
  onLinked?: () => void;
}) {
  const [result, setResult] = useState<{ revision: number; data: LinkedResult } | null>(null);
  const [revision, setRevision] = useState(0);
  const [selectedId, setSelectedId] = useState("");
  const [code, setCode] = useState(initialInvitation ?? "");
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState<ClaimStatus | null>(null);
  const [linkWarning, setLinkWarning] = useState(initialLinkWarning);
  const beforeClaim = useRef<Set<string> | null>(null);
  const linked = result?.revision === revision ? result.data : null;
  const selected = Array.isArray(linked) ? selectLinkedChild(linked, selectedId) : undefined;

  function refreshLinks() {
    setRevision((value) => value + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await sessionFetch("/parent/children", { signal: controller.signal });
        const data = response.ok ? ((await response.json()) as { children: LinkedChild[] }).children
          : response.status === 404 ? "disabled" : response.status === 401 ? "sessionEnded" : "unavailable";
        if (!controller.signal.aborted) {
          if (Array.isArray(data) && beforeClaim.current) {
            const added = data.filter(({ childId }) => !beforeClaim.current?.has(childId));
            if (added.length === 1) setSelectedId(added[0].childId);
            beforeClaim.current = null;
          }
          setResult({ revision, data });
        }
      } catch {
        if (!controller.signal.aborted) setResult({ revision, data: "unavailable" });
      }
    })();
    return () => controller.abort();
  }, [revision]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const candidate = code.trim();
    if (!/^[A-Za-z0-9_-]{43}$/.test(candidate)) {
      setStatus("invalidCode");
      return;
    }

    setWorking(true);
    setStatus(null);
    try {
      const response = await post("/parent-invitations/claim", { code: candidate });
      if (response.ok) {
        if (Array.isArray(linked)) beforeClaim.current = new Set(linked.map(({ childId }) => childId));
        setCode("");
        setStatus("linked");
        setLinkWarning(false);
        onLinked?.();
      } else {
        setStatus(response.status === 404 || response.status === 400 ? "invalidCode"
          : response.status === 401 ? "sessionEnded" : "unavailable");
      }
    } catch {
      setStatus("unavailable");
    } finally {
      // Re-read links even when the response is lost after the claim commits.
      refreshLinks();
      setWorking(false);
    }
  }

  if (linked === "disabled") return null;

  return (
    <section className="staff-registration parent-access" aria-labelledby="parent-access-heading">
      <div className="account-heading">
        <span className="feature-icon"><Icon name="family" /></span>
        <h2 id="parent-access-heading">{copy.parentAccess}</h2>
      </div>
      {linkWarning && <p className="inline-notice" role="status">{copy.signupLinkIssue}</p>}
      <div className="linked-children">
        <h3>{copy.linkedChildren}</h3>
        {linked === null ? <p role="status">{copy.loading}</p>
          : typeof linked === "string" ? (
            <>
              <p role="alert">{copy[linked]}</p>
              {linked === "unavailable" && <button type="button" className="secondary" onClick={refreshLinks}>{historyCopy.retry}</button>}
            </>
          ) : !selected ? <p className="parent-history-empty">{copy.noneLinked}</p> : (
            <>
              {linked.length > 1 ? (
                <div className="form-field linked-child-picker">
                  <label htmlFor="linked-child">{historyCopy.chooseChild}</label>
                  <select id="linked-child" value={selected.childId} onChange={(event) => setSelectedId(event.target.value)}>
                    {linked.map((child) => {
                      const label = `${child.displayName} (${child.shivirName})`;
                      const duplicate = linked.some((other) => other.childId !== child.childId &&
                        other.displayName === child.displayName && other.shivirName === child.shivirName);
                      return <option key={child.childId} value={child.childId}>
                        {duplicate ? `${label}, ${historyCopy.reference}: ${child.childId.slice(-8)}` : label}
                      </option>;
                    })}
                  </select>
                </div>
              ) : <p className="linked-child-name"><strong>{selected.displayName}</strong> <span>{selected.shivirName}</span></p>}
              <ParentHistory key={selected.childId} child={selected} copy={historyCopy} locale={locale}
                sessionEnded={copy.sessionEnded} refreshLinks={refreshLinks} />
            </>
          )}
      </div>
      {linked !== "sessionEnded" && (
        <details className="account-disclosure" open={initialInvitation || initialLinkWarning ? true : undefined}>
          <summary>{copy.linkOptional}</summary>
          <form className="staff-form parent-claim" onSubmit={submit}>
            <p id="parent-invitation-help">{copy.claimIntro}</p>
            <div className="form-field">
              <label htmlFor="parent-invitation-code">{copy.code}</label>
              <input id="parent-invitation-code" aria-describedby="parent-invitation-help"
                autoCapitalize="none" autoComplete="off" spellCheck={false} dir="ltr" maxLength={80}
                value={code} required disabled={working} onChange={(event) => {
                  setCode(event.target.value);
                  setStatus(null);
                }} />
            </div>
            <button type="submit" disabled={working}>{working ? copy.loading : copy.claim}</button>
            {status && <p role={status === "linked" ? "status" : "alert"}
              className={status === "linked" ? "success-message" : undefined}>{copy[status]}</p>}
          </form>
        </details>
      )}
    </section>
  );
}
