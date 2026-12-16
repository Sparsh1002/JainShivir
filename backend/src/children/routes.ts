import type { FastifyPluginAsync } from "fastify";
import { attendanceRoutes } from "../attendance/routes.js";
import type { Attendance } from "../attendance/service.js";
import { sessionCookieName } from "../auth/routes.js";
import type { AuthService, SessionUser } from "../auth/service.js";
import { normalizePhone } from "../auth/phone.js";
import { parentLinkRoutes } from "../parent-links/routes.js";
import type { ParentLinks } from "../parent-links/service.js";
import { staffRoleRoutes } from "../staff-roles/routes.js";
import type { StaffAccess } from "../staff-roles/service.js";
import { tapRoutes } from "../tap/routes.js";
import type { Tap } from "../tap/service.js";
import type { ChildAccess } from "./access.js";
import { childParams, childPath, registrationPath, shivirParams, uuidSchema, type ChildParams, type ShivirParams } from "./params.js";

type Options = {
  auth: AuthService;
  access: ChildAccess;
  webOrigins: string[];
  parentLinks?: ParentLinks;
  staffAccess?: StaffAccess;
  attendance?: Attendance;
  tap?: Tap;
};
type RegistrationBody = { displayName: string; requestId: string; allowSameName?: boolean; parentPhone?: string; parentPhoneConfirmed?: true };

const displayNameField = { type: "string", minLength: 1, maxLength: 120 };
const parentPhoneField = { type: "string", minLength: 1, maxLength: 32 };

function cleanDisplayName(value: string) {
  const name = value.normalize("NFC").trim().replace(/\s+/gu, " ");
  return name && !Array.from(name).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127) ? name : null;
}

export const childRoutes: FastifyPluginAsync<Options> = async (app, { auth, access, webOrigins, parentLinks, staffAccess, attendance, tap }) => {
  app.decorateRequest("viewer", null);
  const sessionCookie = sessionCookieName(auth.mode);

  app.addHook("onRequest", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!["GET", "HEAD"].includes(request.method) && !webOrigins.includes(request.headers.origin ?? "")) {
      return reply.code(403).send({ error: "forbidden" });
    }

    const viewer = await auth.getSession(request.cookies[sessionCookie]);
    if (!viewer) return reply.code(401).send({ error: "sign_in_required" });
    request.setDecorator("viewer", viewer);
  });

  app.setErrorHandler((error, request, reply) => {
    if (typeof error === "object" && error !== null && "statusCode" in error
      && typeof error.statusCode === "number" && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ error: "bad_request" });
    }
    request.log.error("Shivir access operation failed.");
    return reply.code(503).send({ error: "unavailable" });
  });

  app.get("/shivirs", async (request) => ({
    shivirs: await access.listShivirs(request.getDecorator<SessionUser>("viewer").id),
  }));

  if (parentLinks) app.register(parentLinkRoutes, { parentLinks, authMode: auth.mode });
  if (staffAccess) app.register(staffRoleRoutes, { staffAccess, authMode: auth.mode });
  if (attendance) app.register(attendanceRoutes, { attendance });
  if (tap) app.register(tapRoutes, { tap });

  app.get<{ Params: ShivirParams; Querystring: { search?: string; offset?: number } }>(registrationPath, {
    schema: {
      params: shivirParams,
      querystring: {
        type: "object",
        properties: {
          search: { type: "string", maxLength: 120 },
          offset: { type: "integer", minimum: 0, maximum: 2_147_483_600 },
        },
      },
    },
  }, async (request, reply) => {
    const search = (request.query.search ?? "").normalize("NFC").trim();
    if (search.includes("\0")) return reply.code(400).send({ error: "bad_request" });
    const result = await access.listRegistrations(
      request.getDecorator<SessionUser>("viewer").id,
      request.params.shivirId,
      search,
      request.query.offset ?? 0,
    );
    if (!result) return reply.code(404).send({ error: "not_found" });
    return result;
  });

  app.post<{ Params: ShivirParams; Body: RegistrationBody }>(registrationPath, {
    bodyLimit: 1024,
    preValidation: async (request, reply) => {
      if (typeof request.body?.displayName !== "string"
        || (request.body.parentPhone !== undefined &&
          (typeof request.body.parentPhone !== "string" || request.body.parentPhoneConfirmed !== true))
        || (request.body.allowSameName !== undefined && typeof request.body.allowSameName !== "boolean")) {
        return reply.code(400).send({ error: "bad_request" });
      }
    },
    schema: {
      params: shivirParams,
      body: {
        type: "object",
        required: ["displayName", "requestId"],
        properties: {
          displayName: displayNameField, requestId: uuidSchema, allowSameName: { type: "boolean" },
          parentPhone: parentPhoneField, parentPhoneConfirmed: { const: true },
        },
      },
    },
  }, async (request, reply) => {
    const displayName = cleanDisplayName(request.body.displayName);
    if (!displayName) return reply.code(400).send({ error: "bad_request" });
    const parentPhone = request.body.parentPhone === undefined ? undefined : normalizePhone(request.body.parentPhone);
    if (parentPhone === null) return reply.code(400).send({ error: "invalid_parent_phone" });
    const result = await access.registerChild(
      request.getDecorator<SessionUser>("viewer").id,
      request.params.shivirId,
      { displayName, requestId: request.body.requestId, allowSameName: request.body.allowSameName === true, parentPhone },
    );
    if ("child" in result) return reply.code(result.status === "created" ? 201 : 200).send({ child: result.child });
    if (result.status === "same_name") return reply.code(409).send({ error: "same_name" });
    return reply.code(404).send({ error: "not_found" });
  });

  app.get<{ Params: ChildParams }>(childPath, { schema: { params: childParams } }, async (request, reply) => {
    const accountId = request.getDecorator<SessionUser>("viewer").id;
    const { shivirId, childId } = request.params;
    const child = await access.getChild(accountId, shivirId, childId);
    if (!child) return reply.code(404).send({ error: "not_found" });
    return { child };
  });

  app.patch<{ Params: ChildParams; Body: { parentPhone: string | null; parentPhoneConfirmed?: true } }>(`${childPath}/parent-phone`, {
    bodyLimit: 1024,
    preValidation: async (request, reply) => {
      if (request.body?.parentPhone !== null &&
        (typeof request.body?.parentPhone !== "string" || request.body.parentPhoneConfirmed !== true)) {
        return reply.code(400).send({ error: "bad_request" });
      }
    },
    schema: {
      params: childParams,
      body: {
        type: "object", required: ["parentPhone"],
        properties: { parentPhone: { anyOf: [parentPhoneField, { type: "null" }] }, parentPhoneConfirmed: { const: true } },
      },
    },
  }, async (request, reply) => {
    const raw = request.body.parentPhone;
    const phone = raw === null ? null : normalizePhone(raw);
    if (raw !== null && !phone) return reply.code(400).send({ error: "invalid_parent_phone" });
    const { shivirId, childId } = request.params;
    const updated = await access.updateParentPhone(request.getDecorator<SessionUser>("viewer").id, shivirId, childId, phone);
    if (!updated) return reply.code(404).send({ error: "not_found" });
    return reply.code(204).send();
  });

  app.patch<{ Params: ChildParams; Body: { displayName: string } }>(childPath, {
    bodyLimit: 1024,
    preValidation: async (request, reply) => {
      if (typeof request.body?.displayName !== "string") return reply.code(400).send({ error: "bad_request" });
    },
    schema: {
      params: childParams,
      body: {
        type: "object",
        required: ["displayName"],
        properties: { displayName: displayNameField },
      },
    },
  }, async (request, reply) => {
    const displayName = cleanDisplayName(request.body.displayName);
    if (!displayName) return reply.code(400).send({ error: "bad_request" });

    const accountId = request.getDecorator<SessionUser>("viewer").id;
    const { shivirId, childId } = request.params;
    const child = await access.updateChildName(accountId, shivirId, childId, displayName);
    if (!child) return reply.code(404).send({ error: "not_found" });
    return { child };
  });
};
