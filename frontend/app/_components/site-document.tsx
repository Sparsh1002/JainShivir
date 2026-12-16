import type { Metadata } from "next";
import Image from "next/image";
import type { ReactNode } from "react";
import { ApiStatus } from "../api-status";
import { interfaceMessages } from "../_i18n/interface-messages";
import { languageOrder, languages, messages, type Locale } from "../_i18n/messages";
import { Icon } from "./icon";
import { Preferences } from "./preferences";
import { ThemePicker } from "./theme-picker";
import { themeBootScript } from "./theme-preference";
import "../globals.css";

export function siteMetadata(locale: Locale): Metadata {
  const { name, description } = messages[locale];
  return { title: name, description, icons: { icon: { url: "/shivir-icon.svg", type: "image/svg+xml" } } };
}

export function SiteDocument({ locale, children }: { locale: Locale; children: ReactNode }) {
  const currentLanguage = languages[locale];
  const copy = messages[locale];
  const interfaceCopy = interfaceMessages[locale];

  return (
    <html lang={currentLanguage.tag} suppressHydrationWarning>
      <head>
        <script id="shivir-theme-init" dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>
        <a className="skip-link" href="#main-content">{copy.skipToContent}</a>
        <header className="site-header">
          <div className="site-container header-inner">
            <a className="brand" href={currentLanguage.href}>
              <span className="brand-mark" data-brand-symbol="ahimsa">
                <Image src="/shivir-icon.svg" width={42} height={42} alt="" unoptimized />
              </span>
              <span>{copy.name}</span>
            </a>
            <Preferences label={interfaceCopy.settings}>
              <nav aria-labelledby="language-heading">
                <p className="preference-label" id="language-heading">{copy.languageNavigation}</p>
                <ul className="language-list">
                  {languageOrder.map((language) => {
                    const { href, tag, label } = languages[language];
                    return (
                      <li key={language}>
                        <a
                          href={href}
                          hrefLang={tag}
                          lang={tag}
                          aria-current={language === locale ? "page" : undefined}
                        >
                          {label}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>
              <ThemePicker copy={interfaceCopy.theme} />
              <details className="diagnostics">
                <summary><Icon name="tools" />{interfaceCopy.home.support}</summary>
                <ApiStatus messages={copy.api} />
              </details>
            </Preferences>
          </div>
        </header>
        <main className="site-container" id="main-content" tabIndex={-1}>
          {children}
        </main>
        <footer className="site-container site-footer">
          <div className="footer-inner">
            <span>{copy.name}</span>
            <p>{interfaceCopy.home.footer}</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
