"use client";

import type { MouseEvent } from "react";
import { languages, type Locale } from "../_i18n/messages";
import { deletionText, operator, policyCopy, policyDate, policyVersion, privacyText, type PolicyBlock } from "../_i18n/privacy-text";
import { termsText } from "../_i18n/terms-text";
import { fullDay } from "./dates";
import { Icon } from "./icon";
import { fill } from "./resource";
import { Sadhak, type Look } from "./sadhak";

export type PolicyName = "privacy" | "terms" | "delete-account";
export const policyTexts = { privacy: privacyText, terms: termsText, "delete-account": deletionText } as const;

const looks: Record<PolicyName, { tone: string; people: Look[] }> = {
  privacy: { tone: "shivir", people: [{ person: "woman", muhpatti: "edge" }, { person: "elder", muhpatti: "white", glasses: true }] },
  terms: { tone: "guide", people: [{ person: "man", muhpatti: "white" }, { person: "granny", muhpatti: "edge", glasses: true }] },
  "delete-account": { tone: "home", people: [{ person: "uncle", muhpatti: "white" }, { person: "young", muhpatti: "white" }] },
};

export function HelpFigures({ people }: { people: Look[] }) {
  return <div className="help-figures" aria-hidden="true">{people.map((look) => <Sadhak key={look.person} look={look} pose="vandan" />)}</div>;
}

export function OperatorDetails({ locale }: { locale: Locale }) {
  const copy = policyCopy[locale].operator;
  if (!operator.name || !operator.email) return <p className="operator-pending"><Icon name="info" />{copy.pending}</p>;
  const complaints = operator.grievanceEmail || operator.email;
  return (
    <address className="operator">
      <dl>
        <div><dt>{copy.name}</dt><dd>{operator.name}</dd></div>
        {operator.address && <div><dt>{copy.address}</dt><dd>{operator.address}</dd></div>}
        <div><dt>{copy.email}</dt><dd><a href={`mailto:${operator.email}`}>{operator.email}</a></dd></div>
        <div><dt>{copy.grievance}</dt><dd>{operator.grievanceName && <>{operator.grievanceName}, </>}<a href={`mailto:${complaints}`}>{complaints}</a></dd></div>
      </dl>
    </address>
  );
}

function Block({ block, ordered }: { block: PolicyBlock; ordered: boolean }) {
  if (typeof block === "string") return <p>{block}</p>;
  if (Array.isArray(block)) {
    const List = ordered ? "ol" : "ul";
    return <List>{block.map((line) => <li key={line}>{line}</li>)}</List>;
  }
  return (
    <div className="policy-table">
      <p className="policy-columns" aria-hidden="true"><span>{block.columns[0]}</span><span>{block.columns[1]}</span></p>
      <dl>{block.rows.map(([name, detail]) => <div key={name}><dt>{name}</dt><dd>{detail}</dd></div>)}</dl>
    </div>
  );
}

// The same text in the help section and on the public pages. "inApp" uses smaller headings, and leaves the address alone because the app uses it to open its sections.
export function PolicyArticle({ locale, page, inApp = false, staff = false }: { locale: Locale; page: PolicyName; inApp?: boolean; staff?: boolean }) {
  const text = policyTexts[page][locale];
  const copy = policyCopy[locale];
  const { tone, people } = looks[page];
  const Title = inApp ? "h3" : "h1";
  const Heading = inApp ? "h4" : "h2";
  const date = fullDay(policyDate, locale);

  function jump(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (!inApp) return;
    event.preventDefault();
    const heading = document.getElementById(id);
    heading?.scrollIntoView({ block: "start" });
    heading?.focus({ preventScroll: true });
  }

  return (
    <article className="policy-article" data-tone={tone} lang={languages[locale].tag}>
      <header className="help-hero">
        <div>
          <Title>{text.title}</Title>
          <p>{text.intro}</p>
          <p className="policy-version">{fill(copy.version, { version: policyVersion, date })}</p>
        </div>
        <HelpFigures people={people} />
      </header>
      {staff && <p className="policy-draft"><Icon name="info" />{copy.review}</p>}
      <div className="policy-columns-page">
        <details className="policy-contents">
          <summary>{copy.contents}</summary>
          <ol>{text.sections.map(({ id, heading }) => <li key={id}><a href={`#${page}-${id}`} onClick={(event) => jump(event, `${page}-${id}`)}>{heading}</a></li>)}</ol>
        </details>
        <div className="policy-text">
          {text.short.length > 0 && (
            <section className="policy-short">
              <Heading>{copy.inShort}</Heading>
              <ul>{text.short.map((line) => <li key={line}><Icon name="check" />{line}</li>)}</ul>
            </section>
          )}
          {text.sections.map(({ id, heading, body }) => (
            <section key={id}>
              <Heading id={`${page}-${id}`} tabIndex={-1}>{heading}</Heading>
              {body.map((block, index) => <Block key={index} block={block} ordered={id === "steps"} />)}
              {(id === "who" && page === "privacy" || id === "about" || id === "contact") && <OperatorDetails locale={locale} />}
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
