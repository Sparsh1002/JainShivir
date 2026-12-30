import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import type { SessionUser } from "../auth/service.js";
import { isCalendarDate } from "../calendar-date.js";
import { childParams, type ChildParams } from "../children/params.js";
import { perMinute } from "../limits.js";
import type { ParentLinks } from "./service.js";

const accountId = (request: FastifyRequest) => request.getDecorator<SessionUser>("viewer").id;
const path = "/parent/shivirs/:shivirId/children/:childId";

// Registered under childRoutes to inherit its session, origin, and no-cache guard. A child that is not linked answers exactly like one that does not exist.
export const parentLinkRoutes: FastifyPluginAsync<{ parentLinks: ParentLinks }> = async (app, { parentLinks }) => {
  app.get("/parent/children", async (request) => parentLinks.listLinked(accountId(request)));

  app.get<{ Params: ChildParams }>(`${path}/summary`, { config: perMinute(120), schema: { params: childParams } }, async (request, reply) =>
    await parentLinks.summary(accountId(request), request.params.shivirId, request.params.childId) ?? reply.code(404).send({ error: "not_found" }));

  app.get<{ Params: ChildParams; Querystring: { month: string } }>(`${path}/history`, {
    config: perMinute(120),
    schema: {
      params: childParams,
      querystring: { type: "object", additionalProperties: false, required: ["month"], properties: { month: { type: "string", pattern: "^\\d{4}-\\d{2}$" } } },
    },
  }, async (request, reply) => {
    const first = `${request.query.month}-01`;
    if (!isCalendarDate(first)) return reply.code(400).send({ error: "invalid_date" });
    return await parentLinks.month(accountId(request), request.params.shivirId, request.params.childId, first) ?? reply.code(404).send({ error: "not_found" });
  });

  app.post<{ Params: ChildParams }>(`${path}/not-mine`, { bodyLimit: 256, config: perMinute(20), schema: { params: childParams } }, async (request, reply) =>
    await parentLinks.refuse(accountId(request), request.params.shivirId, request.params.childId)
      ? reply.code(204).send() : reply.code(404).send({ error: "not_found" }));
};
