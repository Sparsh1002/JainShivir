"use client";

import { useEffect, useState, type ReactNode } from "react";
import { learningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { roleMessages } from "../_i18n/role-messages";
import { Avatar } from "./avatar";
import { Icon } from "./icon";
import { Loading } from "./placeholders";
import { fill, useResource } from "./resource";
import { CouldNotLoad } from "./trouble";

export type PlatformRole = "central_admin" | "quiz_admin" | "library_admin";
// Email and phone arrive partly hidden: enough to tell two people of the same name apart.
export type FoundPerson = {
  id: string; name: string; email: string | null; phone: string | null; self: boolean; superAdmin: boolean;
  roles: PlatformRole[]; shivirs: { id: string; name: string }[];
};

const shortest = 3;
// As many as the server sends at once.
const most = 20;

// Searches all accounts while the person types. Only Central and super admins get an answer from the server.
type PeopleRole = "central_admin" | "quiz_admin" | "library_admin" | "shivir_admin";

export function PeopleSearch({ id, label, locale, active, role, children }: {
  id: string; label: string; locale: Locale; active: boolean; role?: PeopleRole;
  children: (people: FoundPerson[], reload: () => void) => ReactNode;
}) {
  const [typed, setTyped] = useState("");
  const [query, setQuery] = useState("");
  const text = roleMessages[locale];
  const copy = learningMessages[locale];
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(typed.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [typed]);
  const ready = query.length >= shortest;
  const roleQuery = role ? `&role=${role}` : "";
  const { data, failed, trouble, reload } = useResource<{ people: FoundPerson[] }>(`/admin/people?q=${encodeURIComponent(query)}${roleQuery}`, active && ready);
  const people = ready ? data?.people : undefined;

  return (
    <div className="people-search">
      <div className="form-field">
        <label htmlFor={id}>{label}</label>
        <div className="search-field">
          <Icon name="search" />
          {/* Results come by themselves. Enter must not send a form that this search is part of. */}
          <input id={id} type="search" enterKeyHint="search" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={80} aria-describedby={`${id}-hint`}
            value={typed} onChange={(event) => setTyped(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
        </div>
        <p className="auth-hint" id={`${id}-hint`}>{text.hint}</p>
      </div>
      {ready && !people && !failed && <Loading label={copy.loading} shape="people" rows={2} />}
      {ready && failed && !people && <CouldNotLoad small trouble={trouble} onRetry={reload}>{copy.failed}</CouldNotLoad>}
      {people?.length === 0 && <p role="status">{text.none}</p>}
      {people && people.length > 0 && children(people, reload)}
      {people && people.length >= most && <p className="role-hint">{fill(text.many, { count: people.length })}</p>}
    </div>
  );
}

export function PersonLine({ person, badge }: { person: FoundPerson; badge?: string | false }) {
  return (
    <div className="person"><Avatar name={person.name} /><div>
      <p>{person.name}{badge && <span className="card-badge">{badge}</span>}</p>
      {(person.email || person.phone) && <small><bdi>{person.email ?? person.phone}</bdi></small>}
    </div></div>
  );
}
