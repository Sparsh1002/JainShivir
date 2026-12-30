"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { accountMessages } from "../_i18n/account-messages";
import { learningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { programmeMessages, type ProgrammeMessages } from "../_i18n/programme-messages";
import { DateField, TimeField } from "./date-field";
import { clockText, dayName, shortDay } from "./dates";
import { Icon } from "./icon";
import { Loading } from "./placeholders";
import { dayAfter, dayState, firstDay, programmeLine, type ProgrammeItem } from "./programme";
import { fill, send, useResource } from "./resource";
import { Sheet } from "./sheet";
import { CouldNotLoad, Unsaved } from "./trouble";
import type { ProgrammeFeed } from "./use-programme";

// In the banner on Home, in place of its second line, so Home stays the same height.
export function ProgrammeLine({ feed, locale, children, onOpen }: { feed: ProgrammeFeed; locale: Locale; children: ReactNode; onOpen: () => void }) {
  const line = feed.data && feed.clock && programmeLine(feed.data.shivirs, feed.clock);
  if (!line) return children;
  const text = programmeMessages[locale];
  const time = clockText(line.item.startsAt);
  // A long title is cut short on a phone, but never the time.
  return (
    <button type="button" className="programme-line" aria-label={`${fill(text.line[line.kind], { title: line.item.title, time })}. ${text.line.open}`} onClick={onOpen}>
      <Icon name="clock" /><span><span>{text[line.kind]}: {line.item.title}</span>{line.kind === "next" && <time dateTime={line.item.startsAt}>{time}</time>}</span>
    </button>
  );
}

type Open = { kind: "item"; item: ProgrammeItem | null } | { kind: "copy" };

export function ProgrammePanel({ feed, locale, accountId }: { feed: ProgrammeFeed; locale: Locale; accountId: string }) {
  const text = programmeMessages[locale];
  const learning = learningMessages[locale];
  const { data, failed, clock } = feed;
  const [selected, setSelected] = useState("");
  const [chosen, setChosen] = useState<{ shivirId: string; day: string } | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const strip = useRef<HTMLDivElement>(null);

  const shivir = data?.shivirs.find(({ id }) => id === selected) ?? data?.shivirs[0];
  const today = clock?.date ?? "";
  const day = shivir && chosen?.shivirId === shivir.id ? chosen.day : firstDay(shivir?.days ?? [], today);
  // Today's items are already here. After midnight "today" has moved on, and the day is loaded like any other.
  const fromFeed = day === data?.today;
  const other = useResource<{ items: ProgrammeItem[] }>(`/shivirs/${shivir?.id}/programme/${day}`, Boolean(shivir) && !fromFeed, accountId);
  const items = fromFeed ? shivir?.items : other.data?.items;
  const days = shivir ? [...new Set([...shivir.days, today, day])].sort() : [];

  useEffect(() => {
    const chip = strip.current?.querySelector<HTMLElement>("[aria-pressed='true']");
    if (chip && strip.current) strip.current.scrollLeft = chip.offsetLeft - (strip.current.clientWidth - chip.offsetWidth) / 2;
  }, [day, days.length]);

  if (!data) return (
    <section className="programme" aria-labelledby="programme-heading">
      <header><h2 id="programme-heading">{text.heading}</h2></header>
      {failed ? <CouldNotLoad trouble={feed.trouble} onRetry={feed.reload}>{learning.failed}</CouldNotLoad>
        : <Loading label={learning.loading} shape="programme" />}
    </section>
  );
  if (!shivir || !clock) return null;

  const state = day === today ? dayState(items ?? [], clock.time) : null;
  const go = (next: string) => { setChosen({ shivirId: shivir.id, day: next }); setDone(null); };
  function finish(message: string, next: string) {
    setOpen(null);
    go(next);
    setDone(message);
    feed.reload();
    other.reload();
  }

  return (
    <section className="programme" aria-labelledby="programme-heading">
      <header>
        <h2 id="programme-heading">{text.heading}</h2>
        {shivir.canEdit && <button type="button" onClick={() => { setDone(null); setOpen({ kind: "item", item: null }); }}><Icon name="plus" />{text.add}</button>}
      </header>
      {data.shivirs.length > 1 && (
        <select aria-label={text.shivir} value={shivir.id} onChange={(event) => { setSelected(event.target.value); setDone(null); }}>
          {data.shivirs.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      )}
      {days.length > 1 && (
        <div className="programme-days" role="group" aria-label={text.choose} ref={strip}>
          {days.map((date) => <button type="button" className="glass-chip" key={date} aria-pressed={date === day} onClick={() => go(date)}>{dayName(date, today, locale)}</button>)}
        </div>
      )}
      {done && <p role="status" className="success-message">{done}</p>}
      {!items ? other.failed
        ? <CouldNotLoad trouble={other.trouble} onRetry={other.reload}>{learning.failed}</CouldNotLoad>
        : <Loading label={learning.loading} shape="programmeDay" />
        : items.length === 0 ? <p className="programme-none">{shivir.days.length ? text.noneToday : shivir.canEdit ? text.noneStaff : text.none}</p> : (
          <ol className="programme-items">
            {items.map((item) => {
              const now = state?.now.includes(item);
              return (
                <li key={item.id} data-now={now || undefined} data-over={state?.over.includes(item) || undefined} aria-current={now ? "time" : undefined}>
                  <p className="programme-time"><time dateTime={item.startsAt}>{clockText(item.startsAt)}</time>{item.endsAt && <small>{fill(text.until, { time: clockText(item.endsAt) })}</small>}</p>
                  <div><strong>{item.title}</strong>{item.note && <p>{item.note}</p>}</div>
                  {(now || state?.next.includes(item)) && <span className="card-badge" data-live={now || undefined}>{now ? text.now : text.next}</span>}
                  {shivir.canEdit && <button type="button" className="round-button" aria-label={`${text.edit}: ${item.title}`} onClick={() => { setDone(null); setOpen({ kind: "item", item }); }}><Icon name="pencil" /></button>}
                </li>
              );
            })}
          </ol>
        )}
      {shivir.canEdit && Boolean(items?.length) && <button type="button" className="secondary programme-copy" onClick={() => { setDone(null); setOpen({ kind: "copy" }); }}><Icon name="copy" />{text.copy}</button>}
      {open?.kind === "item" && <ItemForm item={open.item} shivirId={shivir.id} day={day} locale={locale} onDone={finish} onClose={() => setOpen(null)} />}
      {open?.kind === "copy" && <CopyForm shivirId={shivir.id} day={day} dayName={shortDay(day, locale)} locale={locale} onDone={finish} onClose={() => setOpen(null)} />}
    </section>
  );
}

const problemOf = (status: number, error: string | undefined, text: ProgrammeMessages, unavailable: string) =>
  status === 400 ? text.problems.invalid : text.problems[error as keyof ProgrammeMessages["problems"]] ?? unavailable;

type FormProps = { shivirId: string; day: string; locale: Locale; onDone: (message: string, day: string) => void; onClose: () => void };

function ItemForm({ item, shivirId, day, locale, onDone, onClose }: FormProps & { item: ProgrammeItem | null }) {
  const text = programmeMessages[locale];
  const learning = learningMessages[locale];
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function run(path: string, body: object | undefined, method: string, message: string, next: string) {
    if (working) return;
    setWorking(true);
    setProblem(null);
    const { ok, status, data } = await send<{ error?: string }>(path, body, method);
    setWorking(false);
    if (ok) onDone(message, next);
    else setProblem(problemOf(status, data?.error, text, learning.unavailable));
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const value = (name: string) => String(fields.get(name) ?? "").trim();
    const draft = { date: value("date"), startsAt: value("startsAt"), endsAt: value("endsAt") || null, title: value("title"), note: value("note") };
    if (!draft.title || (draft.endsAt && draft.endsAt <= draft.startsAt)) return setProblem(text.problems.invalid);
    void run(item ? `/programme/${item.id}` : `/shivirs/${shivirId}/programme`, draft, item ? "PATCH" : "POST", text.saved, draft.date);
  }

  return (
    <Sheet title={item ? text.edit : text.add} close={accountMessages[locale].close} onClose={onClose}>
      <form className="sheet-form" onSubmit={submit}>
        <div className="form-field"><label htmlFor="programme-title">{text.title}</label>
          <input id="programme-title" name="title" enterKeyHint="next" autoComplete="off" maxLength={120} placeholder={text.titleHint} required defaultValue={item?.title} /></div>
        <DateField id="programme-date" label={text.date} locale={locale} name="date" required quick={[0, 1]} defaultValue={item?.date ?? day} />
        <div className="programme-times">
          <TimeField id="programme-starts" label={text.starts} locale={locale} name="startsAt" required defaultValue={item?.startsAt} />
          <TimeField id="programme-ends" label={text.ends} locale={locale} name="endsAt" defaultValue={item?.endsAt ?? ""} />
        </div>
        <div className="form-field"><label htmlFor="programme-note">{text.note}</label>
          <input id="programme-note" name="note" enterKeyHint="done" autoComplete="off" maxLength={300} placeholder={text.noteHint} defaultValue={item?.note} /></div>
        <p className="role-hint">{text.zone}</p>
        {problem && <p className="inline-notice" role="alert"><Unsaved only={learning.unavailable}>{problem}</Unsaved></p>}
        <div className="sheet-actions">
          <button type="submit" aria-busy={working} disabled={working}><Icon name="check" />{text.save}</button>
          {item && <button type="button" className="secondary" disabled={working} onClick={() => {
            if (window.confirm(fill(text.removeConfirm, { title: item.title }))) void run(`/programme/${item.id}/remove`, undefined, "POST", text.removed, item.date);
          }}><Icon name="trash" />{text.remove}</button>}
        </div>
      </form>
    </Sheet>
  );
}

function CopyForm({ shivirId, day, dayName, locale, onDone, onClose }: FormProps & { dayName: string }) {
  const text = programmeMessages[locale];
  const learning = learningMessages[locale];
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const to = String(new FormData(event.currentTarget).get("to") ?? "");
    if (working) return;
    if (to === day) return setProblem(text.problems.invalid);
    setWorking(true);
    setProblem(null);
    const { ok, status, data } = await send<{ copied?: number; error?: string }>(`/shivirs/${shivirId}/programme/${day}/copy`, { to });
    setWorking(false);
    if (ok) onDone(data?.copied ? fill(text.copied, { count: data.copied }) : text.copiedNone, to);
    else setProblem(problemOf(status, data?.error, text, learning.unavailable));
  }

  return (
    <Sheet title={text.copy} close={accountMessages[locale].close} onClose={onClose}>
      <form className="sheet-form" onSubmit={(event) => void submit(event)}>
        <p>{fill(text.copyHint, { day: dayName })}</p>
        <DateField id="programme-copy-to" label={text.copyTo} locale={locale} name="to" required defaultValue={dayAfter(day)} />
        {problem && <p className="inline-notice" role="alert"><Unsaved only={learning.unavailable}>{problem}</Unsaved></p>}
        <div className="sheet-actions"><button type="submit" aria-busy={working} disabled={working}><Icon name="copy" />{text.copy}</button></div>
      </form>
    </Sheet>
  );
}
