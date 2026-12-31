"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { shivirMessages } from "../_i18n/shivir-messages";
import type { WorkspaceRoleMessages } from "../_i18n/workspace-roles";
import { dayRange } from "./dates";
import { Icon, type IconName } from "./icon";
import { Loading } from "./placeholders";
import { ProgrammePanel } from "./programme-panel";
import { useResource } from "./resource";
import { firstChoice, phaseOf, ShivirChooser } from "./shivir-chooser";
import { ShivirForm, type ShivirList } from "./shivir-details";
import { ShivirHome, venue } from "./shivir-home";
import { ShivirTeam } from "./shivir-team";
import type { StaffTool } from "./staff-registration";
import { CouldNotLoad } from "./trouble";
import type { ProgrammeFeed } from "./use-programme";
import type { ShivirAccess } from "./workspace-access";

type Section = "details" | "programme" | "tools" | "team";
const parts = [["details", "pencil"], ["programme", "calendar"], ["registration", "register"], ["attendance", "attendance"], ["tap", "tap"], ["team", "people"]] as const satisfies readonly (readonly [Exclude<Section, "tools"> | StaffTool, IconName])[];
const isTool = (part: Exclude<Section, "tools"> | StaffTool): part is StaffTool => part === "registration" || part === "attendance" || part === "tap";

// The Shivir page for super admins, Central admins and Shivir admins: choose one Shivir, then everything about it is in one place.
export function ShivirManage({ copy, locale, active, accountId, roleCopy, programme, shivirs, unknownRoles, organizerScopes, toolLabels, chooseLabel, tool, onTool, toolPage, request, rosterLocked, tools, waiting, onChanged, onRetry }: {
  copy: LearningMessages; locale: Locale; active: boolean; accountId: string; roleCopy: WorkspaceRoleMessages; programme: ProgrammeFeed;
  /** The person's own Shivirs and roles. Null until they are known. */
  shivirs: ShivirAccess[] | null;
  /** They could not be read, so the tools cannot open. */
  unknownRoles: boolean;
  organizerScopes: ShivirAccess[];
  toolLabels: Record<StaffTool, string>; chooseLabel: string; tool: StaffTool; onTool: (tool: StaffTool) => void;
  /** A tool was opened by its own address or button, so the page is about that tool only. */
  toolPage: boolean;
  request: { id: number; shivirId: string } | null;
  rosterLocked: boolean;
  tools: (scope: ShivirAccess) => ReactNode; waiting: ReactNode;
  onChanged: () => void; onRetry: () => void;
}) {
  const { data, failed, trouble, reload } = useResource<ShivirList>("/admin/shivir-details", active);
  // "new" while one is being added, and null while the chooser is shown.
  const [chosen, setChosen] = useState<string | null>(null);
  const [section, setSection] = useState<Section>("details");
  const [choice, setChoice] = useState(firstChoice);
  const [added, setAdded] = useState<string | null>(null);
  const [answered, setAnswered] = useState<number>();
  const lost = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusOn = useRef<string | null>(null);
  const text = copy.shivirs;

  // Someone who looks after exactly one Shivir, and cannot make another, goes straight into it.
  const only = data && !data.canCreate && data.shivirs.length === 1 ? data.shivirs[0].id : null;
  const id = chosen ?? only;
  const current = data?.shivirs.find((shivir) => shivir.id === id);
  const scope = organizerScopes.find((shivir) => shivir.id === id);
  // A tool address names no Shivir: it opens the one being looked at, else one that is running now.
  const toolScope = toolPage ? scope ?? organizerScopes.find((shivir) => phaseOf(shivir) === "running") ?? organizerScopes[0] : scope;

  // What is open is remembered, so that nothing that loads later can swap an unsaved list for another one.
  if (request && request.id !== answered && !rosterLocked) {
    setAnswered(request.id);
    setChosen(request.shivirId);
    setSection("tools");
  } else if (toolPage && toolScope) {
    if (chosen !== toolScope.id) setChosen(toolScope.id);
    if (section !== "tools") setSection("tools");
  } else if (!chosen && only) setChosen(only);

  useEffect(() => {
    const target = focusOn.current;
    if (!target) return;
    const element = target === "heading" ? heading.current : document.getElementById(target);
    if (!element) return;
    focusOn.current = null;
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: "nearest" });
  });

  function open(next: string) {
    focusOn.current = "heading";
    setAdded(null);
    setChosen(next);
  }

  function back() {
    focusOn.current = chosen === "new" ? "shivir-new" : `shivir-row-${chosen}`;
    setChosen(null);
  }

  function saved(created?: string | null) {
    if (created !== undefined) {
      setAdded(created);
      setChosen(created);
      setSection("details");
      setChoice(firstChoice);
    }
    reload();
    programme.reload();
    onChanged();
  }

  const creating = id === "new" && Boolean(data?.canCreate);
  const page = !toolPage && (creating || Boolean(current));
  const arriving = !toolPage && !page && Boolean(added) && chosen === added;
  const chooser = !toolPage && !page && !arriving;
  const shown: Section = current?.archived && section === "tools" ? "details" : section;
  const pressed = shown === "tools" ? tool : shown;
  // Whoever is also a parent in a Shivir they do not manage keeps the parents' view of it below.
  const family = toolPage ? [] : (shivirs ?? []).filter(({ roles, archived }) => !archived && !roles.includes("shivir_admin"));
  const programmeOf = (ids: string[]): ProgrammeFeed => ({ ...programme, data: programme.data && { ...programme.data, shivirs: programme.data.shivirs.filter((shivir) => ids.includes(shivir.id)) } });
  const backButton = !only && <button type="button" className="secondary shivir-back" disabled={rosterLocked} onClick={back}><Icon name="back" />{text.allShivirs}</button>;

  return (
    <div className="shivir-manage" data-focused={toolPage || undefined}>
      {toolPage ? organizerScopes.length > 1 && toolScope && (
        <div className="staff-header">
          <div className="form-field">
            <label htmlFor="shivir-tool-choice">{chooseLabel}</label>
            <select id="shivir-tool-choice" value={toolScope.id} disabled={rosterLocked} onChange={(event) => setChosen(event.target.value)}>
              {organizerScopes.map((shivir) => <option value={shivir.id} key={shivir.id}>{shivir.name}</option>)}
            </select>
          </div>
        </div>
      ) : page && (
        <header className="staff-registration shivir-page-head">
          {backButton}
          <div className="shivir-page-title">
            <h2 ref={heading} tabIndex={-1}>{current?.name ?? text.create}</h2>
            {current && <span className="card-badge">{text.filters[phaseOf(current)]}</span>}
          </div>
          {current && venue(current) && <p><Icon name="pin" />{venue(current)}</p>}
          {current && <p><Icon name="calendar" />{current.startsOn ? dayRange(current.startsOn, current.endsOn ?? current.startsOn, locale) : shivirMessages[locale].noDates}</p>}
          {current?.archived && <p className="role-hint">{text.archivedNote}</p>}
        </header>
      )}
      {page && current && (
        <div className="staff-tool-switch shivir-tabs" role="group" aria-label={text.sections}>
          {parts.filter(([part]) => !current.archived || !isTool(part)).map(([part, icon]) => (
            <button key={part} type="button" className="tool-tab" aria-pressed={pressed === part} disabled={rosterLocked && pressed !== part}
              onClick={() => { if (isTool(part)) { onTool(part); setSection("tools"); } else setSection(part); }}>
              <Icon name={icon} /><span>{isTool(part) ? toolLabels[part] : text.parts[part]}</span>
            </button>
          ))}
        </div>
      )}
      {page && (creating || shown === "details") && (
        <ShivirForm key={id} copy={copy} locale={locale} active={active} shivir={current} known={data?.shivirs ?? []} lost={lost} added={Boolean(current) && added === id} onSaved={saved} />
      )}
      {page && current && shown === "programme" && (current.archived
        ? <p className="inline-notice">{text.noProgramme}</p>
        : <ProgrammePanel key={current.id} feed={programmeOf([current.id])} locale={locale} accountId={accountId} />)}
      {page && current && shown === "team" && <ShivirTeam key={current.id} shivirId={current.id} copy={copy} locale={locale} active={active} onChanged={onChanged} />}
      {/* Always in this place, so switching between the tool page and the Shivir page keeps unsaved marks. */}
      {(toolPage || (page && !creating && shown === "tools")) && <div className="shivir-tools">{toolScope ? tools(toolScope) : !unknownRoles && waiting}</div>}
      {unknownRoles && <CouldNotLoad onRetry={onRetry}>{roleCopy.unavailable}</CouldNotLoad>}
      {arriving && <>{backButton}<Loading label={copy.loading} shape="people" rows={3} /></>}
      {chooser && !data && !failed && <Loading label={copy.loading} shape="people" rows={4} />}
      {chooser && failed && !data && <CouldNotLoad trouble={trouble} onRetry={reload}>{copy.failed}</CouldNotLoad>}
      {chooser && data && <ShivirChooser copy={copy} locale={locale} shivirs={data.shivirs} canCreate={data.canCreate} chosen={choice} onChosen={setChoice} onOpen={open} onCreate={() => open("new")} />}
      {family.length > 0 && (
        <ShivirHome locale={locale} shivirs={family} loading={null} roleCopy={roleCopy} onRetry={onRetry}
          programme={!(page && shown === "programme") && <ProgrammePanel feed={programmeOf(family.map((shivir) => shivir.id))} locale={locale} accountId={accountId} />} />
      )}
    </div>
  );
}
