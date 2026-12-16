import type { FastifyPluginAsync } from "fastify";
import { normalizeEmail, type AuthMode } from "../auth/email.js";
import type { SessionUser } from "../auth/service.js";
import { calendarDateSchema, isCalendarDate } from "../calendar-date.js";
import { childParams, childPath, type ChildParams } from "../children/params.js";
import type { ParentLinks } from "./service.js";

type Options = { parentLinks: ParentLinks; authMode: AuthMode };

// Registered under childRoutes to inherit its session, origin, and no-cache guard.
export const parentLinkRoutes: FastifyPluginAsync<Options> = async (app, { parentLinks, authMode }) => {
  app.post<{ Params: ChildParams; Body: { parentEmail: string } }>(`${childPath}/parent-invitations`, {
    bodyLimit: 1024,
    schema: {
      params: childParams,
      body: {
        type: "object",
        required: ["parentEmail"],
        properties: { parentEmail: { type: "string", minLength: 1, maxLength: 254 } },
      },
    },
  }, async (request, reply) => {
    const email = normalizeEmail(request.body.parentEmail, authMode);
    if (!email) return reply.code(400).send({ error: authMode === "local" ? "demo_email_required" : "invalid_email" });
    const { shivirId, childId } = request.params;
    const viewer = request.getDecorator<SessionUser>("viewer");
    const invitation = await parentLinks.issue(viewer.id, shivirId, childId, email);
    if (!invitation) return reply.code(404).send({ error: "not_found" });
    return reply.code(201).send(invitation);
  });

  app.post<{ Body: { code: string } }>("/parent-invitations/claim", {
    bodyLimit: 512,
    schema: {
      body: {
        type: "object",
        required: ["code"],
        properties: { code: { type: "string", pattern: "^[A-Za-z0-9_-]{43}$" } },
      },
    },
  }, async (request, reply) => {
    const viewer = request.getDecorator<SessionUser>("viewer");
    if (!(await parentLinks.claim(viewer.id, request.body.code))) {
      return reply.code(404).send({ error: "invalid_invitation" });
    }
    return reply.code(204).send();
  });

  app.get("/parent/children", async (request) => ({
    children: await parentLinks.listLinked(request.getDecorator<SessionUser>("viewer").id),
  }));

  app.get<{ Params: ChildParams; Querystring: { before?: string } }>(
    "/parent/shivirs/:shivirId/children/:childId/history",
    { schema: { params: childParams, querystring: { type: "object", properties: { before: calendarDateSchema } } } },
    async (request, reply) => {
      const { before } = request.query;
      if (before !== undefined && !isCalendarDate(before)) return reply.code(400).send({ error: "invalid_date" });

      const { shivirId, childId } = request.params;
      const viewer = request.getDecorator<SessionUser>("viewer");
      const history = await parentLinks.history(viewer.id, shivirId, childId, before ?? null);
      if (!history) return reply.code(404).send({ error: "not_found" });
      return history;
    },
  );
};
