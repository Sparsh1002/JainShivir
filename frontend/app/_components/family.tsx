"use client";

import { useState, type ReactNode } from "react";
import type { AuthMessages } from "../_i18n/auth-messages";
import { childMessages } from "../_i18n/child-messages";
import { dailyMessages } from "../_i18n/daily-messages";
import { familyMessages, type FamilyMessages } from "../_i18n/family-messages";
import { guardianPhoneMessages } from "../_i18n/guardian-phone";
import type { Locale } from "../_i18n/messages";
import type { PhoneMessages } from "../_i18n/phone-messages";
import { Avatar } from "./avatar";
import { Rows } from "./charts";
import {
  askOf, chooseChild, daysBefore, milestones, monthNumbers, monthOf, monthsBack, shivirPhase, weekNumbers,
  type ChildDay, type ChildSummary, type Family, type LinkedChild,
} from "./child-days";
import { ChildEditor } from "./child-details";
import { ageText, classText, type ChildDetails } from "./child-draft";
import { ChildFace } from "./child-photo";
import { clockText, fullDay, indiaDay, shortDay, weekLetters, weekdayOf } from "./dates";
import { Icon, type IconName } from "./icon";
import { Kamal } from "./kamal";
import { MonthView } from "./month-view";
import { PhoneLink } from "./phone-link";
import { showPhone } from "./phone-number";
import { Loading } from "./placeholders";
import { dayState } from "./programme";
import { fill, send, useFresh, useResource } from "./resource";
import { CouldNotLoad, Unsaved } from "./trouble";
import type { ProgrammeFeed } from "./use-programme";

// Looks again each minute while the page is open, and keeps what it has while the page is hidden, so a code that is being typed is not lost.
function useLive<T>(path: string, active: boolean, accountId: string) {
  const fresh = useFresh<T>(path, active ? accountId : undefined);
  const [kept, setKept] = useState<T | null>(null);
  if (fresh.data && fresh.data !== kept) setKept(fresh.data);
  return { ...fresh, data: fresh.data ?? kept };
}

type Shown = { text: FamilyMessages; locale: Locale };
type OwnChild = ChildDetails & { id: string; photo: string | null };
const lookIcon = { present: "check", absent: "minus" } as const;

export function FamilyPage({ locale, active, accountId, programme, phone, onChanged, onProgramme }: {
  locale: Locale; active: boolean; accountId: string; programme: ProgrammeFeed;
  phone: { enabled: boolean; copy: PhoneMessages; auth: AuthMessages; localDemo: boolean; demoOtp?: string };
  onChanged: () => void; onProgramme: () => void;
}) {
  const text = familyMessages[locale];
  const { data, failed, trouble, reload } = useLive<Family>("/parent/children", active, accountId);
  const [chosen, setChosen] = useState("");
  const [hidden, setHidden] = useState(false);
  const again = () => { reload(); onChanged(); };

  if (!data) return failed ? <CouldNotLoad trouble={trouble} onRetry={reload}>{text.failed}</CouldNotLoad> : <Loading label={text.loading} shape="family" />;

  const { children } = data;
  const child = chooseChild(children, chosen);
  const verify = phone.enabled && !data.phone;
  const link = (open: boolean) => <PhoneLink copy={phone.copy} auth={phone.auth} locale={locale} localDemo={phone.localDemo} demoOtp={phone.demoOtp} plain={open} onLinked={again} />;
  return (
    <div className="family">
      {hidden && <p className="success-message" role="status">{text.refuse.done}</p>}
      {child ? (
        <>
          {children.length > 1 && <Switcher list={children} chosen={child.childId} text={text} onChoose={(id) => { setChosen(id); setHidden(false); }} />}
          <ChildPage key={child.childId} child={child} text={text} locale={locale} active={active} accountId={accountId} programme={programme} onProgramme={onProgramme}
            onSaved={again} onGone={again} onRefused={() => { setHidden(true); setChosen(""); again(); }} />
          {verify && link(false)}
        </>
      ) : (
        <section className="family-empty">
          <Kamal mood="happy" />
          <h2>{verify ? text.verify.heading : data.phone ? text.noMatch.heading : text.noPhone.heading}</h2>
          {data.phone && <p className="family-number"><small>{text.noMatch.number}</small><strong><bdi>{showPhone(data.phone)}</bdi></strong></p>}
          <p>{verify ? text.verify.text : data.phone ? text.noMatch.text : text.noPhone.text}</p>
          {verify ? link(true) : <button type="button" className="secondary" onClick={again}><Icon name="turn" />{text.noMatch.again}</button>}
        </section>
      )}
    </div>
  );
}

// Up to five children stand side by side. More than that is a list to choose from.
function Switcher({ list, chosen, text, onChoose }: { list: LinkedChild[]; chosen: string; text: FamilyMessages; onChoose: (id: string) => void }) {
  const several = new Set(list.map(({ shivirId }) => shivirId)).size > 1;
  const state = ({ today }: LinkedChild) => text.chips[today ?? "none"];
  if (list.length > 5) return (
    <select className="family-select" aria-label={text.choose} value={chosen} onChange={(event) => onChoose(event.target.value)}>
      {list.map((child) => <option key={child.childId} value={child.childId}>{child.displayName}, {child.shivirName}</option>)}
    </select>
  );
  return (
    <div className="family-switch" role="group" aria-label={text.choose}>
      {list.map((child) => (
        <button type="button" key={child.childId} className="secondary" aria-pressed={child.childId === chosen} onClick={() => onChoose(child.childId)}>
          <Avatar name={child.displayName} />
          <span><strong>{child.displayName}</strong><small>{several ? child.shivirName : state(child)}</small></span>
        </button>
      ))}
    </div>
  );
}

// "tall" is as high as two cards beside it on a wide screen.
function Card({ tone, icon, title, tall, children }: { tone: string; icon: IconName; title: string; tall?: boolean; children: ReactNode }) {
  return (
    <section className="family-card" data-tone={tone} data-tall={tall || undefined}>
      <header><span className="feature-icon"><Icon name={icon} /></span><h3>{title}</h3></header>
      {children}
    </section>
  );
}

function ChildPage({ child, text, locale, active, accountId, programme, onProgramme, onSaved, onGone, onRefused }: Shown & {
  child: LinkedChild; active: boolean; accountId: string; programme: ProgrammeFeed; onProgramme: () => void; onSaved: () => void; onGone: () => void; onRefused: () => void;
}) {
  const path = `/parent/shivirs/${child.shivirId}/children/${child.childId}`;
  const { data, failed, trouble, reload } = useLive<ChildSummary>(`${path}/summary`, active, accountId);
  const own = useResource<{ child: OwnChild }>(`${path}/details`, active, accountId);
  const childPath = `/shivirs/${child.shivirId}/children/${child.childId}`;
  // The number was changed while this page was open. What was shown before goes as well.
  if (failed && trouble === "missing") return (
    <section className="family-empty">
      <Kamal /><h2>{text.gone.heading}</h2><p>{text.gone.text}</p>
      <button type="button" className="secondary" onClick={onGone}>{text.gone.again}</button>
    </section>
  );
  if (!data) return failed ? <CouldNotLoad trouble={trouble} onRetry={reload}>{text.failed}</CouldNotLoad> : <Loading label={text.loading} shape="family" />;

  const phase = shivirPhase(data.shivir, data.today);
  const running = phase.kind === "running";
  const plan = running ? programme.data?.shivirs.find(({ id }) => id === child.shivirId)?.items.filter(({ date }) => date === data.today) ?? [] : [];
  const { contact } = data.shivir;
  return (
    <>
      {failed && <CouldNotLoad small trouble={trouble} onRetry={reload}>{text.failed}</CouldNotLoad>}
      <div className="family-grid">
        <Today data={data} phase={phase} face={<ChildFace name={data.child.displayName} path={childPath} version={own.data?.child.photo} />} text={text} locale={locale} />
        {plan.length > 0 && programme.clock && <Plan items={plan} time={programme.clock.time} text={text} onProgramme={onProgramme} />}
        {running && <Week data={data} text={text} locale={locale} />}
        <Month data={data} path={path} text={text} locale={locale} active={active} accountId={accountId} />
        <SoFar data={data} text={text} locale={locale} />
        {own.data ? (
          <About child={own.data.child} path={path} childPath={childPath} archived={data.shivir.archived} locale={locale} onSaved={() => { own.reload(); reload(); onSaved(); }} />
        ) : own.failed && <CouldNotLoad small trouble={own.trouble} onRetry={own.reload}>{text.failed}</CouldNotLoad>}
        {running && (
          <Card tone="guide" icon="chat" title={text.ask.heading}>
            <p>{plan.length > 0 && programme.clock && dayState(plan, programme.clock.time).over.length > 0
              ? fill(text.ask.about, { title: dayState(plan, programme.clock.time).over.at(-1)!.title }) : askOf(text.ask.questions, data.today)}</p>
          </Card>
        )}
        {contact && (
          <Card tone="library" icon="phone" title={text.contact.heading}>
            <a className="button secondary family-call" href={`tel:${contact.phone}`}><Icon name="phone" /><span>{fill(text.contact.call, { name: contact.name })}<small><bdi>{showPhone(contact.phone)}</bdi></small></span></a>
          </Card>
        )}
      </div>
      <Refuse path={path} name={data.child.displayName} text={text} onRefused={onRefused} />
    </>
  );
}

// What a parent may put right without asking. The number stays with the organizer, because it decides who sees the child.
function About({ child, path, childPath, archived, locale, onSaved }: { child: OwnChild; path: string; childPath: string; archived: boolean; locale: Locale; onSaved: () => void }) {
  const text = childMessages[locale];
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const facts = [
    [guardianPhoneMessages[locale].birth, child.birthDate && fullDay(child.birthDate, locale), child.birthDate && ageText(child.birthDate, indiaDay(), text)],
    [text.schoolClass, child.schoolClass && classText(child.schoolClass, text)], [text.guardian, child.guardianName], [text.place, child.city],
  ];
  return (
    <Card tone="staff" icon="person" title={text.heading}>
      <dl className="family-plan">
        {facts.map(([name, value, more]) => <div key={name}><dt>{name}</dt><dd>{value ? <strong>{value}</strong> : <small>{text.missing}</small>}{more && <small>{more}</small>}</dd></div>)}
      </dl>
      {saved && <p className="success-message" role="status">{text.saved}</p>}
      {!archived && <button type="button" className="secondary" onClick={() => { setSaved(false); setOpen(true); }}><Icon name="pencil" />{text.edit}</button>}
      {open && <ChildEditor parent child={child} childPath={childPath} savePath={`${path}/details`} locale={locale} onSaved={() => { setOpen(false); setSaved(true); onSaved(); }} onClose={() => setOpen(false)} />}
    </Card>
  );
}

function Today({ data, phase, face, text, locale }: Shown & { data: ChildSummary; phase: ReturnType<typeof shivirPhase>; face: ReactNode }) {
  const { child, shivir, today } = data;
  const entry = data.days.find(({ date }) => date === today);
  const look = entry?.attendance ?? null;
  const say = text.today;
  // A saved mark always counts, also on a day before or after the dates of the Shivir.
  const [icon, headline, hint]: [IconName, string, string?] = look === "present" ? ["check", say.present]
    : look === "absent" ? ["minus", say.absent, say.absentHint]
      : phase.kind === "over" ? ["spark", say.over, say.overHint]
        : phase.kind === "before" ? ["calendar", phase.days === 1 ? say.tomorrow : fill(say.before, { days: phase.days })]
          : ["clock", say.open, say.openHint];
  return (
    <section className="family-today" data-tone="family">
      <header>
        {face}
        <div><h2>{child.displayName}</h2><p>{shivir.name}{child.group && <> · {child.group}</>}</p></div>
      </header>
      <p className="family-state"><span><Icon name={icon} /></span><strong>{headline}</strong></p>
      {hint && <p>{hint}</p>}
      {(entry?.tap || (phase.kind === "running" && phase.days !== null && phase.days > 1)) && (
        <ul>
          {entry?.tap && <li><Icon name="leaf" />{fill(say.tap, { name: entry.tap.labels[locale] })}</li>}
          {phase.kind === "running" && phase.day !== null && phase.days !== null && phase.days > 1 && <li><Icon name="calendar" />{fill(say.day, { day: phase.day, days: phase.days })}</li>}
        </ul>
      )}
    </section>
  );
}

function Plan({ items, time, text, onProgramme }: { items: Parameters<typeof dayState>[0]; time: string; text: FamilyMessages; onProgramme: () => void }) {
  const { now, next } = dayState(items, time);
  const copy = text.next;
  return (
    <Card tone="shivir" icon="clock" title={copy.heading}>
      {now.length + next.length > 0 ? (
        <dl className="family-plan">
          {now.map(({ id, title, endsAt }) => <div key={id}><dt>{copy.now}</dt><dd><strong>{title}</strong>{endsAt && <small>{fill(copy.until, { time: clockText(endsAt) })}</small>}</dd></div>)}
          {next.map(({ id, title, startsAt }) => <div key={id}><dt>{copy.next}</dt><dd><strong>{title}</strong><small>{clockText(startsAt)}</small></dd></div>)}
        </dl>
      ) : <p>{copy.done}</p>}
      <button type="button" className="auth-link" onClick={onProgramme}>{copy.all}<Icon name="arrow" /></button>
    </Card>
  );
}

const Mark = ({ entry }: { entry?: ChildDay }) => <>
  {entry?.attendance && <Icon name={lookIcon[entry.attendance]} />}
  {entry?.tap && <span className="tap-mark"><Icon name="leaf" /></span>}
</>;

function Week({ data, text, locale }: Shown & { data: ChildSummary }) {
  const copy = text.week;
  const week = weekNumbers(data.days, data.today);
  const headline = !week.marked ? copy.none : !week.present ? copy.away : week.all ? week.marked === 1 ? copy.one : fill(copy.all, { count: week.marked })
    : fill(copy.some, { present: week.present, marked: week.marked });
  const letters = weekLetters(locale);
  return (
    <Card tone="home" icon="attendance" title={copy.heading}>
      <p className="family-headline">{headline}</p>
      {(week.better || week.tap > 0) && <p>{week.better && copy.better} {week.tap > 0 && (week.tap === 1 ? copy.tapOne : fill(copy.tap, { count: week.tap }))}</p>}
      <ol className="family-week" aria-label={copy.list}>
        {[6, 5, 4, 3, 2, 1, 0].map((back) => {
          const day = daysBefore(data.today, back);
          const entry = data.days.find(({ date }) => date === day);
          return (
            <li key={day} data-look={entry?.attendance ?? undefined} data-today={back === 0 || undefined}>
              <span className="sr-only">{dayText(day, entry, text, locale)}</span>
              <small aria-hidden="true">{letters[weekdayOf(day)]}</small>
              <span aria-hidden="true"><Mark entry={entry} /></span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

const dayText = (day: string, entry: ChildDay | undefined, { month }: FamilyMessages, locale: Locale) =>
  `${shortDay(day, locale)}: ${month[entry?.attendance ?? "open"]}${entry?.tap ? `, ${month.tap}: ${entry.tap.labels[locale]}` : ""}`;

// The calendar holds every saved day, so there is no separate history page.
function Month({ data, path, text, locale, active, accountId }: Shown & { data: ChildSummary; path: string; active: boolean; accountId: string }) {
  const copy = text.month;
  const { today } = data;
  // It opens on the newest month with an entry, so a Shivir that ended long ago does not start with an empty page.
  const [back, setBack] = useState(() => monthsBack(data.month, today));
  const [day, setDay] = useState<string | null>(null);
  const month = monthOf(today, back);
  const known = month >= data.month;
  const earlier = useResource<{ days: ChildDay[] }>(`${path}/history?month=${month}`, active && !known, accountId);
  const days = known ? data.days : earlier.data?.days ?? null;
  const numbers = days && monthNumbers(days, month);
  const entryOf = (date: string) => days?.find((other) => other.date === date);
  const chosen = day ? entryOf(day) : undefined;
  return (
    <Card tone="library" icon="calendar" title={copy.heading} tall>
      <div className="family-month">
        <MonthView today={today} back={back} locale={locale} copy={dailyMessages[locale].sadhana} onBack={(next) => { setBack(next); setDay(null); }}
          look={(value) => ({ "data-look": entryOf(value)?.attendance ?? undefined })}>
          {(value) => {
            const number = Number(value.slice(8));
            if (value > today) return <span>{number}</span>;
            const entry = entryOf(value);
            return <button type="button" aria-pressed={value === day} aria-label={dayText(value, entry, text, locale)} onClick={() => setDay(value === day ? null : value)}>{number}<Mark entry={entry} /></button>;
          }}
        </MonthView>
      </div>
      <div className="family-day" role="status">
        {!days ? earlier.failed ? <CouldNotLoad small trouble={earlier.trouble} onRetry={earlier.reload}>{text.failed}</CouldNotLoad> : <p>{text.loading}</p>
          : day ? <><strong>{fullDay(day, locale)}</strong><p>{copy[chosen?.attendance ?? "open"]}. {chosen?.tap ? `${copy.tap}: ${chosen.tap.labels[locale]}` : copy.noTap}</p></>
            : numbers && numbers.present + numbers.absent + numbers.tap > 0 ? <><strong>{fill(copy.sum, numbers)}</strong><p>{copy.pick}</p></> : <p>{copy.none}</p>}
      </div>
      <ul className="family-key" aria-label={copy.key}>
        <li data-look="present"><span><Icon name="check" /></span>{copy.present}</li><li data-look="absent"><span><Icon name="minus" /></span>{copy.absent}</li><li><span><Icon name="leaf" /></span>{copy.tap}</li>
      </ul>
    </Card>
  );
}

const stepIcon = { first: "sunrise", days: "trophy", row: "flame", tap: "leaf" } as const;

function SoFar({ data, text, locale }: Shown & { data: ChildSummary }) {
  const copy = text.far;
  const { totals, taps } = data;
  const steps = milestones(totals);
  const facts = ([["present", totals.present], ["row", totals.row], ["tap", totals.tapDays]] as const).filter(([, count]) => count > 0);
  return (
    <Card tone="quizzes" icon="spark" title={copy.heading}>
      {facts.length ? <dl className="family-facts">{facts.map(([key, count]) => <div key={key}><dt>{copy[key]}</dt><dd>{count}</dd></div>)}</dl> : <p>{copy.empty}</p>}
      {steps.length > 0 && <ul className="family-steps">{steps.map(({ kind, count }) => <li key={kind}><Icon name={stepIcon[kind]} />{fill(copy.steps[kind], { count })}</li>)}</ul>}
      {taps.length > 0 && (
        <details className="dash-more"><summary>{copy.kinds}</summary><div>
          <Rows items={taps.map(({ code, labels, count }) => ({ key: code, name: labels[locale], value: count, text: fill(copy.times, { count }) }))} />
        </div></details>
      )}
    </Card>
  );
}

function Refuse({ path, name, text, onRefused }: { path: string; name: string; text: FamilyMessages; onRefused: () => void }) {
  const [state, setState] = useState<"working" | "failed" | null>(null);
  async function refuse() {
    if (state === "working" || !window.confirm(fill(text.refuse.confirm, { name }))) return;
    setState("working");
    const { ok, status } = await send(`${path}/not-mine`);
    // Not found means that the child is not shown to this account any more, which is what was wanted.
    if (ok || status === 404) onRefused();
    else setState("failed");
  }
  return (
    <div className="family-refuse">
      <button type="button" className="auth-link" aria-busy={state === "working"} disabled={state === "working"} onClick={() => void refuse()}>{text.refuse.open}</button>
      {state === "failed" && <p role="alert"><Unsaved>{text.failed}</Unsaved></p>}
    </div>
  );
}
