"use client";

import { useState, type FormEvent } from "react";
import type { ExtraMessages } from "../_i18n/extra-messages";
import type { Locale } from "../_i18n/messages";
import type { StaffRoleMessages } from "../_i18n/staff-role-messages";
import { teamMessages } from "../_i18n/team-messages";
import { Avatar } from "./avatar";
import { normalizeEmail } from "./email";
import { Icon, type IconName } from "./icon";
import { Loading } from "./placeholders";
import { momentText } from "./dates";
import { fill, send, useResource } from "./resource";
import { CouldNotLoad, Unsaved } from "./trouble";

type Role = "organizer" | "quiz_admin" | "live_host" | "shivir_admin";
// The server decides which roles this person may give, and the form offers only those.
type Scope = { id: string; name: string; archived: boolean; roles: Role[] };
type Person = { id: string; name: string; email: string | null; roles: Role[]; self: boolean; removable: Role[] };
type Team = {
  totals: { children: number; present: number; documents: number }; people: Person[];
  changes: { person: string | null; by: string | null; role: Role; action: "grant" | "revoke"; at: string }[];
};
type Feedback = "saved" | "unchanged" | "accountMissing" | "selfChange" | "invalidEmail" | "scopeChanged" | "unavailable";
const totals = [["children", "family", "family"], ["present", "attendance", "shivir"], ["documents", "book", "library"]] as const satisfies readonly (readonly [string, IconName, string])[];

export function StaffAccess({ copy, hints, locale, active, onChanged }: {
  copy: StaffRoleMessages; hints: ExtraMessages["roleHints"]; locale: Locale; active: boolean; onChanged: () => void;
}) {
  const scopes = useResource<{ shivirs: Scope[] }>("/admin/shivirs", active);
  const [selectedId, setSelectedId] = useState("");
  const selected = scopes.data?.shivirs.find(({ id }) => id === selectedId) ?? scopes.data?.shivirs[0];
  const team = useResource<Team>(`/admin/shivirs/${selected?.id}/team`, active && Boolean(selected));
  const [email, setEmail] = useState("");
  const [chosenRole, setRole] = useState<Role>("organizer");
  const [working, setWorking] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const text = teamMessages[locale];
  const role = selected?.roles.includes(chosenRole) ? chosenRole : selected?.roles[0];

  async function change(body: { email: string } | { accountId: string }, changed: Role, action: "grant" | "revoke") {
    if (!selected || working) return;
    setWorking(true);
    setFeedback(null);
    const { ok, status, data } = await send<{ changed?: boolean; error?: string }>(`/admin/shivirs/${selected.id}/staff-roles`, { ...body, role: changed, action });
    setFeedback(ok ? data?.changed ? "saved" : "unchanged" : data?.error === "account_not_found" ? "accountMissing" : data?.error === "self_change" ? "selfChange"
      : status === 400 ? "invalidEmail" : [401, 403, 404].includes(status) ? "scopeChanged" : "unavailable");
    setWorking(false);
    if (!ok) return;
    if (action === "grant") setEmail("");
    team.reload();
    scopes.reload();
    onChanged();
  }

  const succeeded = feedback === "saved" || feedback === "unchanged";
  return (
    <section className="staff-registration" aria-labelledby="staff-access-heading">
      <div className="staff-header">
        <h2 id="staff-access-heading">{text.team}</h2>
        {scopes.data && scopes.data.shivirs.length > 1 && (
          <div className="form-field">
            <label htmlFor="staff-access-shivir">{copy.shivir}</label>
            <select id="staff-access-shivir" disabled={working} value={selected?.id} onChange={(event) => { setSelectedId(event.target.value); setFeedback(null); }}>
              {scopes.data.shivirs.map(({ id, name, archived }) => <option value={id} key={id}>{name}{archived ? ` (${text.archived})` : ""}</option>)}
            </select>
          </div>
        )}
      </div>
      {scopes.failed && !scopes.data && <CouldNotLoad trouble={scopes.trouble} onRetry={scopes.reload}>{copy.unavailable}</CouldNotLoad>}
      {scopes.data && !selected && <p>{copy.noScopes}</p>}
      {(!scopes.data && !scopes.failed) || (selected && !team.data && !team.failed) ? <Loading label={copy.loading} shape="team" /> : null}
      {selected && team.failed && !team.data && <CouldNotLoad trouble={team.trouble} onRetry={team.reload}>{copy.unavailable}</CouldNotLoad>}
      {team.data && (
        <>
          <dl className="team-totals" aria-label={text.overview}>
            {totals.map(([key, icon, tone]) => (
              <div key={key} data-tone={tone}><dt><Icon name={icon} />{text[key]}</dt><dd>{team.data?.totals[key]}</dd></div>
            ))}
          </dl>
          {team.data.people.length === 0 ? <p>{text.none}</p> : (
            <ul className="staff-list">
              {team.data.people.map((person) => (
                <li key={person.id}>
                  <div className="person"><Avatar name={person.name} /><div>
                    <p>{person.name}{person.self && <span className="card-badge">{text.you}</span>}</p>
                    {person.email && <small><bdi>{person.email}</bdi></small>}
                  </div></div>
                  <ul className="role-chips">
                    {person.roles.map((held) => (
                      <li key={held}>{copy[held]}
                        {person.removable.includes(held) && (
                          <button type="button" className="round-button" disabled={working} aria-label={fill(text.remove, { role: copy[held], name: person.name })}
                            onClick={() => { if (window.confirm(fill(text.removeConfirm, { role: copy[held], name: person.name }))) void change({ accountId: person.id }, held, "revoke"); }}><Icon name="close" /></button>
                        )}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {selected && role && (
        <form className="staff-form team-add" onSubmit={(event: FormEvent) => {
          event.preventDefault();
          const normalized = normalizeEmail(email);
          if (!normalized) { setFeedback("invalidEmail"); return; }
          void change({ email: normalized }, role, "grant");
        }}>
          <h3>{text.add}</h3>
          <div className="field-row">
            <div className="form-field">
              <label htmlFor="staff-access-email">{copy.email}</label>
              <input id="staff-access-email" type="email" inputMode="email" enterKeyHint="done" autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={254} required
                aria-describedby="staff-access-help" aria-invalid={feedback === "invalidEmail" || undefined} readOnly={working} value={email}
                onChange={(event) => { setEmail(event.target.value); setFeedback(null); }}
                onBlur={() => { if (email.trim() && !normalizeEmail(email)) setFeedback("invalidEmail"); }} />
            </div>
            {selected.roles.length > 1 && (
              <div className="form-field">
                <label htmlFor="staff-access-role">{copy.role}</label>
                <select id="staff-access-role" aria-describedby="staff-access-role-hint" disabled={working} value={role} onChange={(event) => { setRole(event.target.value as Role); setFeedback(null); }}>
                  {selected.roles.map((value) => <option value={value} key={value}>{copy[value]}</option>)}
                </select>
              </div>
            )}
          </div>
          <p className="role-hint" id="staff-access-role-hint"><strong>{copy[role]}.</strong> {hints[role]}</p>
          <p className="role-hint" id="staff-access-help">{text.who}</p>
          <button type="submit" aria-busy={working} disabled={working}>{working ? copy.saving : copy.grant}</button>
        </form>
      )}
      {feedback && <p role={succeeded ? "status" : "alert"} className={succeeded ? "success-message" : undefined}>{feedback === "unavailable" ? <Unsaved>{copy[feedback]}</Unsaved> : copy[feedback]}</p>}
      {selected && (
        <details className="account-disclosure">
          <summary>{text.levels}</summary>
          <ul className="change-list">
            {text.levelList.map((level) => <li key={level.name}><strong>{level.name}</strong><small>{level.text}</small></li>)}
          </ul>
          <p className="role-hint">{text.ownRoles}</p>
        </details>
      )}
      {team.data && team.data.changes.length > 0 && (
        <details className="account-disclosure">
          <summary>{text.changes}</summary>
          <ul className="change-list">
            {team.data.changes.map(({ person, by, role: changed, action, at }, index) => (
              <li key={index}>{fill(text[action], { by: by ?? text.someone, person: person ?? text.someone, role: copy[changed] })}<small>{momentText(at, locale)}</small></li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
