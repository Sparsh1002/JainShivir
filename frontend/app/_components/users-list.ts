// What the Users page works out from a person and the viewer. The server checks every change again.
export type UserRole = "central_admin" | "shivir_admin" | "quiz_admin" | "library_admin";
export type ManagedShivir = { id: string; name: string; archived: boolean };
export type ListedUser = {
  id: string; name: string; self: boolean; superAdmin: boolean; shivirs: ManagedShivir[];
  roles: Exclude<UserRole, "shivir_admin">[];
  // The drawn avatar, never a photo. Email and phone arrive partly hidden.
  avatar: string | null; email: string | null; phone: string | null;
};

// Nobody changes their own roles or a super admin's.
export const lockedUser = ({ self, superAdmin }: ListedUser) => self || superAdmin;

// Only a super admin appoints or removes a Central manager.
export const mayChange = (role: UserRole, user: ListedUser, superViewer: boolean) => !lockedUser(user) && (role !== "central_admin" || superViewer);

// Shivirs this person could be made manager of.
export const openShivirs = (user: ListedUser, shivirs: ManagedShivir[]) =>
  shivirs.filter(({ id, archived }) => !archived && !user.shivirs.some((managed) => managed.id === id));

export function addableRoles(user: ListedUser, superViewer: boolean, shivirs: ManagedShivir[]): UserRole[] {
  return (["central_admin", "shivir_admin", "quiz_admin", "library_admin"] as const).filter((role) => mayChange(role, user, superViewer)
    && (role === "shivir_admin" ? openShivirs(user, shivirs).length > 0 : !user.roles.includes(role)));
}

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);

// The page numbers to show. null stands for the dots between them, which never hide just one page.
export function pageList(page: number, pages: number): (number | null)[] {
  if (pages <= 7) return range(1, pages);
  const start = Math.max(2, Math.min(page - 1, pages - 4));
  const end = Math.min(pages - 1, Math.max(page + 1, 5));
  const gap = (from: number, to: number) => to - from === 2 ? [from + 1] : to - from > 2 ? [null] : [];
  return [1, ...gap(1, start), ...range(start, end), ...gap(end, pages), pages];
}
