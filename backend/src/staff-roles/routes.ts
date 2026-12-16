import type { FastifyPluginAsync } from "fastify";
import { normalizeEmail, type AuthMode } from "../auth/email.js";
import type { SessionUser } from "../auth/service.js";
import { shivirParams, type ShivirParams } from "../children/params.js";
import type { RoleAction, StaffAccess, StaffRole } from "./service.js";

type Options = { staffAccess: StaffAccess; authMode: AuthMode };

export const staffRoleRoutes: FastifyPluginAsync<Options> = async (app, { staffAccess, authMode }) => {
  app.get("/admin/shivirs", async (request) => ({
    shivirs: await staffAccess.listScopes(request.getDecorator<SessionUser>("viewer").id),
  }));

  app.post<{ Params: ShivirParams; Body: { email: string; role: StaffRole; action: RoleAction } }>(
    "/admin/shivirs/:shivirId/staff-roles",
    {
      bodyLimit: 1024,
      schema: {
        params: shivirParams,
        body: {
          type: "object",
          required: ["email", "role", "action"],
          properties: {
            email: { type: "string", minLength: 1, maxLength: 254 },
            role: { enum: ["shivir_admin", "organizer"] },
            action: { enum: ["grant", "revoke"] },
          },
        },
      },
    },
    async (request, reply) => {
      const email = normalizeEmail(request.body.email, authMode);
      if (!email) return reply.code(400).send({ error: "invalid_email" });
      const { role, action } = request.body;
      const { id } = request.getDecorator<SessionUser>("viewer");
      const result = await staffAccess.change(id, request.params.shivirId, email, role, action);
      if (result.kind !== "saved") return reply.code(result.kind === "self_grant" ? 403 : 404).send({ error: result.kind });
      return { changed: result.changed };
    },
  );
};
