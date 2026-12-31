"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Locale } from "../_i18n/messages";
import { roleMessages } from "../_i18n/role-messages";
import type { StaffRoleMessages } from "../_i18n/staff-role-messages";
import { teamMessages } from "../_i18n/team-messages";
import { workspaceRoleMessages } from "../_i18n/workspace-roles";
import { Avatar } from "./avatar";
import { Icon } from "./icon";
import { Empty, Loading } from "./placeholders";
import { fill, send, useReloadOn, useResource } from "./resource";
import { CouldNotLoad, Unsaved } from "./trouble";
import { addableRoles, lockedUser, mayChange, openShivirs, pageList, type ListedUser, type ManagedShivir, type UserRole } from "./users-list";

type Counts = Record<"total" | "super" | "central" | "shivirAdmins" | "quizAdmins" | "libraryAdmins" | "normal", number>;
type Page = { users: ListedUser[]; total: number; page: number; pageSize: number; counts: Counts };
type Filter = "all" | "super" | UserRole | "normal";
type Problem = "gone" | "selfChange" | "scopeChanged" | "unavailable";

// Each role keeps its own colour on the count cards.
const filters = [
  ["all", "total", "home"], ["super", "super", "guide"], ["central_admin", "central", "quizzes"], ["shivir_admin", "shivirAdmins", "shivir"],
  ["quiz_admin", "quizAdmins", "family"], ["library_admin", "libraryAdmins", "library"], ["normal", "normal", "staff"],
] as const satisfies readonly (readonly [Filter, keyof Counts, string])[];
const pageSizes = [12, 24, 48];
const start = { q: "", role: "all" as Filter, page: 1, pageSize: pageSizes[0] };

// Every account in the app, for Central managers and super admins. It belongs to no Shivir.
export function RolesPanel({ copy, locale, active, superAdmin, revision, onChanged }: {
  copy: StaffRoleMessages; locale: Locale; active: boolean; superAdmin: boolean; revision: number; onChanged: () => void;
}) {
  const all = roleMessages[locale];
  const text = all.users;
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState(start);
  const [saved, setSaved] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch((now) => now.q === typed.trim() ? now : { ...now, q: typed.trim(), page: 1 }), 300);
    return () => window.clearTimeout(timer);
  }, [typed]);

  const query = new URLSearchParams({ q: search.q, role: search.role, page: String(search.page), pageSize: String(search.pageSize) });
  const { data, failed, trouble, reload } = useResource<Page>(`/admin/users?${query}`, active);
  const shivirs = useResource<{ shivirs: ManagedShivir[] }>("/admin/shivirs", active);
  useReloadOn(revision, reload, shivirs.reload);
  // The people shown stay on screen while the next ones load.
  const [last, setLast] = useState<Page | null>(null);
  if (data && data !== last) setLast(data);
  const view = data ?? (failed ? null : last);
  const pages = view ? Math.max(1, Math.ceil(view.total / view.pageSize)) : 1;
  const narrowed = Boolean(search.q) || search.role !== "all";

  function change(next: Partial<typeof start>) {
    setSaved(null);
    setSearch((now) => ({ ...now, page: 1, ...next }));
  }
  function turn(page: number) {
    change({ page });
    top.current?.scrollIntoView({ block: "start" });
  }

  return (
    <section className="staff-registration section-plain users-page" aria-labelledby="roles-heading">
      <div className="staff-title">
        <h2 id="roles-heading">{text.heading}</h2>
        <p>{text.intro}</p>
      </div>
      {view && (
        <div className="users-counts" role="group" aria-label={text.countsLabel}>
          {filters.map(([role, key, tone]) => (
            <button type="button" className="secondary" data-tone={tone} key={role} aria-pressed={search.role === role} onClick={() => change({ role })}>
              <strong>{view.counts[key]}</strong> <span>{text.counts[key]}</span>
            </button>
          ))}
        </div>
      )}
      <div className="users-toolbar" ref={top}>
        <div className="form-field users-search">
          <label htmlFor="users-search">{text.search}</label>
          <div className="search-field"><Icon name="search" />
            <input id="users-search" type="search" enterKeyHint="search" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={80} placeholder={text.searchHint}
              value={typed} onChange={(event) => { setTyped(event.target.value); setSaved(null); }} />
          </div>
        </div>
        <div className="form-field">
          <label htmlFor="users-role">{text.role}</label>
          <select id="users-role" value={search.role} onChange={(event) => change({ role: event.target.value as Filter })}>
            {filters.map(([role, key]) => <option key={role} value={role}>{text.counts[key]}</option>)}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="users-size">{text.perPage}</label>
          <select id="users-size" value={search.pageSize} onChange={(event) => change({ pageSize: Number(event.target.value) })}>
            {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </div>
      </div>
      {saved && <p role="status" className="success-message">{saved}</p>}
      {!view && !failed && <Loading label={copy.loading} shape="people" rows={4} />}
      {failed && !data && <CouldNotLoad trouble={trouble} onRetry={reload}>{text.failed}</CouldNotLoad>}
      {view?.total === 0 && (
        <div className="users-none">
          <Empty>{text.nobody}</Empty>
          {narrowed && <button type="button" className="secondary" onClick={() => { setTyped(""); change({ q: "", role: "all" }); }}>{text.clear}</button>}
        </div>
      )}
      {view && view.total > 0 && (
        <>
          <ul className="users-grid" aria-busy={!data}>
            {view.users.map((user) => (
              <UserCard key={user.id} user={user} shivirs={shivirs.data?.shivirs ?? []} superViewer={superAdmin} copy={copy} locale={locale}
                onStart={() => setSaved(null)} onDone={(message) => {
                  setSaved(message);
                  reload();
                  onChanged();
                }} />
            ))}
          </ul>
          <nav className="users-pages" aria-label={text.pages}>
            <p role="status">{fill(text.showing, { from: (view.page - 1) * view.pageSize + 1, to: (view.page - 1) * view.pageSize + view.users.length, total: view.total })}</p>
            {pages > 1 && (
              <ul>
                <li><button type="button" className="secondary" disabled={view.page <= 1} onClick={() => turn(view.page - 1)}>{text.previous}</button></li>
                {pageList(view.page, pages).map((page, index) => (
                  <li key={page ?? `gap-${index}`}>
                    {page === null ? <span aria-hidden="true">…</span> : (
                      <button type="button" className="secondary" aria-current={page === view.page ? "page" : undefined}
                        aria-label={fill(text.pageNumber, { page })} onClick={() => turn(page)}>{page}</button>
                    )}
                  </li>
                ))}
                <li><button type="button" className="secondary" disabled={view.page >= pages} onClick={() => turn(view.page + 1)}>{text.next}</button></li>
              </ul>
            )}
          </nav>
        </>
      )}
      <details className="account-disclosure">
        <summary>{text.guideHeading}</summary>
        <ul className="change-list">
          {([["super", all.superAdmin], ["central", workspaceRoleMessages[locale].roles.central_admin], ["shivir", workspaceRoleMessages[locale].roles.shivir_admin],
            ["quiz", workspaceRoleMessages[locale].roles.quiz_admin], ["library", workspaceRoleMessages[locale].roles.library_admin], ["normal", text.normal]] as const)
            .map(([key, name]) => <li key={key}><strong>{name}</strong><small>{text.guide[key]}</small></li>)}
        </ul>
      </details>
    </section>
  );
}

function UserCard({ user, shivirs, superViewer, copy, locale, onStart, onDone }: {
  user: ListedUser; shivirs: ManagedShivir[]; superViewer: boolean; copy: StaffRoleMessages; locale: Locale;
  onStart: () => void; onDone: (message: string) => void;
}) {
  const all = roleMessages[locale];
  const text = all.users;
  const team = teamMessages[locale];
  const names = workspaceRoleMessages[locale].roles;
  const [chosen, setChosen] = useState<UserRole | "">("");
  const [shivirId, setShivirId] = useState("");
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const addable = addableRoles(user, superViewer, shivirs);
  const role = chosen && addable.includes(chosen) ? chosen : "";
  const free = openShivirs(user, shivirs);
  const shivir = free.find(({ id }) => id === shivirId);
  const held = [
    ...user.roles.map((value) => ({ key: value, role: value as UserRole, label: names[value], shivirId: "" })),
    ...user.shivirs.map(({ id, name, archived }) => ({ key: id, role: "shivir_admin" as const, label: `${names.shivir_admin}: ${name}${archived ? ` (${text.archived})` : ""}`, shivirId: id })),
  ];

  async function save(value: UserRole, action: "grant" | "revoke", at: string, label: string) {
    if (working) return;
    setWorking(true);
    setProblem(null);
    onStart();
    const { ok, status, data } = await send<{ error?: string }>(value === "shivir_admin" ? `/admin/shivirs/${at}/staff-roles` : "/admin/platform-roles",
      { accountId: user.id, role: value, action });
    setWorking(false);
    if (!ok) {
      setProblem(data?.error === "account_not_found" ? "gone" : data?.error === "self_change" ? "selfChange" : [401, 403, 404].includes(status) ? "scopeChanged" : "unavailable");
      return;
    }
    setChosen("");
    setShivirId("");
    onDone(fill(action === "grant" ? all.granted : all.revoked, { role: label, name: user.name }));
  }

  function add(event: FormEvent) {
    event.preventDefault();
    if (!role || (role === "shivir_admin" && !shivir)) return;
    void save(role, "grant", shivir?.id ?? "", role === "shivir_admin" ? `${names.shivir_admin}: ${shivir!.name}` : names[role]);
  }

  return (
    <li className="user-card" aria-busy={working}>
      <div className="person">
        <Avatar name={user.name} face={{ photo: null, avatar: user.avatar }} />
        <div>
          <p><bdi>{user.name}</bdi>{user.self && <span className="card-badge">{team.you}</span>}</p>
          {user.email && <small><bdi>{user.email}</bdi></small>}
          {user.phone && <small><bdi>{user.phone}</bdi></small>}
        </div>
      </div>
      <ul className="user-roles" aria-label={fill(text.rolesOf, { name: user.name })}>
        {user.superAdmin && <li><span>{all.superAdmin}</span></li>}
        {held.map(({ key, role: value, label, shivirId: at }) => (
          <li key={key}><span>{label}</span>
            {mayChange(value, user, superViewer) && (
              <button type="button" className="round-button" disabled={working} aria-label={fill(team.remove, { role: label, name: user.name })}
                onClick={() => { if (window.confirm(fill(team.removeConfirm, { role: label, name: user.name }))) void save(value, "revoke", at, label); }}><Icon name="close" /></button>
            )}
          </li>
        ))}
        {!user.superAdmin && !held.length && <li data-none><span>{text.normal}</span></li>}
      </ul>
      {lockedUser(user) ? <p className="role-hint">{user.self ? text.ownNote : text.superNote}</p> : addable.length > 0 && (
        <form className="staff-form" onSubmit={add}>
          <div className="form-field">
            <label htmlFor={`add-role-${user.id}`}>{text.addRole}</label>
            <select id={`add-role-${user.id}`} value={role} disabled={working} onChange={(event) => { setChosen(event.target.value as UserRole | ""); setShivirId(""); setProblem(null); }}>
              <option value="">{text.chooseRole}</option>
              {addable.map((value) => <option key={value} value={value}>{names[value]}</option>)}
            </select>
          </div>
          {role === "shivir_admin" && (
            <div className="form-field">
              <label htmlFor={`add-shivir-${user.id}`}>{text.whichShivir}</label>
              <select id={`add-shivir-${user.id}`} value={shivir?.id ?? ""} disabled={working} required onChange={(event) => setShivirId(event.target.value)}>
                <option value="">{text.chooseShivir}</option>
                {free.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </div>
          )}
          {role && <button type="submit" aria-busy={working} disabled={working || (role === "shivir_admin" && !shivir)}>{working ? copy.saving : text.apply}</button>}
        </form>
      )}
      {problem && <p role="alert">{problem === "gone" ? all.gone : problem === "unavailable" ? <Unsaved>{copy.unavailable}</Unsaved> : copy[problem]}</p>}
    </li>
  );
}
