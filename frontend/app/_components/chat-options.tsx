"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { ChatMessages } from "../_i18n/chat-messages";
import type { AnswerLength } from "./chat-keep";
import { Icon, type IconName } from "./icon";
import { fill, send } from "./resource";
import { Sheet } from "./sheet";
import { SadhuJi } from "./sadhu";
import { teachers, type Teacher } from "./teacher";
import { Unsaved } from "./trouble";

function Item({ icon, children, ...button }: { icon: IconName; children: ReactNode } & React.ComponentProps<"button">) {
  return <button type="button" className="chat-item" {...button}><Icon name={icon} /><span>{children}</span></button>;
}

// One button with a small box under it. The browser's own popover closes it with Escape, a tap outside, or the phone's back gesture.
export function ChatOptions({ copy, teacher, answering, onTeacher, length, onLength, onMemory, privacy, canDelete, onDelete }: {
  copy: ChatMessages;
  // While an answer is on its way, its teacher stays.
  teacher: Teacher; answering: boolean; onTeacher: (teacher: Teacher) => void;
  // Null when nothing here can change how long an answer is.
  length: AnswerLength | null; onLength: (length: AnswerLength) => void; onMemory: (() => void) | null; privacy: string; canDelete: boolean; onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  const id = useId();

  useLayoutEffect(() => {
    const element = box.current;
    if (!open || !element) return;
    // Under the button, inside the part of the screen the keyboard leaves free.
    const place = () => {
      const { bottom, right } = button.current!.getBoundingClientRect();
      const view = window.visualViewport;
      element.style.top = `${bottom + 8}px`;
      element.style.right = `${Math.max(10, document.documentElement.clientWidth - right)}px`;
      element.style.maxHeight = `${Math.max(90, (view ? view.offsetTop + view.height : window.innerHeight) - bottom - 20)}px`;
    };
    place();
    if (element.showPopover && !element.matches(":popover-open")) element.showPopover();
    element.focus({ preventScroll: true });
    window.addEventListener("resize", place);
    window.visualViewport?.addEventListener("resize", place);
    return () => {
      window.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("resize", place);
    };
  }, [open]);

  // Older browsers have no popover, so a tap outside is noticed here.
  useEffect(() => {
    if (!open || "showPopover" in HTMLElement.prototype) return;
    const outside = (event: PointerEvent) => { if (!(event.target as Element).closest(".chat-options")) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function close() {
    box.current?.hidePopover?.();
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  }
  function choose(action: () => void) { close(); action(); }

  return (
    <div className="chat-options" data-open={open || undefined} onKeyDown={(event) => { if (open && event.key === "Escape") { event.preventDefault(); close(); } }}>
      <button ref={button} type="button" className="round-button" aria-label={copy.options} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
        onPointerDown={() => { wasOpen.current = open; }} onClick={() => {
          // The tap that closed the box must not open it again.
          if (wasOpen.current || open) close();
          else {
            button.current?.focus({ preventScroll: true });
            setOpen(true);
          }
          wasOpen.current = false;
        }}><Icon name="more" /></button>
      {open && (
        <div ref={box} id={id} className="chat-box" popover="auto" role="dialog" aria-label={copy.options} tabIndex={-1} onToggle={(event) => { if (event.newState === "closed") setOpen(false); }}>
          <div className="chat-item chat-length"><Icon name="chat" /><span id={`${id}-teacher`}>{copy.teacher}</span>
            <div className="segmented chat-teachers" role="group" aria-labelledby={`${id}-teacher`}>
              {teachers.map((who) => <button key={who} type="button" aria-pressed={teacher === who} disabled={answering} onClick={() => onTeacher(who)}><i aria-hidden="true"><SadhuJi who={who} close /></i>{copy.teachers[who]}</button>)}
            </div>
          </div>
          {length && (
            <div className="chat-item chat-length"><Icon name="list" /><span id={`${id}-length`}>{copy.length}</span>
              <div className="segmented" role="group" aria-labelledby={`${id}-length`}>
                {(["short", "detailed"] as const).map((name) => <button key={name} type="button" aria-pressed={length === name} onClick={() => onLength(name)}>{copy[name]}</button>)}
              </div>
            </div>
          )}
          {onMemory && <Item icon="bookmark" onClick={() => choose(onMemory)}>{copy.memory}</Item>}
          <a className="chat-item" href={privacy} target="_blank" rel="noopener" onClick={close}><Icon name="shield" /><span>{copy.privacy}</span></a>
          <hr />
          <Item icon="trash" data-danger disabled={!canDelete} onClick={() => choose(onDelete)}>{copy.remove}{!canDelete && <small>{copy.empty}</small>}</Item>
        </div>
      )}
    </div>
  );
}

// Asks once. The chat goes at once, even without internet. What the server remembers goes only when the person ticks it.
export function DeleteChat({ copy, close, remembers, onDelete, onForgotten, onClose }: {
  copy: ChatMessages["confirm"]; close: string; remembers: boolean; onDelete: () => void; onForgotten: () => void; onClose: () => void;
}) {
  const [also, setAlso] = useState(false);
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);

  async function remove() {
    if (working) return;
    onDelete();
    if (!also) return onClose();
    setWorking(true);
    setFailed(false);
    const { ok } = await send("/companion/memory/forget");
    setWorking(false);
    if (!ok) return setFailed(true);
    onForgotten();
    onClose();
  }

  return (
    <Sheet title={copy.title} close={close} onClose={onClose}>
      <div className="chat-delete">
        {failed ? <p className="inline-notice" role="alert"><Unsaved whole>{copy.failed}</Unsaved></p> : (
          <>
            <p><strong>{copy.text}</strong> {copy.where}</p>
            {remembers && <label className="chat-also"><input type="checkbox" checked={also} disabled={working} onChange={(event) => setAlso(event.target.checked)} /><span>{copy.also}<small>{copy.stays}</small></span></label>}
          </>
        )}
      </div>
      <div className="sheet-actions">
        <button type="button" className="secondary" onClick={onClose}>{failed ? close : copy.no}</button>
        <button type="button" data-danger disabled={working} onClick={() => void remove()}><Icon name="trash" />{failed ? copy.again : copy.yes}</button>
      </div>
    </Sheet>
  );
}

// Shown once, in place of an information page. It is drawn beside the chat, not in it, so it is never sent to the AI or counted.
// Read aloud without the greeting, because the lines that never change are recorded and a name is not.
export function FirstMessage({ copy, who, name, canSpeak, ai, speaking, note, speaker }: {
  copy: ChatMessages["first"]; who: Teacher; name: string; canSpeak: boolean; ai: boolean | null; speaking: boolean; note: string; speaker: (text: string) => ReactNode;
}) {
  const how = canSpeak ? copy.speak : copy.type;
  const honest = [copy.honest, ai !== null && (ai ? copy.ai : copy.notes)].filter(Boolean).join(" ");
  return (
    <div className="turn turn-reply first-message">
      <span className="turn-face" aria-hidden="true"><SadhuJi who={who} close mood={speaking ? "speak" : "calm"} /></span>
      <div className="bubble bubble-reply">
        <p>{fill(copy.hello, { name })} {how}</p>
        <p>{honest}</p>
        <footer><span className="reply-note" role="status">{note}</span>{speaker(`${how} ${honest}`)}</footer>
      </div>
    </div>
  );
}
