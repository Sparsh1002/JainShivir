"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { accountMessages } from "../_i18n/account-messages";
import { dailyMessages } from "../_i18n/daily-messages";
import { learningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { noticeMessages, type NoticeMessages } from "../_i18n/notice-messages";
import { quizMessages } from "../_i18n/quiz-messages";
import { setupMessages } from "../_i18n/setup-messages";
import { shivirToday } from "./attendance-state";
import { MomentField, TimeField } from "./date-field";
import { daysAway, momentText, shortDay } from "./dates";
import { Icon, type IconName } from "./icon";
import { markSeen, seenKey, useSeen } from "./notice-seen";
import { quizNotices, type NoticeKind } from "./notices";
import { minuteOfDay, timeAt } from "./picker-days";
import { Empty, Loading } from "./placeholders";
import { titleIn } from "./quiz-language";
import { QuizReminders } from "./quiz-reminders";
import type { Quiz } from "./quiz-list";
import { createOnce, fill, send, useFresh, useResource } from "./resource";
import { Bone } from "./skeleton";
import { Sheet } from "./sheet";
import { useNet } from "./net";
import { CouldNotLoad, Unsaved } from "./trouble";
import type { WorkspaceView } from "./workspace-access";

type Kind = "info" | "event" | "urgent";
export type Board = {
  notices: { id: string; kind: Kind; title: string; body: string; eventAt: string | null; publishAt: string; shivirName: string | null; scheduled: boolean; canRemove: boolean }[];
  fresh: { id: string; title: string; kind: "pdf" | "video" | "youtube"; publishedAt: string }[];
  scopes: { id: string; name: string }[]; everyone: boolean;
  // Only for the linked parents, and only where the Shivir has turned it on. "absent" is false once the mark was corrected.
  absences?: { id: string; child: string; date: string; absent: boolean; at: string; shivirName: string }[];
};
export const useBoard = (accountId: string | undefined) => useFresh<Board>("/notices", accountId);

const quizLooks: Record<NoticeKind, [IconName, string]> = {
  live: ["quiz", "family"], ready: ["quiz", "quizzes"], soon: ["clock", "home"], fresh: ["bell", "library"], result: ["check", "shivir"],
};
const noticeLooks: Record<Kind, [IconName, string]> = { info: ["info", "library"], event: ["calendar", "shivir"], urgent: ["bell", "family"] };

// Whole calendar days, so an event tomorrow morning is "tomorrow" even late tonight.
const daysTo = (at: string) => (Date.parse(shivirToday(new Date(at))) - Date.parse(shivirToday())) / 86_400_000;

// One list of names for everything the bell counts.
const absenceId = ({ id, absent }: { id: string; absent: boolean }) => absent ? id : `${id}:present`;
const inboxIds = (quizzes: Quiz[] | null, board: Board | null) => [
  ...(board?.absences ?? []).map(absenceId),
  ...quizNotices(quizzes ?? []).map(({ id }) => id), ...(board?.notices ?? []).filter(({ scheduled }) => !scheduled).map(({ id }) => id), ...(board?.fresh ?? []).map(({ id }) => id),
];

// The bell and its panel. It opens over the page, like the notification list on a phone, so nobody loses their place.
export function NoticeCenter({ accountId, locale, quizzes, board, open, onOpen, onView, onSettings }: {
  accountId: string; locale: Locale; quizzes: Quiz[] | null; board: ReturnType<typeof useBoard>; open: boolean; onOpen: (open: boolean) => void;
  onView: (view: WorkspaceView) => void; onSettings: () => void;
}) {
  const text = noticeMessages[locale];
  const learning = learningMessages[locale];
  const bell = quizMessages[locale].bell;
  const words = dailyMessages[locale].bell;
  const { data, failed, trouble, reload } = board;
  const [posting, setPosting] = useState(false);
  const [message, setMessage] = useState<{ text: string; good: boolean } | null>(null);
  const [fresh, setFresh] = useState<string[]>([]);
  const frame = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const key = seenKey(accountId);
  const seen = useSeen(key);
  const ids = inboxIds(quizzes, data);
  const unseen = ids.filter((id) => !seen.includes(id));
  const now = JSON.stringify(ids);
  const urgent = data?.notices.filter(({ kind, scheduled }) => kind === "urgent" && !scheduled) ?? [];
  const others = data?.notices.filter((notice) => !urgent.includes(notice)) ?? [];
  const fromQuizzes = quizNotices(quizzes ?? []);
  const absences = data?.absences ?? [];
  const empty = data && !absences.length && !data.notices.length && !data.fresh.length && !fromQuizzes.length;
  const isNew = (id: string) => fresh.includes(id) || undefined;

  // Both lists have to be here first. Otherwise a half-loaded list would replace what was already seen.
  const showing = open && Boolean(quizzes && data);
  const [shown, setShown] = useState(false);
  if (showing !== shown) {
    setShown(showing);
    if (showing) setFresh(unseen);
  }
  useEffect(() => { if (showing) markSeen(key, now); }, [showing, key, now]);
  useEffect(() => {
    if (!open) return;
    panel.current?.focus({ preventScroll: true });
    const press = (event: PointerEvent) => { if (event.target instanceof Node && !frame.current?.contains(event.target)) onOpen(false); };
    const escape = (event: KeyboardEvent) => {
      // A form open on top closes first.
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      onOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", press);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("keydown", escape);
    };
  }, [open, onOpen]);

  function toggle() {
    setMessage(null);
    onOpen(!open);
  }
  function go(view: WorkspaceView) {
    onOpen(false);
    onView(view);
  }
  async function remove(id: string) {
    if (!window.confirm(text.removeConfirm)) return;
    const { ok } = await send(`/notices/${id}/remove`);
    setMessage(ok ? null : { text: learning.unavailable, good: false });
    reload();
  }
  const notice = ({ id, kind, title, body, eventAt, publishAt, shivirName, scheduled, canRemove }: Board["notices"][number]) => (
    <li className="notice-card" data-tone={noticeLooks[kind][1]} data-kind={kind} data-new={isNew(id)} key={id}>
      <span className="feature-icon"><Icon name={noticeLooks[kind][0]} /></span>
      <div>
        <p className="notice-kind">{text.kinds[kind]}{scheduled && <span className="card-badge">{fill(text.shows, { time: momentText(publishAt, locale) })}</span>}</p>
        <h3>{title}</h3>
        {eventAt && <p className="notice-time"><Icon name="clock" /><span>{fill(text.eventAt, { time: momentText(eventAt, locale) })}</span>{daysTo(eventAt) >= 0 && <b>{daysAway(daysTo(eventAt), locale)}</b>}</p>}
        {body && <p className="notice-body">{body}</p>}
        <small>{shivirName ?? text.everyone}. {momentText(publishAt, locale)}</small>
      </div>
      {canRemove && <button type="button" className="round-button" aria-label={`${text.remove}: ${title}`} onClick={() => void remove(id)}><Icon name="trash" /></button>}
    </li>
  );

  const absence = setupMessages[locale].absence;
  const absenceCard = (item: NonNullable<Board["absences"]>[number]) => {
    const today = item.date === shivirToday();
    const date = shortDay(item.date, locale);
    return (
      <li className="notice-card" data-tone={item.absent ? "family" : "shivir"} data-new={isNew(absenceId(item))} key={item.id}>
        <span className="feature-icon"><Icon name={item.absent ? "attendance" : "check"} /></span>
        <div>
          <p className="notice-kind">{absence.kind}</p>
          <h3>{fill(item.absent ? today ? absence.today : absence.other : today ? absence.presentToday : absence.presentOther, { name: item.child, date })}</h3>
          <p className="notice-body">{item.absent ? absence.ask : absence.corrected}</p>
          <small>{item.shivirName}. {momentText(item.at, locale)}</small>
        </div>
      </li>
    );
  };

  return (
    <div className="notice-center" ref={frame}>
      <button type="button" className="round-button bell-button" ref={button} aria-label={fill(bell.open, { count: unseen.length })} aria-expanded={open} aria-controls="notice-panel" onClick={toggle}>
        <Icon name="bell" />{unseen.length > 0 && !open && <span className="bell-count" aria-hidden="true">{unseen.length}</span>}
      </button>
      {open && (
        <div className="notice-panel" id="notice-panel" role="dialog" aria-labelledby="notices-heading" ref={panel} tabIndex={-1}>
          <header>
            <h2 id="notices-heading">{bell.heading}</h2>
            {data && (data.everyone || data.scopes.length > 0) && <button type="button" onClick={() => { setMessage(null); setPosting(true); }}><Icon name="plus" />{text.post}</button>}
            <button type="button" className="round-button" aria-label={words.close} onClick={() => { onOpen(false); button.current?.focus(); }}><Icon name="close" /></button>
          </header>
          <div className="notice-scroll">
            {message && <p role={message.good ? "status" : "alert"} className={message.good ? "success-message" : undefined}><Unsaved only={learning.unavailable}>{message.text}</Unsaved></p>}
            {!data && !failed && <Loading label={learning.loading} shape="notices" />}
            {!data && failed && <CouldNotLoad trouble={trouble} onRetry={reload}>{learning.failed}</CouldNotLoad>}
            {empty && <Empty>{bell.none}</Empty>}
            {urgent.length > 0 && <ul className="notice-cards">{urgent.map(notice)}</ul>}
            {absences.length > 0 && <ul className="notice-cards">{absences.map(absenceCard)}</ul>}
            {(fromQuizzes.length > 0 || Boolean(data?.fresh.length)) && (
              <ul className="link-list notice-list">
                {fromQuizzes.map(({ id, kind, quiz, at }) => (
                  <li key={id} data-new={isNew(id)}>
                    <button type="button" className="link-row" onClick={() => go("quizzes")}>
                      <span className="feature-icon" data-tone={quizLooks[kind][1]}><Icon name={quizLooks[kind][0]} /></span>
                      <span className="row-text">{titleIn(quiz, locale).title}<small>{fill(bell[kind], { time: momentText(at, locale) })}</small></span><Icon name="arrow" />
                    </button>
                  </li>
                ))}
                {data?.fresh.map(({ id, title, kind }) => (
                  <li key={id} data-new={isNew(id)}>
                    <button type="button" className="link-row" onClick={() => go("library")}>
                      <span className="feature-icon" data-tone="library"><Icon name={kind === "pdf" ? "book" : "video"} /></span>
                      <span className="row-text">{title}<small>{text.newBook}</small></span><Icon name="arrow" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {others.length > 0 && <ul className="notice-cards">{others.map(notice)}</ul>}
          </div>
          <footer><button type="button" className="auth-link" onClick={() => { onOpen(false); onSettings(); }}><Icon name="clock" />{words.settings}</button></footer>
        </div>
      )}
      {posting && data && (
        <PostNotice text={text} locale={locale} board={data} onClose={() => setPosting(false)}
          onPosted={(later) => { setPosting(false); setMessage({ text: later ? text.scheduled : text.sent, good: true }); reload(); }} />
      )}
    </div>
  );
}

function PostNotice({ text, locale, board, onPosted, onClose }: {
  text: NoticeMessages; locale: Locale; board: Board; onPosted: (later: boolean) => void; onClose: () => void;
}) {
  const [kind, setKind] = useState<Kind>("info");
  const [later, setLater] = useState(false);
  const lost = useRef(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const learning = learningMessages[locale];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const fields = new FormData(event.currentTarget);
    const value = (name: string) => String(fields.get(name) ?? "").trim();
    const time = (name: string) => value(name) ? new Date(value(name)).toISOString() : null;
    setWorking(true);
    setProblem(null);
    const title = value("title");
    const body = value("body");
    const { ok, status } = await createOnce(lost, () => send("/notices", {
      shivirId: value("shivirId") || null, kind, title, body, eventAt: kind === "event" ? time("eventAt") : null, publishAt: later ? time("publishAt") : null,
    }), async () => {
      const { data } = await send<Board>("/notices", undefined, "GET");
      return data && data.notices.some((notice) => notice.title === title && notice.body === body);
    });
    setWorking(false);
    if (ok) onPosted(later);
    else setProblem(status === 400 ? text.invalid : learning.unavailable);
  }

  return (
    <Sheet title={text.post} close={accountMessages[locale].close} onClose={onClose}>
      <form className="sheet-form" onSubmit={(event) => void submit(event)}>
        <p>{text.postIntro}</p>
        <fieldset className="choice-chips"><legend>{text.kind}</legend>
          {(["info", "event", "urgent"] as const).map((value) => (
            <label key={value}><input type="radio" name="notice-kind" checked={kind === value} onChange={() => setKind(value)} /><span>{text.kinds[value]}</span></label>
          ))}
        </fieldset>
        <p className="role-hint">{text.hints[kind]}</p>
        <div className="form-field"><label htmlFor="notice-title">{text.title}</label><input id="notice-title" name="title" enterKeyHint="next" autoComplete="off" maxLength={120} placeholder={text.titleHint} required /></div>
        <div className="form-field"><label htmlFor="notice-body">{text.body}</label><textarea id="notice-body" name="body" rows={3} maxLength={1000} /></div>
        <div className="form-field"><label htmlFor="notice-scope">{text.audience}</label>
          <select id="notice-scope" name="shivirId">
            {board.scopes.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            {board.everyone && <option value="">{text.allUsers}</option>}
          </select></div>
        {kind === "event" && <MomentField id="notice-event" label={text.when} locale={locale} name="eventAt" required quick={[0, 1]} />}
        <label className="check-field"><input type="checkbox" checked={later} onChange={(event) => setLater(event.target.checked)} />{text.later}</label>
        {later && <MomentField id="notice-publish" label={text.publishAt} locale={locale} name="publishAt" required quick={[0, 1]} />}
        {problem && <p role="alert"><Unsaved only={learning.unavailable}>{problem}</Unsaved></p>}
        <div className="sheet-actions"><button type="submit" aria-busy={working} disabled={working}><Icon name="send" />{working ? learning.saving : text.send}</button></div>
      </form>
    </Sheet>
  );
}

const dailyKinds = [["navkar", "mala", "home", 360], ["samayik", "samayik", "quizzes", 390], ["chauvihar", "sunset", "shivir", 1050], ["pratikraman", "leaf", "library", 1110], ["swadhyay", "book", "family", 1200]] as const;
type Daily = typeof dailyKinds[number][0];

export const useDailyReminders = (active: boolean) => useResource<{ reminders: { kind: Daily; minute: number }[] }>("/reminders/personal", active);

export function DailyReminders({ locale, saved: { data, failed: notLoaded, trouble, reload } }: { locale: Locale; saved: ReturnType<typeof useDailyReminders> }) {
  const [changed, setChanged] = useState<Partial<Record<Daily, number | null>>>({});
  const [times, setTimes] = useState<Partial<Record<Daily, string>>>({});
  const [failed, setFailed] = useState(false);
  const [push, setPush] = useState<string | null>(null);
  const { daily } = noticeMessages[locale];
  const net = useNet();
  const minuteOf = (kind: Daily) => kind in changed ? changed[kind] ?? null : data?.reminders.find((item) => item.kind === kind)?.minute ?? null;
  const anyOn = dailyKinds.some(([kind]) => minuteOf(kind) !== null);

  async function save(kind: Daily, minute: number | null) {
    const before = minuteOf(kind);
    setChanged((current) => ({ ...current, [kind]: minute }));
    setFailed(false);
    const { ok } = await send("/reminders/personal", { kind, minute, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
    if (ok) return reload();
    setChanged((current) => ({ ...current, [kind]: before }));
    setFailed(true);
  }

  return (
    <>
      <QuizReminders copy={learningMessages[locale].quiz} locale={locale} row={accountMessages[locale].reminders} onStatus={setPush} />
      {anyOn && push !== "on" && (push || net === "online") && <p className="inline-notice" role="status">{push === "off" ? daily.needsPush : push === "blocked" ? learningMessages[locale].quiz.remindBlocked : daily.unsupported}</p>}
      <ul className="link-list" aria-label={daily.heading}>
        {dailyKinds.map(([kind, icon, tone, usual]) => {
          const minute = minuteOf(kind);
          const on = minute !== null;
          const name = daily.names[kind];
          const value = times[kind] ?? timeAt(minute ?? usual);
          return (
            <li key={kind} className="daily-row">
              <span className="feature-icon" data-tone={tone}><Icon name={icon} /></span>
              <span className="row-text">{name}<small>{daily.hints[kind]}</small></span>
              <TimeField id={`daily-${kind}`} label={fill(daily.at, { name })} locale={locale} required value={value} onChange={(time) => {
                setTimes({ ...times, [kind]: time });
                if (on && minuteOfDay(time) !== minute) void save(kind, minuteOfDay(time));
              }} />
              <button type="button" role="switch" className="switch-button" aria-checked={on} aria-label={name} disabled={!data} onClick={() => void save(kind, on ? null : minuteOfDay(value))}>
                {data || notLoaded ? <span className="switch" aria-hidden="true" /> : <Bone w={3.25} h={1.9} round />}</button>
            </li>
          );
        })}
      </ul>
      {notLoaded && !data && <CouldNotLoad trouble={trouble} onRetry={reload} small />}
      {failed && <p role="alert"><Unsaved>{learningMessages[locale].unavailable}</Unsaved></p>}
    </>
  );
}
