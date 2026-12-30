// Where the phone's keyboard is, for every screen with a text box. The styles are in keyboard.css.
//
// Android makes the page shorter (see interactiveWidget in site-document.tsx). An iPhone lays the keyboard over the page and
// only reports a smaller visible part. Both end in the same values on the root element:
//   data-typing       a text box is in use, "tight" when very little of the screen is left, as on a phone held sideways
//   --visible-height  how much of the screen is free
//   --visible-top     how far the visible part has moved down the page
//   --keyboard        how much of the page's lower end is covered
//   --full-height     the height without the keyboard

type Span = { top: number; bottom: number };
type Screen = { layout: number; visible: number; top: number; full: number };
type Field = { tagName: string; type?: string; readOnly?: boolean; disabled?: boolean };

// An address bar that comes and goes is smaller than this, and a keyboard is taller.
const leastKeyboard = 130;
const tightHeight = 320;
const noKeyboard = new Set(["button", "checkbox", "color", "date", "datetime-local", "file", "hidden", "image", "month", "radio", "range", "reset", "submit", "time", "week"]);

export function spaceLeft({ layout, visible, top, full }: Screen) {
  const height = Math.round(visible);
  const from = Math.max(0, Math.round(top));
  return { open: Math.max(full, layout) - visible >= leastKeyboard, height, top: from, covered: Math.max(0, Math.round(layout) - from - height), tight: height < tightHeight };
}

export function opensKeyboard({ tagName, type = "text", readOnly, disabled }: Field) {
  return !readOnly && !disabled && (tagName === "TEXTAREA" || (tagName === "INPUT" && !noKeyboard.has(type)));
}

// How far to scroll so that the box is in the free part, together with what belongs to it: the rest of the form, or else its button.
export function scrollNeeded(field: Span, ends: number[], free: Span) {
  const end = Math.max(field.bottom, ends.find((bottom) => bottom > field.top && bottom - field.top <= free.bottom - free.top) ?? 0);
  if (field.top < free.top) return field.top - free.top;
  return end > free.bottom ? Math.min(end - free.bottom, field.top - free.top) : 0;
}

const isField = (target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement =>
  (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) && opensKeyboard(target);
const shown = (element: Element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible";
const stays = (element: Element) => shown(element) && ["sticky", "absolute"].includes(getComputedStyle(element).position);

function scrollerOf(field: HTMLElement) {
  for (let box = field.parentElement; box && box !== document.body; box = box.parentElement) {
    if (box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY)) return box;
    if (box instanceof HTMLDialogElement) return null;
  }
  return field.closest("dialog") ? null : document.scrollingElement;
}

function reveal(field: HTMLElement, free: Span) {
  const box = scrollerOf(field);
  if (!box) return;
  const scope = field.closest("dialog") ?? document;
  const room = { ...free };
  if (box !== document.scrollingElement) {
    const { top, bottom } = box.getBoundingClientRect();
    room.top = Math.max(room.top, top);
    room.bottom = Math.min(room.bottom, bottom);
  }
  for (const bar of scope.querySelectorAll(".sheet-header, .app-bar, .sheet-actions, .builder-actions")) {
    if (bar.contains(field) || !stays(bar)) continue;
    if (bar.matches(".sheet-actions, .builder-actions")) room.bottom -= bar.clientHeight;
    else room.top += bar.clientHeight;
  }
  const form = field.closest("form");
  const button = form?.querySelector("[type='submit']");
  const inBar = Boolean(button?.closest(".sheet-actions, .builder-actions"));
  const ends = [form, button].filter((part) => part && shown(part) && !inBar).map((part) => (part as Element).getBoundingClientRect().bottom + 12);
  const label = field.closest(".form-field") ?? field;
  const top = Math.min(label.getBoundingClientRect().top, field.getBoundingClientRect().top) - 8;
  // What a search finds is listed under its box, so the box goes to the top.
  const by = field.matches("[type='search']") ? top - room.top : scrollNeeded({ top, bottom: field.getBoundingClientRect().bottom + 12 }, ends, room);
  if (Math.abs(by) < 4) return;
  const still = document.documentElement.dataset.motion === "calm" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  box.scrollBy({ top: by, behavior: still ? "instant" : "smooth" });
}

export function followKeyboard() {
  const root = document.documentElement;
  const view = window.visualViewport;
  const touch = window.matchMedia("(pointer: coarse)");
  const names = ["--visible-height", "--visible-top", "--keyboard", "--full-height"];
  let field: HTMLInputElement | HTMLTextAreaElement | null = null;
  let full = window.innerHeight;
  let wide = window.innerWidth;
  // The keyboard needs a moment to appear. The menu leaves at once, and comes back if there was no keyboard after all.
  let expected = false;
  let waiting = 0;
  let settling = 0;
  let leaving = 0;

  function read() {
    const layout = window.innerHeight;
    const zoom = view?.scale ?? 1;
    // A page enlarged with two fingers also shows less, but that is not a keyboard.
    return spaceLeft({ layout, visible: view ? view.height * zoom : layout, top: view && zoom < 1.01 ? view.offsetTop : 0, full: touch.matches ? full : layout });
  }
  function write() {
    const space = read();
    if (field && (space.open || expected)) root.dataset.typing = space.open && space.tight ? "tight" : "";
    else delete root.dataset.typing;
    if (field && (space.open || space.covered > 0)) {
      const values = [space.height, space.top, space.covered, Math.max(full, window.innerHeight)];
      names.forEach((name, index) => root.style.setProperty(name, `${values[index]}px`));
    } else names.forEach((name) => root.style.removeProperty(name));
    return space;
  }
  function settle(after = 120) {
    window.clearTimeout(settling);
    settling = window.setTimeout(() => {
      if (!field) {
        full = window.innerHeight;
        return;
      }
      const space = write();
      if (space.open && field.isConnected) reveal(field, { top: space.top, bottom: space.top + space.height });
    }, field ? after : 500);
  }
  function resize() {
    if (window.innerWidth !== wide) {
      // Turned while typing: the new height without the keyboard is close to the old width.
      full = field ? Math.max(window.innerHeight, wide) : window.innerHeight;
      wide = window.innerWidth;
    } else full = Math.max(full, window.innerHeight);
    write();
    settle();
  }
  function focus({ target }: FocusEvent) {
    window.clearTimeout(leaving);
    if (!isField(target)) return leave();
    field = target;
    expected = touch.matches;
    window.clearTimeout(waiting);
    waiting = window.setTimeout(() => {
      expected = false;
      write();
    }, 900);
    write();
    settle();
  }
  // Moving from one box to the next is not the end of typing.
  function leave() {
    window.clearTimeout(leaving);
    leaving = window.setTimeout(() => {
      if (isField(document.activeElement)) return;
      field = null;
      write();
      settle();
    }, 100);
  }
  function tap({ target }: MouseEvent) {
    if (root.dataset.typing === undefined || !(target instanceof Element)) return;
    if (!target.closest("input, textarea, select, button, a, label, summary, [role='button'], [data-keeps-keyboard]")) field?.blur();
  }
  function enter(event: KeyboardEvent) {
    const { target } = event;
    if (event.key !== "Enter" || event.defaultPrevented || event.isComposing || !touch.matches || !(target instanceof HTMLInputElement) || !isField(target)) return;
    if (target.enterKeyHint === "next") {
      event.preventDefault();
      const all = [...(target.form ?? target.closest("dialog, section, main") ?? document).querySelectorAll<HTMLElement>("input:not([type='radio'], [type='checkbox'], [aria-hidden='true']), select, textarea, .picker-button")].filter(shown);
      const next = all[all.indexOf(target) + 1];
      // A date or a list is chosen, not typed, so the keyboard makes room for it.
      if (next && isField(next)) next.focus();
      else target.blur();
    // The results are what the person wants to see now. The box keeps its words.
    } else if ((target.type === "search" && !target.closest("[data-keeps-keyboard]")) || (target.enterKeyHint === "done" && !target.form)) window.setTimeout(() => target.blur(), 0);
  }

  document.addEventListener("focusin", focus);
  document.addEventListener("focusout", leave);
  document.addEventListener("click", tap);
  document.addEventListener("keydown", enter);
  window.addEventListener("resize", resize);
  view?.addEventListener("resize", resize);
  view?.addEventListener("scroll", write);
  return () => {
    for (const timer of [waiting, settling, leaving]) window.clearTimeout(timer);
    document.removeEventListener("focusin", focus);
    document.removeEventListener("focusout", leave);
    document.removeEventListener("click", tap);
    document.removeEventListener("keydown", enter);
    window.removeEventListener("resize", resize);
    view?.removeEventListener("resize", resize);
    view?.removeEventListener("scroll", write);
    delete root.dataset.typing;
    names.forEach((name) => root.style.removeProperty(name));
  };
}
