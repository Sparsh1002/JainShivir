"use client";

import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { accountMessages, type AccountMessages } from "../_i18n/account-messages";
import { avatarMessages } from "../_i18n/avatar-messages";
import { connectionMessages } from "../_i18n/connection-messages";
import { dailyMessages } from "../_i18n/daily-messages";
import { deleteAccountMessages } from "../_i18n/delete-account-messages";
import { extraMessages } from "../_i18n/extra-messages";
import { feedbackMessages } from "../_i18n/feedback-messages";
import type { ExperienceMessages } from "../_i18n/experience-messages";
import { languages, type Locale } from "../_i18n/messages";
import { interfaceMessages } from "../_i18n/interface-messages";
import { placeMessages } from "../_i18n/place-messages";
import { profilePageMessages } from "../_i18n/profile-page-messages";
import { shellMessages } from "../_i18n/shell-messages";
import { signInMessages } from "../_i18n/sign-in-messages";
import { signupPolicy } from "../_i18n/signup-policy";
import { LanguagePicker } from "./app-settings";
import { useConfetti } from "./celebrate";
import { BackgroundPicker, ComfortSwitches, HomePicker, MusicPicker, TextSizePicker, VoicePicker, changeSwitch } from "./comfort-settings";
import { ContactChange, type ContactChannel } from "./contact-change";
import { DeleteAccount } from "./delete-account";
import { DetailsSheet, type DetailSection } from "./details-sheet";
import type { AuthMessages } from "../_i18n/auth-messages";
import { homeCards } from "./device-boot";
import { useDevicePreferences } from "./device-preferences";
import { backToList, listTop, nameGroup } from "./group-history";
import { besideQuery, GroupList, GroupPane, rowId, useBeside, type GroupRow } from "./group-list";
import type { Message } from "./feedback-list";
import { FeedbackSheet } from "./feedback-sheet";
import { Icon, type IconName } from "./icon";
import { InstallCard } from "./install-app";
import { MadeBy } from "./made-by";
import { netNow } from "./net";
import { permissionSummary } from "./permission-summary";
import { Permissions, useAccess } from "./permissions";
import { PhotoSheet } from "./photo-sheet";
import { Loading } from "./placeholders";
import { missingItems, profileItemCount, type useProfile } from "./profile";
import { fullDay, momentText } from "./dates";
import { DailyReminders, useDailyReminders } from "./notice-board";
import { fill, send } from "./resource";
import { CouldNotLoad } from "./trouble";
import { Sheet } from "./sheet";
import { Bone } from "./skeleton";
import { reveal, ThemePicker } from "./theme-picker";
import { getThemePreference, setThemePreference, subscribeToTheme } from "./theme-preference";
import { useLocations, type State } from "./use-locations";
import { useSheetPlace } from "./use-sheet-place";
import { wordsOf } from "./teacher";
import { useTeacher } from "./use-teacher";
import { profileGroups, type ProfileGroup, type WorkspaceView, viewTone } from "./workspace-access";
import { viewIcons } from "./workspace-navigation";

const PolicyArticle = dynamic(() => import("./policy-article").then((file) => file.PolicyArticle));

// "focus" is for a request made inside the app. After a reload nothing had the focus, so nothing takes it.
export type GroupRequest = { group: ProfileGroup | null; id: number; focus?: boolean };
export type ProfileEditor = "photo" | "privacy" | "terms" | "delete" | "feedback" | ContactChannel | DetailSection;

const goals = { quizzes: [1, 5, 15], days: [3, 10, 30] };
const groupLooks: Record<ProfileGroup, [IconName, string]> = {
  details: ["person", "home"], milestones: ["trophy", "guide"], text: ["letters", "quizzes"], look: ["palette", "family"], sound: ["sound", "library"], reminders: ["bell", "staff"],
  reading: ["chat", "guide"], home: ["home", "home"], permissions: ["lock", "shivir"],
};
const isDark = () => document.documentElement.dataset.theme === "dark";

function Row({ icon, tone, label, value, badge, action, disabled, className, onOpen }: {
  className?: string; icon: IconName; tone: string; label: string; value?: ReactNode; badge?: ReactNode; action?: ReactNode; disabled?: boolean; onOpen?: () => void;
}) {
  const content = (
    <>
      <span className="feature-icon" data-tone={tone}><Icon name={icon} /></span>
      <span className="row-text">{label}{value && <small>{value}</small>}</span>
      {badge}
      {onOpen && <Icon name="arrow" />}
    </>
  );
  return (
    <li className={className}>
      {onOpen ? <button type="button" className="link-row" disabled={disabled} onClick={onOpen}>{content}</button> : <div className="link-row">{content}{action}</div>}
    </li>
  );
}

function Part({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="group-part">
      <header><h4>{title}</h4>{action}</header>
      {children}
    </section>
  );
}

// Small rewards for coming back. They are private, and nobody is ranked by them.
const milestones = (text: AccountMessages["milestones"], quizzes: number, days: number) => [
  ...goals.quizzes.map((count) => ({ count, done: quizzes, label: count === 1 ? text.oneQuiz : fill(text.quizzes, { count }), icon: "quiz" as const, tone: "quizzes" })),
  ...goals.days.map((count) => ({ count, done: days, label: fill(text.days, { count }), icon: "flame" as const, tone: "home" })),
];
const reached = ({ done, count }: { done: number; count: number }) => done >= count;

export function ProfilePanel({ copy, locale, accountId, account, learningDays, active, request, editor, onEditor, extra, memory, signOutLabel, signOutDisabled, onOpen, onSignOut, auth, localDemo, demoOtp, phoneEnabled, onContactSaved, children }: {
  copy: ExperienceMessages; locale: Locale; accountId: string; account: ReturnType<typeof useProfile>; learningDays: number; active: boolean;
  // Another page, the search, or an address can ask for a row, for example the bell for the reminders.
  request: GroupRequest; editor: ProfileEditor | null;
  onEditor: (editor: ProfileEditor | null) => void; extra: WorkspaceView[]; signOutLabel: string; signOutDisabled: boolean;
  // One list item about what the AI teacher remembers. It is the first thing in the "reading" row, whose address is "#profile/reading".
  memory?: ReactNode; onOpen: (view: WorkspaceView) => void; onSignOut: () => void; children?: ReactNode;
  auth: AuthMessages; localDemo: boolean; demoOtp?: string; phoneEnabled: boolean; onContactSaved?: () => void;
}) {
  const text = accountMessages[locale];
  const { profile, failed, face, reload, update } = account;
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const [finished, setFinished] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [group, setGroup] = useState(request.group);
  const [answered, setAnswered] = useState(request.id);
  if (request.id !== answered) {
    setAnswered(request.id);
    setGroup(request.group);
  }
  const teacher = useTeacher();
  const page = wordsOf(profilePageMessages[locale], teacher);
  const theme = interfaceMessages[locale].theme;
  const places = placeMessages[locale].permissions;
  const more = extraMessages[locale];
  const daily = wordsOf(dailyMessages[locale], teacher);
  const beside = useBeside();
  const chosen = useDevicePreferences();
  const look = useSyncExternalStore(subscribeToTheme, getThemePreference, () => "system" as const);
  const dark = useSyncExternalStore(subscribeToTheme, isDark, () => false);
  const access = useAccess(active);
  const reminders = useDailyReminders(active);
  const states = useLocations<State[]>("", "states");
  useConfetti(finished, true);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3_500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // The open row is part of the address, so a reload, the back button, and a change of language return to it.
  useEffect(() => { if (active) nameGroup(group, beside); }, [active, group, beside]);

  // The photo screen has steps of its own, so it answers Back itself.
  useSheetPlace(active && editor !== null && editor !== "photo", () => onEditor(null));

  // A closed group leaves the list where it stood when the group was opened.
  const openBefore = useRef(group);
  useLayoutEffect(() => {
    const closed = openBefore.current;
    openBefore.current = group;
    const top = listTop();
    const row = closed && document.getElementById(rowId(closed));
    if (group || !row || !active || top === undefined || window.matchMedia(besideQuery).matches) return;
    window.scrollTo({ top, behavior: "instant" });
    // The groups may have been changed in between, so the last one can be further down.
    const { top: above, height } = row.getBoundingClientRect();
    const middle = above + height / 2;
    if (middle < 64 || middle > window.innerHeight - 80) row.scrollIntoView({ block: "center", behavior: "instant" });
    if (document.activeElement === document.body) row.focus({ preventScroll: true });
  }, [active, group]);

  useEffect(() => {
    const { group: wanted, focus } = request;
    if (!wanted) return;
    const timer = window.setTimeout(() => {
      const row = document.getElementById(rowId(wanted));
      // Beside the list the group is already in view.
      row?.closest("li")?.scrollIntoView({ block: window.matchMedia(besideQuery).matches ? "nearest" : "start" });
      if (focus) row?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [request]);

  const say = (message: string) => setToast({ text: message, id: Date.now() });
  const missing = profile ? missingItems(profile) : [];
  function saved(next: NonNullable<typeof profile>, message: string) {
    const complete = missing.length > 0 && missingItems(next).length === 0;
    update(next);
    setFinished(complete);
    say(complete ? text.progress.complete : message);
  }

  async function signOutOthers() {
    setLeaving(true);
    const { ok } = await send("/auth/sign-out-others");
    setLeaving(false);
    if (ok && profile) update({ ...profile, otherSessions: 0 });
    const net = netNow();
    say(ok ? text.devices.done : net === "online" ? text.unavailable : connectionMessages[locale].why[net]);
  }

  const state = Array.isArray(states.data) ? states.data.find(({ code }) => code === profile?.state) : undefined;
  const place = profile?.city && [profile.city, state && (locale === "hi" ? state.nameHi : state.name)].filter(Boolean).join(", ");
  async function download() {
    if (!profile) return;
    const [own, practice] = await Promise.all([
      send<{ messages: Omit<Message, "id" | "name">[] }>("/feedback/mine", undefined, "GET"),
      send<{ sadhanaDays: Record<string, string[]>; sadhanaList: string[] | null; jaapDays: Record<string, number>; updatedAt: string }>("/practice", undefined, "GET"),
    ]);
    // A file without the messages would look complete, so there is none until they can be read.
    if (!own.ok || !own.data) return say(text.unavailable);
    const written = feedbackMessages[locale];
    const messages = own.data.messages.map(({ at, category, status, message, version, page: from, device, locale: language, theme, requestId }) => [
      `${momentText(at, locale)}, ${written.categories[category]}, ${written.list.statuses[status]}`, message,
      [fill(written.list.version, { version }), from, written.list[device], languages[language].label, written.list[theme], requestId && `${written.list.request}: ${requestId}`].filter(Boolean).join(", "),
    ].join("\r\n"));
    const lines = [
      [text.fields.name, profile.displayName], [text.fields.about, profile.about], [text.fields.birthDate, profile.birthDate], [text.fields.place, place],
      [text.fields.email, profile.email ?? profile.contactEmail], [text.fields.phone, profile.phone ?? profile.contactPhone],
      [text.stats.since, profile.memberSince], [text.stats.quizzes, profile.quizzesFinished],
    ].map(([label, value]) => `${label}: ${value || "-"}`);
    if (practice.ok && practice.data) {
      lines.push("", "Sadhana / Tapasya / Jaap:", JSON.stringify({
        sadhanaDays: practice.data.sadhanaDays,
        sadhanaList: practice.data.sadhanaList,
        jaapDays: practice.data.jaapDays,
        updatedAt: practice.data.updatedAt,
      }, null, 2));
    }
    if (messages.length) lines.push("", `${written.list.heading}:`, messages.join("\r\n\r\n"));
    // The mark at the start makes older Windows apps read Hindi correctly.
    const url = URL.createObjectURL(new Blob(["\ufeff", lines.join("\r\n")], { type: "text/plain;charset=utf-8" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: "jinalya-profile.txt" });
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }
  const add = <span className="row-add">{text.add}</span>;
  const verified = <span className="row-badge"><Icon name="shield" /><span>{text.verified}</span></span>;
  const contact = (kind: ContactChannel) => {
    if (!profile) return null;
    if (kind === "phone" && !phoneEnabled) return null;
    const signIn = profile[kind];
    const typed = kind === "email" ? profile.contactEmail : profile.contactPhone;
    const value = signIn ?? typed;
    return <Row icon={kind === "email" ? "mail" : "phone"} tone={kind === "email" ? "library" : "shivir"} label={text.fields[kind]}
      value={value ? <bdi>{value}</bdi> : undefined} badge={signIn ? verified : typed ? <span className="row-badge" data-plain>{text.notVerified}</span> : add}
      onOpen={() => onEditor(kind)} />;
  };

  const done = profileItemCount - missing.length;
  const rewards = milestones(text.milestones, profile?.quizzesFinished ?? 0, learningDays);
  const remindersOn = reminders.data?.reminders.length ?? 0;
  const remindersStopped = remindersOn > 0 && access[0].notifications === "blocked";
  const howMany = (count: number) => count ? fill(page.count, { count }) : page.off;
  const wait = <Bone w={4.5} h={0.8} className="bone-line" />;
  const unread = failed ? <CouldNotLoad onRetry={reload}>{text.failed}</CouldNotLoad> : <Loading label={text.loading} rows={5} />;

  const content: Record<ProfileGroup, Omit<GroupRow, "id" | "icon" | "tone" | "name">> = {
    details: {
      value: profile ? missing.length > 0 && <>{fill(text.progress.text, { done, total: profileItemCount })}<span className="group-progress" aria-hidden="true"><i style={{ width: `${done / profileItemCount * 100}%` }} /></span></> : !failed && wait,
      problem: missing.length > 0,
      body: profile ? (
        <>
          <Part title={text.groups.personal} action={<button type="button" className="auth-link" onClick={() => onEditor("all")}><Icon name="pencil" />{text.editAll}</button>}>
            <ul className="link-list">
              <Row icon="camera" tone="guide" label={text.fields.photo} badge={missing.includes("photo") ? add : undefined} onOpen={() => onEditor("photo")} />
              <Row icon="person" tone="home" label={text.fields.name} value={profile.displayName} badge={profile.displayName ? undefined : add} onOpen={() => onEditor("name")} />
              <Row icon="pencil" tone="quizzes" label={text.fields.about} value={profile.about} badge={profile.about ? undefined : add} onOpen={() => onEditor("about")} />
              <Row icon="calendar" tone="family" label={text.fields.birthDate} value={profile.birthDate && fullDay(profile.birthDate, locale)}
                badge={profile.birthDate ? undefined : add} onOpen={() => onEditor("birthDate")} />
              <Row icon="pin" tone="staff" label={text.fields.place} value={place} badge={place ? undefined : add} onOpen={() => onEditor("place")} />
            </ul>
            <p className="group-note"><Icon name="lock" />{text.hints.private}</p>
          </Part>
          <Part title={text.groups.contact}>
            <ul className="link-list">
              {contact("email")}
              {contact("phone")}
              <Row icon="devices" tone="quizzes" label={text.devices.label}
                value={profile.otherSessions ? fill(text.devices.other, { count: profile.otherSessions }) : text.devices.one}
                action={profile.otherSessions > 0 && (
                  <button type="button" className="secondary" disabled={leaving} onClick={() => void signOutOthers()}>{text.devices.signOut}</button>)} />
            </ul>
            <p className="group-note"><Icon name="shield" />{text.hints.contact}</p>
          </Part>
        </>
      ) : unread,
    },
    milestones: {
      value: profile ? fill(text.milestones.next, { done: rewards.filter(reached).length, count: rewards.length }) : !failed && wait,
      body: profile ? (
        <>
          <p className="milestones-total"><strong>{profile.quizzesFinished}</strong> {text.stats.quizzes}</p>
          <ul className="milestones">
            {rewards.map((item) => (
              <li key={item.label} data-tone={item.tone} data-reached={reached(item) || undefined}>
                <span className="feature-icon"><Icon name={reached(item) ? "check" : item.icon} /></span>
                <strong>{item.label}</strong><small>{reached(item) ? text.milestones.reached : fill(text.milestones.next, item)}</small>
              </li>
            ))}
          </ul>
        </>
      ) : unread,
    },
    text: {
      value: `${more.comfort.sizes[chosen.textSize]}, ${languages[locale].label}`,
      body: <><TextSizePicker copy={more.comfort} /><LanguagePicker locale={locale} prefix="profile-" hash="#profile/text" /></>,
    },
    look: {
      value: theme[look],
      quick: { icon: dark ? "moon" : "theme", label: theme.dark, on: dark, toggle: (button) => reveal(button, () => setThemePreference(isDark() ? "light" : "dark")) },
      body: <><ThemePicker copy={theme} name="profile-theme-preference" /><BackgroundPicker copy={daily.background} /><ComfortSwitches names={["calm"]} locale={locale} /></>,
    },
    sound: {
      value: chosen.sound ? page.on : page.off,
      quick: { icon: chosen.sound ? "sound" : "mute", label: more.comfort.sound.label, on: chosen.sound, toggle: () => changeSwitch("sound", !chosen.sound) },
      body: <><ComfortSwitches names={["sound", "vibration", "tanpura"]} locale={locale} /><VoicePicker copy={more.comfort.voice} words={daily.voice} locale={locale} /><MusicPicker copy={more.comfort} /></>,
    },
    reminders: {
      value: remindersStopped ? page.stopped : reminders.data ? howMany(remindersOn) : !reminders.failed && wait,
      problem: remindersStopped,
      body: <DailyReminders locale={locale} saved={reminders} />,
    },
    reading: { value: chosen.awake ? page.on : page.off, body: <>{memory && <ul className="link-list">{memory}</ul>}<ComfortSwitches names={["awake"]} locale={locale} /></> },
    home: {
      value: chosen.hidden.length ? fill(page.cards, { count: homeCards.length - chosen.hidden.length, total: homeCards.length }) : page.every,
      body: <><p className="role-hint">{daily.home.hint}</p><HomePicker copy={daily.home} /></>,
    },
    permissions: {
      value: permissionSummary(access[0], page, places) ?? wait,
      problem: Object.values(access[0]).includes("blocked"),
      body: <Permissions locale={locale} close={shellMessages[locale].close} state={access} />,
    },
  };
  const rows = profileGroups.map((id): GroupRow => ({ id, icon: groupLooks[id][0], tone: groupLooks[id][1], name: page.names[id], ...content[id] }));
  // Beside the list there is always something to show. On a phone the page starts closed and short.
  const open = group ?? (beside ? "details" : null);
  const shown = rows.find(({ id }) => id === open);
  const list = { open, beside, onOpen: (id: ProfileGroup | null) => { if (id || !backToList()) setGroup(id); } };
  const only = (...ids: ProfileGroup[]) => rows.filter(({ id }) => ids.includes(id));

  return (
    <>
      <div className="profile">
        {/* An open group that needs the profile says it in its own place. */}
        {failed && !profile && open !== "details" && open !== "milestones" && <CouldNotLoad small onRetry={reload}>{text.failed}</CouldNotLoad>}
        {/* A computer has these pages in its side menu. */}
        <ul className="profile-tiles" aria-label={text.groups.more}>
          {extra.map((view) => <li key={view}><button type="button" className="link-row" data-tone={viewTone(view)} onClick={() => onOpen(view)}><span className="feature-icon"><Icon name={viewIcons[view]} /></span>{copy.nav[view]}</button></li>)}
          {!extra.length && [0, 1].map((index) => <li key={index} aria-hidden="true"><Bone h="5rem" className="bone-tile" /></li>)}
        </ul>
        <div className="profile-layout">
          <div className="profile-lists">
            <section aria-labelledby="profile-account-heading">
              <h2 id="profile-account-heading">{page.account}</h2>
              <GroupList rows={only("details")} label={page.account} {...list} />
            </section>
            <section aria-labelledby="profile-settings-heading">
              <h2 id="profile-settings-heading">{page.settings}</h2>
              <GroupList rows={rows.filter(({ id }) => id !== "details" && id !== "milestones")} label={page.settings} {...list}><InstallCard copy={daily.install} /></GroupList>
            </section>
            <GroupList rows={only("milestones")} label={page.names.milestones} {...list} />
            <section aria-labelledby="profile-policies-heading">
              <h2 id="profile-policies-heading">{page.policies}</h2>
              <ul className="group-list">
                <Row className="profile-help" icon="help" tone="library" label={signInMessages[locale].open} onOpen={() => onOpen("help")} />
                <Row icon="shield" tone="shivir" label={text.privacy} onOpen={() => onEditor("privacy")} />
                <Row icon="list" tone="guide" label={page.terms} onOpen={() => onEditor("terms")} />
                <Row icon="download" tone="staff" label={more.data.download} disabled={!profile} onOpen={() => void download()} />
              </ul>
            </section>
            <ul className="group-list">
              <Row icon="chat" tone="family" label={feedbackMessages[locale].open} value={feedbackMessages[locale].hint} onOpen={() => onEditor("feedback")} />
            </ul>
          </div>
          {beside && shown && <GroupPane row={shown} key={shown.id} />}
        </div>
        <button type="button" className="secondary sign-out" disabled={signOutDisabled} onClick={onSignOut}><Icon name="leave" />{signOutLabel}</button>
        <div className="profile-end">
          <p id="profile-delete-hint">{page.deletes}</p>
          <button type="button" className="auth-link profile-delete" aria-describedby="profile-delete-hint" disabled={!profile || signOutDisabled} onClick={() => onEditor("delete")}><Icon name="trash" />{deleteAccountMessages[locale].open}</button>
        </div>
        <MadeBy />
      </div>
      {profile && editor === "photo" && <PhotoSheet profile={profile} face={face} copy={text} avatarText={avatarMessages[locale]} onChange={saved} onClose={() => onEditor(null)} />}
      {profile && (editor === "email" || editor === "phone") && (
        <ContactChange channel={editor} profile={profile} copy={text} auth={auth} locale={locale} localDemo={localDemo} demoOtp={demoOtp}
          phoneEnabled={phoneEnabled} close={text.close}
          onSaved={() => { reload(); onContactSaved?.(); setToast({ text: text.saved, id: Date.now() }); }}
          onClose={() => onEditor(null)} />
      )}
      {profile && editor && editor !== "photo" && editor !== "privacy" && editor !== "terms" && editor !== "delete" && editor !== "feedback" && editor !== "email" && editor !== "phone" && (
        <DetailsSheet profile={profile} section={editor} copy={text} locale={locale} verifyPhone={children} onSaved={(next) => saved(next, text.saved)} onClose={() => onEditor(null)} />
      )}
      {editor === "privacy" && (
        <Sheet title={signupPolicy[locale].privacy} close={text.close} onClose={() => onEditor(null)}><p>{signupPolicy[locale].notice}</p></Sheet>
      )}
      {editor === "feedback" && <FeedbackSheet accountId={accountId} locale={locale} close={text.close} onClose={() => onEditor(null)} />}
      {editor === "terms" && <Sheet title={page.terms} close={text.close} onClose={() => onEditor(null)}><PolicyArticle locale={locale} page="terms" inApp /></Sheet>}
      {profile && editor === "delete" && <DeleteAccount profile={profile} locale={locale} close={text.close} onDeleted={onSignOut} onClose={() => onEditor(null)} />}
      <div className="toast-area" role="status">{toast && <p className="toast" key={toast.id}>{toast.text}</p>}</div>
    </>
  );
}
