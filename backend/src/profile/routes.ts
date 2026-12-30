import { getCities, isStateCode } from "@vishivish18/india-states-cities";
import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import { normalizeAccountName, normalizeEmail } from "../auth/email.js";
import { normalizePhone } from "../auth/phone.js";
import { cookieOptionsFor, sessionCookieName } from "../auth/routes.js";
import type { AuthService, SessionUser } from "../auth/service.js";
import { isAdultBirthDate } from "../calendar-date.js";
import { perMinute } from "../limits.js";
import { avatarPattern } from "./avatar.js";
import { maxPhotoBytes, photoType, type ProfileDetails, type Profiles } from "./service.js";

type Input = { [Key in keyof ProfileDetails]: string | null };

const accountId = (request: FastifyRequest) => request.getDecorator<SessionUser>("viewer").id;
// null comes first, because type coercion would otherwise turn it into an empty string.
const optional = (maxLength: number) => ({ anyOf: [{ type: "null" }, { type: "string", maxLength }] });
const fields = {
  displayName: { type: "string", minLength: 1, maxLength: 120 }, about: { type: "string", maxLength: 400 },
  birthDate: optional(10), state: optional(2), city: optional(100), contactEmail: optional(254), contactPhone: optional(32),
};

function readDetails(input: Input): ProfileDetails | { error: string } {
  const displayName = normalizeAccountName(input.displayName ?? "");
  if (!displayName) return { error: "invalid_name" };
  const about = (input.about ?? "").normalize("NFC").trim().replace(/\s+/gu, " ");
  if ([...about].length > 160 || /\p{Cc}/u.test(about)) return { error: "invalid_about" };
  if (input.birthDate !== null && !isAdultBirthDate(input.birthDate)) return { error: "invalid_birth_date" };
  const { state, city } = input;
  if ((state === null) !== (city === null) || (state !== null && city !== null && !(isStateCode(state) && getCities(state).includes(city)))) {
    return { error: "invalid_location" };
  }
  const contactEmail = input.contactEmail === null ? null : normalizeEmail(input.contactEmail, "email");
  if (input.contactEmail !== null && !contactEmail) return { error: "invalid_email" };
  const contactPhone = input.contactPhone === null ? null : normalizePhone(input.contactPhone);
  if (input.contactPhone !== null && !contactPhone) return { error: "invalid_phone" };
  return { displayName, about, birthDate: input.birthDate, state, city, contactEmail, contactPhone };
}

// Everything here acts on the signed-in account only. No route takes an account id.
export const profileRoutes: FastifyPluginAsync<{ profiles: Profiles; auth: AuthService }> = async (app, { profiles, auth }) => {
  app.get("/profile", async (request, reply) => await profiles.get(accountId(request)) ?? reply.code(404).send({ error: "not_found" }));

  app.post<{ Body: Input }>("/profile", {
    bodyLimit: 4096,
    // Without this, type coercion would turn a missing value into an empty string.
    preValidation: async (request, reply) => {
      const body = request.body as Partial<Input> | null;
      if (!body || Object.keys(fields).some((key) => {
        const value = body[key as keyof Input];
        return typeof value !== "string" && !(value === null && key !== "displayName" && key !== "about");
      })) return reply.code(400).send({ error: "bad_request" });
    },
    schema: { body: { type: "object", additionalProperties: false, required: Object.keys(fields), properties: fields } },
  }, async (request, reply) => {
    const details = readDetails(request.body);
    if ("error" in details) return reply.code(400).send(details);
    await profiles.save(accountId(request), details);
    return profiles.get(accountId(request));
  });

  app.post<{ Body: { avatar: string } }>("/profile/avatar", {
    bodyLimit: 256,
    schema: {
      body: {
        type: "object", additionalProperties: false, required: ["avatar"],
        properties: { avatar: { type: "string", pattern: avatarPattern } },
      },
    },
  }, async (request, reply) => {
    await profiles.chooseAvatar(accountId(request), request.body.avatar);
    return reply.code(204).send();
  });

  // A phone left unlocked must not be enough, so this needs a code entered in the last ten minutes.
  app.post<{ Body: { confirm: true } }>("/profile/delete", {
    bodyLimit: 256, config: perMinute(5),
    schema: { body: { type: "object", additionalProperties: false, required: ["confirm"], properties: { confirm: { const: true } } } },
  }, async (request, reply) => {
    const sessionCookie = sessionCookieName(auth.mode);
    if (!await auth.signedInRecently(request.cookies[sessionCookie])) return reply.code(403).send({ error: "reauth_required" });
    if (!await profiles.remove(accountId(request))) return reply.code(409).send({ error: "last_super_admin" });
    return reply.clearCookie(sessionCookie, cookieOptionsFor(auth.mode)).code(204).send();
  });

  app.addContentTypeParser(["image/jpeg", "image/png", "image/webp"], { parseAs: "buffer", bodyLimit: maxPhotoBytes },
    (_request, content, done) => done(null, content));
  app.post<{ Body: Buffer }>("/profile/photo", { bodyLimit: maxPhotoBytes }, async (request, reply) => {
    const type = Buffer.isBuffer(request.body) ? photoType(request.body) : null;
    if (!type) return reply.code(400).send({ error: "invalid_photo" });
    return { photo: await profiles.savePhoto(accountId(request), type, request.body) };
  });
  app.post("/profile/photo/remove", async (request, reply) => {
    await profiles.removePhoto(accountId(request));
    return reply.code(204).send();
  });
  app.get("/profile/photo", async (request, reply) => {
    const photo = await profiles.photo(accountId(request));
    if (!photo) return reply.code(404).send({ error: "not_found" });
    return reply.type(photo.contentType).header("Content-Disposition", "inline").header("X-Content-Type-Options", "nosniff").send(photo.content);
  });
};
