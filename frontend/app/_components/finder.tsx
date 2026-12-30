"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { accountMessages } from "../_i18n/account-messages";
import { experienceMessages } from "../_i18n/experience-messages";
import { helpMessages, helpTopics } from "../_i18n/help-messages";
import { interfaceMessages } from "../_i18n/interface-messages";
import { attendanceMessages } from "../_i18n/attendance-messages";
import { learningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { shellMessages } from "../_i18n/shell-messages";
import { tapMessages } from "../_i18n/tap-messages";
import { viewerMessages } from "../_i18n/viewer-messages";
import { BookCover } from "./book-cover";
import type { HomeCard } from "./device-boot";
import { toHinglish } from "./hinglish";
import { Icon, type IconName } from "./icon";
import { OpenedItem, type Item, type Shelf } from "./library";
import { useKept } from "./offline-books";
import { titleIn } from "./quiz-language";
import type { Quiz } from "./quiz-list";
import { Loading } from "./placeholders";
import { fill, useResource } from "./resource";
import { Sheet } from "./sheet";
import type { StaffTool } from "./staff-registration";
import { wordsOf } from "./teacher";
import { useTeacher } from "./use-teacher";
import type { ProfileGroup, WorkspaceView } from "./workspace-access";
import { viewTone } from "./workspace-access";
import { viewIcons } from "./workspace-navigation";

const locales: Locale[] = ["hi", "en", "hinglish"];
const cards = { gatha: ["quote", "staff"], sadhana: ["sadhana", "shivir"], sun: ["theme", "home"], jaap: ["mala", "shivir"], samayik: ["samayik", "guide"], vows: ["vow", "library"] } as const satisfies Partial<Record<HomeCard, readonly [IconName, string]>>;
// Each opens its own row on Profile. The photo opens its own sheet.
const settings = {
  language: ["globe", "library", "text"], look: ["palette", "home", "look"], text: ["letters", "quizzes", "text"], voice: ["sound", "shivir", "sound"], music: ["music", "family", "sound"], reminders: ["bell", "staff", "reminders"], photo: ["camera", "guide", null],
  sounds: ["sound", "library", "sound"], calm: ["leaf", "shivir", "look"], background: ["palette", "guide", "look"], reading: ["quiz", "quizzes", "reading"], home: ["home", "home", "home"], storage: ["download", "library", null], permissions: ["lock", "staff", "permissions"],
  details: ["person", "home", "details"], devices: ["devices", "quizzes", "details"], milestones: ["trophy", "family", "milestones"],
} as const satisfies Record<string, readonly [IconName, string, ProfileGroup | null]>;
export type HomePlace = keyof typeof cards;
const most = 6;

type Group = "pages" | "today" | "tools" | "settings" | "quizzes" | "library";
type Entry = { group: Group; id: string; label: string; hint?: string; icon: IconName; tone: string; words: string; book?: Item; go: () => void };

// One place to find anything. A word in any of the three languages finds the page, whichever language is shown.
export function Finder({ locale, accountId, views, organizer, lockedTool, hidden, quizzes, onView, onPlace, onSettings, onPhoto, onAsk }: {
  locale: Locale; accountId: string; views: WorkspaceView[]; organizer: boolean; lockedTool: StaffTool | null; hidden: HomeCard[]; quizzes: Quiz[] | null;
  onView: (view: WorkspaceView, tool?: StaffTool) => void; onPlace: (place: HomePlace) => void; onSettings: (group: ProfileGroup) => void; onPhoto: () => void; onAsk: (text: string) => void;
}) {
  const teacher = useTeacher();
  const text = wordsOf(shellMessages[locale], teacher);
  const pages = wordsOf(experienceMessages[locale], teacher);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [reading, setReading] = useState<Item | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const { data, failed } = useResource<Shelf>("/library", open, accountId);
  const { books } = useKept();

  useEffect(() => {
    const shortcut = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k" || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      setSearch("");
      setOpen(true);
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => { if (open) field.current?.focus(); }, [open]);

  const every = (read: (language: Locale) => string) => locales.map(read).join(" ");
  const toolNames: Record<StaffTool, (language: Locale) => string> = {
    attendance: (language) => attendanceMessages[language].heading, tap: (language) => tapMessages(language).heading, registration: (language) => interfaceMessages[language].childrenTool,
  };
  const toolLooks: Record<StaffTool, [IconName, string]> = { attendance: ["attendance", "shivir"], tap: ["tap", "home"], registration: ["register", "staff"] };
  const entries: Entry[] = [
    ...views.map((view) => ({
      group: "pages" as const, id: view, label: pages.nav[view], hint: pages.intro[view], icon: viewIcons[view], tone: viewTone(view),
      // The texts hold both names here, so the chat is found by either.
      words: every((language) => `${experienceMessages[language].nav[view]} ${experienceMessages[language].views[view]} ${experienceMessages[language].intro[view]}`), go: () => onView(view),
    })),
    ...(Object.keys(cards) as HomePlace[]).filter((card) => !hidden.includes(card)).map((card) => ({
      group: "today" as const, id: card, label: text.today[card], icon: cards[card][0], tone: cards[card][1], words: every((language) => shellMessages[language].today[card]), go: () => onPlace(card),
    })),
    ...(organizer ? Object.keys(toolLooks) as StaffTool[] : []).filter((tool) => !lockedTool || tool === lockedTool).map((tool) => ({
      group: "tools" as const, id: tool, label: toolNames[tool](locale), icon: toolLooks[tool][0], tone: toolLooks[tool][1], words: every(toolNames[tool]), go: () => onView("shivir", tool),
    })),
    ...(Object.keys(settings) as (keyof typeof settings)[]).map((key) => {
      const [icon, tone, group] = settings[key];
      return { group: "settings" as const, id: key, label: text.settings[key], icon, tone, words: every((language) => shellMessages[language].settings[key]), go: () => { if (group) onSettings(group); else if (key === "storage") window.location.hash = "#library/downloads"; else onPhoto(); } };
    }),
    ...(quizzes ?? []).map((quiz) => ({
      group: "quizzes" as const, id: quiz.id, label: titleIn(quiz, locale).title, icon: "quiz" as const, tone: "quizzes",
      words: `${quiz.title} ${Object.values(quiz.translations).map((translation) => translation?.title).join(" ")}`, go: () => onView("quizzes"),
    })),
    ...(data?.documents ?? (failed ? Object.values(books).map(({ item }) => item) : [])).filter(({ published }) => published).map((item) => ({
      group: "library" as const, id: item.id, label: item.title, hint: item.shivirName, icon: item.kind === "pdf" ? "book" as const : "video" as const, tone: "library", book: item,
      words: `${item.title} ${toHinglish(item.title)} ${item.description}`, go: () => setReading(item),
    })),
  ];
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (value: string) => words.every((word) => value.toLowerCase().includes(word));
  const found = words.length ? entries.filter((entry) => matches(entry.words)) : entries.filter(({ group }) => group === "pages" || group === "today");
  const groups = [...new Set(found.map(({ group }) => group))];
  const answers = words.length ? helpTopics.flatMap((topic) => helpMessages[locale].items[topic]).filter(({ q, a }) => matches(`${q} ${a}`)).slice(0, most) : [];
  const count = found.length + answers.length;

  function choose(go: () => void) {
    setOpen(false);
    go();
  }
  // The arrow keys walk through the results, and Up from the first one returns to the search box.
  function move(event: KeyboardEvent) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const items = [...list.current?.querySelectorAll<HTMLElement>("button, summary") ?? []];
    const next = items.indexOf(document.activeElement as HTMLElement) + (event.key === "ArrowDown" ? 1 : -1);
    event.preventDefault();
    if (next < 0) field.current?.focus();
    else items[next]?.focus();
  }

  return (
    <>
      <button type="button" className="finder-open" aria-label={text.search} aria-keyshortcuts="Control+K" onClick={() => { setSearch(""); setOpen(true); }}>
        <Icon name="search" /><span aria-hidden="true">{text.placeholder}</span><kbd aria-hidden="true">Ctrl K</kbd>
      </button>
      {open && (
        <Sheet title={text.search} close={accountMessages[locale].close} onClose={() => setOpen(false)}>
          <div className="finder-panel" onKeyDown={move}>
            <form className="search-field" role="search" onSubmit={(event) => { event.preventDefault(); if (words.length) list.current?.querySelector<HTMLElement>("button, summary")?.click(); }}>
              <Icon name="search" />
              <input ref={field} type="search" enterKeyHint="search" aria-label={text.placeholder} placeholder={text.placeholder} value={search} onChange={(event) => setSearch(event.target.value)} />
            </form>
            <p className="sr-only" role="status">{words.length ? fill(text.results, { count }) : ""}</p>
            <div className="finder-results" ref={list}>
              {groups.map((group) => (
                <section key={group} aria-labelledby={`finder-${group}`}>
                  <h3 id={`finder-${group}`}>{text.groups[group]}</h3>
                  <ul className="finder-list">
                    {found.filter((entry) => entry.group === group).slice(0, group === "pages" ? undefined : most).map(({ id, label, hint, icon, tone, book, go }) => (
                      <li key={id}><button type="button" className="link-row" onClick={() => choose(go)}>
                        {book ? <BookCover item={book} small /> : <span className="feature-icon" data-tone={tone}><Icon name={icon} /></span>}<span className="row-text">{label}{words.length > 0 && hint && <small>{hint}</small>}</span></button></li>
                    ))}
                  </ul>
                </section>
              ))}
              {words.length > 0 && !data && !failed && <Loading label={learningMessages[locale].loading} rows={2} />}
              {answers.length > 0 && (
                <section aria-labelledby="finder-help"><h3 id="finder-help">{text.groups.help}</h3>
                  <div className="faq">{answers.map(({ q, a }) => <details key={q}><summary><span className="feature-icon" data-tone="library"><Icon name="help" /></span><span>{q}</span></summary><p>{a}</p></details>)}</div></section>
              )}
              {words.length > 0 && count === 0 && (data || failed) && <p>{text.none}</p>}
              {words.length > 0 && <button type="button" className="finder-ask" data-tone="guide" onClick={() => choose(() => onAsk(search.trim()))}><Icon name="chat" />{fill(text.ask, { text: search.trim() })}</button>}
            </div>
          </div>
        </Sheet>
      )}
      {reading && <OpenedItem item={reading} locale={locale} text={learningMessages[locale].library} viewer={viewerMessages[locale]} accountId={accountId} close={learningMessages[locale].back} onClose={() => setReading(null)} />}
    </>
  );
}