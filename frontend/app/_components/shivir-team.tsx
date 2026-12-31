"use client";

import { useState } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { roleMessages } from "../_i18n/role-messages";
import { staffRoleMessages } from "../_i18n/staff-role-messages";
import { teamMessages } from "../_i18n/team-messages";
import { Avatar } from "./avatar";
import { Icon } from "./icon";
import { PeopleSearch, PersonLine } from "./people-search";
import { Loading } from "./placeholders";
import { fill, send, useResource } from "./resource";
import { CouldNotLoad } from "./trouble";

type Role = "shivir_admin";
// "roles" lists what this person may give here, and "removable" what they may take away. The server decides both.
type Scopes = { shivirs: { id: string; roles: Role[] }[] };
type Team = { people: { id: string; name: string; email: string | null; roles: Role[]; self: boolean; removable: Role[] }[] };

export function ShivirTeam({ shivirId, copy, locale, active, onChanged }: { shivirId: string; copy: LearningMessages; locale: Locale; active: boolean; onChanged: () => void }) {
  const scopes = useResource<Scopes>("/admin/shivirs", active);
  const team = useResource<Team>(`/admin/shivirs/${shivirId}/team`, active);
  const [working, setWorking] = useState(false);
  const [feedback, setFeedback] = useState<{ good: boolean; text: string } | null>(null);
  const text = copy.shivirs.team;
  const staff = staffRoleMessages[locale];
  const you = teamMessages[locale].you;
  const mayAssign = scopes.data?.shivirs.find(({ id }) => id === shivirId)?.roles.includes("shivir_admin");

  async function change(accountId: string, action: "grant" | "revoke") {
    if (working) return;
    setWorking(true);
    setFeedback(null);
    const { ok, status, data } = await send<{ error?: string }>(`/admin/shivirs/${shivirId}/staff-roles`, { accountId, role: "shivir_admin", action });
    setWorking(false);
    setFeedback({ good: ok, text: ok ? staff.saved : data?.error === "self_change" ? staff.selfChange : [401, 403, 404].includes(status) ? staff.scopeChanged : staff.unavailable });
    if (!ok) return;
    team.reload();
    onChanged();
  }

  return (
    <section className="staff-registration" aria-labelledby="shivir-team-heading">
      <h3 id="shivir-team-heading">{text.heading}</h3>
      {!team.data && !team.failed && <Loading label={copy.loading} shape="people" rows={2} />}
      {team.failed && !team.data && <CouldNotLoad trouble={team.trouble} onRetry={team.reload}>{copy.failed}</CouldNotLoad>}
      {team.data && (team.data.people.length === 0 ? <p>{text.none}</p> : (
        <ul className="staff-list">
          {team.data.people.map((person) => (
            <li key={person.id}>
              <div className="person"><Avatar name={person.name} /><div>
                <p>{person.name}{person.self && <span className="card-badge">{you}</span>}</p>
                {person.email && <small><bdi>{person.email}</bdi></small>}
              </div></div>
              {person.removable.includes("shivir_admin") && (
                <button type="button" className="round-button" disabled={working} aria-label={fill(text.remove, { name: person.name })}
                  onClick={() => { if (window.confirm(fill(text.removeConfirm, { name: person.name }))) void change(person.id, "revoke"); }}><Icon name="close" /></button>
              )}
            </li>
          ))}
        </ul>
      ))}
      {feedback && <p role={feedback.good ? "status" : "alert"} className={feedback.good ? "success-message" : undefined}>{feedback.text}</p>}
      {team.data && mayAssign && (
        <PeopleSearch id="shivir-team-search" label={text.add} locale={locale} active={active}>
          {(people) => (
            <ul className="staff-list">
              {people.map((found) => {
                const already = team.data?.people.some(({ id }) => id === found.id);
                const note = already ? text.already : found.self ? you : found.superAdmin ? roleMessages[locale].superAdmin : null;
                return (
                  <li key={found.id}><PersonLine person={found} badge={note ?? false} />
                    {!note && <button type="button" className="secondary" disabled={working} aria-label={fill(text.makeFor, { name: found.name })} onClick={() => void change(found.id, "grant")}>{text.make}</button>}
                  </li>
                );
              })}
            </ul>
          )}
        </PeopleSearch>
      )}
      {scopes.failed && !scopes.data && <CouldNotLoad small trouble={scopes.trouble} onRetry={scopes.reload}>{copy.failed}</CouldNotLoad>}
      {scopes.data && !mayAssign && <p className="role-hint">{text.readOnly}</p>}
    </section>
  );
}
