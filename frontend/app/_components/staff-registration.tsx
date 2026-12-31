"use client";

import { motion } from "motion/react";
import { useEffect, useState, type FormEvent } from "react";
import type { AttendanceMessages } from "../_i18n/attendance-messages";
import { guardianPhoneMessages } from "../_i18n/guardian-phone";
import { interfaceMessages } from "../_i18n/interface-messages";
import type { Locale } from "../_i18n/messages";
import type { RegistrationMessages } from "../_i18n/registration-messages";
import { learningMessages } from "../_i18n/learning-messages";
import { setupMessages } from "../_i18n/setup-messages";
import { sessionFetch } from "../api-url";
import { DailyRosterPanel } from "./attendance-panel";
import { Avatar } from "./avatar";
import { cleanName } from "./child-draft";
import { errorOf, RegistrationForm, RosterChild, type Child, type ErrorKey } from "./child-registration";
import { GroupFilter, useGroupFilter } from "./child-groups";
import { groupQuery, type Group } from "./group-choice";
import { Icon } from "./icon";
import { fill, send } from "./resource";
import { RosterExport } from "./roster-export";
import type { ShivirAccess } from "./workspace-access";
import { Empty, Loading } from "./placeholders";
import { CouldNotLoad, Unsaved } from "./trouble";

export type StaffTool = "registration" | "attendance" | "tap";
type Copy = RegistrationMessages;
type Page = { children: Child[]; nextOffset: number | null; groups?: Group[]; toCheck?: number };
type Notice = "added" | "updated" | "phone";

const pageSize = 30;
export function StaffRegistration({ scopes, request, copy, attendance, tap, locale, tool, onTool, focused, rosterLocked, onRosterPending }: {
  scopes: ShivirAccess[];
  // The dashboard asked for a tool of one Shivir, and there perhaps for one child.
  request: { id: number; shivirId: string; child?: string } | null;
  copy: Copy;
  attendance: AttendanceMessages;
  tap: AttendanceMessages;
  locale: Locale;
  tool: StaffTool;
  onTool: (tool: StaffTool) => void;
  // Opened straight from Home: the page is about this one tool, and its name is the page's heading.
  focused: boolean;
  rosterLocked: boolean;
  onRosterPending: (pending: boolean) => void;
}) {
  const [selectedShivir, setSelectedShivir] = useState("");
  const [answered, setAnswered] = useState<number>();
  if (request && request.id !== answered && !rosterLocked) {
    setAnswered(request.id);
    setSelectedShivir(request.shivirId);
  }

  const shivirId = scopes.find(({ id }) => id === selectedShivir)?.id ?? scopes[0]?.id;
  if (!shivirId) return null;

  const tools = {
    registration: { heading: copy.heading, icon: "register" },
    attendance: { heading: attendance.heading, icon: "attendance" },
    tap: { heading: tap.heading, icon: "tap" },
  } as const;
  const active = tools[tool];

  return (
    <section className="staff-registration" data-focused={focused || undefined} aria-labelledby="staff-tool-heading">
      <h2 className="sr-only" id="staff-tool-heading">{active.heading}</h2>
      {!(focused && scopes.length === 1) && <div className="staff-header">
        <div className="form-field">
          <label htmlFor="registration-shivir">{copy.chooseShivir}</label>
          <select id="registration-shivir" value={shivirId} disabled={rosterLocked}
            onChange={(event) => setSelectedShivir(event.target.value)}>
            {scopes.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
          </select>
        </div>
      </div>}
      <div className="form-actions staff-tool-switch" role="group" aria-label={attendance.staffTools}>
        {(["registration", "attendance", "tap"] as const).map((value) => (
          <button key={value} type="button" className="tool-tab"
            aria-pressed={tool === value} disabled={rosterLocked && tool !== value}
            onClick={() => onTool(value)}>
            {tool === value && <motion.span className="nav-pill" layoutId="tool-pill" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <Icon name={tools[value].icon} />
            <span>{value === "registration" ? interfaceMessages[locale].childrenTool : tools[value].heading}</span>
          </button>
        ))}
      </div>
      {tool === "registration" ? (
        <Roster key={request?.shivirId === shivirId ? `${shivirId}:${request.id}` : shivirId} child={request?.shivirId === shivirId ? request.child : undefined} shivirId={shivirId} path={`/shivirs/${shivirId}/children`} copy={copy} locale={locale} focused={focused} />
      ) : (<>
        <DailyRosterPanel key={`${shivirId}:${tool}`} shivirId={shivirId} kind={tool} locale={locale}
          copy={tool === "attendance" ? attendance : tap} locked={rosterLocked} onPendingChange={onRosterPending} />
        <RosterExport key={`export-${shivirId}`} shivir={scopes.find(({ id }) => id === shivirId) ?? scopes[0]} locale={locale} />
      </>)}
    </section>
  );
}

function Roster({ shivirId, child = "", path, copy, locale, focused }: { shivirId: string; child?: string; path: string; copy: Copy; locale: Locale; focused: boolean }) {
  const [formOpen, setFormOpen] = useState(false);
  const [search, setSearch] = useState(child);
  const [request, setRequest] = useState({ search: child, offset: 0, check: false });
  const [result, setResult] = useState<{ request: typeof request; group: string; data: Page | ErrorKey } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [newChild, setNewChild] = useState<Child | null>(null);
  const filter = useGroupFilter(shivirId);
  const { group, groups, choose, listed } = filter;
  const [picking, setPicking] = useState(false);
  const labels = guardianPhoneMessages[locale];
  const page = result?.request === request && result.group === group ? result.data : null;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const query = new URLSearchParams({ search: request.search, offset: String(request.offset), ...(request.check && { check: "true" }) });
      try {
        const response = await sessionFetch(`${path}?${query}${groupQuery(group)}`, { signal: controller.signal });
        const data = response.ok ? await response.json() as Page : errorOf(response.status);
        if (controller.signal.aborted) return;
        setResult({ request, group, data });
        if (typeof data !== "string") listed(data.groups);
      } catch {
        if (!controller.signal.aborted) setResult({ request, group, data: "unavailable" });
      }
    })();
    return () => controller.abort();
  }, [path, request, group, listed]);

  function showName(name: string) {
    setSearch(name);
    setRequest({ search: name, offset: 0, check: false });
  }

  function saved(action: Notice, name: string) {
    setNotice(action);
    showName(name);
  }

  return (
    <div className="staff-roster">
      {/* On a phone the list comes first, so the form waits behind its button. A wide screen shows both side by side. */}
      {focused && (
        <button type="button" className="secondary registration-toggle" aria-expanded={formOpen} aria-controls="registration-entry" onClick={() => setFormOpen(!formOpen)}>
          <Icon name={formOpen ? "close" : "register"} />{copy.add}
        </button>
      )}
      <div className="registration-entry" id="registration-entry" data-closed={(focused && !formOpen) || undefined}>
        <RegistrationForm path={path} copy={copy} locale={locale} onSaved={(child) => {
          setNewChild(child);
          // A new child has no group yet, so everyone is shown again.
          choose("");
          saved("added", child.displayName);
        }} onMatch={(name) => {
          setNotice(null);
          choose("");
          showName(name);
        }} />
        {notice && <p className="success-message" role="status">
          {notice === "phone" ? labels.saved : copy[notice]} {notice === "added" && newChild && <strong><bdi>{newChild.displayName}</bdi></strong>}
        </p>}
      </div>
      <div className="registration-results">
        <h3>{copy.results}</h3>
        <form className="staff-form" onSubmit={(event) => {
          event.preventDefault();
          setNotice(null);
          setRequest({ ...request, search: cleanName(search), offset: 0 });
        }}>
          <label htmlFor="roster-search">{copy.searchLabel}</label>
          <div className="form-actions">
            <input id="roster-search" type="search" enterKeyHint="search" value={search} maxLength={120}
              onChange={(event) => setSearch(event.target.value)} />
            <button type="submit" className="secondary">{copy.search}</button>
          </div>
        </form>
        <GroupFilter filter={filter} locale={locale} onChoose={(next) => { choose(next); setNotice(null); setRequest({ ...request, offset: 0 }); }} />
        {typeof page === "object" && page && (request.check || Boolean(page.toCheck)) && (
          <button type="button" className="secondary check-numbers" aria-pressed={request.check} onClick={() => { setNotice(null); setPicking(false); setSearch(""); setRequest({ search: "", offset: 0, check: !request.check }); }}>
            <Icon name={request.check ? "people" : "phone"} />{request.check ? labels.showAll : fill(labels.toCheck, { count: page.toCheck ?? 0 })}
          </button>
        )}
        {!page ? (
          <Loading label={copy.loading} shape="people" rows={4} />
        ) : page === "unavailable" ? <CouldNotLoad onRetry={() => setRequest({ ...request })}>{copy[page]}</CouldNotLoad>
          : typeof page === "string" ? <p role="alert">{copy[page]}</p> : (
          <>
            {groups.length > 0 && page.children.length > 0 && !picking && (
              <button type="button" className="secondary" onClick={() => { setNotice(null); setPicking(true); }}><Icon name="people" />{setupMessages[locale].groups.choose}</button>
            )}
            {groups.length > 0 && page.children.length > 0 && picking ? (
              <GroupPicker shivirId={shivirId} groups={groups} list={page.children} locale={locale} onClose={() => setPicking(false)}
                onSaved={() => { setPicking(false); setNotice("updated"); setRequest({ ...request }); }} />
            ) : page.children.length ? (
              <ul className="staff-list">
                {page.children.map((child) =>
                  <RosterChild key={child.id} path={`${path}/${child.id}`} child={child} group={groups.find(({ id }) => id === child.groupId)?.name} copy={copy} locale={locale}
                    onSaved={(name, what) => saved(what, name)} />)}
              </ul>
            ) : <Empty>{group && !request.search ? setupMessages[locale].groups.empty : request.check ? labels.allChecked : copy.empty}</Empty>}
            {(request.offset > 0 || page.nextOffset !== null) && (
              <div className="form-actions">
                <button type="button" className="secondary" disabled={!request.offset} onClick={() =>
                  setRequest({ ...request, offset: Math.max(0, request.offset - pageSize) })}>{copy.previous}</button>
                <button type="button" className="secondary" disabled={page.nextOffset === null} onClick={() => {
                  if (page.nextOffset !== null) setRequest({ ...request, offset: page.nextOffset });
                }}>{copy.next}</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// Ticks take the place of the buttons on each child while several are put in a group.
function GroupPicker({ shivirId, groups, list, locale, onSaved, onClose }: {
  shivirId: string; groups: Group[]; list: Child[]; locale: Locale; onSaved: () => void; onClose: () => void;
}) {
  const { groups: text, cancel, problems } = setupMessages[locale];
  const [picked, setPicked] = useState<string[]>([]);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const everyone = picked.length === list.length;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const groupId = String(new FormData(event.currentTarget).get("group") ?? "") || null;
    if (working || !picked.length) return;
    setWorking(true);
    setProblem(null);
    const { ok, status } = await send(`/shivirs/${shivirId}/child-groups`, { groupId, childIds: picked });
    setWorking(false);
    if (ok) onSaved();
    else setProblem(status === 404 ? problems.not_found : learningMessages[locale].unavailable);
  }

  return (
    <form className="staff-form group-picker" onSubmit={(event) => void submit(event)}>
      <p>{text.chooseHint}</p>
      <label className="check-field"><input type="checkbox" checked={everyone} disabled={working} onChange={() => setPicked(everyone ? [] : list.map(({ id }) => id))} />{text.everyone}</label>
      <ul className="staff-list">
        {list.map(({ id, displayName, groupId }) => (
          <li key={id}>
            <label className="pick-child">
              <input type="checkbox" checked={picked.includes(id)} disabled={working} onChange={() => setPicked(picked.includes(id) ? picked.filter((other) => other !== id) : [...picked, id])} />
              <span className="person"><Avatar name={displayName} /><span>{displayName}<small>{groups.find((group) => group.id === groupId)?.name ?? text.without}</small></span></span>
            </label>
          </li>
        ))}
      </ul>
      <div className="pick-bar">
        {problem && <p role="alert"><Unsaved only={learningMessages[locale].unavailable}>{problem}</Unsaved></p>}
        <label htmlFor="pick-group">{text.group} <small role="status">{fill(text.chosen, { count: picked.length })}</small></label>
        <div className="form-actions">
          <select id="pick-group" name="group" disabled={working}>
            {groups.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            <option value="">{text.takeOut}</option>
          </select>
          <button type="submit" aria-busy={working} disabled={working || !picked.length}>{text.put}</button>
          <button type="button" className="secondary" disabled={working} onClick={onClose}>{cancel}</button>
        </div>
      </div>
    </form>
  );
}
