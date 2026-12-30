// Error messages can repeat what someone typed. What leaves this file cannot contain it.

const longestMessage = 300;
const mostFrames = 12;
const engineErrors = new Set(["TypeError", "ReferenceError", "RangeError", "SyntaxError", "EvalError", "URIError", "InternalError",
  "AbortError", "TimeoutError", "NetworkError", "NotAllowedError", "NotFoundError", "NotReadableError", "NotSupportedError", "InvalidStateError",
  "QuotaExceededError", "SecurityError", "DataCloneError", "ChunkLoadError"]);
// The only messages kept from other errors in a browser, and only this part of them.
const knownMessages = /^(Minified React error #\d{1,4}|Loading (?:CSS )?chunk [\w-]{1,40} failed|Failed to load chunk|Hydration failed|Script error\.?)/;

// Quoted parts go from the first quote to the last, because typed text can contain quotes too.
export function scrubMessage(message: string) {
  return message.slice(0, 4_000)
    // These repeat the refused text without quotes.
    .replace(/(Invalid regular expression|URL constructor|Invalid language tag)[\s\S]*/i, "$1")
    .replace(/\((reading|setting|evaluating) '([A-Za-z_$][\w$.]{0,60})'\)/g, "($1 $2)")
    .replace(/"[\s\S]*"|"[\s\S]*$/, "(hidden)")
    .replace(/[“”«»`][\s\S]*/, "(hidden)")
    .replace(/(^|[^\w])'[\s\S]*('(?!\w)|$)/, "$1(hidden)")
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, "(address)")
    .replace(/\S*[?&][^\s=]+=\S*/g, "(address)")
    .replace(/\S+@\S+/g, "(email)")
    // A secret can have several parts, so nothing after such a word stays.
    .replace(/(?<!status )\b(pass(?:word|wd|code)?|secret|token|cookie|authorization|bearer|api[-_ ]?key|key|code|otp|session)\b[\s\S]+/i, "$1 (hidden)")
    .replace(/\+?\d[\d\s().-]{4,}\d/g, "(number)")
    .replace(/\d{5,}/g, "(number)")
    .replace(/[A-Za-z0-9_+/=.-]{24,}/g, (word) => /^[a-z]+(?:_[a-z]+)+$/.test(word) ? word : "(hidden)")
    // Technical messages are in English. Names and questions in Hindi are not.
    .replace(/[^\x20-\x7e]+/g, " ").replace(/\s+/g, " ").trim().slice(0, longestMessage);
}

// Every line is written again from its parts: the function, the file, and the place. Anything that is not such a line is left out.
export function scrubStack(stack: string) {
  const lines: string[] = [];
  for (const line of stack.slice(0, 20_000).split("\n")) {
    const match = /^\s*at (?:(.{1,80}?) \()?(?:async )?(\S+?):(\d{1,7}):(\d{1,7})\)?\s*$/.exec(line) ?? /^([^@\s]{0,80})@(\S+?):(\d{1,7}):(\d{1,7})$/.exec(line.trim());
    if (!match) continue;
    const [, name = "", address, row, column] = match;
    const file = /([\w.~-]{1,80}\.(?:js|mjs|cjs|ts|mts|tsx|jsx))$/.exec(address.split(/[?#]/, 1)[0].replaceAll("\\", "/"))?.[1] ?? /^node:[\w/]{1,60}$/.exec(address)?.[0];
    if (!file) continue;
    lines.push(`${/^[\w$.<>[\] ]{1,80}$/.test(name) ? `${name} ` : ""}${file}:${row}:${column}`);
    if (lines.length === mostFrames) break;
  }
  return lines.join("\n").slice(0, 2_000);
}

export type Described = { name: string; message: string; stack: string };
const cleanName = (value: unknown) => typeof value === "string" && /^[A-Za-z]\w{0,59}$/.test(value) ? value : "Error";
const word = (value: unknown) => typeof value === "string" && /^\w{1,63}$/.test(value) ? value : null;

// PostgreSQL puts the refused value into "detail" and "where", so those are never read. Its code and the name of the rule say enough.
export function describeError(error: unknown): Described {
  if (!(error instanceof Error)) return { name: "Error", message: "", stack: "" };
  const { code, constraint, table } = error as Error & Record<string, unknown>;
  const facts = [word(code), word(constraint) ?? word(table)].filter(Boolean).join(" ");
  return { name: cleanName(error.name), message: [facts, scrubMessage(error.message)].filter(Boolean).join(": ").slice(0, longestMessage), stack: scrubStack(error.stack ?? "") };
}

// A browser's own errors have fixed wording. Any other error could say anything, so only its name and place are kept.
export function describeBrowserError(input: Described): Described {
  const name = cleanName(input.name);
  const message = knownMessages.exec(input.message)?.[1] ?? (engineErrors.has(name) ? scrubMessage(input.message) : "");
  return { name, message, stack: scrubStack(input.stack) };
}

// The part of an internet address that is shared by a whole neighbourhood of connections.
export function shortenAddress(address: string) {
  const v4 = /(?:^|:)(\d{1,3}\.\d{1,3}\.\d{1,3})\.\d{1,3}$/.exec(address);
  if (v4) return `${v4[1]}.0/24`;
  const [start, end] = address.toLowerCase().split("%", 1)[0].split("::");
  if (!/^[0-9a-f:]*$/.test(start) || !address.includes(":")) return null;
  const groups = start ? start.split(":") : [];
  while (end !== undefined && groups.length < 3) groups.push("0");
  return `${groups.slice(0, 3).join(":")}::/48`;
}
