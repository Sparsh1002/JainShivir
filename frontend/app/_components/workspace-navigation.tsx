"use client";

import type { Locale } from "../_i18n/messages";
import { Icon } from "./icon";

const labels = {
  en: { navigation: "Workspace navigation", home: "Overview", shivir: "Shivir", family: "Family", staff: "Staff" },
  hi: { navigation: "कार्यस्थल नेविगेशन", home: "मुख्य पृष्ठ", shivir: "शिविर", family: "परिवार", staff: "स्टाफ़" },
  hinglish: { navigation: "Workspace navigation", home: "Overview", shivir: "Shivir", family: "Family", staff: "Staff" },
} satisfies Record<Locale, Record<string, string>>;

export function WorkspaceNavigation({ locale, organizer, staff }: { locale: Locale; organizer: boolean; staff: boolean }) {
  const copy = labels[locale];
  return (
    <nav className="workspace-nav" aria-label={copy.navigation} onContextMenu={(event) => {
      if (window.matchMedia("(pointer: coarse)").matches) event.preventDefault();
    }}>
      <a href="#workspace-heading"><Icon name="person" />{copy.home}</a>
      {organizer && <a href="#workspace-shivir"><Icon name="attendance" />{copy.shivir}</a>}
      <a href="#workspace-family"><Icon name="family" />{copy.family}</a>
      {staff && <a href="#workspace-staff"><Icon name="lock" />{copy.staff}</a>}
    </nav>
  );
}
