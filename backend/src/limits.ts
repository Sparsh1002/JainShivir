import rateLimit from "@fastify/rate-limit";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Redis } from "ioredis";
import type { SessionUser } from "./auth/service.js";

type LimitOptions = { redis?: Redis };

function store(redis: Redis | undefined, nameSpace: string) {
  // skipOnError: Redis blips must not take the whole API offline. OTP still has Postgres quotas.
  return redis ? { redis, nameSpace, skipOnError: true } : {};
}

// A whole camp can share one internet address, so signed-in limits follow the account and never the address.
// With Redis, every API process shares the same counters.
export async function limitAccounts(app: FastifyInstance, { redis }: LimitOptions = {}) {
  await app.register(rateLimit, {
    max: 300, timeWindow: "1 minute", cache: 20_000,
    ...store(redis, "rl:acct:"),
    keyGenerator: (request: FastifyRequest) => request.getDecorator<SessionUser | null>("viewer")?.id ?? request.ip,
  });
}

// Before sign-in there is only the address. This stops floods. The one-time code has its own, much stricter limits.
export async function limitAddresses(app: FastifyInstance, { redis }: LimitOptions = {}) {
  await app.register(rateLimit, {
    max: 900, timeWindow: "1 minute", cache: 20_000,
    ...store(redis, "rl:addr:"),
  });
}

// Runs before anything else, so requests without a valid session are counted too. A whole camp behind one address stays well below it.
// The limiter lives in its own scope because its route settings must not mix with the two above.
export function limitFloods(app: FastifyInstance, { redis }: LimitOptions = {}) {
  type Check = ReturnType<FastifyInstance["createRateLimit"]>;
  let everything: Check | undefined;
  let readiness: Check | undefined;
  app.register(async (scope) => {
    await scope.register(rateLimit, { global: false, cache: 20_000, ...store(redis, "rl:flood:") });
    everything = scope.createRateLimit({ max: 6_000, timeWindow: "1 minute" });
  });
  app.register(async (scope) => {
    await scope.register(rateLimit, { global: false, cache: 20_000, ...store(redis, "rl:ready:") });
    readiness = scope.createRateLimit({ max: 120, timeWindow: "1 minute" });
  });
  app.addHook("onRequest", async (request, reply) => {
    const check = request.routeOptions.url === "/ready" ? readiness : everything;
    if (!check) return;
    const result = await check(request);
    if (!result.isAllowed && result.isExceeded) return reply.code(429).header("Retry-After", result.ttlInSeconds).send({ error: "too_many_requests" });
  });
}

export const perMinute = (max: number) => ({ rateLimit: { max, timeWindow: "1 minute" } });
