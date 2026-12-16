import type { FastifyPluginAsync } from "fastify";
import { registerDailyRosterRoutes } from "../daily-roster/routes.js";
import type { Tap } from "./service.js";

export const tapRoutes: FastifyPluginAsync<{ tap: Tap }> = async (app, { tap }) => {
  registerDailyRosterRoutes(app, {
    path: "/shivirs/:shivirId/tap/:eventDate",
    roster: tap.roster,
    catalog: tap.catalog,
    statusSchema: { anyOf: [{ type: "string", pattern: "^[a-z][a-z0-9-]{0,31}$" }, { type: "null" }] },
    conflictCode: "tap_conflict",
  });
};
