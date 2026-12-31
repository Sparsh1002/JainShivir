import { randomUUID } from "node:crypto";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import Fastify from "fastify";
import type { Attendance } from "./attendance/service.js";
import { authRoutes } from "./auth/routes.js";
import type { AuthService } from "./auth/service.js";
import type { ChildAccess } from "./children/access.js";
import { childRoutes } from "./children/routes.js";
import type { Modules } from "./modules/routes.js";
import { recordRequests } from "./audit/service.js";
import type { Feedback } from "./feedback/service.js";
import type { Redis } from "ioredis";
import { limitFloods } from "./limits.js";
import { logRoutes } from "./logs/routes.js";
import { describeError } from "./logs/scrub.js";
import { recordProblems, type Logs } from "./logs/service.js";
import type { ParentLinks } from "./parent-links/service.js";
import type { RosterExport } from "./daily-roster/export.js";
import type { Programme } from "./programme/service.js";
import type { ShivirSetup } from "./shivir-setup/service.js";
import type { Companion } from "./companion/service.js";
import type { Ear } from "./companion/listen.js";
import type { Speech } from "./companion/speech.js";
import type { Practice } from "./practice/service.js";
import type { Profiles } from "./profile/service.js";
import type { StaffAccess } from "./staff-roles/service.js";
import type { Tap } from "./tap/service.js";

type AppOptions = {
  webOrigins: string[];
  logger?: boolean;
  trustedProxies?: string[];
  checkDatabase?: () => Promise<void>;
  /** Optional Redis ping for /ready detail; Postgres readiness still decides 200 vs 503. */
  checkRedis?: () => Promise<void>;
  redis?: Redis;
  auth?: AuthService;
  childAccess?: ChildAccess;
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
  logs?: Logs;
};

export function buildApp({
  webOrigins, logger = false, trustedProxies, checkDatabase, checkRedis, redis, auth, childAccess, parentLinks, staffAccess, attendance, tap, modules, profiles, practice, companion, speech, ear, programme, rosterExport, setup, feedback, logs,
}: AppOptions) {
  const app = Fastify({
    trustProxy: trustedProxies?.length ? trustedProxies : false,
    // Made here and never taken from the request. It is in every record of this request, and the app gets it with the reply.
    genReqId: () => randomUUID(),
    // Long enough for a big video on a slow connection. Without it, a request that never ends would be kept open forever.
    requestTimeout: 15 * 60_000,
    logger: logger && {
      serializers: {
        req(request: { method?: string; url?: string }) {
          // Roster searches can contain a child's name.
          return { method: request.method, url: request.url?.split("?", 1)[0] };
        },
        // An error can repeat what someone typed.
        err: describeError as never,
      },
    },
  });

  // The API returns data, never pages. A browser must not guess a type or show a response inside another site.
  app.addHook("onRequest", async (request, reply) => {
    reply.headers({ "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "X-Request-Id": request.id });
  });
  if (logs) recordProblems(app, logs);
  limitFloods(app, { redis });
  if (modules?.audit) recordRequests(app, modules.audit);
  app.register(cors, { origin: webOrigins, credentials: true, methods: ["GET", "HEAD", "POST", "PATCH"], exposedHeaders: ["X-Request-Id"] });
  if (auth) {
    app.register(cookie, { hook: "onRequest" });
    app.register(authRoutes, { prefix: "/auth", auth, webOrigins, staffAccess, audited: Boolean(modules?.audit), redis });
    if (logs) app.register(logRoutes, { auth, logs, webOrigins, redis });
    if (childAccess) app.register(childRoutes, {
      auth, access: childAccess, webOrigins, parentLinks, staffAccess, attendance, tap, modules, profiles, practice, companion, speech, ear, programme, rosterExport, setup, feedback, redis,
    });
  }

  app.get("/health", {
    schema: {
      response: {
        200: {
          type: "object",
          required: ["status"],
          properties: { status: { type: "string", const: "ok" } },
        },
      },
    },
  }, async (_request, reply) => {
    reply.header("Cache-Control", "no-store");
    return { status: "ok" };
  });

  app.get("/ready", async (_request, reply) => {
    reply.header("Cache-Control", "no-store");

    try {
      if (checkDatabase) {
        await checkDatabase();
        let redisOk: boolean | undefined;
        if (checkRedis) {
          try {
            await checkRedis();
            redisOk = true;
          } catch {
            // Postgres is up; Redis is degraded. Rate limits fail open until it returns; OTP still has Postgres quotas.
            redisOk = false;
          }
        }
        return { status: "ready", ...(redisOk !== undefined && { redis: redisOk ? "up" : "down" }) };
      }
    } catch {
      // Do not include database connection details in the response.
    }

    return reply.code(503).send({ status: "not_ready" });
  });

  return app;
}
