"use client";

import { MotionConfig, motion } from "motion/react";
import type { CompanionWork } from "./companion-store";
import type { ExperienceMessages } from "../_i18n/experience-messages";
import type { ShellMessages } from "../_i18n/shell-messages";
import { changePreferences, useCalm, useDevicePreferences } from "./device-preferences";
import { Icon, type IconName } from "./icon";
import { Sadhak, type Look } from "./sadhak";
import { SadhuJi } from "./sadhu";
import { NavBones } from "./skeleton";
import { useTeacher } from "./use-teacher";
import { overflowViews, type WorkspaceView, viewTone } from "./workspace-access";

export const viewIcons: Record<WorkspaceView, IconName> = {
  home: "home", shivir: "shivir", quizzes: "quiz", library: "book", family: "family", dashboard: "chart", staff: "badge", activity: "list", feedback: "mail", guide: "chat", help: "help", profile: "person",
};

// A bar at the bottom of a phone, a narrow column on a tablet, and a full menu on a wide screen.
// What does not fit in a phone's bar is listed on the Profile tab. "views" is null until the person's roles are known.
// "work" is what the AI teacher does while the person is on another page.
export function WorkspaceNavigation({ copy, shell, views, current, look, work, onView, onSamayik }: {
  copy: ExperienceMessages; shell: ShellMessages; views: WorkspaceView[] | null; current: WorkspaceView; look: Look; work: CompanionWork;
  onView: (view: WorkspaceView) => void; onSamayik: (() => void) | null;
}) {
  const extra = overflowViews(views ?? []);
  const calm = useCalm();
  const teacher = useTeacher();
  const { menu } = useDevicePreferences();
  const wide = menu === "full";

  return (
    <MotionConfig reducedMotion={calm ? "always" : "user"} transition={{ type: "spring", stiffness: 420, damping: 32 }}>
      <nav className="workspace-nav" aria-label={copy.navigation}>
        {!views && <NavBones />}
        {views?.filter((view) => view !== "profile").map((view) => (
          <button type="button" key={view} data-view={view} data-tone={viewTone(view)} className={extra.includes(view) ? "nav-item nav-extra" : "nav-item"}
            aria-current={view === current ? "page" : undefined} onClick={() => onView(view)}>
            <span className="nav-icon">
              {view === current && <motion.span className="nav-pill" layoutId="nav-pill" />}
              {view === "guide" ? <><SadhuJi who={teacher} close />{work && <span className="ask-mark" data-work={work}>{work === "ready" && <Icon name="check" />}</span>}</> : <Icon name={viewIcons[view]} />}
            </span>
            <span className="nav-label">{copy.nav[view]}</span>{view === "guide" && work && <span className="sr-only">: {shell.askWork[work]}</span>}
          </button>
        ))}
        <div className="nav-foot">
          {onSamayik && (
            <button type="button" className="nav-samayik" data-tone="guide" onClick={onSamayik}>
              <Sadhak look={look} pose="samayik" /><span><strong>{shell.today.samayik}</strong><small>{shell.samayikCard}</small></span>
            </button>
          )}
          <button type="button" className="nav-size" aria-label={wide ? shell.menuSmall : shell.menuFull} aria-expanded={wide} onClick={() => changePreferences({ menu: wide ? "small" : "full" })}>
            <Icon name={wide ? "back" : "arrow"} /><span aria-hidden="true">{wide ? shell.menuSmall : shell.menuFull}</span>
          </button>
        </div>
      </nav>
    </MotionConfig>
  );
}