import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import type { Redis } from "ioredis";
import { limitAddresses } from "../limits.js";
import { noteProblem } from "../logs/service.js";
import type { StaffAccess } from "../staff-roles/service.js";
import { calendarDateSchema, isAdultBirthDate } from "../calendar-date.js";
import { normalizeAccountName, normalizeEmail, type AuthMode } from "./email.js";
import { normalizePhone } from "./phone.js";
import { demoOtp, profileSeconds, sessionSeconds, signupNoticeVersion, type AuthService, type StartResult } from "./service.js";
import { signupLocations, validateSignupProfile } from "./signup-profile.js";

type AuthOptions = { auth: AuthService; webOrigins: string[]; staffAccess?: StaffAccess; audited?: boolean; redis?: Redis };
export const sessionCookieName = (mode: AuthMode) => mode === "email" ? "__Host-shivir_session" : "shivir_session";
export const cookieOptionsFor = (mode: AuthMode) => ({ path: "/", httpOnly: true, sameSite: "strict", secure: mode === "email" }) as const;
const uuid = "^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$";
const emailField = { type: "string", minLength: 1, maxLength: 254 };
const phoneBody = { type: "object", required: ["phone"], properties: { phone: { type: "string", minLength: 1, maxLength: 32 } } };
const otpBody = {
  type: "object",
  required: ["challengeId", "code"],
  properties: {
    challengeId: { type: "string", pattern: uuid },
    code: { type: "string", pattern: "^[0-9]{6}$" },
  },
};
type Registration = {
  email?: string;
  phone?: string;
  birthDate: string;
  displayName: string;
  adultConfirmed: true;
  noticeVersion: string;
};

function sendOtpStart(reply: FastifyReply, { challengeId, retryAfterSeconds }: StartResult) {
  if (challengeId) return reply.code(202).send({ challengeId, retryAfterSeconds });
  return reply.header("Retry-After", String(retryAfterSeconds)).code(429).send({ error: "try_later", retryAfterSeconds });
}

function requireStrings(...fields: string[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body as Record<string, unknown> | null;
    if (!body || typeof body !== "object" || Array.isArray(body) || fields.some((field) => typeof body[field] !== "string")) {
      return reply.code(400).send({ error: "bad_request" });
    }
  };
}

export const authRoutes: FastifyPluginAsync<AuthOptions> = async (app, { auth, webOrigins, staffAccess, audited: webAudit, redis }) => {
  const sessionCookie = sessionCookieName(auth.mode);
  const profileCookie = auth.mode === "email" ? "__Host-shivir_signup" : "shivir_signup";
  const cookieOptions = cookieOptionsFor(auth.mode);
  const emailMode = auth.fixedDemoOtp ? "email" : auth.mode;
  const emailError = emailMode === "local" ? "demo_email_required" : "invalid_email";

  // The activity log reads who made the request from here.
  app.decorateRequest("viewer", null);
  const remember = async (request: FastifyRequest, token: string | undefined) => {
    if (webAudit) request.setDecorator("viewer", await auth.getSession(token));
  };

  async function signIn(request: FastifyRequest, reply: FastifyReply, result: { token: string }) {
    await remember(request, result.token);
    return reply.setCookie(sessionCookie, result.token, { ...cookieOptions, maxAge: sessionSeconds }).code(204).send();
  }

  await limitAddresses(app, { redis });
  app.addHook("onRequest", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (request.method === "POST" && !webOrigins.includes(request.headers.origin ?? "")) {
      return reply.code(403).send({ error: "forbidden" });
    }
  });

  app.setErrorHandler((error, request, reply) => {
    noteProblem(request, error);
    if (typeof error === "object" && error !== null && "statusCode" in error
      && typeof error.statusCode === "number" && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ error: error.statusCode === 429 ? "too_many_requests" : "bad_request" });
    }
    request.log.error("Authentication operation failed.");
    return reply.code(503).send({ error: "unavailable" });
  });

  app.post<{ Body: { email: string } }>("/otp/start", {
    bodyLimit: 1024,
    preValidation: requireStrings("email"),
    schema: {
      body: {
        type: "object",
        required: ["email"],
        properties: { email: emailField },
      },
    },
  }, async (request, reply) => {
    const email = normalizeEmail(request.body.email, emailMode);
    if (!email) return reply.code(400).send({ error: emailError });
    return sendOtpStart(reply, await auth.start(email, { source: request.ip }));
  });

  app.post<{ Body: { phone: string } }>("/phone/otp/start", {
    bodyLimit: 1024, preValidation: requireStrings("phone"), schema: { body: phoneBody },
  }, async (request, reply) => {
    if (!auth.phoneEnabled) return reply.code(404).send({ error: "phone_unavailable" });
    const phone = normalizePhone(request.body.phone);
    if (!phone) return reply.code(400).send({ error: "invalid_phone" });
    return sendOtpStart(reply, await auth.start(phone, { source: request.ip, channel: "phone" }));
  });

  app.post<{ Body: { phone: string } }>("/phone/link/start", {
    bodyLimit: 1024, preValidation: requireStrings("phone"), schema: { body: phoneBody },
  }, async (request, reply) => {
    await remember(request, request.cookies[sessionCookie]);
    if (!auth.phoneEnabled) return reply.code(404).send({ error: "phone_unavailable" });
    const access = await auth.phoneLinkAccess(request.cookies[sessionCookie]);
    if (!access) return reply.code(401).send({ error: "sign_in_required" });
    if (!access.recentEmail) return reply.code(403).send({ error: "email_reauth_required" });
    const phone = normalizePhone(request.body.phone);
    if (!phone) return reply.code(400).send({ error: "invalid_phone" });
    const current = await auth.currentContacts(access.accountId);
    if (current.phones.includes(phone)) return reply.code(400).send({ error: "same_contact" });
    if (await auth.contactOwnedByOther("phone", phone, access.accountId)) return reply.code(409).send({ error: "contact_taken" });
    return sendOtpStart(reply, await auth.start(phone, { source: request.ip, channel: "phone", linkAccountId: access.accountId }));
  });

  app.post<{ Body: { challengeId: string; code: string } }>("/phone/link/verify", {
    bodyLimit: 1024, preValidation: requireStrings("challengeId", "code"), schema: { body: otpBody },
  }, async (request, reply) => {
    await remember(request, request.cookies[sessionCookie]);
    if (!auth.phoneEnabled) return reply.code(404).send({ error: "phone_unavailable" });
    const access = await auth.phoneLinkAccess(request.cookies[sessionCookie]);
    if (!access) return reply.code(401).send({ error: "sign_in_required" });
    if (!access.recentEmail) return reply.code(403).send({ error: "email_reauth_required" });
    const result = await auth.verify(request.body.challengeId, request.body.code, access.accountId);
    if (!result || (!("linkedPhone" in result) && !("linkedContact" in result))) return reply.code(401).send({ error: "invalid_code" });
    return reply.code(204).send();
  });

  // Add or replace the signed-in email / WhatsApp number after the person enters the code sent there.
  app.post<{ Body: { email?: string; phone?: string } }>("/contact/start", {
    bodyLimit: 1024,
    preValidation: async (request, reply) => {
      const body = request.body as { email?: unknown; phone?: unknown } | null;
      if (!body || (typeof body.email === "string") === (typeof body.phone === "string") ||
        (body.email !== undefined && typeof body.email !== "string") ||
        (body.phone !== undefined && typeof body.phone !== "string")) {
        return reply.code(400).send({ error: "bad_request" });
      }
    },
    schema: { body: { type: "object", properties: { email: emailField, phone: phoneBody.properties.phone } } },
  }, async (request, reply) => {
    await remember(request, request.cookies[sessionCookie]);
    const access = await auth.contactChangeAccess(request.cookies[sessionCookie]);
    if (!access) return reply.code(401).send({ error: "sign_in_required" });
    const { email, phone } = request.body;
    if (phone !== undefined) {
      if (!auth.phoneEnabled) return reply.code(404).send({ error: "phone_unavailable" });
      const destination = normalizePhone(phone);
      if (!destination) return reply.code(400).send({ error: "invalid_phone" });
      const current = await auth.currentContacts(access.accountId);
      if (current.phones.includes(destination)) return reply.code(400).send({ error: "same_contact" });
      if (await auth.contactOwnedByOther("phone", destination, access.accountId)) return reply.code(409).send({ error: "contact_taken" });
      return sendOtpStart(reply, await auth.start(destination, { source: request.ip, channel: "phone", linkAccountId: access.accountId }));
    }
    const destination = normalizeEmail(email!, emailMode);
    if (!destination) return reply.code(400).send({ error: emailError });
    const current = await auth.currentContacts(access.accountId);
    if (current.emails.includes(destination)) return reply.code(400).send({ error: "same_contact" });
    if (await auth.contactOwnedByOther("email", destination, access.accountId)) return reply.code(409).send({ error: "contact_taken" });
    return sendOtpStart(reply, await auth.start(destination, { source: request.ip, channel: "email", linkAccountId: access.accountId }));
  });

  app.post<{ Body: { challengeId: string; code: string } }>("/contact/verify", {
    bodyLimit: 1024, preValidation: requireStrings("challengeId", "code"), schema: { body: otpBody },
  }, async (request, reply) => {
    await remember(request, request.cookies[sessionCookie]);
    const access = await auth.contactChangeAccess(request.cookies[sessionCookie]);
    if (!access) return reply.code(401).send({ error: "sign_in_required" });
    const result = await auth.verify(request.body.challengeId, request.body.code, access.accountId);
    if (!result || (!("linkedContact" in result) && !("linkedPhone" in result))) return reply.code(401).send({ error: "invalid_code" });
    return reply.code(204).send();
  });

  app.post<{ Body: Registration }>("/registration/start", {
    bodyLimit: 2048,
    preValidation: async (request, reply) => {
      if (request.body?.adultConfirmed !== true || request.body.noticeVersion !== signupNoticeVersion) {
        return reply.code(400).send({ error: "signup_notice_required" });
      }
      if ((typeof request.body.email === "string") === (typeof request.body.phone === "string") ||
        (request.body.email !== undefined && typeof request.body.email !== "string") ||
        (request.body.phone !== undefined && typeof request.body.phone !== "string") ||
        (request.body.birthDate !== undefined && typeof request.body.birthDate !== "string") ||
        typeof request.body.displayName !== "string") {
        return reply.code(400).send({ error: "bad_request" });
      }
    },
    schema: {
      body: {
        type: "object",
        required: ["displayName", "adultConfirmed", "noticeVersion", "birthDate"],
        properties: {
          email: emailField,
          phone: phoneBody.properties.phone,
          birthDate: calendarDateSchema,
          displayName: { type: "string", minLength: 1, maxLength: 120 },
          adultConfirmed: { const: true },
          noticeVersion: { const: signupNoticeVersion },
        },
      },
    },
  }, async (request, reply) => {
    const { email, phone, birthDate } = request.body;
    if (phone !== undefined && !auth.phoneEnabled) return reply.code(404).send({ error: "phone_unavailable" });
    const destination = phone !== undefined ? normalizePhone(phone) : normalizeEmail(email!, emailMode);
    if (!destination) return reply.code(400).send({
      error: phone !== undefined ? "invalid_phone" : emailError,
    });
    if (!isAdultBirthDate(birthDate)) {
      return reply.code(400).send({ error: "invalid_birth_date" });
    }
    const displayName = normalizeAccountName(request.body.displayName);
    if (!displayName) return reply.code(400).send({ error: "bad_request" });
    const result = await auth.start(destination, {
      source: request.ip,
      channel: phone === undefined ? "email" : "phone",
      registration: { displayName, noticeVersion: request.body.noticeVersion, birthDate },
    });
    return sendOtpStart(reply, result);
  });

  app.post<{ Body: { email?: string; phone?: string } }>("/registration/contact/start", {
    bodyLimit: 1024,
    preValidation: async (request, reply) => {
      const body = request.body;
      if (!body || (typeof body.email === "string") === (typeof body.phone === "string") ||
        (body.email !== undefined && typeof body.email !== "string") ||
        (body.phone !== undefined && typeof body.phone !== "string")) {
        return reply.code(400).send({ error: "bad_request" });
      }
    },
    schema: {
      body: { type: "object", properties: { email: emailField, phone: phoneBody.properties.phone } },
    },
  }, async (request, reply) => {
    const { email, phone } = request.body;
    if (phone !== undefined && !auth.phoneEnabled) return reply.code(404).send({ error: "phone_unavailable" });
    const destination = phone !== undefined ? normalizePhone(phone) : normalizeEmail(email!, emailMode);
    if (!destination) return reply.code(400).send({ error: phone !== undefined ? "invalid_phone" : emailError });
    return sendOtpStart(reply, await auth.start(destination, {
      source: request.ip, channel: phone === undefined ? "email" : "phone", verifiedSignup: true,
    }));
  });

  app.get<{ Querystring: { state?: string } }>("/registration/locations", {
    schema: { querystring: { type: "object", properties: { state: { type: "string", pattern: "^[A-Z]{2}$" } } } },
  }, async (request, reply) => {
    const locations = signupLocations(request.query.state);
    if (!locations) return reply.code(400).send({ error: "invalid_location" });
    return locations;
  });

  app.post<{ Body: Record<string, unknown> }>("/registration/profile", {
    bodyLimit: 2048,
  }, async (request, reply) => {
    if (!request.body || request.body.adultConfirmed !== true || request.body.noticeVersion !== signupNoticeVersion) {
      return reply.code(400).send({ error: "signup_notice_required" });
    }
    const validation = validateSignupProfile(request.body);
    if ("error" in validation) return reply.code(400).send(validation);
    if (await auth.getSession(request.cookies[sessionCookie])) return reply.code(409).send({ error: "already_signed_in" });
    const result = await auth.finishProfile(request.cookies[profileCookie], validation.profile);
    if (!result) return reply.code(401).send({ error: "profile_verification_expired" });
    if (typeof result === "string") return reply.code(400).send({ error: result });
    reply.clearCookie(profileCookie, cookieOptions);
    return signIn(request, reply, result);
  });

  app.post<{ Body: { challengeId: string; code: string } }>("/otp/verify", {
    bodyLimit: 1024,
    preValidation: requireStrings("challengeId", "code"),
    schema: { body: otpBody },
  }, async (request, reply) => {
    const result = await auth.verify(request.body.challengeId, request.body.code);
    if (result && "profileToken" in result) {
      return reply.setCookie(profileCookie, result.profileToken, { ...cookieOptions, maxAge: profileSeconds })
        .send({ next: "profile" });
    }
    if (!result || !("token" in result)) return reply.code(401).send({ error: "invalid_code" });
    return signIn(request, reply, result);
  });

  app.get("/session", async (request) => {
    const user = await auth.getSession(request.cookies[sessionCookie]);
    const caps = user && staffAccess ? await staffAccess.capabilities(user.id) : null;
    const canManageStaff = Boolean(caps && (caps.superAdmin || caps.centralAdmin || caps.shivirAdmin));
    return {
      user,
      ...(auth.mode === "email" && { mode: auth.mode }),
      ...(auth.fixedDemoOtp && { demoOtp }),
      ...(canManageStaff && { canManageStaff: true }),
      ...(caps && {
        ...(caps.superAdmin && { superAdmin: true }),
        ...(caps.centralAdmin && { centralAdmin: true }),
        ...(caps.quizAdmin && { quizAdmin: true }),
        ...(caps.libraryAdmin && { libraryAdmin: true }),
      }),
      ...(auth.phoneEnabled && { phoneEnabled: true, ...(user && { phoneLinked: await auth.hasPhone(user.id) }) }),
    };
  });

  app.post("/sign-out-others", async (request, reply) => {
    await remember(request, request.cookies[sessionCookie]);
    const signedOut = await auth.signOutOthers(request.cookies[sessionCookie]);
    return signedOut === null ? reply.code(401).send({ error: "sign_in_required" }) : { signedOut };
  });

  app.post("/sign-out", async (request, reply) => {
    await remember(request, request.cookies[sessionCookie]);
    await auth.signOut(request.cookies[sessionCookie]);
    return reply.clearCookie(sessionCookie, cookieOptions).clearCookie(profileCookie, cookieOptions).code(204).send();
  });
};
