"use client";

import { useRef, useState } from "react";
import { helpMessages, helpTopics, staffReaders, type HelpTopic } from "../_i18n/help-messages";
import type { Locale } from "../_i18n/messages";
import { toHinglish } from "./hinglish";
import { Icon, type IconName } from "./icon";
import { Empty } from "./placeholders";
import { HelpFigures, OperatorDetails, PolicyArticle, type PolicyName } from "./policy-article";
import { fill, useResource } from "./resource";
import type { ShivirAccess } from "./workspace-access";

const topicLooks: Record<HelpTopic, [IconName, string]> = {
  start: ["person", "home"], profile: ["camera", "guide"], family: ["family", "family"], quizzes: ["quiz", "quizzes"], library: ["book", "library"], ask: ["chat", "guide"],
  sadhana: ["sadhana", "shivir"], permissions: ["bell", "staff"], safety: ["shield", "shivir"], problems: ["rescue", "home"], staff: ["badge", "staff"],
};
const permissionLooks: [IconName, string][] = [["bell", "staff"], ["pin", "home"], ["mic", "guide"], ["camera", "family"]];
const pages = ["faq", "privacy", "terms", "delete-account"] as const;
const locales: Locale[] = ["hi", "en", "hinglish"];

// People spell the same word in many ways ("paani", "pani"), so doubled letters and look-alike sounds count as one.
const plain = (text: string) => text.normalize("NFC").toLowerCase().replace(/\u093c/g, "").replace(/\u0901/g, "\u0902")
  .replace(/ee/g, "i").replace(/oo/g, "u").replace(/([a-z])\1+/g, "$1").replace(/w/g, "v").replace(/[^\p{L}\p{M}\p{N}%]+/gu, " ").trim();

// Every question in all three languages, so any of them can be typed. It is built on the first search only.
let searchable: Map<string, string> | null = null;
function wordsOf(topic: HelpTopic, index: number) {
  searchable ??= new Map(([...helpTopics, "staff"] as HelpTopic[]).flatMap((id) => helpMessages.en.items[id].map((_, position) => {
    const { q, a } = helpMessages.hi.items[id][position];
    const all = locales.map((locale) => `${helpMessages[locale].topics[id]} ${helpMessages[locale].items[id][position].q} ${helpMessages[locale].items[id][position].a}`);
    return [`${id} ${position}`, plain(`${all.join(" ")} ${toHinglish(`${q} ${a}`)}`)] as const;
  })));
  return searchable.get(`${topic} ${index}`) ?? "";
}

// Used as its own section after sign-in, and in a sheet before it.
export function HelpCenter({ locale, staff = false }: { locale: Locale; staff?: boolean }) {
  const text = helpMessages[locale];
  const [page, setPage] = useState<typeof pages[number]>("faq");
  const [topic, setTopic] = useState<HelpTopic | null>(null);
  const [search, setSearch] = useState("");
  const top = useRef<HTMLDivElement>(null);
  const { data } = useResource<{ shivirs: ShivirAccess[] }>("/shivirs", staff);

  const roles = new Set(data?.shivirs.flatMap((shivir) => shivir.roles) ?? []);
  // Staff without a role in any Shivir are super admins, who look after everything.
  const everything = Boolean(data) && !staffReaders.some((readers) => readers.some((role) => roles.has(role)));
  const forMe = (id: HelpTopic, index: number) => id !== "staff" || everything || staffReaders[index].some((role) => roles.has(role));

  const topics = ([...helpTopics, "staff"] as HelpTopic[]).filter((id) => id !== "staff" || (staff && data));
  const questions = topics.flatMap((id) => text.items[id].map((item, index) => ({ ...item, id, index })).filter(({ index }) => forMe(id, index)));
  const typed = plain(search).split(" ").filter(Boolean);
  const scored = typed.length ? questions.map((item) => ({ item, hits: typed.filter((word) => wordsOf(item.id, item.index).includes(word)).length })) : [];
  // Whole sentences rarely match word for word, so the closest questions are shown when at least half of the words are found.
  const best = Math.max(0, ...scored.map(({ hits }) => hits));
  const found = typed.length ? scored.filter(({ hits }) => hits === best && hits * 2 > typed.length).map(({ item }) => item) : questions.filter(({ id }) => id === topic);

  function show(next: HelpTopic | null) {
    setTopic(next);
    setSearch("");
    // The chosen questions start where the topics were, so the page goes back up to them.
    top.current?.scrollIntoView({ block: "nearest" });
    top.current?.focus({ preventScroll: true });
  }
  const names: Record<typeof pages[number], string> = { faq: text.faq, privacy: text.privacy, terms: text.terms, "delete-account": text.remove };

  return (
    <div className="help-center">
      <div className="segmented" role="group" aria-label={text.choose}>
        {pages.map((value) => <button type="button" key={value} aria-pressed={page === value} onClick={() => setPage(value)}>{names[value]}</button>)}
      </div>
      {page !== "faq" ? <PolicyArticle key={page} locale={locale} page={page satisfies PolicyName} inApp staff={staff} /> : (
        <>
          <header className="help-hero" data-tone="guide">
            <div>
              <h3>{text.title}</h3>
              <p>{text.intro}</p>
              <div className="search-field"><Icon name="search" />
                <input type="search" enterKeyHint="search" aria-label={text.search} placeholder={text.search} value={search} onChange={(event) => setSearch(event.target.value)} /></div>
            </div>
            <HelpFigures people={[{ person: "man", muhpatti: "white" }, { person: "girl", muhpatti: "white" }, { person: "granny", muhpatti: "edge", glasses: true }]} />
          </header>
          <p className="sr-only" role="status">{typed.length ? fill(text.results, { count: found.length }) : ""}</p>
          <div className="help-body" ref={top} tabIndex={-1}>
            {typed.length > 0 || topic ? (
              <section className="help-answers">
                <header>
                  <h3>{topic && !typed.length ? text.topics[topic] : fill(text.results, { count: found.length })}</h3>
                  <button type="button" className="secondary" onClick={() => show(null)}><Icon name="back" />{text.clear}</button>
                </header>
                {found.length === 0 ? <Empty>{text.none}</Empty> : (
                  <div className="faq">
                    {found.map(({ q, a, id }) => (
                      <details key={q}>
                        <summary><span className="feature-icon" data-tone={topicLooks[id][1]}><Icon name={topicLooks[id][0]} /></span><span>{q}</span></summary>
                        <p>{a}</p>
                      </details>
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <ul className="help-topics">
                {topics.map((id) => (
                  <li key={id}>
                    <button type="button" className="link-row" data-tone={topicLooks[id][1]} onClick={() => show(id)}>
                      <span className="feature-icon"><Icon name={topicLooks[id][0]} /></span>
                      <span className="row-text">{text.topics[id]}<small>{fill(text.count, { count: questions.filter((item) => item.id === id).length })}</small></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {!typed.length && (!topic || topic === "permissions") && (
            <section className="help-panel" data-tone="staff">
              <h3>{text.permissions.heading}</h3>
              <p>{text.permissions.intro}</p>
              <ul className="help-permissions">
                {text.permissions.list.map(({ name, why }, index) => (
                  <li key={name}><span className="feature-icon" data-tone={permissionLooks[index][1]}><Icon name={permissionLooks[index][0]} /></span><span><strong>{name}</strong>{why}</span></li>
                ))}
              </ul>
            </section>
          )}
          <section className="help-panel" data-tone="family">
            <h3>{text.contact.heading}</h3>
            <p>{text.contact.intro}</p>
            <ul className="help-steps">{text.contact.steps.map((step) => <li key={step}>{step}</li>)}</ul>
            <OperatorDetails locale={locale} />
          </section>
        </>
      )}
    </div>
  );
}
