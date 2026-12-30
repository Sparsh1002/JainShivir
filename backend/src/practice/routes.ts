import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import type { SessionUser } from "../auth/service.js";
import { perMinute } from "../limits.js";
import type { Practice } from "./service.js";

const accountId = (request: FastifyRequest) => request.getDecorator<SessionUser>("viewer").id;

export const practiceRoutes: FastifyPluginAsync<{ practice: Practice }> = async (app, { practice }) => {
  app.get("/practice", async (request) => practice.getPractice(accountId(request)));

  app.post<{ Body: { sadhanaDays?: unknown; sadhanaList?: unknown; jaapDays?: unknown; updatedAt?: string } }>("/practice", {
    bodyLimit: 256_000, config: perMinute(60),
    schema: {
      body: {
        type: "object", additionalProperties: false,
        properties: {
          sadhanaDays: { type: "object" },
          sadhanaList: { anyOf: [{ type: "array", items: { type: "string", maxLength: 48 }, maxItems: 20 }, { type: "null" }] },
          jaapDays: { type: "object" },
          updatedAt: { type: "string", maxLength: 40 },
        },
      },
    },
  }, async (request) => practice.savePractice(accountId(request), request.body));

  app.get("/preferences", async (request) => practice.getPreferences(accountId(request)));

  app.post<{ Body: { preferences?: unknown; language?: unknown; theme?: unknown; updatedAt?: string } }>("/preferences", {
    bodyLimit: 16_384, config: perMinute(60),
    schema: {
      body: {
        type: "object", additionalProperties: false,
        properties: {
          preferences: { type: "object" },
          language: { anyOf: [{ type: "string", enum: ["hi", "en", "hinglish"] }, { type: "null" }] },
          theme: { anyOf: [{ type: "string", enum: ["system", "light", "dark"] }, { type: "null" }] },
          updatedAt: { type: "string", maxLength: 40 },
        },
      },
    },
  }, async (request) => practice.savePreferences(accountId(request), request.body));
};
