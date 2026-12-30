import assert from "node:assert/strict";
import { test } from "node:test";
import { overflowViews, placeFromHash, profileGroups, toolPlaces, visibleViews, workspaceAccess } from "../app/_components/workspace-access.ts";

test("one account can have different roles without gaining organizer tools in every Shivir", () => {
  const shivirs = [
    { id: "parent-shivir", name: "Parent Shivir", roles: ["parent"] },
    { id: "organizer-shivir", name: "Organizer Shivir", roles: ["organizer", "parent"] },
    { id: "admin-shivir", name: "Admin Shivir", roles: ["shivir_admin"] },
  ];
  assert.deepEqual(workspaceAccess(shivirs, true), {
    roles: ["organizer", "parent", "shivir_admin"],
    parent: true,
    organizerShivirs: [shivirs[1]],
    runsQuizzes: false,
  });
  assert.deepEqual(workspaceAccess([shivirs[0], shivirs[2]], true).organizerShivirs, []);
});

test("member and staff management summaries do not imply child access", () => {
  assert.deepEqual(workspaceAccess([], false), { roles: ["member"], parent: false, organizerShivirs: [], runsQuizzes: false });
  assert.deepEqual(workspaceAccess([], true), { roles: ["staff_management"], parent: false, organizerShivirs: [], runsQuizzes: false });
});

test("everyone gets the same pages in the same order, and roles only add to them", () => {
  const nobody = visibleViews({ staff: false, dashboard: false });
  const staff = visibleViews({ staff: true, dashboard: true });
  assert.deepEqual(staff.filter((view) => !["dashboard", "staff"].includes(view)), nobody);
  assert.deepEqual(visibleViews({ staff: false, dashboard: true }).filter((view) => view !== "dashboard"), nobody);
  assert.ok(!nobody.includes("dashboard"), "parents, players, and quiz staff have no dashboard");
  assert.ok(staff.includes("staff") && !nobody.includes("staff"));
  assert.deepEqual(nobody.slice(0, 5), ["home", "shivir", "guide", "quizzes", "library"], "the phone's bar, with Ask in the middle");
  assert.deepEqual(overflowViews(staff), ["family", "dashboard", "staff", "help"]);
});

test("each page and each organizer tool has its own address", () => {
  assert.deepEqual(placeFromHash("#shivir"), { view: "shivir" });
  for (const [tool, place] of Object.entries(toolPlaces)) assert.deepEqual(placeFromHash(`#${place}`), { view: "shivir", tool });
  for (const view of [...visibleViews({ staff: true, dashboard: true }), "profile"]) assert.deepEqual(placeFromHash(`#${view}`), { view });
  for (const group of profileGroups) assert.deepEqual(placeFromHash(`#profile/${group}`), { view: "profile", group });
  for (const other of ["", "#", "#profile/", "#profile/x", "#notices", "#registration", "#toString", "#shivir/x"]) assert.equal(placeFromHash(other), null, other);
});

test("quiz roles open only quiz tools, and an archived Shivir opens none", () => {
  const host = { id: "one", name: "One", roles: ["live_host"] };
  const access = workspaceAccess([host], false);
  assert.deepEqual([access.runsQuizzes, access.organizerShivirs], [true, []]);
  const archived = { ...host, archived: true, roles: ["organizer", "quiz_admin"] };
  const closed = workspaceAccess([archived], false);
  assert.deepEqual([closed.runsQuizzes, closed.organizerShivirs], [false, []]);
});
