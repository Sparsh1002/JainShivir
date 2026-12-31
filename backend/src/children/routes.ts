import type { FastifyPluginAsync } from "fastify";
import type { Redis } from "ioredis";
import { attendanceRoutes } from "../attendance/routes.js";
import type { Attendance } from "../attendance/service.js";
import { sessionCookieName } from "../auth/routes.js";
import type { AuthService, SessionUser } from "../auth/service.js";
import { normalizeMobile } from "../auth/phone.js";
import { companionRoutes } from "../companion/routes.js";
import type { Companion } from "../companion/service.js";
import type { Ear } from "../companion/listen.js";
import type { Speech } from "../companion/speech.js";
import { feedbackRoutes } from "../feedback/routes.js";
import type { Feedback } from "../feedback/service.js";
import { limitAccounts } from "../limits.js";
import { noteProblem } from "../logs/service.js";
import { moduleRoutes, type Modules } from "../modules/routes.js";
import { parentLinkRoutes } from "../parent-links/routes.js";
import type { ParentLinks } from "../parent-links/service.js";
import { rosterExportRoutes, type RosterExport } from "../daily-roster/export.js";
import { programmeRoutes } from "../programme/routes.js";
import type { Programme } from "../programme/service.js";
import { shivirSetupRoutes } from "../shivir-setup/routes.js";
import type { ShivirSetup } from "../shivir-setup/service.js";
import { practiceRoutes } from "../practice/routes.js";
import type { Practice } from "../practice/service.js";
import { profileRoutes } from "../profile/routes.js";
import type { Profiles } from "../profile/service.js";
import { staffRoleRoutes } from "../staff-roles/routes.js";
import type { StaffAccess } from "../staff-roles/service.js";
import { tapRoutes } from "../tap/routes.js";
import type { Tap } from "../tap/service.js";
import type { ChildAccess } from "./access.js";
import { childDetailRoutes } from "./detail-routes.js";
import { readDetails } from "./details.js";
import { childParams, childPath, groupFilterSchema, registrationPath, shivirParams, uuidSchema, type ChildParams, type ShivirParams } from "./params.js";

type Options = {
  auth: AuthService;
  access: ChildAccess;
  webOrigins: string[];
  parentLinks?: ParentLinks;
  staffAccess?: StaffAccess;
  attendance?: Attendance;
  tap?: Tap;
  modules?: Modules;
  profiles?: Profiles;
  practice?: Practice;
  companion?: Companion;
  speech?: Speech;
  ear?: Ear;
  programme?: Programme;
  rosterExport?: RosterExport;
  setup?: ShivirSetup;
  feedback?: Feedback;
  redis?: Redis;
};
type RegistrationBody = { requestId: string; allowSameName?: boolean; parentPhone: string; parentPhoneConfirmed: true; [detail: string]: unknown };

const parentPhoneField = { type: "string", minLength: 1, maxLength: 32 };

export const childRoutes: FastifyPluginAsync<Options> = async (app, { auth, access, webOrigins, parentLinks, staffAccess, attendance, tap, modules, profiles, practice, companion, speech, ear, programme, rosterExport, setup, feedback, redis }) => {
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
  // Runs after the hook above, because route limits are added to each route.
  await limitAccounts(app, { redis });

  app.setErrorHandler((error, request, reply) => {
    noteProblem(request, error);
    if (typeof error === "object" && error !== null && "statusCode" in error
      && typeof error.statusCode === "number" && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ error: error.statusCode === 429 ? "too_many_requests" : "bad_request" });
    }
    request.log.error("Shivir access operation failed.");
    return reply.code(503).send({ error: "unavailable" });
  });

  app.get("/shivirs", async (request) => ({
    shivirs: await access.listShivirs(request.getDecorator<SessionUser>("viewer").id),
  }));

  if (parentLinks) app.register(parentLinkRoutes, { parentLinks });
  if (staffAccess) app.register(staffRoleRoutes, { staffAccess, authMode: auth.mode });
  if (attendance) app.register(attendanceRoutes, { attendance });
  if (tap) app.register(tapRoutes, { tap });
  if (modules) app.register(moduleRoutes, modules);
  if (profiles) app.register(profileRoutes, { profiles, auth });
  if (practice) app.register(practiceRoutes, { practice });
  if (companion) app.register(companionRoutes, { companion, speech, ear });
  if (programme) app.register(programmeRoutes, { programme });
  if (rosterExport) app.register(rosterExportRoutes, { rosterExport });
  if (setup) app.register(shivirSetupRoutes, { setup });
  if (feedback) app.register(feedbackRoutes, { feedback });
  app.register(childDetailRoutes, { access });

  app.get<{ Params: ShivirParams; Querystring: { search?: string; offset?: number; group?: string; check?: boolean } }>(registrationPath, {
    schema: {
      params: shivirParams,
      querystring: {
        type: "object",
        properties: {
          search: { type: "string", maxLength: 120 },
          offset: { type: "integer", minimum: 0, maximum: 2_147_483_600 },
          group: groupFilterSchema,
          check: { type: "boolean" },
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
      request.query.group,
      request.query.check,
    );
    if (!result) return reply.code(404).send({ error: "not_found" });
    return result;
  });

  app.post<{ Params: ShivirParams; Body: RegistrationBody }>(registrationPath, {
    bodyLimit: 2048,
    preValidation: async (request, reply) => {
      // An own answer, because this is the one thing a person can put right.
      if (request.body?.parentPhone === undefined || request.body.parentPhone === "") {
        return reply.code(400).send({ error: "parent_phone_required" });
      }
      if (typeof request.body.parentPhone !== "string" || request.body.parentPhoneConfirmed !== true
        || (request.body.allowSameName !== undefined && typeof request.body.allowSameName !== "boolean")) {
        return reply.code(400).send({ error: "bad_request" });
      }
    },
    schema: {
      params: shivirParams,
      body: {
        type: "object",
        required: ["displayName", "requestId", "parentPhone", "parentPhoneConfirmed"],
        properties: {
          requestId: uuidSchema, allowSameName: { type: "boolean" }, parentPhone: parentPhoneField, parentPhoneConfirmed: { const: true },
        },
      },
    },
  }, async (request, reply) => {
    const { requestId, allowSameName, parentPhone: typedPhone, parentPhoneConfirmed: _confirmed, ...rest } = request.body;
    const input = readDetails(rest);
    if ("error" in input) return reply.code(400).send(input);
    const { displayName, ...details } = input.details;
    if (!displayName) return reply.code(400).send({ error: "bad_request" });
    const parentPhone = normalizeMobile(typedPhone);
    if (!parentPhone) return reply.code(400).send({ error: "invalid_parent_phone" });
    const result = await access.registerChild(
      request.getDecorator<SessionUser>("viewer").id,
      request.params.shivirId,
      { ...details, displayName, requestId, allowSameName: allowSameName === true, parentPhone },
    );
    if (result.status === "already_registered") return reply.code(409).send({ error: "already_registered", child: result.child });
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
    const phone = raw === null ? null : normalizeMobile(raw);
    if (raw !== null && !phone) return reply.code(400).send({ error: "invalid_parent_phone" });
    const { shivirId, childId } = request.params;
    const result = await access.updateParentPhone(request.getDecorator<SessionUser>("viewer").id, shivirId, childId, phone);
    if (result.status === "not_found") return reply.code(404).send({ error: "not_found" });
    if (result.status === "already_registered") return reply.code(409).send({ error: "already_registered", child: result.child });
    return reply.code(204).send();
  });

  app.post<{ Params: ChildParams }>(`${childPath}/old-links/remove`, { bodyLimit: 256, schema: { params: childParams } }, async (request, reply) => {
    const { shivirId, childId } = request.params;
    const removed = await access.removeOldLinks(request.getDecorator<SessionUser>("viewer").id, shivirId, childId);
    return removed ? reply.code(204).send() : reply.code(404).send({ error: "not_found" });
  });

  app.patch<{ Params: ChildParams }>(childPath, { bodyLimit: 2048, schema: { params: childParams } }, async (request, reply) => {
    const input = readDetails(request.body);
    if ("error" in input) return reply.code(400).send(input);

    const accountId = request.getDecorator<SessionUser>("viewer").id;
    const { shivirId, childId } = request.params;
    const result = await access.updateChild("staff", accountId, shivirId, childId, input.details);
    if (result.status === "not_found") return reply.code(404).send({ error: "not_found" });
    if (result.status === "already_registered") return reply.code(409).send({ error: "already_registered", child: result.child });
    return { child: result.child };
  });
};
