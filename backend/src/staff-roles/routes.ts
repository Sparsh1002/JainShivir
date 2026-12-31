import type { FastifyPluginAsync } from "fastify";
import { normalizeEmail, type AuthMode } from "../auth/email.js";
import { normalizePhone } from "../auth/phone.js";
import type { SessionUser } from "../auth/service.js";
import { shivirParams, uuidSchema, type ShivirParams } from "../children/params.js";
import { perMinute } from "../limits.js";
import { peopleRoles, platformRoles, userPageSizes, userRoleFilters, type PeopleRoleFilter, type PlatformRole, type RoleAction, type ShivirStaffRole, type StaffAccess, type UsersQuery } from "./service.js";

type Options = { staffAccess: StaffAccess; authMode: AuthMode };

function targetFrom(body: { email?: string; phone?: string; accountId?: string }, authMode: AuthMode) {
  const fields = [body.email !== undefined, body.phone !== undefined, body.accountId !== undefined].filter(Boolean).length;
  if (fields !== 1) return { error: "bad_request" as const };
  if (body.accountId) return { target: { accountId: body.accountId } as const };
  if (body.phone !== undefined) {
    const phone = normalizePhone(body.phone);
    return phone ? { target: { phone } as const } : { error: "invalid_phone" as const };
  }
  const email = normalizeEmail(body.email!, authMode);
  return email ? { target: { email } as const } : { error: "invalid_email" as const };
}

export const staffRoleRoutes: FastifyPluginAsync<Options> = async (app, { staffAccess, authMode }) => {
  app.get("/admin/shivirs", async (request) => ({
    shivirs: await staffAccess.listScopes(request.getDecorator<SessionUser>("viewer").id),
  }));

  app.get("/admin/capabilities", async (request) => (
    staffAccess.capabilities(request.getDecorator<SessionUser>("viewer").id)
  ));

  app.get<{ Querystring: UsersQuery }>("/admin/users", {
    config: perMinute(120),
    schema: {
      querystring: {
        type: "object",
        properties: {
          q: { type: "string", maxLength: 80, default: "" },
          role: { enum: userRoleFilters, default: "all" },
          page: { type: "integer", minimum: 1, maximum: 100_000, default: 1 },
          pageSize: { type: "integer", enum: userPageSizes, default: userPageSizes[0] },
        },
      },
    },
  }, async (request, reply) => (
    await staffAccess.listUsers(request.getDecorator<SessionUser>("viewer").id, request.query)
      ?? reply.code(404).send({ error: "not_found" })
  ));

  app.get<{ Querystring: { q?: string; role?: PeopleRoleFilter } }>("/admin/people", {
    config: perMinute(60),
    schema: {
      querystring: {
        type: "object",
        properties: {
          q: { type: "string", minLength: 1, maxLength: 80 },
          role: { enum: peopleRoles },
        },
      },
    },
  }, async (request, reply) => {
    const { q, role } = request.query;
    const people = await staffAccess.searchPeople(request.getDecorator<SessionUser>("viewer").id, q ?? "", role);
    return people === null ? reply.code(404).send({ error: "not_found" }) : { people };
  });

  app.get<{ Params: ShivirParams }>("/admin/shivirs/:shivirId/team", { schema: { params: shivirParams } }, async (request, reply) => {
    const team = await staffAccess.team(request.getDecorator<SessionUser>("viewer").id, request.params.shivirId);
    return team ?? reply.code(404).send({ error: "not_found" });
  });

  app.post<{ Params: ShivirParams; Body: { email?: string; phone?: string; accountId?: string; role: ShivirStaffRole; action: RoleAction } }>(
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
            phone: { type: "string", minLength: 1, maxLength: 32 },
            accountId: uuidSchema,
            role: { enum: ["shivir_admin"] },
            action: { enum: ["grant", "revoke"] },
          },
        },
      },
    },
    async (request, reply) => {
      const parsed = targetFrom(request.body, authMode);
      if ("error" in parsed) return reply.code(400).send({ error: parsed.error });
      const { id } = request.getDecorator<SessionUser>("viewer");
      const result = await staffAccess.change(id, request.params.shivirId, parsed.target, request.body.role, request.body.action);
      if (result.kind !== "saved") return reply.code(result.kind === "self_change" || result.kind === "forbidden" ? 403 : 404).send({ error: result.kind });
      return { changed: result.changed };
    },
  );

  app.post<{ Body: { email?: string; phone?: string; accountId?: string; role: PlatformRole; action: RoleAction } }>(
    "/admin/platform-roles",
    {
      bodyLimit: 1024, config: perMinute(30),
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: ["role", "action"],
          properties: {
            email: { type: "string", minLength: 1, maxLength: 254 },
            phone: { type: "string", minLength: 1, maxLength: 32 },
            accountId: uuidSchema,
            role: { enum: platformRoles },
            action: { enum: ["grant", "revoke"] },
          },
        },
      },
    },
    async (request, reply) => {
      const parsed = targetFrom(request.body, authMode);
      if ("error" in parsed) return reply.code(400).send({ error: parsed.error });
      const { id } = request.getDecorator<SessionUser>("viewer");
      const result = await staffAccess.changePlatform(id, parsed.target, request.body.role, request.body.action);
      if (result.kind !== "saved") {
        const code = result.kind === "self_change" || result.kind === "forbidden" ? 403 : 404;
        return reply.code(code).send({ error: result.kind });
      }
      return { changed: result.changed };
    },
  );
};
