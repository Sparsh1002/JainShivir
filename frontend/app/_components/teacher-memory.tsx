"use client";

import { useState, type FormEvent } from "react";
import type { Locale } from "../_i18n/messages";
import { teacherMessages, type TeacherMessages } from "../_i18n/teacher-messages";
import type { CompanionOverview, Memory } from "./companion-store";
import { Icon } from "./icon";
import { LearningLotus } from "./learning-lotus";
import type { Topic } from "./practice";
import { fill, send, useResource } from "./resource";
import { Sheet } from "./sheet";
import { SwitchRow } from "./switch-row";
import { wordsOf } from "./teacher";
import { Unsaved } from "./trouble";
import { useTeacher } from "./use-teacher";

const depths = ["simple", "normal", "deeper"] as const;

// Everything that is remembered, on one page: see it, change it, switch it off, or forget it all with one tap.
export function MemorySheet({ saved, topics, copy, close, onChange, onAsk, onClose }: {
  saved: Memory; topics: Topic[]; copy: TeacherMessages; close: string; onChange: () => void; onAsk?: (topic: string) => void; onClose: () => void;
}) {
  const text = copy.memory;
  const [memory, setMemory] = useState(saved);
  const [name, setName] = useState(saved.callName);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const talked = topics.filter(({ id }) => memory.topics.includes(id));

  async function save(path: string, body: object | undefined, done: string) {
    if (busy) return;
    setBusy(true);
    setNote("");
    const { ok, data } = await send<Memory>(path, body);
    setBusy(false);
    setNote(ok ? done : text.failed);
    if (!ok || !data) return;
    setName(data.callName);
    setMemory(data);
    onChange();
  }
  const change = (next: Partial<Memory>, done = "") => save("/companion/memory", { enabled: memory.enabled, depth: memory.depth, callName: memory.callName, ...next }, done);

  function saveName(event: FormEvent) {
    event.preventDefault();
    void change({ callName: name }, text.saved);
  }

  return (
    <Sheet title={text.title} close={close} onClose={onClose}>
      <div className="teacher-memory">
        <ul className="link-list">
          <SwitchRow icon="bookmark" tone="guide" label={text.keep} hint={text.keepHint} checked={memory.enabled} disabled={busy} onToggle={() => void change({ enabled: !memory.enabled })} />
        </ul>
        {memory.enabled ? (
          <>
            <div className="memory-lotus">
              <LearningLotus topics={topics.map(({ id }) => id)} open={memory.topics} />
              <div><strong>{fill(copy.lotus.count, { count: talked.length, total: topics.length })}</strong><p>{copy.lotus.hint}</p></div>
            </div>
            <h3>{text.topics}</h3>
            {talked.length > 0 ? <ul className="topic-chips">{talked.map(({ id, title }) => <li key={id}>{onAsk ? <button type="button" className="secondary" onClick={() => onAsk(title)}>{title}</button> : <span>{title}</span>}</li>)}</ul>
              : <p className="role-hint">{text.none}</p>}
            <h3 id="memory-depth">{text.depth}</h3>
            <div className="segmented" role="group" aria-labelledby="memory-depth">
              {depths.map((depth) => <button key={depth} type="button" aria-pressed={memory.depth === depth} disabled={busy} onClick={() => void change({ depth })}>{text.depths[depth]}</button>)}
            </div>
            <form className="memory-name" onSubmit={saveName}>
              <label htmlFor="memory-name">{text.name}</label>
              <div><input id="memory-name" value={name} maxLength={40} autoComplete="nickname" enterKeyHint="done" aria-describedby="memory-name-hint" onChange={(event) => setName(event.target.value)} />
                <button type="submit" className="secondary" data-keeps-keyboard disabled={busy || name.trim() === memory.callName}>{text.save}</button></div>
              <p className="role-hint" id="memory-name-hint">{text.nameHint}</p>
            </form>
            <button type="button" className="secondary" disabled={busy} onClick={() => void save("/companion/memory/forget", undefined, text.forgotten)}><Icon name="trash" />{text.forget}</button>
          </>
        ) : <p>{text.off}</p>}
        <p role="status"><Unsaved only={text.failed}>{note}</Unsaved></p>
      </div>
    </Sheet>
  );
}

// The same page, opened from a list in Settings. The row shows only when the server can say what it remembers.
export function MemoryRow({ locale, close, active }: { locale: Locale; close: string; active: boolean }) {
  const { data, reload } = useResource<CompanionOverview>(`/companion?locale=${locale}`, active);
  const [open, setOpen] = useState(false);
  const copy = wordsOf(teacherMessages[locale], useTeacher());
  if (!data?.memory) return null;
  const { enabled, topics } = data.memory;
  return (
    <li>
      <button type="button" className="link-row" onClick={() => setOpen(true)}>
        <span className="feature-icon" data-tone="guide"><Icon name="bookmark" /></span>
        <span className="row-text">{copy.memory.title}<small>{enabled ? fill(copy.lotus.count, { count: topics.length, total: data.topics.length }) : copy.memory.off}</small></span>
        <Icon name="arrow" />
      </button>
      {open && <MemorySheet saved={data.memory} topics={data.topics} copy={copy} close={close} onChange={reload} onClose={() => setOpen(false)} />}
    </li>
  );
}
