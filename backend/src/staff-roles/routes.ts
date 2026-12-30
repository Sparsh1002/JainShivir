import type { FastifyPluginAsync } from "fastify";
import { normalizeEmail, type AuthMode } from "../auth/email.js";
import type { SessionUser } from "../auth/service.js";
import { shivirParams, uuidSchema, type ShivirParams } from "../children/params.js";
import { perMinute } from "../limits.js";
import type { RoleAction, StaffAccess, StaffRole } from "./service.js";

type Options = { staffAccess: StaffAccess; authMode: AuthMode };

export const staffRoleRoutes: FastifyPluginAsync<Options> = async (app, { staffAccess, authMode }) => {
  app.get("/admin/shivirs", async (request) => ({
    shivirs: await staffAccess.listScopes(request.getDecorator<SessionUser>("viewer").id),
  }));

  app.get<{ Params: ShivirParams }>("/admin/shivirs/:shivirId/team", { schema: { params: shivirParams } }, async (request, reply) => {
    const team = await staffAccess.team(request.getDecorator<SessionUser>("viewer").id, request.params.shivirId);
    return team ?? reply.code(404).send({ error: "not_found" });
  });

  // Someone new is named by email. Someone already on the team can also be named by the id in the team list.
  app.post<{ Params: ShivirParams; Body: { email?: string; accountId?: string; role: StaffRole; action: RoleAction } }>(
    "/admin/shivirs/:shivirId/staff-roles",
    {
      bodyLimit: 1024, config: perMinute(30),
      schema: {
        params: shivirParams,
        body: {
          type: "object",
          additionalProperties: false,
          required: ["role", "action"],
          properties: {
            email: { type: "string", minLength: 1, maxLength: 254 },
            accountId: uuidSchema,
            role: { enum: ["shivir_admin", "organizer", "quiz_admin", "live_host"] },
            action: { enum: ["grant", "revoke"] },
          },
        },
      },
    },
    async (request, reply) => {
      const { role, action, accountId } = request.body;
      if ((request.body.email === undefined) === (accountId === undefined)) return reply.code(400).send({ error: "bad_request" });
      const email = request.body.email === undefined ? undefined : normalizeEmail(request.body.email, authMode);
      if (!accountId && !email) return reply.code(400).send({ error: "invalid_email" });
      const { id } = request.getDecorator<SessionUser>("viewer");
      const result = await staffAccess.change(id, request.params.shivirId, email ? { email } : { accountId: accountId! }, role, action);
      if (result.kind !== "saved") return reply.code(result.kind === "self_change" ? 403 : 404).send({ error: result.kind });
      return { changed: result.changed };
    },
  );
};
