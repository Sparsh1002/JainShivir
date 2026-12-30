import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import type { SessionUser } from "../auth/service.js";
import { shivirParams, uuidSchema, type ShivirParams } from "../children/params.js";
import { perMinute } from "../limits.js";
import { cleanText } from "../modules/routes.js";
import { normalizePhone } from "../auth/phone.js";
import type { Contact, ShivirSetup, TapDraft } from "./service.js";

type GroupParams = ShivirParams & { id: string };
type TapParams = ShivirParams & { code: string };

const accountId = (request: FastifyRequest) => request.getDecorator<SessionUser>("viewer").id;
const name = { type: "string", minLength: 1, maxLength: 40 };
const body = (properties: object) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const groupParams = { type: "object", required: ["shivirId", "id"], properties: { shivirId: uuidSchema, id: uuidSchema } };
const tapParams = { type: "object", required: ["shivirId", "code"], properties: { shivirId: uuidSchema, code: { type: "string", pattern: "^[a-z][a-z0-9-]{0,31}$" } } };
const groupBody = body({ name });
const tapBody = body({ nameEn: name, nameHi: name, position: { type: "integer", nullable: true, minimum: 1, maximum: 99 } });
const assignBody = body({ groupId: { ...uuidSchema, nullable: true }, childIds: { type: "array", minItems: 1, maxItems: 100, uniqueItems: true, items: uuidSchema } });
const options = { bodyLimit: 1024, config: perMinute(60) };

function readTap({ nameEn, nameHi, position }: TapDraft): TapDraft | null {
  const names = { nameEn: cleanText(nameEn), nameHi: cleanText(nameHi) };
  return names.nameEn && names.nameHi ? { nameEn: names.nameEn, nameHi: names.nameHi, position } : null;
}

type Result = object | { refused: string } | null;
function answer(reply: FastifyReply, result: Result) {
  if (result && "refused" in result) return reply.code(result.refused === "not_found" ? 404 : 409).send({ error: result.refused });
  return result ? reply.code(201).send(result) : reply.code(204).send();
}
const invalid = (reply: FastifyReply) => reply.code(400).send({ error: "invalid_name" });

export const shivirSetupRoutes: FastifyPluginAsync<{ setup: ShivirSetup }> = async (app, { setup }) => {
  app.get<{ Params: ShivirParams }>("/shivirs/:shivirId/setup", { schema: { params: shivirParams } }, async (request, reply) =>
    await setup.read(accountId(request), request.params.shivirId) ?? reply.code(404).send({ error: "not_found" }));

  app.post<{ Params: ShivirParams; Body: { name: string } }>("/shivirs/:shivirId/groups", { ...options, schema: { params: shivirParams, body: groupBody } }, async (request, reply) => {
    const cleaned = cleanText(request.body.name);
    return cleaned ? answer(reply, await setup.addGroup(accountId(request), request.params.shivirId, cleaned)) : invalid(reply);
  });
  app.patch<{ Params: GroupParams; Body: { name: string } }>("/shivirs/:shivirId/groups/:id", { ...options, schema: { params: groupParams, body: groupBody } }, async (request, reply) => {
    const cleaned = cleanText(request.body.name);
    return cleaned ? answer(reply, await setup.renameGroup(accountId(request), request.params.shivirId, request.params.id, cleaned)) : invalid(reply);
  });
  app.post<{ Params: GroupParams }>("/shivirs/:shivirId/groups/:id/remove", { ...options, schema: { params: groupParams } }, async (request, reply) =>
    answer(reply, await setup.removeGroup(accountId(request), request.params.shivirId, request.params.id)));
  app.post<{ Params: ShivirParams; Body: { groupId: string | null; childIds: string[] } }>("/shivirs/:shivirId/child-groups", {
    ...options, bodyLimit: 8192, schema: { params: shivirParams, body: assignBody },
  }, async (request, reply) => answer(reply, await setup.assign(accountId(request), request.params.shivirId, request.body.groupId, request.body.childIds)));

  app.post<{ Params: ShivirParams; Body: TapDraft }>("/shivirs/:shivirId/tap-types", { ...options, schema: { params: shivirParams, body: tapBody } }, async (request, reply) => {
    const draft = readTap(request.body);
    return draft ? answer(reply, await setup.addTapType(accountId(request), request.params.shivirId, draft)) : invalid(reply);
  });
  app.patch<{ Params: TapParams; Body: TapDraft }>("/shivirs/:shivirId/tap-types/:code", { ...options, schema: { params: tapParams, body: tapBody } }, async (request, reply) => {
    const draft = readTap(request.body);
    return draft ? answer(reply, await setup.editTapType(accountId(request), request.params.shivirId, request.params.code, draft)) : invalid(reply);
  });
  app.post<{ Params: TapParams; Body: { hidden: boolean } }>("/shivirs/:shivirId/tap-types/:code/hidden", {
    ...options, schema: { params: tapParams, body: body({ hidden: { type: "boolean" } }) },
  }, async (request, reply) => answer(reply, await setup.hideTapType(accountId(request), request.params.shivirId, request.params.code, request.body.hidden)));
  app.post<{ Params: TapParams }>("/shivirs/:shivirId/tap-types/:code/remove", { ...options, schema: { params: tapParams } }, async (request, reply) =>
    answer(reply, await setup.removeTapType(accountId(request), request.params.shivirId, request.params.code)));

  app.post<{ Params: ShivirParams; Body: { contact: Contact | null } }>("/shivirs/:shivirId/contact", {
    ...options, schema: {
      params: shivirParams,
      body: body({ contact: { ...body({ name: { ...name, maxLength: 80 }, phone: { type: "string", minLength: 1, maxLength: 32 } }), nullable: true } }),
    },
  }, async (request, reply) => {
    const { contact } = request.body;
    const cleaned = contact && cleanText(contact.name);
    const phone = contact && normalizePhone(contact.phone);
    if (contact && !cleaned) return invalid(reply);
    if (contact && !phone) return reply.code(400).send({ error: "invalid_phone" });
    return answer(reply, await setup.setContact(accountId(request), request.params.shivirId, cleaned && phone ? { name: cleaned, phone } : null));
  });

  app.post<{ Params: ShivirParams; Body: { on: boolean } }>("/shivirs/:shivirId/absence-notices", {
    ...options, schema: { params: shivirParams, body: body({ on: { type: "boolean" } }) },
  }, async (request, reply) => answer(reply, await setup.setAbsenceNotices(accountId(request), request.params.shivirId, request.body.on)));
};
