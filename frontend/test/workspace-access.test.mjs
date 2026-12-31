import assert from "node:assert/strict";
import { test } from "node:test";
import { overflowViews, placeFromHash, profileGroups, toolPlaces, visibleViews, workspaceAccess } from "../app/_components/workspace-access.ts";

test("a Shivir manager gets tools only for the Shivirs they manage", () => {
  const shivirs = [
    { id: "parent-shivir", name: "Parent Shivir", roles: ["parent"] },
    { id: "managed-shivir", name: "Managed Shivir", roles: ["shivir_admin", "parent"] },
  ];
  const access = workspaceAccess(shivirs, { canManageStaff: true });
  assert.deepEqual([access.roles, access.parent, access.showShivir, access.runsQuizzes], [["parent", "shivir_admin"], true, true, false]);
  assert.deepEqual(access.manageShivirs, [shivirs[1]]);
  assert.deepEqual(workspaceAccess([shivirs[0]]).manageShivirs, []);
});

test("parents and members see no Shivir page, and Central and Super admin always do", () => {
  for (const shivirs of [[], [{ id: "one", name: "One", roles: ["parent"] }]]) assert.equal(workspaceAccess(shivirs).showShivir, false);
  assert.deepEqual(workspaceAccess([]).roles, ["member"]);
  for (const flags of [{ centralAdmin: true }, { superAdmin: true }]) {
    const access = workspaceAccess([], flags);
    assert.deepEqual([access.showShivir, access.runsQuizzes], [true, true]);
    assert.ok(access.roles.includes("quiz_admin") && access.roles.includes("library_admin"));
  }
});

test("everyone gets the same pages in the same order, and roles only add to them", () => {
  const nobody = visibleViews({ staff: false, dashboard: false, shivir: false });
  assert.deepEqual(nobody, ["home", "guide", "quizzes", "library", "family", "help", "profile"]);
  const central = visibleViews({ staff: true, dashboard: true, shivir: true });
  assert.deepEqual(central.filter((view) => !["shivir", "dashboard", "staff"].includes(view)), nobody);
  assert.ok(!central.includes("activity") && !central.includes("feedback"), "the audit log and feedback are not Central's");
  const superAdmin = visibleViews({ staff: true, dashboard: true, shivir: true, activity: true, feedback: true });
  assert.deepEqual(superAdmin.filter((view) => !central.includes(view)), ["activity", "feedback"]);
  assert.deepEqual(superAdmin.slice(0, 5), ["home", "shivir", "guide", "quizzes", "library"], "the phone's bar, with Ask in the middle");
  assert.deepEqual(overflowViews(superAdmin), ["family", "dashboard", "staff", "activity", "feedback", "help"]);
});

test("each page and each organizer tool has its own address", () => {
  assert.deepEqual(placeFromHash("#shivir"), { view: "shivir" });
  for (const [tool, place] of Object.entries(toolPlaces)) assert.deepEqual(placeFromHash(`#${place}`), { view: "shivir", tool });
  const all = visibleViews({ staff: true, dashboard: true, shivir: true, activity: true, feedback: true });
  for (const view of all) assert.deepEqual(placeFromHash(`#${view}`), { view });
  for (const group of profileGroups) assert.deepEqual(placeFromHash(`#profile/${group}`), { view: "profile", group });
  for (const other of ["", "#", "#profile/", "#profile/x", "#notices", "#registration", "#toString", "#shivir/x"]) assert.equal(placeFromHash(other), null, other);
});

test("quiz tools are for quiz admins, and an archived Shivir opens nothing", () => {
  const access = workspaceAccess([], { quizAdmin: true });
  assert.deepEqual([access.runsQuizzes, access.showShivir, access.manageShivirs], [true, false, []]);
  const closed = workspaceAccess([{ id: "one", name: "One", archived: true, roles: ["shivir_admin"] }]);
  assert.deepEqual([closed.runsQuizzes, closed.manageShivirs], [false, []]);
});
