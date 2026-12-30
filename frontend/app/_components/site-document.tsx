import "@fontsource/baloo-2/600.css";
import "@fontsource/baloo-2/700.css";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/500.css";
import "@fontsource/mukta/600.css";
import type { Metadata, Viewport } from "next";
import Image from "next/image";
import type { ReactNode } from "react";
import { interfaceMessages } from "../_i18n/interface-messages";
import { languages, messages, type Locale } from "../_i18n/messages";
import { AppFeel } from "./app-feel";
import { AppSettings } from "./app-settings";
import { deviceBootScript } from "./device-boot";
import { AppShell } from "./install-app";
import { KeyboardSpace } from "./keyboard-space";
import { MadeBy } from "./made-by";
import { Preferences } from "./preferences";
import { SmoothScroll } from "./smooth-scroll";
import { themeBootScript } from "./theme-preference";
import { Wordmark } from "./wordmark";
import "../globals.css";

// The page reaches behind a phone's rounded corners and gesture bar. The styles keep everything important clear of them.
// On Android the page becomes shorter while the keyboard is open. keyboard.ts does the same for iPhones.
export const siteViewport: Viewport = { viewportFit: "cover", interactiveWidget: "resizes-content" };

export function siteMetadata(locale: Locale): Metadata {
  const { name, description } = messages[locale];
  return { title: name, description, manifest: "/app.webmanifest", appleWebApp: { capable: true, title: name }, icons: { icon: "/brand/icon-64.png", apple: "/brand/icon-180.png" } };
}

export function SiteDocument({ locale, children }: { locale: Locale; children: ReactNode }) {
  const currentLanguage = languages[locale];
  const copy = messages[locale];
  const interfaceCopy = interfaceMessages[locale];

  return (
    <html lang={currentLanguage.tag} suppressHydrationWarning>
      <head>
        <script id="shivir-theme-init" dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <script id="shivir-device-init" dangerouslySetInnerHTML={{ __html: deviceBootScript }} />
      </head>
      <body>
        <SmoothScroll />
        <AppFeel />
        <KeyboardSpace />
        <AppShell locale={locale} />
        <div className="backdrop" aria-hidden="true" />
        <a className="skip-link" href="#main-content">{copy.skipToContent}</a>
        {/* Before sign-in only. Once signed in, the Profile tab holds these settings. */}
        <header className="site-header">
          <div className="site-container header-inner">
            <a className="brand" href={currentLanguage.href}>
              <span className="brand-mark" data-brand-symbol="yuva-kamal">
                <Image src="/brand/emblem.webp" width={336} height={336} alt="" unoptimized priority />
              </span>
              <Wordmark locale={locale} />
            </a>
            <Preferences label={interfaceCopy.settings} language={currentLanguage.label}>
              <AppSettings locale={locale} />
            </Preferences>
          </div>
        </header>
        <main className="site-container" id="main-content" tabIndex={-1}>
          {children}
        </main>
        <footer className="site-container site-footer">
          <div className="footer-inner">
            <p>{interfaceCopy.home.footer}</p>
            <MadeBy />
          </div>
        </footer>
      </body>
    </html>
  );
}
