import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import type { SessionUser } from "../auth/service.js";
import { perMinute } from "../limits.js";
import { maxPhotoBytes } from "../profile/service.js";
import type { ChildAccess } from "./access.js";
import { readDetails } from "./details.js";
import { childParams, childPath, type ChildParams } from "./params.js";
import { cleanJpeg } from "./photo.js";

const accountId = (request: FastifyRequest) => request.getDecorator<SessionUser>("viewer").id;
const parentPath = `/parent${childPath}/details`;
const photoPath = `${childPath}/photo`;

// What a parent may see and change about their own child, and the photo, which staff of the Shivir may change too.
// Registered under childRoutes to inherit its session, origin, and no-cache guard. A child that is not theirs answers like one that does not exist.
export const childDetailRoutes: FastifyPluginAsync<{ access: ChildAccess }> = async (app, { access }) => {
  app.get<{ Params: ChildParams }>(parentPath, { config: perMinute(120), schema: { params: childParams } }, async (request, reply) => {
    const child = await access.childDetails(accountId(request), request.params.shivirId, request.params.childId);
    return child ? { child } : reply.code(404).send({ error: "not_found" });
  });

  app.patch<{ Params: ChildParams }>(parentPath, { bodyLimit: 2048, config: perMinute(30), schema: { params: childParams } }, async (request, reply) => {
    const input = readDetails(request.body);
    if ("error" in input) return reply.code(400).send(input);
    const result = await access.updateChild("parent", accountId(request), request.params.shivirId, request.params.childId, input.details);
    if (result.status === "not_found") return reply.code(404).send({ error: "not_found" });
    // The other child is not named here. Only staff may see that.
    if (result.status === "already_registered") return reply.code(409).send({ error: "already_registered" });
    return { child: result.child };
  });

  // A page of the roster shows up to 30 photos, so they have a limit of their own.
  app.get<{ Params: ChildParams }>(photoPath, { config: perMinute(600), schema: { params: childParams } }, async (request, reply) => {
    const content = await access.photo(accountId(request), request.params.shivirId, request.params.childId);
    if (!content) return reply.code(404).send({ error: "not_found" });
    return reply.type("image/jpeg").header("Content-Disposition", "inline").header("X-Content-Type-Options", "nosniff").send(content);
  });

  app.addContentTypeParser("image/jpeg", { parseAs: "buffer", bodyLimit: maxPhotoBytes }, (_request, content, done) => done(null, content));
  app.post<{ Params: ChildParams }>(photoPath, { bodyLimit: maxPhotoBytes, config: perMinute(60), schema: { params: childParams } }, async (request, reply) => {
    const content = Buffer.isBuffer(request.body) ? cleanJpeg(request.body) : null;
    if (!content) return reply.code(400).send({ error: "invalid_photo" });
    const saved = await access.savePhoto(accountId(request), request.params.shivirId, request.params.childId, content);
    return saved ? { photo: saved.photo } : reply.code(404).send({ error: "not_found" });
  });
  app.post<{ Params: ChildParams }>(`${photoPath}/remove`, { bodyLimit: 256, config: perMinute(60), schema: { params: childParams } }, async (request, reply) => {
    const saved = await access.savePhoto(accountId(request), request.params.shivirId, request.params.childId, null);
    return saved ? reply.code(204).send() : reply.code(404).send({ error: "not_found" });
  });
};
