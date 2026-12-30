"use client";

import type { MouseEvent } from "react";
import { interfaceMessages } from "../_i18n/interface-messages";
import { languageKey, languageOrder, languages, messages, type Locale } from "../_i18n/messages";

import { replacePage } from "./group-history";
import { ThemePicker } from "./theme-picker";

// Opening the app at "/" later goes straight to this language.
function remember(language: Locale) {
  try {
    localStorage.setItem(languageKey, language);
  } catch {
    // The link still works. Only the next visit starts in Hindi again.
  }
  void import("./account-sync").then(({ schedulePreferencesPush }) => schedulePreferencesPush()).catch(() => undefined);
}

// "hash" brings the person back to the same place, because changing the language loads the page again.
export function LanguagePicker({ locale, prefix = "", hash = "" }: { locale: Locale; prefix?: string; hash?: string }) {
  const copy = messages[locale];
  const headingId = `${prefix}language-heading`;
  function choose(event: MouseEvent<HTMLAnchorElement>, language: Locale) {
    remember(language);
    if (!hash || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (language !== locale) replacePage(event.currentTarget.href);
  }

  return (
      <nav aria-labelledby={headingId}>
        <p className="preference-label" id={headingId}>{copy.languageNavigation}</p>
        <ul className="language-list">
          {languageOrder.map((language) => {
            const { href, tag, label } = languages[language];
            return (
              <li key={language}>
                <a href={href + hash} hrefLang={tag} lang={tag} aria-current={language === locale ? "page" : undefined} onClick={(event) => choose(event, language)}>{label}</a>
              </li>
            );
          })}
        </ul>
      </nav>
  );
}

// Shown under the settings button on the sign-in page.
export function AppSettings({ locale }: { locale: Locale }) {
  return (
    <>
      <LanguagePicker locale={locale} />
      <ThemePicker copy={interfaceMessages[locale].theme} name="theme-preference" />
    </>
  );
}
