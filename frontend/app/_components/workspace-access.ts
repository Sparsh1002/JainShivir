export type ShivirRole = "organizer" | "parent" | "shivir_admin";
export type ShivirAccess = { id: string; name: string; roles: ShivirRole[] };
export type WorkspaceRole = ShivirRole | "staff_management" | "member";

const scopedRoles: ShivirRole[] = ["organizer", "parent", "shivir_admin"];

export function workspaceAccess(shivirs: ShivirAccess[], canManageStaff: boolean) {
  const assigned = new Set(shivirs.flatMap(({ roles }) => roles));
  const roles: WorkspaceRole[] = scopedRoles.filter((role) => assigned.has(role));
  // The session flag confirms management access without making a claim about a global role.
  if (canManageStaff && !assigned.has("shivir_admin")) roles.push("staff_management");
  if (!roles.length) roles.push("member");

  return {
    roles,
    organizerShivirs: shivirs.filter(({ roles }) => roles.includes("organizer")),
  };
}
