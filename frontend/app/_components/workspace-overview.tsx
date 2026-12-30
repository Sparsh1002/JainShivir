import type { ExperienceMessages } from "../_i18n/experience-messages";
import type { ShellMessages } from "../_i18n/shell-messages";
import type { ReactNode } from "react";
import { homeMessages } from "../_i18n/home-messages";
import type { Locale } from "../_i18n/messages";
import type { HomeCard } from "./device-boot";
import { Icon, type IconName } from "./icon";
import type { Look } from "./sadhak";
import { SamayikTimer } from "./samayik-timer";
import type { StaffTool } from "./staff-registration";
import type { WorkspaceView } from "./workspace-access";

type Action = { id: string; label: string; icon: IconName; tone: string; tool?: StaffTool; go: () => void };

export type HomeTab = "today" | "practice";
const practiceCards: HomeCard[] = ["sadhana", "samayik", "jaap", "vows"];
export const homeTabOf = (card: HomeCard): HomeTab => practiceCards.includes(card) ? "practice" : "today";
const vowTones = ["shivir", "library", "home", "quizzes", "family"];

export function WorkspaceOverview({ copy, toolLabels, waiting, organizer, staff, dashboard, lockedTool, hidden, look, shell, accountId, locale, tab, today, practice, onTab, onPlace, onOpen }: {
  accountId: string;
  copy: ExperienceMessages;
  toolLabels: Record<StaffTool, string>;
  waiting: boolean;
  organizer: boolean;
  staff: boolean;
  dashboard: boolean;
  lockedTool: StaffTool | null;
  hidden: HomeCard[];
  look: Look;
  shell: ShellMessages;
  onOpen: (view: WorkspaceView, tool?: StaffTool) => void;
  locale: Locale;
  tab: HomeTab;
  today: ReactNode;
  practice: ReactNode;
  onTab: (tab: HomeTab) => void;
  onPlace: (place: "samayik" | "jaap") => void;
}) {
  const actions: Action[] = [
    ...(organizer ? ([["attendance", "attendance", "shivir"], ["tap", "tap", "home"], ["registration", "register", "staff"]] as const)
      .map(([tool, icon, tone]) => ({ id: tool, label: toolLabels[tool], icon, tone, tool, go: () => onOpen("shivir", tool) })) : []),
    ...(!hidden.includes("samayik") ? [{ id: "samayik", label: shell.today.samayik, icon: "samayik" as const, tone: "guide", go: () => onPlace("samayik") }] : []),
    ...(!hidden.includes("jaap") ? [{ id: "jaap", label: shell.today.jaap, icon: "mala" as const, tone: "shivir", go: () => onPlace("jaap") }] : []),
    { id: "live", label: copy.live, icon: "quiz", tone: "quizzes", go: () => onOpen("quizzes") },
    { id: "family", label: copy.views.family, icon: "family", tone: "family", go: () => onOpen("family") },
    ...(dashboard ? [{ id: "dashboard", label: copy.views.dashboard, icon: "chart" as const, tone: "library", go: () => onOpen("dashboard") }] : []),
    ...(staff ? [{ id: "staff", label: copy.views.staff, icon: "badge" as const, tone: "staff", go: () => onOpen("staff") }] : []),
  ];

  // Someone who has hidden every daily practice card needs no second page.
  const paged = practiceCards.some((card) => !hidden.includes(card));
  const shown = paged ? tab : "today";
  const text = homeMessages[locale];

  return (
    <div className="home-pages">
      {paged && (
        <div className="segmented home-tabs" role="group" aria-label={text.label}>
          {(["today", "practice"] as const).map((value) => (
            <button type="button" key={value} aria-pressed={shown === value} onClick={() => onTab(value)}><Icon name={value === "today" ? "home" : "sadhana"} />{text[value]}</button>
          ))}
        </div>
      )}
      <div className="overview" hidden={shown !== "today"}>
      <section className="overview-actions" aria-labelledby="overview-actions-heading">
        <h2 id="overview-actions-heading">{copy.open}</h2>
        <ul>
          {/* An organizer's tiles go in front of the others, so no tile can be tapped until the roles are known. */}
          {waiting ? Array.from({ length: actions.length + (staff ? 3 : 0) }, (_, index) => <li key={index} aria-hidden="true"><i className="bone tile-wait" /></li>) : actions.map(({ id, label, icon, tone, tool, go }) => (
            <li key={id}>
              <button type="button" className="action-tile" data-tone={tone} disabled={Boolean(tool && lockedTool && tool !== lockedTool)} onClick={go}>
                <span className="glass-icon"><Icon name={icon} /></span>{label}
              </button>
            </li>
          ))}
        </ul>
      </section>
      {today}
      </div>
      <div className="overview" hidden={shown !== "practice"}>
      {practice}
      {!hidden.includes("samayik") && <SamayikTimer copy={copy.samayik} text={shell.samayik} close={shell.close} look={look} accountId={accountId} key={accountId} />}
      {!hidden.includes("vows") && <section className="vows" aria-labelledby="vows-heading">
        <h2 id="vows-heading">{copy.vows.heading}</h2>
        <ol tabIndex={0} aria-labelledby="vows-heading">
          {copy.vows.items.map(({ name, line }, index) => (
            <li key={name} data-tone={vowTones[index]}>
              <span className="vow-number" aria-hidden="true">{index + 1}</span>
              <h3>{name}</h3>
              <p>{line}</p>
            </li>
          ))}
        </ol>
      </section>}
      </div>
    </div>
  );
}
