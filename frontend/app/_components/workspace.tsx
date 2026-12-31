"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { accountMessages } from "../_i18n/account-messages";
import type { AttendanceMessages } from "../_i18n/attendance-messages";
import type { AuthMessages } from "../_i18n/auth-messages";
import { companionMessages } from "../_i18n/companion-messages";
import { connectionMessages } from "../_i18n/connection-messages";
import { experienceMessages } from "../_i18n/experience-messages";
import { extraMessages } from "../_i18n/extra-messages";
import { interfaceMessages } from "../_i18n/interface-messages";
import { learningMessages } from "../_i18n/learning-messages";
import { languages, messages, type Locale } from "../_i18n/messages";
import type { PhoneMessages } from "../_i18n/phone-messages";
import { quizMessages } from "../_i18n/quiz-messages";
import type { RegistrationMessages } from "../_i18n/registration-messages";
import { shellMessages } from "../_i18n/shell-messages";
import type { StaffRoleMessages } from "../_i18n/staff-role-messages";
import type { WorkspaceRoleMessages } from "../_i18n/workspace-roles";
import { sessionFetch } from "../api-url";
import { allowMusic } from "./ambience";
import { Ambient, TouchLight } from "./ambient";
import { Avatar, readLook } from "./avatar";
import { keepCompanionOf, type CompanionOverview, type CompanionRequest, type CompanionWork } from "./companion-store";
import { getPreferences, useDevicePreferences } from "./device-preferences";
import { Finder, type HomePlace } from "./finder";
import { GathaCard } from "./gatha-card";
import { HeroScene, dayPart } from "./hero-scene";
import { monthTitle } from "./dates";
import { Icon } from "./icon";
import { Jaap } from "./jaap";
import { LibraryShelf, loadReader } from "./library";
import { forgetBooks } from "./offline-books";
import { checkNow, netNow, useBack, useNet } from "./net";
import { NoticeCenter, useBoard } from "./notice-board";
import { useProfile } from "./profile";
import { readPlaces } from "./places";
import type { GroupRequest, ProfileEditor } from "./profile-panel";
import { ProgrammeLine, ProgrammePanel } from "./programme-panel";
import { readRoom, rememberRoom, useQuizzes } from "./quiz-list";
import { stopReminders } from "./quiz-reminders";
import { useResource } from "./resource";
import { SadhuJi } from "./sadhu";
import { setLiveVoice } from "./speech";
import { SadhanaCard } from "./sadhana-card";
import { SectionGuard, type SectionText } from "./section-guard";
import { ShivirHome } from "./shivir-home";
import { Bone, Loading, type SkeletonShape } from "./skeleton";
import type { StaffTool } from "./staff-registration";
import { SunCard } from "./sun-card";
import { useAccountSync } from "./account-sync";
import { openedPage, trackAccount } from "./track";
import { wordsOf } from "./teacher";
import { MemoryRow } from "./teacher-memory";
import { CouldNotLoad, Unsaved } from "./trouble";
import { UpNext } from "./up-next";
import { useProgramme } from "./use-programme";
import { TeacherProvider, useTeacherOf } from "./use-teacher";
import { overflowViews, toolPlaces, viewTone, visibleViews, workspaceAccess, type ProfileGroup, type ShivirAccess, type WorkspaceView } from "./workspace-access";
import { WorkspaceNavigation } from "./workspace-navigation";
import { Wordmark } from "./wordmark";
import { WorkspaceOverview, homeTabOf, type HomeTab } from "./workspace-overview";

// Home is in this file's own download. Every other section is fetched while the phone is idle, or at once when it is opened.
const loaders = {
  quizzes: () => import("./quizzes"), studio: () => import("./quiz-studio"), library: () => import("./library"), family: () => import("./family"),
  shivir: () => import("./staff-registration"), roles: () => import("./roles-panel"), manage: () => import("./shivir-manage"), activity: () => import("./activity-log"), feedback: () => import("./feedback-list"), dashboard: () => import("./dashboard"),
  guide: () => import("./companion"), help: () => import("./help-center"), reader: loadReader, profile: () => import("./profile-panel"),
};
// On a website, Ask opens in the corner and the page stays open. A phone, also on its side, needs the whole screen for a chat.
const roomForCorner = "(min-width: 48rem) and ((min-height: 32rem) or (pointer: fine))";

const toolShapes = { registration: "people", attendance: "attendance", tap: "tap" } as const satisfies Record<StaffTool, SkeletonShape>;

const Quizzes = dynamic(() => loaders.quizzes().then((file) => file.Quizzes));
const QuizStudio = dynamic(() => loaders.studio().then((file) => file.QuizStudio));
const Library = dynamic(() => loaders.library().then((file) => file.Library));
const FamilyPage = dynamic(() => loaders.family().then((file) => file.FamilyPage));
const StaffRegistration = dynamic(() => loaders.shivir().then((file) => file.StaffRegistration));
const RolesPanel = dynamic(() => loaders.roles().then((file) => file.RolesPanel));
const ShivirManage = dynamic(() => loaders.manage().then((file) => file.ShivirManage));
const Dashboard = dynamic(() => loaders.dashboard().then((file) => file.Dashboard));
const ActivityLog = dynamic(() => loaders.activity().then((file) => file.ActivityLog));
const FeedbackList = dynamic(() => loaders.feedback().then((file) => file.FeedbackList));
const Companion = dynamic(() => loaders.guide().then((file) => file.Companion));
const HelpCenter = dynamic(() => loaders.help().then((file) => file.HelpCenter));
const ProfilePanel = dynamic(() => loaders.profile().then((file) => file.ProfilePanel));

// Something outside the app asked for a page: a link, a notification, or the back button.
export type Arrival = { id: number; view?: WorkspaceView; tool?: StaffTool; group?: ProfileGroup; bell?: boolean; liveCode?: string; focus?: boolean };

// Starts when first opened, then stays mounted while hidden so drafts and unsaved marks survive switching.
function Section({ active, corner, shape, children, ...text }: SectionText & { active: boolean; corner?: boolean; shape: SkeletonShape; children: ReactNode }) {
  const [opened, setOpened] = useState(active);
  const root = useRef<HTMLDivElement>(null);
  if (active && !opened) setOpened(true);
  // Leaving a section must close its modal sheets, or Back leaves scroll locked under a hidden dialog.
  useEffect(() => {
    if (active) return;
    root.current?.querySelectorAll("dialog[open]").forEach((node) => {
      try { (node as HTMLDialogElement).close(); } catch { /* already closed */ }
    });
  }, [active]);
  return (
    <div ref={root} className={corner ? "ask-corner" : "workspace-anchor"} hidden={!active} data-open={corner && active || undefined}>
      {opened && <SectionGuard text={text}><Suspense fallback={<Loading label={text.loading} shape={shape} />}>{children}</Suspense></SectionGuard>}
    </div>
  );
}

export function Workspace({
  copy, phoneCopy, registration, staffAccess, attendance, tap, locale, roleCopy,
  user, canManageStaff, quizAdmin, libraryAdmin, centralAdmin, superAdmin,
  localDemo, demoOtp, phoneEnabled, phoneLinked, arrived, ended, onLeave,
}: {
  copy: AuthMessages; phoneCopy: PhoneMessages; registration: RegistrationMessages;
  staffAccess: StaffRoleMessages; attendance: AttendanceMessages; tap: AttendanceMessages; locale: Locale; roleCopy: WorkspaceRoleMessages;
  user: { id: string; displayName: string }; canManageStaff: boolean;
  quizAdmin?: boolean; libraryAdmin?: boolean; centralAdmin?: boolean; superAdmin?: boolean;
  localDemo: boolean; demoOtp?: string; phoneEnabled: boolean; phoneLinked: boolean;
  arrived: Arrival | null;
  // The login is over. This page is then covered but stays, because someone may be in the middle of writing a quiz or marking attendance.
  ended: boolean; onLeave: () => void;
}) {
  // A refresh goes back to the live quiz, unless a link asked for something else.
  const [liveRoom, setLiveRoom] = useState(() => arrived?.liveCode || (arrived?.view && arrived.view !== "quizzes") ? null : readRoom(user.id));
  const [chosenView, setChosenView] = useState<WorkspaceView>(() => liveRoom ? "quizzes" : arrived?.view ?? getPreferences().firstPage);
  const [liveCode, setLiveCode] = useState(arrived?.liveCode ?? "");
  const [bellOpen, setBellOpen] = useState(arrived?.bell ?? false);
  const [answered, setAnswered] = useState(arrived?.id);
  const [rosterLocked, setRosterLocked] = useState(false);
  const [tool, setTool] = useState<StaffTool>(arrived?.tool ?? "registration");
  // Set when a tool was opened by its own button. Then the tool comes first on the page, and nothing that loads later can push it down.
  const [toolPage, setToolPage] = useState(Boolean(arrived?.tool));
  const [toolRequest, setToolRequest] = useState<{ id: number; shivirId: string; child?: string } | null>(null);
  const [editor, setEditor] = useState<ProfileEditor | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const askButton = useRef<HTMLButtonElement>(null);
  const [companionRequest, setCompanionRequest] = useState<CompanionRequest | null>(null);
  const [companionWork, setCompanionWork] = useState<CompanionWork>(null);
  // The row to open on Profile. Without one, Profile starts as a short closed list.
  const [groupRequest, setGroupRequest] = useState<GroupRequest>({ group: arrived?.group ?? null, id: arrived?.id ?? 0 });
  const [homeTab, setHomeTab] = useState<HomeTab>("today");
  const [leaving, setLeaving] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState<"offline" | "failed" | null>(null);
  const [accessRevision, setAccessRevision] = useState(0);
  const [part, setPart] = useState(() => dayPart(new Date().getHours()));
  const [scopes, setScopes] = useState<{ shivirs: ShivirAccess[] | null } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusFirst = useRef(Boolean(arrived?.focus));
  const { hidden, menu } = useDevicePreferences();
  const accountId = user.id;
  const account = useProfile(accountId);
  const quizList = useQuizzes(accountId);
  const board = useBoard(accountId);
  const programme = useProgramme(accountId);
  const learned = useResource<CompanionOverview>(`/companion?locale=${locale}`, ["home", "profile", "quizzes"].includes(chosenView), accountId);
  const access = scopes?.shivirs ? workspaceAccess(scopes.shivirs, {
    canManageStaff, quizAdmin, libraryAdmin, centralAdmin, superAdmin,
  }) : null;
  const organizerScopes = access?.organizerShivirs ?? [];
  const showShivir = Boolean(access?.showShivir);
  // Central and super admins look after everyone. A Shivir admin gets the same page with only their own team.
  const platform = Boolean(centralAdmin || superAdmin);
  const staff = canManageStaff || platform;
  const dashboard = staff || organizerScopes.length > 0;
  // The server's "canManageStaff" also covers a Shivir admin whose Shivirs are all archived.
  const managesShivirs = platform || canManageStaff || organizerScopes.length > 0;

  if (arrived && arrived.id !== answered) {
    setAnswered(arrived.id);
    if (arrived.view) {
      setChosenView(arrived.view);
      if (arrived.view === "profile") setGroupRequest({ group: arrived.group ?? null, id: arrived.id });
      setToolPage(Boolean(arrived.tool));
      if (arrived.tool && !rosterLocked) setTool(arrived.tool);
      setEditor(null);
    }
    if (arrived.bell) setBellOpen(true);
    if (arrived.liveCode) setLiveCode(arrived.liveCode);
  }

  const teacher = useTeacherOf(accountId, account.profile);

  const liveVoice = learned.data?.speech;
  useEffect(() => { if (liveVoice === true) setLiveVoice(true); }, [liveVoice]);

  const musicPage = chosenView === "home" && !liveRoom;
  // Runs for every page change, so a sample started in Settings stops too.
  useEffect(() => allowMusic(musicPage), [musicPage, chosenView]);
  useEffect(() => trackAccount(accountId), [accountId]);
  useAccountSync(accountId);
  useEffect(() => openedPage(chosenView), [chosenView]);

  useEffect(() => {
    if (focusFirst.current) heading.current?.focus();
    focusFirst.current = false;
  }, []);

  // The address names the page that opened first, so the phone's back button can return to it.
  const opened = useRef(chosenView);
  useEffect(() => {
    if (opened.current !== "home" && !window.location.hash) window.history.replaceState(window.history.state, "", `#${opened.current}`);
  }, []);

  // Home comes first. The other sections follow one by one, so they never compete with it on a slow phone.
  // Pages for the people who run a Shivir come only to them.
  const later = ["library", "reader", "quizzes", "family", "guide", "help", "profile", ...(showShivir ? ["shivir"] : []), ...(access?.runsQuizzes ? ["studio"] : []),
    ...(dashboard ? ["dashboard"] : []), ...(managesShivirs ? ["manage"] : []), ...(platform ? ["roles"] : []), ...(superAdmin ? ["activity", "feedback"] : [])].join(" ");
  useEffect(() => {
    let stopped = false;
    const timer = window.setTimeout(async () => {
      for (const name of later.split(" ") as (keyof typeof loaders)[]) {
        if (stopped) return;
        await loaders[name]().catch(() => undefined);
      }
    }, 2_500);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [later]);

  useEffect(() => keepCompanionOf(accountId), [accountId]);

  // The login was already over when the person signed out, so there is nothing to come back to.
  useEffect(() => { if (ended && leaving) void forgetBooks().then(onLeave); }, [ended, leaving, onLeave]);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await sessionFetch("/shivirs", { signal: controller.signal });
        if (!response.ok) throw new Error("Could not read memberships");
        const { shivirs } = await response.json() as { shivirs: ShivirAccess[] };
        if (!Array.isArray(shivirs)) throw new Error("Missing membership data");
        if (!controller.signal.aborted) setScopes({ shivirs });
      } catch {
        if (!controller.signal.aborted) setScopes({ shivirs: null });
      }
    })();
    return () => controller.abort();
  }, [accountId, accessRevision]);

  // A window made narrow turns the corner chat into the full page.
  useEffect(() => {
    if (!askOpen) return;
    const room = window.matchMedia(roomForCorner);
    const change = () => {
      if (room.matches) return;
      setAskOpen(false);
      setChosenView("guide");
    };
    room.addEventListener("change", change);
    return () => room.removeEventListener("change", change);
  }, [askOpen]);

  async function signOut() {
    if (leaving) return;
    setLeaving(true);
    setSignOutFailed(null);
    // Only the server can end a login. Nothing is switched off before it can be asked.
    if (netNow() !== "online" && await checkNow() !== "online") {
      setSignOutFailed("offline");
      return setLeaving(false);
    }
    try {
      // The next person on this phone should not get this person's quiz reminders.
      await stopReminders();
      const response = await sessionFetch("/auth/sign-out", { method: "POST" });
      if (response.ok) {
        // A family can share this phone. The next person must not find this person's books on it.
        await forgetBooks();
        return onLeave();
      }
      setSignOutFailed("failed");
    } catch {
      setSignOutFailed("failed");
    }
    setLeaving(false);
  }

  const refreshAccess = () => setAccessRevision((value) => value + 1);
  useBack(refreshAccess, scopes?.shivirs === null);
  const net = useNet();
  const experience = wordsOf(experienceMessages[locale], teacher);
  // Nothing is listed until the person's roles are known, so a section never appears and then disappears.
  const views = scopes ? visibleViews({ staff: platform, dashboard, shivir: showShivir, activity: Boolean(superAdmin), feedback: Boolean(superAdmin) }) : null;
  // Without an answer about the roles nobody can say whether this page is theirs, so it opens and gives the reason.
  const unsure = scopes?.shivirs === null && !views?.includes(chosenView);
  const view = !views || views.includes(chosenView) || unsure ? chosenView : "home";
  const pageTool = view === "shivir" && toolPage && (!scopes || showShivir) ? tool : null;
  const openView = (next: WorkspaceView, nextTool?: StaffTool, group: ProfileGroup | null = null) => {
    if (next === "profile") setGroupRequest({ group, id: Date.now(), focus: true });
    if (next !== view || (nextTool ?? null) !== pageTool) {
      const { pathname, search } = window.location;
      window.history.pushState(null, "", next === "home" ? pathname + search : `#${nextTool ? toolPlaces[nextTool] : next}`);
    }
    setChosenView(next);
    setToolPage(Boolean(nextTool));
    if (next === "guide") setAskOpen(false);
    setPart(dayPart(new Date().getHours()));
    // Switching tools remounts the roster — never drop unsaved attendance / tap marks.
    if (nextTool && !rosterLocked) setTool(nextTool);
    void import("./smooth-scroll").then(({ scrollPageTo }) => scrollPageTo(0));
    heading.current?.focus({ preventScroll: true });
  };
  const openSettings = (group: ProfileGroup) => openView("profile", undefined, group);
  const learning = learningMessages[locale];
  const companion = wordsOf(companionMessages[locale], teacher);
  const extra = extraMessages[locale];
  const quizCopy = quizMessages[locale];
  const openCompanion = (request: { ask: string }) => {
    setCompanionRequest({ ...request, id: Date.now() });
    if (view !== "guide" && window.matchMedia(roomForCorner).matches) setAskOpen(true);
    else openView("guide");
  };
  const openRoom = (id: string | null) => {

    rememberRoom(id ? { id, accountId } : null);
    setLiveRoom(id);
    if (id) void import("./smooth-scroll").then(({ scrollPageTo }) => scrollPageTo(0));
  };
  const changeTool = (next: StaffTool) => {
    setTool(next);
    if (pageTool) window.history.replaceState(window.history.state, "", `#${toolPlaces[next]}`);
  };
  // The card is on Home, which may only appear with this change.
  const openPlace = (place: HomePlace) => {
    openView("home");
    setHomeTab(homeTabOf(place));
    window.setTimeout(() => {
      const title = document.getElementById(`${place}-heading`);
      title?.scrollIntoView({ block: "center" });
      title?.focus({ preventScroll: true });
    }, 60);
  };
  const shell = wordsOf(shellMessages[locale], teacher);
  const toolLabels = { registration: interfaceMessages[locale].childrenTool, attendance: attendance.heading, tap: tap.heading };
  const section = { loading: learning.loading, failed: learning.failed, retry: learning.retry };
  const name = account.profile?.displayName ?? user.displayName;
  const chosenLook = readLook(account.profile?.avatar);
  const look = chosenLook ?? { person: "man" as const };
  const shivirHome = scopes || !pageTool ? <ShivirHome locale={locale} shivirs={scopes?.shivirs ?? null} loading={scopes ? null : learning.loading} roleCopy={roleCopy} onRetry={refreshAccess}
    programme={(canManageStaff || scopes?.shivirs?.some(({ archived }) => !archived)) && <ProgrammePanel feed={programme} locale={locale} accountId={accountId} />} /> : null;
  const toolsWaiting = <div className="staff-registration" data-focused={pageTool ? true : undefined}><Bone h={3.75} className="bone-tile" /><Loading label={learning.loading} shape={toolShapes[pageTool ?? tool]} rows={4} /></div>;
  // Whoever runs a Shivir chooses one, and finds its tools on its page. Everyone else keeps the parents' view.
  const shivirPage = managesShivirs ? (
    <ShivirManage copy={learning} locale={locale} active={view === "shivir"} accountId={accountId} roleCopy={roleCopy} programme={programme}
      shivirs={scopes?.shivirs ?? null} unknownRoles={scopes?.shivirs === null} organizerScopes={organizerScopes} toolLabels={toolLabels} chooseLabel={registration.chooseShivir}
      tool={tool} onTool={changeTool} toolPage={Boolean(pageTool)} request={toolRequest} rosterLocked={rosterLocked}
      waiting={toolsWaiting} onChanged={refreshAccess} onRetry={refreshAccess} key={`manage-${user.id}`}
      tools={(scope) => <StaffRegistration scopes={[scope]} request={toolRequest} copy={registration} attendance={attendance}
        tap={tap} locale={locale} tool={tool} onTool={changeTool} focused={Boolean(pageTool)}
        rosterLocked={rosterLocked} onRosterPending={setRosterLocked} key={`staff-${user.id}`} />} />
  ) : pageTool ? toolsWaiting : shivirHome;
  return (
    <TeacherProvider value={teacher}>
    <div className="workspace-shell" data-tone={viewTone(view)} data-menu={menu}>
      <Ambient scene={view} />
      <TouchLight />
      <header className="app-bar">
        <div className="app-bar-inner">
          <button type="button" className="brand" aria-label={shell.home} onClick={() => openView("home")}>
            <span className="brand-mark"><Image src="/brand/emblem.webp" width={336} height={336} alt="" unoptimized /></span><Wordmark locale={locale} />
          </button>
          <div className="app-tools">
            <Finder locale={locale} accountId={user.id} views={views ?? []} organizer={organizerScopes.length > 0} lockedTool={rosterLocked ? tool : null} hidden={hidden} quizzes={quizList.quizzes}
              onView={openView} onPlace={openPlace} onSettings={openSettings} onPhoto={() => { if (view !== "profile") openView("profile"); if (account.profile) setEditor("photo"); }} onAsk={(ask) => openCompanion({ ask })} />
            <NoticeCenter accountId={user.id} locale={locale} quizzes={quizList.quizzes} board={board} open={bellOpen} onOpen={setBellOpen} onView={openView}
              onSettings={() => openSettings("reminders")} key={`notices-${user.id}`} />
            <button type="button" className="app-face" aria-label={shell.profile} aria-current={view === "profile" ? "page" : undefined} onClick={() => openView("profile")}>
              <Avatar name={name} face={account.face} /><span>{name}</span>
            </button>
          </div>
        </div>
      </header>
      <WorkspaceNavigation work={companionWork} copy={experience} shell={shell} views={views} current={view} look={look} onView={openView}
        onSamayik={hidden.includes("samayik") ? null : () => openPlace("samayik")} />
      <div className="page-stack workspace-content">
        <section className="workspace-header" data-view={view} data-tool={pageTool ?? undefined} data-part={part} aria-labelledby="workspace-heading">
          <div className="workspace-title">
            <h1 id="workspace-heading" ref={heading} tabIndex={-1}>
              {pageTool ? toolLabels[pageTool] : view === "home" ? `${messages[locale].greeting}, ${name}` : view === "profile" ? name : experience.views[view]}
            </h1>
            {!pageTool && view === "home" ? <ProgrammeLine feed={programme} locale={locale} onOpen={() => openView("shivir")}><p>{experience.intro.home}</p></ProgrammeLine>
              : !pageTool ? <p>{view === "profile" && account.profile?.about || experience.intro[view]}</p> : organizerScopes.length === 1 && <p>{organizerScopes[0].name}</p>}
            {view === "profile" && access && (
              <ul className="workspace-roles" aria-label={roleCopy.label}>
                {access.roles.map((role) => <li key={role}>{roleCopy.roles[role]}</li>)}
              </ul>
            )}
            {view === "profile" && !scopes && <ul className="workspace-roles" aria-hidden="true"><li><i className="bone bone-line" style={{ width: "4rem" }} /></li></ul>}
            {view === "profile" && !account.profile && !account.failed && (
              <dl className="profile-stats" aria-hidden="true">{[5].map((width) => <div key={width}><dt><i className="bone bone-line" style={{ width: "4rem" }} /></dt><dd><i className="bone bone-line" style={{ width: `${width}rem` }} /></dd></div>)}</dl>
            )}
            {view === "profile" && account.profile && (
              <dl className="profile-stats">
                <div><dt>{accountMessages[locale].stats.since}</dt><dd>{monthTitle(account.profile.memberSince, locale, true)}</dd></div>
              </dl>
            )}
          </div>
          {!pageTool && <div className="hero-art" key={view}>
            {view === "profile" ? (
              <button type="button" className="profile-photo" aria-label={accountMessages[locale].photo.change} disabled={!account.profile}
                onClick={() => setEditor("photo")}>
                <Avatar name={name} face={account.face} />
                <span className="photo-badge"><Icon name="camera" /></span>
              </button>
            ) : view !== "guide" && <HeroScene view={view} part={part} look={chosenLook} />}
          </div>}
        </section>
        {signOutFailed && <p className="inline-notice" role="alert">{signOutFailed === "offline" ? connectionMessages[locale].signOut : <Unsaved>{copy.unavailable}</Unsaved>}</p>}
        {/* Without internet the strip at the top says it already, and the Shivir page explains it in its own place. */}
        {scopes?.shivirs === null && net === "online" && view !== "shivir" && <CouldNotLoad small onRetry={refreshAccess}>{roleCopy.unavailable}</CouldNotLoad>}
        {/* Views stay mounted while hidden so unsaved marks and form drafts survive switching. */}
        <div className="workspace-anchor" hidden={view !== "home"}>
          <UpNext copy={accountMessages[locale]} learning={learning} locale={locale} quizzes={quizList.quizzes}
            onOpen={() => openView("quizzes")} onRoom={(id) => { openView("quizzes"); openRoom(id); }} />

          <WorkspaceOverview copy={experience} waiting={!scopes} organizer={organizerScopes.length > 0} staff={platform} dashboard={dashboard}
            toolLabels={toolLabels}
            lockedTool={rosterLocked ? tool : null} hidden={hidden} look={look} shell={shell} accountId={user.id} onOpen={openView}
              locale={locale} tab={homeTab} onTab={setHomeTab} onPlace={openPlace}
              today={<>
                {!hidden.includes("gatha") && <GathaCard locale={locale} look={look} streakCopy={companion} data={learned.data} waiting={!learned.data && !learned.failed} active={view === "home"} onAsk={(ask) => openCompanion({ ask })} />}
                {!hidden.includes("sun") && <SunCard accountId={user.id} copy={extra.sun} locale={locale} home={account.profile} waiting={!account.profile && !account.failed} unavailable={copy.unavailable} close={shell.close} onReminders={() => openSettings("reminders")} />}
                {!hidden.includes("shelf") && <LibraryShelf copy={learning} locale={locale} active={view === "home"} accountId={user.id} onAll={() => openView("library")} />}
              </>}
              practice={<>
                {!hidden.includes("sadhana") && <SadhanaCard locale={locale} accountId={user.id} key={`sadhana-${user.id}`} />}
                {!hidden.includes("jaap") && <Jaap copy={extra.jaap} close={shell.close} back={shell.samayik.back} look={look} accountId={user.id} active={view === "home"} key={`jaap-${user.id}`} />}
              </>} />
        </div>
        <Section active={view === "shivir"} shape={pageTool ? toolShapes[pageTool] : "shivir"} {...section}>
          {shivirPage}
        </Section>
        <Section active={view === "quizzes"} shape="quizzes" {...section}>
          <Quizzes copy={learning} extra={quizCopy} locale={locale} list={quizList} initialCode={liveCode} joinId={answered ?? 0}
            practice={{ accountId: user.id, copy: companion, quizCopy: learning.quiz, locale, data: learned.data, onAsk: (ask) => openCompanion({ ask }), onFinished: learned.reload }}
            room={liveRoom} onRoom={openRoom} active={view === "quizzes"} key={`quizzes-${user.id}`}
            manage={access?.runsQuizzes ? <QuizStudio copy={learning} extra={quizCopy} locale={locale} active={view === "quizzes"}
              onRoom={openRoom} onChanged={quizList.reload} /> : null} />
        </Section>
        <Section active={view === "library"} shape={Object.keys(readPlaces(user.id)).length ? "libraryStarted" : "library"} {...section}>
          <Library copy={learning} extra={extra.library} locale={locale} accountId={user.id} active={view === "library"}
            key={`library-${user.id}`} />
        </Section>
        <Section active={view === "family"} shape="family" {...section}>
          <FamilyPage locale={locale} active={view === "family"} accountId={user.id} programme={programme} phone={{ enabled: phoneEnabled, copy: phoneCopy, auth: copy, localDemo, demoOtp }}
            onChanged={() => { refreshAccess(); account.reload(); }} onProgramme={() => openView("shivir")} key={`family-${user.id}`} />
        </Section>
        {unsure && net !== "online" && <CouldNotLoad onRetry={refreshAccess} />}
        {dashboard && (
          <Section active={view === "dashboard"} shape="dashboard" {...section}>
            <Dashboard locale={locale} active={view === "dashboard"} accountId={user.id} programme={programme} onView={openView}
              onTool={(next, request) => { setToolRequest({ ...request, id: Date.now() }); openView("shivir", next); }} key={`dashboard-${user.id}`} />
          </Section>
        )}
        {platform && (
          <Section active={view === "staff"} shape="team" {...section}>
            <RolesPanel copy={staffAccess} locale={locale} active={view === "staff"} superAdmin={Boolean(superAdmin)} revision={accessRevision} onChanged={refreshAccess} key={`people-${user.id}`} />
          </Section>
        )}
        {superAdmin && (
          <Section active={view === "feedback"} shape="activity" {...section}>
            <FeedbackList locale={locale} active={view === "feedback"} key={`feedback-${user.id}`} />
          </Section>
        )}
        {superAdmin && (
          <Section active={view === "activity"} shape="activity" {...section}>
            <ActivityLog locale={locale} active={view === "activity"} key={`activity-${user.id}`} />
          </Section>
        )}
        <Section active={!ended && (view === "guide" || askOpen)} corner={askOpen && view !== "guide"} shape="chat" {...section}>
          <Companion copy={companion} locale={locale} tag={languages[locale].tag} accountId={user.id} name={name}
            active={!ended && (view === "guide" || askOpen)} corner={askOpen && view !== "guide"} request={companionRequest} onExpand={() => openView("guide")} onWork={setCompanionWork}
            onBack={() => {
              if (!askOpen) return openView("home");
              setAskOpen(false);
              window.setTimeout(() => askButton.current?.focus(), 0);
            }} key={`companion-${user.id}`} />
        </Section>
        <Section active={view === "help"} shape="help" {...section}>
          <HelpCenter locale={locale} staff={Boolean(canManageStaff) || organizerScopes.length > 0 || Boolean(access?.runsQuizzes)} />
        </Section>
        <Section active={view === "profile"} shape="profile" {...section}>
          <ProfilePanel copy={experience} locale={locale} accountId={user.id} account={account} learningDays={learned.data?.days ?? 0} active={view === "profile"} request={groupRequest} editor={editor} onEditor={setEditor}
            extra={overflowViews(views ?? [])} memory={<MemoryRow locale={locale} close={shell.close} active={view === "profile"} />} onOpen={openView}
            signOutLabel={copy.signOut} signOutDisabled={leaving || rosterLocked} onSignOut={() => void signOut()}
            auth={copy} localDemo={localDemo} demoOtp={demoOtp} phoneEnabled={phoneEnabled} onContactSaved={refreshAccess} />
        </Section>
      </div>
      {view !== "guide" && !askOpen && (
        <button type="button" className="ask-float" data-tone="guide" ref={askButton} onClick={() => setAskOpen(true)}>
          <span><SadhuJi who={teacher} close /></span>{experience.views.guide}
        </button>
      )}
    </div>
    </TeacherProvider>
  );
}
