"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { StaffRoleMessages } from "../_i18n/staff-role-messages";
import { sessionFetch } from "../api-url";
import { Icon } from "./icon";

type Scope = { id: string; name: string; canManageAdmins: boolean };
type Role = "organizer" | "shivir_admin";
type Feedback = "saved" | "unchanged" | "accountMissing" | "selfGrant" | "invalidEmail" | "scopeChanged" | "unavailable";

export function StaffAccess({ copy }: { copy: StaffRoleMessages }) {
  const [scopes, setScopes] = useState<Scope[] | "unavailable" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("organizer");
  const [working, setWorking] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const selected = Array.isArray(scopes) ? scopes.find(({ id }) => id === selectedId) ?? scopes[0] : undefined;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await sessionFetch("/admin/shivirs", { signal: controller.signal });
        if (!response.ok) throw new Error("Cannot load staff scopes");
        const data = await response.json() as { shivirs: Scope[] };
        if (!controller.signal.aborted) setScopes(data.shivirs);
      } catch {
        if (!controller.signal.aborted) setScopes("unavailable");
      }
    })();
    return () => controller.abort();
  }, [attempt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || working) return;
    const button = (event.nativeEvent as SubmitEvent).submitter;
    if (!(button instanceof HTMLButtonElement) || (button.value !== "grant" && button.value !== "revoke")) return;
    setWorking(true);
    setFeedback(null);
    try {
      const response = await sessionFetch(`/admin/shivirs/${selected.id}/staff-roles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role, action: button.value }),
      });
      if (response.ok) {
        const { changed } = await response.json() as { changed: boolean };
        setFeedback(changed ? "saved" : "unchanged");
      } else {
        const { error } = await response.json() as { error?: string };
        setFeedback(error === "account_not_found" ? "accountMissing"
          : error === "self_grant" ? "selfGrant"
            : response.status === 400 ? "invalidEmail"
              : [401, 403, 404].includes(response.status) ? "scopeChanged" : "unavailable");
      }
    } catch {
      setFeedback("unavailable");
    } finally {
      setWorking(false);
    }
  }

  const succeeded = feedback === "saved" || feedback === "unchanged";

  return (
    <section className="staff-registration" aria-labelledby="staff-access-heading">
      <div className="account-heading">
        <span className="feature-icon"><Icon name="lock" /></span>
        <h2 id="staff-access-heading">{copy.heading}</h2>
      </div>
      {scopes === null ? <p role="status">{copy.loading}</p> : scopes === "unavailable" ? (
        <>
          <p role="alert">{copy.unavailable}</p>
          <button type="button" className="secondary" onClick={() => {
            setScopes(null);
            setAttempt((value) => value + 1);
          }}>{copy.retry}</button>
        </>
      ) : !selected ? <p>{copy.noScopes}</p> : (
        <form className="staff-form" onSubmit={submit}>
          <p id="staff-access-help">{copy.intro}</p>
          <div className="staff-access-fields">
            <div className="form-field">
              <label htmlFor="staff-access-email">{copy.email}</label>
              <input id="staff-access-email" type="email" autoComplete="off" maxLength={254} required
                aria-describedby="staff-access-help" readOnly={working} value={email} onChange={(event) => {
                  setEmail(event.target.value);
                  setFeedback(null);
                }} />
            </div>
            <div className="form-field">
              <label htmlFor="staff-access-shivir">{copy.shivir}</label>
              <select id="staff-access-shivir" disabled={working} value={selected.id} onChange={(event) => {
                setSelectedId(event.target.value);
                setRole("organizer");
                setFeedback(null);
              }}>
                {scopes.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="staff-access-role">{copy.role}</label>
              <select id="staff-access-role" disabled={working} value={role} onChange={(event) => {
                setRole(event.target.value === "shivir_admin" ? "shivir_admin" : "organizer");
                setFeedback(null);
              }}>
                <option value="organizer">{copy.organizer}</option>
                {selected.canManageAdmins && <option value="shivir_admin">{copy.shivir_admin}</option>}
              </select>
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" value="grant" disabled={working}>{copy.grant}</button>
            <button type="submit" value="revoke" className="secondary" disabled={working}>{copy.revoke}</button>
          </div>
          {working && <p role="status">{copy.saving}</p>}
          {feedback && <p role={succeeded ? "status" : "alert"} className={succeeded ? "success-message" : undefined}>{copy[feedback]}</p>}
        </form>
      )}
    </section>
  );
}
