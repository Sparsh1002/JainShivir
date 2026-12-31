type ShivirRole = "parent" | "shivir_admin";
export type ShivirAccess = { id: string; name: string; archived?: boolean; place?: string | null; city?: string | null; startsOn?: string | null; endsOn?: string | null; roles: ShivirRole[] };
export type WorkspaceRole = ShivirRole | "staff_management" | "quiz_admin" | "library_admin" | "central_admin" | "member";
export type WorkspaceView = "home" | "shivir" | "quizzes" | "library" | "family" | "dashboard" | "staff" | "activity" | "feedback" | "guide" | "help" | "profile";

// The organizer's tools have their own addresses, so Back, a reload, and a language change return to the tool itself.
export const toolPlaces = { attendance: "attendance", tap: "tap", registration: "children" } as const;
type Tool = keyof typeof toolPlaces;
// The rows on Profile that open, in the order they are shown. Each has its own address, such as "#profile/reminders".
export const profileGroups = ["details", "text", "look", "sound", "reminders", "reading", "home", "permissions", "milestones"] as const;
export type ProfileGroup = typeof profileGroups[number];
const viewPlaces: WorkspaceView[] = ["home", "shivir", "quizzes", "library", "family", "dashboard", "staff", "activity", "feedback", "guide", "help", "profile"];

export function placeFromHash(hash: string): { view: WorkspaceView; tool?: Tool; group?: ProfileGroup } | null {
  const place = hash.slice(1);
  const tool = (Object.keys(toolPlaces) as Tool[]).find((value) => toolPlaces[value] === place);
  if (tool) return { view: "shivir", tool };
  const group = profileGroups.find((value) => `profile/${value}` === place);
  if (group) return { view: "profile", group };
  // The library reads the rest of its address itself.
  const view = place === "library/downloads" ? "library" : viewPlaces.find((value) => value === place);
  return view ? { view } : null;
}

const scopedRoles: ShivirRole[] = ["parent", "shivir_admin"];

export type PlatformCaps = {
  canManageStaff?: boolean;
  quizAdmin?: boolean;
  libraryAdmin?: boolean;
  centralAdmin?: boolean;
  superAdmin?: boolean;
};

export function workspaceAccess(shivirs: ShivirAccess[], caps: boolean | PlatformCaps = false) {
  const flags: PlatformCaps = typeof caps === "boolean" ? { canManageStaff: caps } : caps;
  const assigned = new Set(shivirs.flatMap(({ roles }) => roles));
  const roles: WorkspaceRole[] = scopedRoles.filter((role) => assigned.has(role));
  if (flags.canManageStaff && !assigned.has("shivir_admin")) roles.push("staff_management");
  if (flags.quizAdmin || flags.superAdmin || flags.centralAdmin) roles.push("quiz_admin");
  if (flags.libraryAdmin || flags.superAdmin || flags.centralAdmin) roles.push("library_admin");
  if (flags.centralAdmin) roles.push("central_admin");
  if (!roles.length) roles.push("member");

  const manageShivirs = shivirs.filter(({ roles, archived }) => !archived && roles.includes("shivir_admin"));
  return {
    roles,
    parent: assigned.has("parent"),
    /** Camps this person runs (Shivir admin). Formerly organizerShivirs. */
    organizerShivirs: manageShivirs,
    manageShivirs,
    runsQuizzes: Boolean(flags.quizAdmin || flags.superAdmin || flags.centralAdmin),
    showShivir: manageShivirs.length > 0 || Boolean(flags.superAdmin || flags.centralAdmin || flags.canManageStaff),
  };
}

// Nav and page access follow roles. Ask stays in the phone bar middle.
export function visibleViews({ staff, dashboard, shivir, activity, feedback }: {
  staff: boolean; dashboard: boolean; shivir: boolean; activity?: boolean; feedback?: boolean;
}): WorkspaceView[] {
  return [
    "home",
    ...(shivir ? ["shivir" as const] : []),
    "guide",
    "quizzes",
    "library",
    "family",
    ...(dashboard ? ["dashboard" as const] : []),
    ...(staff ? ["staff" as const] : []),
    ...(activity ? ["activity" as const] : []),
    ...(feedback ? ["feedback" as const] : []),
    "help",
    "profile",
  ];
}

// The colour of a page. It stands here because the sign-in page needs it too, without the menu and its animations.
export const viewTone = (view: WorkspaceView) => view === "profile" ? "home" : view === "help" || view === "activity" || view === "feedback" ? "library" : view === "dashboard" ? "quizzes" : view;

const barSlots = 5;
export const overflowViews = (views: WorkspaceView[]) => views.slice(barSlots, -1);
