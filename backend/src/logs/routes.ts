import type { FastifyPluginAsync } from "fastify";
import type { Redis } from "ioredis";
import { sessionCookieName } from "../auth/routes.js";
import type { AuthService } from "../auth/service.js";
import { limitAccounts, perMinute } from "../limits.js";
import { readBatch } from "./events.js";
import { noteProblem, type Logs } from "./service.js";

type Options = { auth: AuthService; logs: Logs; webOrigins: string[]; redis?: Redis };

const readJson = (body: unknown) => {
  if (typeof body !== "string") return body;
  try { return JSON.parse(body) as unknown; } catch { return null; }
};

// The app reports its use and its errors here, also before sign-in. The answer comes before anything is stored.
export const logRoutes: FastifyPluginAsync<Options> = async (app, { auth, logs, webOrigins, redis }) => {
  app.decorateRequest("viewer", null);
  app.addHook("onRequest", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!webOrigins.includes(request.headers.origin ?? "")) return reply.code(403).send({ error: "forbidden" });
    request.setDecorator("viewer", await auth.getSession(request.cookies[sessionCookieName(auth.mode)]));
  });
  await limitAccounts(app, { redis });

  app.setErrorHandler((error: { statusCode?: number }, request, reply) => {
    noteProblem(request, error);
    const status = error.statusCode && error.statusCode >= 400 && error.statusCode < 500 ? error.statusCode : 503;
    return reply.code(status).send({ error: status === 503 ? "unavailable" : "bad_request" });
  });

  app.post("/app-records", { bodyLimit: 48 * 1024, config: perMinute(60) }, async (request, reply) => {
    // It comes as plain text, which a page that is being closed can still send.
    const batch = readBatch(readJson(request.body));
    if (!batch) return reply.code(400).send({ error: "bad_request" });
    logs.batch(batch, request.getDecorator<{ id: string } | null>("viewer")?.id ?? null);
    return reply.code(204).send();
  });
};
