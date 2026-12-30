// Whether the server can be reached, decided by real requests. The browser's own "online" only says that some network is joined.
// "offline": this phone has no internet. "unreachable": it says it has, but nothing answers. "server": the site answers, its server does not.
export type Net = "online" | "offline" | "unreachable" | "server";
// Why something could not be loaded or saved. "slow" also means a connection that broke in the middle.
export type Trouble = Exclude<Net, "online"> | "slow" | "ended" | "denied" | "missing" | "often" | "broken";

// The gateway answers with these while the server behind it is away.
const away = (status: number) => status >= 502 && status <= 504;

export function troubleOfStatus(status: number): Trouble {
  if (away(status)) return "server";
  if (status === 401) return "ended";
  if (status === 403) return "denied";
  if (status === 404 || status === 410) return "missing";
  return status === 429 ? "often" : "broken";
}
// The internet comes back for these by itself, so whatever failed is asked for again.
export const passing = (trouble: Trouble | null | undefined) => trouble === "offline" || trouble === "unreachable" || trouble === "server" || trouble === "slow";

type Answer = { status: number } | null;
type Surroundings = {
  // Asks the server itself, and the site it is served from. Null when nothing answered.
  askServer: () => Promise<Answer>; askSite: () => Promise<Answer>;
  // The browser's own guess.
  joined: () => boolean;
};

export async function look({ askServer, askSite, joined }: Surroundings): Promise<Net> {
  const server = await askServer().catch(() => null);
  if (server && !away(server.status)) return "online";
  if (server || await askSite().catch(() => null)) return "server";
  return joined() ? "unreachable" : "offline";
}

// Often at first, then less often, so a phone left in a pocket is not kept busy.
export const nextLook = (tries: number) => Math.min(30_000, 4_000 * 1.5 ** tries);

export function createConnection(around: Surroundings) {
  let net: Net = "online";
  let looking: Promise<Net> | null = null;
  let tries = 0;
  // Counts every return, so a page can tell that it has to load again.
  let returns = 0;
  const listeners = new Set<() => void>();
  function become(next: Net) {
    if (next === "online") tries = 0;
    if (next === net) return;
    if (next === "online") returns += 1;
    net = next;
    listeners.forEach((listener) => listener());
  }
  // Many requests can fail together. They share one look.
  const check = () => looking ??= look(around).then((next) => {
    looking = null;
    become(next);
    return next;
  });
  return {
    state: () => net,
    returns: () => returns,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    check,
    // Any answer from the server settles it without another request.
    answered: (status: number) => { if (away(status)) void check(); else become("online"); },
    // Used while there is no connection. Says how long to wait before the next one.
    async again() {
      await check();
      return nextLook(tries++);
    },
    async why(problem: unknown): Promise<Trouble> {
      if (typeof problem === "number") return troubleOfStatus(problem);
      const now = await check();
      // The connection is fine now, so this one request was too slow or was cut off.
      return now === "online" ? "slow" : now;
    },
  };
}
