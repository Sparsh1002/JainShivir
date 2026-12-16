import assert from "node:assert/strict";
import { test } from "node:test";
import { workspaceAccess } from "../app/_components/workspace-access.ts";

test("one account can have different roles without gaining organizer tools in every Shivir", () => {
  const shivirs = [
    { id: "parent-shivir", name: "Parent Shivir", roles: ["parent"] },
    { id: "organizer-shivir", name: "Organizer Shivir", roles: ["organizer", "parent"] },
    { id: "admin-shivir", name: "Admin Shivir", roles: ["shivir_admin"] },
  ];
  assert.deepEqual(workspaceAccess(shivirs, true), {
    roles: ["organizer", "parent", "shivir_admin"],
    organizerShivirs: [shivirs[1]],
  });
  assert.deepEqual(workspaceAccess([shivirs[0], shivirs[2]], true).organizerShivirs, []);
});

test("member and staff management summaries do not imply child access", () => {
  assert.deepEqual(workspaceAccess([], false), { roles: ["member"], organizerShivirs: [] });
  assert.deepEqual(workspaceAccess([], true), { roles: ["staff_management"], organizerShivirs: [] });
});
