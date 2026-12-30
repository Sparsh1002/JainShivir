import type { FastifyPluginAsync } from "fastify";
import type { SessionUser } from "../auth/service.js";
import { uuidSchema } from "../children/params.js";
import { perMinute } from "../limits.js";
import { periods, type Dashboard, type Period } from "./service.js";

const query = { type: "object", additionalProperties: false, properties: { shivirId: uuidSchema, period: { type: "string", enum: periods } } };

// One summary for the people who run a Shivir. The service decides who that is, and anyone else hears the same as for a page that does not exist.
export const dashboardRoutes: FastifyPluginAsync<{ dashboard: Dashboard }> = async (app, { dashboard }) => {
  app.get<{ Querystring: { shivirId?: string; period?: Period } }>("/dashboard", { schema: { querystring: query }, config: perMinute(60) }, async (request, reply) =>
    await dashboard.overview(request.getDecorator<SessionUser>("viewer").id, request.query) ?? reply.code(404).send({ error: "not_found" }));
};
