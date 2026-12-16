import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import Fastify from "fastify";
import type { Attendance } from "./attendance/service.js";
import { authRoutes } from "./auth/routes.js";
import type { AuthService } from "./auth/service.js";
import type { ChildAccess } from "./children/access.js";
import { childRoutes } from "./children/routes.js";
import type { ParentLinks } from "./parent-links/service.js";
import type { StaffAccess } from "./staff-roles/service.js";
import type { Tap } from "./tap/service.js";

type AppOptions = {
  webOrigins: string[];
  logger?: boolean;
  trustedProxies?: string[];
  checkDatabase?: () => Promise<void>;
  auth?: AuthService;
  childAccess?: ChildAccess;
  parentLinks?: ParentLinks;
  staffAccess?: StaffAccess;
  attendance?: Attendance;
  tap?: Tap;
};

export function buildApp({
  webOrigins, logger = false, trustedProxies, checkDatabase, auth, childAccess, parentLinks, staffAccess, attendance, tap,
}: AppOptions) {
  const app = Fastify({
    trustProxy: trustedProxies?.length ? trustedProxies : false,
    logger: logger && {
      serializers: {
        req(request: { method?: string; url?: string }) {
          // Roster searches can contain a child's name.
          return { method: request.method, url: request.url?.split("?", 1)[0] };
        },
      },
    },
  });

  app.register(cors, { origin: webOrigins, credentials: true, methods: ["GET", "HEAD", "POST", "PATCH"] });
  if (auth) {
    app.register(cookie, { hook: "onRequest" });
    app.register(authRoutes, { prefix: "/auth", auth, webOrigins, staffAccess });
    if (childAccess) app.register(childRoutes, {
      auth, access: childAccess, webOrigins, parentLinks, staffAccess, attendance, tap,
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
        return { status: "ready" };
      }
    } catch {
      // Do not include database connection details in the response.
    }

    return reply.code(503).send({ status: "not_ready" });
  });

  return app;
}
