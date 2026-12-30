"use client";

import { useEffect, useState, type ReactNode } from "react";
import { dashboardMessages, type DashboardMessages } from "../_i18n/dashboard-messages";
import type { Locale } from "../_i18n/messages";
import { Columns, Rows, Split } from "./charts";
import { bestAndLeast, counted, percent, runningNow, showNumber, todayState, type AbsentChild, type DashboardData, type NamedChild, type Period } from "./dashboard-numbers";
import { clockText, dayRange, shortDay, timeText } from "./dates";
import { rememberGroup } from "./group-choice";
import { Icon, type IconName } from "./icon";
import { Empty, Loading } from "./placeholders";
import { dayState } from "./programme";
import { fill, useResource } from "./resource";
import type { StaffTool } from "./staff-registration";
import { CouldNotLoad } from "./trouble";
import type { ProgrammeFeed } from "./use-programme";
import type { WorkspaceView } from "./workspace-access";

// What a button on this page opens: a tool of one Shivir, and there perhaps one child.
type ToolRequest = { shivirId: string; child?: string };
type Open = { tool: (tool: StaffTool, request: ToolRequest) => void; view: (view: WorkspaceView) => void };

const refreshMs = 5 * 60_000;
const firstNames = 4;

function Card({ tone, icon, title, headline, text, children }: { tone: string; icon: IconName; title: string; headline: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <section className="dash-card" data-tone={tone}>
      <header><span className="feature-icon"><Icon name={icon} /></span><h3>{title}</h3></header>
      <p className="dash-headline">{headline.replace(/[.।]$/, "")}</p>
      {text && <p className="dash-text">{text}</p>}
      {children}
    </section>
  );
}

const More = ({ label, children }: { label: string; children: ReactNode }) => <details className="dash-more"><summary>{label}</summary><div>{children}</div></details>;

export function Dashboard({ locale, active, accountId, programme, onTool, onView }: {
  locale: Locale; active: boolean; accountId: string; programme: ProgrammeFeed;
  onTool: (tool: StaffTool, request: ToolRequest) => void; onView: (view: WorkspaceView) => void;
}) {
  const text = dashboardMessages[locale];
  const [shivirId, setShivirId] = useState("");
  const [period, setPeriod] = useState<Period | null>(null);
  const query = new URLSearchParams({ ...(shivirId && { shivirId }), ...(period && { period }) }).toString();
  const { data, failed, trouble, reload } = useResource<DashboardData>(`/dashboard${query && `?${query}`}`, active, accountId);
  // While another time or Shivir loads, the page keeps the numbers it has.
  const [kept, setKept] = useState<DashboardData | null>(null);
  if (data && data !== kept) setKept(data);
  const shown = data ?? kept;

  // Attendance is taken by others, so an open page looks again now and then, and when the person comes back to the app.
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (!active) return;
    const look = () => { if (document.visibilityState === "visible") setBeat((value) => value + 1); };
    const timer = window.setInterval(look, refreshMs);
    document.addEventListener("visibilitychange", look);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [active]);
  useEffect(() => {
    if (beat) reload();
    // Only a new beat should reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat]);

  // Also for the admin of a Shivir that is archived now.
  if (!shown && trouble === "missing" || shown && !shown.shivirs.length) return <Empty><strong>{text.none.title}</strong> {text.none.text}</Empty>;
  if (!shown) return failed ? <CouldNotLoad trouble={trouble} onRetry={reload}>{text.failed}</CouldNotLoad> : <Loading label={text.loading} shape="dashboard" />;

  const open: Open = { tool: onTool, view: onView };
  const waiting = !data && !failed;
  return (
    <div className="dashboard" aria-busy={waiting}>
      {shown.shivirs.length > 1 && (
        <select className="dash-shivir" aria-label={text.choose} value={data || failed ? shown.chosen ?? "" : shivirId} onChange={(event) => setShivirId(event.target.value)}>
          <option value="">{text.all}</option>
          {shown.shivirs.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
        </select>
      )}
      {failed && <CouldNotLoad small trouble={trouble} onRetry={reload}>{text.failed}</CouldNotLoad>}
      <div className="dash-grid" data-part="now">
        <TodayCard data={shown} text={text} locale={locale} programme={programme} open={open} onShivir={setShivirId} />
        <CareCard data={shown} text={text} locale={locale} open={open} />
        <TaskCard data={shown} text={text} open={open} />
      </div>
      <div className="dash-period">
        <h2>{text.trends}</h2>
        {shown.now.children > 0 && <div className="segmented" role="group" aria-label={text.period}>
          {(["today", "week", "all"] as const).map((value) => (
            <button type="button" key={value} aria-pressed={(failed ? shown.period : period ?? shown.period) === value} onClick={() => setPeriod(value)}>{text.periods[value]}</button>
          ))}
        </div>}
      </div>
      <Trends data={shown} text={text} locale={locale} />
      <p className="dash-updated">{fill(text.updated, { time: timeText(shown.at, "Asia/Kolkata") })}</p>
    </div>
  );
}

function TodayCard({ data, text, locale, programme, open, onShivir }: { data: DashboardData; text: DashboardMessages; locale: Locale; programme: ProgrammeFeed; open: Open; onShivir: (id: string) => void }) {
  const copy = text.today;
  const { today } = data;
  const now = runningNow(data);
  const single = data.shivirs.find(({ id }) => id === data.chosen);
  const state = todayState(single ? [single.phase] : data.shivirs.map(({ phase }) => phase), now);
  const absent = now.marked - now.present;
  const unmarked = now.children - now.marked;
  const registered = counted(copy.registered, now.children);
  const daysLeft = single?.startsOn ? Math.round((Date.parse(single.startsOn) - Date.parse(today)) / 86_400_000) : 0;

  const [headline, note] = {
    nobody: [copy.nobody, copy.nobodyText],
    before: [single ? counted(copy.before, daysLeft) : copy.states.before, registered],
    after: [copy.after, `${single?.startsOn ? `${dayRange(single.startsOn, single.endsOn ?? single.startsOn, locale)}. ` : ""}${registered}`],
    notTaken: [copy.notTaken, registered],
    here: [fill(copy.here, { present: showNumber(now.present), children: showNumber(now.children) }),
      [absent && counted(copy.absent, absent), unmarked && counted(copy.open, unmarked)].filter(Boolean).join(" ")],
  }[state];

  const groups = single && ["here", "notTaken"].includes(state) ? now.parts.filter(({ children, marked }) => marked < children) : [];
  const items = programme.data?.shivirs.find(({ id }) => id === single?.id)?.items ?? [];
  const clock = programme.clock;
  const running = single && ["during", "open"].includes(single.phase);
  const day = running && clock ? dayState(items.filter(({ date }) => date === clock.date), clock.time) : null;
  const line = day && ([["now", day.now.at(-1)], ["next", day.next[0]]] as const).flatMap(([kind, item]) => item ? [{ kind, item }] : []);

  const canMark = single?.organizer && (state === "notTaken" || (state === "here" && unmarked > 0));
  const canRegister = single?.organizer && state === "nobody";
  const aside = !single || line?.length || groups.length || canMark || canRegister;

  return (
    <section className="dash-card" data-tone="staff" data-wide>
      <div>
        <header><span className="feature-icon"><Icon name="attendance" /></span><h3>{copy.title}</h3></header>
        <p className="dash-headline">{headline}</p>
        {note && <p className="dash-text">{note}</p>}
        {state === "here" && (
          <Split parts={([["present", now.present], ["absent", absent], ["open", unmarked]] as const).map(([key, value]) => ({ key, name: copy.legend[key], value, text: showNumber(value) }))} />
        )}
      </div>
      {aside && (
        <div>
          {line && line.length > 0 && (
            <button type="button" className="link-row dash-programme" onClick={() => open.view("shivir")}>
              <Icon name="clock" />
              <span>{line.map(({ kind, item }) => <span key={kind}><b>{copy[kind]}</b> {item.title} <time dateTime={item.startsAt}>{clockText(item.startsAt)}</time></span>)}</span>
              <Icon name="arrow" />
            </button>
          )}
          {single && groups.length > 0 && (
            <div className="dash-groups">
              <h4>{copy.groups}</h4>
              <ul>
                {groups.map(({ id, name, children, marked }) => {
                  const label = <><bdi>{name ?? copy.alone}</bdi> <small>{showNumber(marked)}/{showNumber(children)}</small></>;
                  return <li key={id ?? "none"}>{single.organizer ? (
                    <button type="button" className="glass-chip" onClick={() => { rememberGroup(single.id, id ?? "none"); open.tool("attendance", { shivirId: single.id }); }}>{label}</button>
                  ) : <span className="glass-chip">{label}</span>}</li>;
                })}
              </ul>
            </div>
          )}
          {canRegister && <button type="button" className="gold dash-action" onClick={() => open.tool("registration", { shivirId: single.id })}><Icon name="register" />{copy.register}</button>}
          {canMark && <button type="button" className="gold dash-action" onClick={() => { rememberGroup(single.id, ""); open.tool("attendance", { shivirId: single.id }); }}><Icon name="attendance" />{copy.mark}</button>}
          {!single && (
            <ul className="dash-shivirs" aria-label={copy.shivirs}>
              {data.shivirs.map(({ id, name, phase }) => {
                const own = now.parts.find((part) => part.id === id);
                return own && (
                  <li key={id}><button type="button" className="link-row" onClick={() => onShivir(id)}>
                    <span><strong>{name}</strong><small>{copy.states[phase]} · {own.marked ? fill(copy.row, { present: showNumber(own.present), children: showNumber(own.children) }) : counted(copy.registered, own.children)}</small></span><Icon name="arrow" />
                  </button></li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function CareCard({ data: { absent, shivirs, chosen }, text, locale, open }: { data: DashboardData; text: DashboardMessages; locale: Locale; open: Open }) {
  if (!absent.count) return null;
  const copy = text.care;
  const place = (id: string) => chosen ? null : shivirs.find((shivir) => shivir.id === id)?.name;
  const row = (child: AbsentChild) => (
    <ChildRow key={child.childId} child={child} open={open}
      note={[fill(copy.since, { days: child.days, date: shortDay(child.since, locale) }), child.group, place(child.shivirId)].filter(Boolean).join(" · ")} />
  );
  const [first, others] = [absent.children.slice(0, firstNames), absent.children.slice(firstNames)];
  const unlisted = absent.count - absent.unnamed - absent.children.length;
  return (
    <Card tone="family" icon="family" title={copy.title} headline={counted(copy.count, absent.count)} text={absent.unnamed === absent.count ? copy.unnamed : copy.text}>
      {first.length > 0 && <ul className="dash-children">{first.map(row)}</ul>}
      {others.length > 0 && <More label={counted(copy.more, others.length)}><ul className="dash-children">{others.map(row)}</ul>{unlisted > 0 && <p className="dash-text">{counted(copy.rest, unlisted)}</p>}</More>}
      {absent.unnamed > 0 && absent.unnamed < absent.count && <p className="dash-text">{counted(copy.rest, absent.unnamed)} {copy.unnamed}</p>}
    </Card>
  );
}

function ChildRow({ child, note, open }: { child: NamedChild; note?: string | null; open: Open }) {
  return (
    <li><button type="button" className="link-row" onClick={() => { rememberGroup(child.shivirId, ""); open.tool("registration", { shivirId: child.shivirId, child: child.name }); }}>
      <span><strong><bdi>{child.name}</bdi></strong>{note && <small>{note}</small>}</span><Icon name="arrow" />
    </button></li>
  );
}

function TaskCard({ data: { tasks, now, shivirs, chosen, parents }, text, open }: { data: DashboardData; text: DashboardMessages; open: Open }) {
  const copy = text.tasks;
  const { noNumber, unnumbered, noGroup, books } = tasks;
  const count = [noNumber, noGroup, books].filter(Boolean).length;
  const single = shivirs.find(({ id }) => id === chosen);
  if (!count && (!now.children || single?.phase === "after")) return null;
  if (!count) return <Card tone="guide" icon="check" title={copy.title} headline={copy.clear} text={parents.noNumber ? undefined : copy.clearText} />;
  return (
    <Card tone="guide" icon="list" title={copy.title} headline={counted(copy.count, count)}>
      {noNumber > 0 && (unnumbered.length ? (
        <More label={counted(copy.noNumber, noNumber)}>
          <ul className="dash-children">{unnumbered.map((child) => <ChildRow key={child.childId} child={child} open={open} note={chosen ? null : shivirs.find(({ id }) => id === child.shivirId)?.name} />)}</ul>
          {noNumber > unnumbered.length && <p className="dash-text">{counted(text.care.rest, noNumber - unnumbered.length)}</p>}
        </More>
      ) : <p className="dash-line">{counted(copy.noNumber, noNumber)}</p>)}
      {noGroup > 0 && (single?.organizer
        ? <button type="button" className="link-row" onClick={() => { rememberGroup(single.id, "none"); open.tool("registration", { shivirId: single.id }); }}><span>{counted(copy.noGroup, noGroup)}</span><Icon name="arrow" /></button>
        : <p className="dash-line">{counted(copy.noGroup, noGroup)}</p>)}
      {books > 0 && <button type="button" className="link-row" onClick={() => open.view("library")}><span>{counted(copy.books, books)}</span><Icon name="arrow" /></button>}
    </Card>
  );
}

// A card appears once it has something to say. The others are named in one line, so a new Shivir is not a page full of empty charts.
function Trends({ data, text, locale }: { data: DashboardData; text: DashboardMessages; locale: Locale }) {
  const { attendance, quizzes, tap, registrations, parents, app, now, period, chosen } = data;
  const later: string[] = [];
  const cards: ReactNode[] = [];
  const day = (date: string) => shortDay(date, locale);
  const share = (present: number, marked: number) => `${percent(present, marked)}%`;
  const of = (present: number, marked: number) => fill(text.attendance.value, { present: showNumber(present), marked: showNumber(marked) });
  // Under a narrow column there is room for "27", not for "Sun, 27 Dec".
  const short = (date: string) => String(Number(date.slice(8)));

  if (attendance.marked) {
    const copy = text.attendance;
    const range = bestAndLeast(attendance.days);
    cards.push(
      <Card key="attendance" tone="shivir" icon="attendance" title={copy.title} headline={fill(copy.rate, { percent: percent(attendance.present, attendance.marked) })}
        text={period === "today" ? fill(copy.today, { present: showNumber(attendance.present), marked: showNumber(attendance.marked) })
          : `${fill(copy.average, { n: showNumber(Math.round(attendance.present / attendance.dayCount)) })}${range ? ` ${fill(copy.range, { best: day(range.best), least: day(range.least) })}` : ""}`}>
        {attendance.days.length > 1 && (
          <Columns label={copy.days} most={1} items={attendance.days.map(({ date, present, marked }) => ({
            key: date, value: present / marked, label: share(present, marked), note: attendance.days.length > 7 ? day(date) : short(date), text: `${day(date)}: ${share(present, marked)}, ${of(present, marked)}`,
          }))} />
        )}
        {attendance.dayCount > attendance.days.length && <p className="dash-text">{fill(copy.cut, { n: attendance.days.length })}</p>}
        {attendance.groups.some(({ marked }) => marked) && (
          <More label={copy.groups}>
            <Rows most={1} items={attendance.groups.filter(({ marked }) => marked).map(({ names, present, marked }) => ({
              key: names.join(), name: names.map((name) => name ?? text.today.alone).join(" + "), value: present / marked, text: `${share(present, marked)} · ${of(present, marked)}`,
            }))} />
          </More>
        )}
      </Card>);
  } else later.push(text.attendance.title);

  if (quizzes.people) {
    const copy = text.quizzes;
    const people = counted(copy.people, quizzes.people);
    cards.push(
      <Card key="quizzes" tone="quizzes" icon="quiz" title={copy.title} headline={quizzes.average === null ? people : fill(copy.average, { percent: quizzes.average })}
        text={quizzes.average === null ? copy.few : fill(copy.both, { people, quizzes: counted(copy.quizzes, quizzes.quizzes) })}>
        {quizzes.average !== null && <Rows most={100} items={[{ key: "right", name: copy.right, value: quizzes.average, text: `${quizzes.average}%` }]} />}
        {quizzes.hard.length > 0 && (
          <More label={counted(copy.hard, quizzes.hard.length)}>
            <ol className="dash-questions">
              {quizzes.hard.map((question, index) => {
                const { prompt, answer } = question.texts[locale] ?? question;
                return <li key={index}><strong>{prompt}</strong><span>{fill(copy.answer, { answer })}</span><small>{fill(copy.wrong, { wrong: question.wrong, answers: question.answers })} · {question.quizTexts[locale] ?? question.quiz}</small></li>;
              })}
            </ol>
          </More>
        )}
      </Card>);
  } else later.push(text.quizzes.title);

  if (tap.entries) {
    const rows = tap.types.map(({ code, labels, count }) => ({ key: code, name: labels[locale], value: count, text: showNumber(count) }));
    const most = Math.max(...rows.map(({ value }) => value));
    cards.push(
      <Card key="tap" tone="home" icon="tap" title={text.tap.title} headline={counted(text.tap.count, tap.entries)} text={counted(text.tap.text, tap.children)}>
        <Rows items={rows.slice(0, 4)} most={most} />
        {rows.length > 4 && <More label={text.details}><Rows items={rows.slice(4)} most={most} /></More>}
      </Card>);
  } else later.push(text.tap.title);

  if (now.children) {
    const copy = text.registrations;
    const sizes = now.parts.filter(({ children }) => children).map(({ id, name, children }) => ({ key: id ?? "none", name: name ?? text.today.alone, value: children, text: showNumber(children) }));
    const stepName = (date: string) => registrations.step === "week" ? fill(copy.week, { date: day(date) }) : day(date);
    cards.push(
      <Card key="registrations" tone="library" icon="register" title={copy.title} headline={period === "all" ? counted(copy.total, now.children) : counted(copy.added, registrations.added)}
        text={period === "all" ? undefined : counted(copy.total, now.children)}>
        {registrations.points.length > 1 && (
          <Columns label={registrations.step === "week" ? copy.byWeek : copy.byDay} items={registrations.points.map(({ date, count }, _, { length }) => ({
            key: date, value: count, label: showNumber(count), note: length > 7 ? day(date) : short(date), text: `${stepName(date)}: ${showNumber(count)}`,
          }))} />
        )}
        {sizes.length > 1 && <More label={chosen ? copy.groups : copy.shivirs}><Rows items={sizes} /></More>}
      </Card>,
      <Card key="parents" tone="family" icon="people" title={text.parents.title} headline={fill(text.parents.joined, { joined: showNumber(parents.joined), children: showNumber(now.children) })}
        text={parents.waiting ? counted(text.parents.waiting, parents.waiting) : parents.joined === now.children ? text.parents.everyone : undefined}>
        <Split parts={(["joined", "waiting", "noNumber"] as const).map((key) => ({ key, name: text.parents.legend[key], value: parents[key], text: showNumber(parents[key]) }))} />
      </Card>);
  } else later.push(text.registrations.title, text.parents.title);

  cards.push(
    <Card key="app" tone="guide" icon={app.healthy ? "check" : "info"} title={text.app.title} headline={app.healthy ? text.app.fine : text.app.trouble} text={`${app.healthy ? text.app.fineText : text.app.troubleText} ${text.app.whole}`}>
      {app.usage && (
        <More label={text.app.usage}>
          <Rows items={app.usage.map(({ event, count }) => ({ key: event, name: text.app.events[event as keyof DashboardMessages["app"]["events"]], value: count ?? 0, text: count === null ? text.app.few : showNumber(count) }))} />
        </More>
      )}
    </Card>);

  return (
    <>
      <div className="dash-grid" data-part="trends">{cards}</div>
      {later.length > 0 && <p className="dash-later"><Icon name="clock" /><span><strong>{text.later.title}</strong> {text.later.text} {later.join(", ")}</span></p>}
    </>
  );
}
