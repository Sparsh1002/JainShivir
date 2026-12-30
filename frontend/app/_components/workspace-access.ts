type ShivirRole = "organizer" | "parent" | "shivir_admin" | "quiz_admin" | "live_host";
export type ShivirAccess = { id: string; name: string; archived?: boolean; place?: string | null; startsOn?: string | null; endsOn?: string | null; roles: ShivirRole[] };
export type WorkspaceRole = ShivirRole | "staff_management" | "member";
export type WorkspaceView = "home" | "shivir" | "quizzes" | "library" | "family" | "dashboard" | "staff" | "guide" | "help" | "profile";

// The organizer's tools have their own addresses, so Back, a reload, and a language change return to the tool itself.
export const toolPlaces = { attendance: "attendance", tap: "tap", registration: "children" } as const;
type Tool = keyof typeof toolPlaces;
// The rows on Profile that open, in the order they are shown. Each has its own address, such as "#profile/reminders".
export const profileGroups = ["details", "text", "look", "sound", "reminders", "reading", "home", "permissions", "milestones"] as const;
export type ProfileGroup = typeof profileGroups[number];
const viewPlaces: WorkspaceView[] = ["home", "shivir", "quizzes", "library", "family", "dashboard", "staff", "guide", "help", "profile"];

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

const scopedRoles: ShivirRole[] = ["organizer", "parent", "shivir_admin", "quiz_admin", "live_host"];

export function workspaceAccess(shivirs: ShivirAccess[], canManageStaff: boolean) {
  const assigned = new Set(shivirs.flatMap(({ roles }) => roles));
  const roles: WorkspaceRole[] = scopedRoles.filter((role) => assigned.has(role));
  // The session flag confirms management access without making a claim about a global role.
  if (canManageStaff && !assigned.has("shivir_admin")) roles.push("staff_management");
  if (!roles.length) roles.push("member");

  return {
    roles,
    parent: assigned.has("parent"),
    organizerShivirs: shivirs.filter(({ roles, archived }) => !archived && roles.includes("organizer")),
    runsQuizzes: shivirs.some(({ roles, archived }) => !archived && (roles.includes("quiz_admin") || roles.includes("live_host"))),
  };
}

// The same sections in the same places for everyone, plus Dashboard for people who run a Shivir and Staff for people who appoint others.
// The first five fit a phone's bar, with Ask in the middle. Profile opens from the picture at the top. The server checks every request again.
export function visibleViews({ staff, dashboard }: { staff: boolean; dashboard: boolean }): WorkspaceView[] {
  return ["home", "shivir", "guide", "quizzes", "library", "family", ...(dashboard ? ["dashboard" as const] : []), ...(staff ? ["staff" as const] : []), "help", "profile"];
}

// The colour of a page. It stands here because the sign-in page needs it too, without the menu and its animations.
export const viewTone = (view: WorkspaceView) => view === "profile" ? "home" : view === "help" ? "library" : view === "dashboard" ? "quizzes" : view;

const barSlots = 5;
export const overflowViews = (views: WorkspaceView[]) => views.slice(barSlots, -1);
