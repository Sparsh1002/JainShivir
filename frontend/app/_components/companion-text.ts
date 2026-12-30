export type Piece = { kind: "text" | "bold"; text: string } | { kind: "cite"; id: string };
export type Block = { kind: "paragraph"; pieces: Piece[] } | { kind: "list"; items: Piece[][] };

function readPieces(line: string): Piece[] {
  return line.split(/(\*\*[^*]+\*\*|\[\[[a-z-]+\]\])/).filter(Boolean).map((part): Piece => {
    const cite = /^\[\[([a-z-]+)\]\]$/.exec(part);
    if (cite) return { kind: "cite", id: cite[1] };
    const bold = /^\*\*([^*]+)\*\*$/.exec(part);
    return bold ? { kind: "bold", text: bold[1] } : { kind: "text", text: part };
  });
}

// Replies stay plain text all the way to React, so nothing a model writes can become markup.
export function readReply(reply: string): Block[] {
  // A marker that is still arriving stays hidden until it is whole.
  const text = reply.replace(/\[\[?[a-z-]*\]?$/, "");
  const blocks: Block[] = [];
  // Bold that is still arriving is bold from its first word, so the line does not change when it ends.
  const open = text.slice(text.lastIndexOf("\n") + 1).split("**").length % 2 === 0;
  for (const line of (open ? `${text}**` : text).split("\n")) {
    const item = /^\s*[-*•]\s+(.*)$/.exec(line);
    const last = blocks.at(-1);
    if (item && last?.kind === "list") last.items.push(readPieces(item[1]));
    else if (item) blocks.push({ kind: "list", items: [readPieces(item[1])] });
    else if (line.trim()) blocks.push({ kind: "paragraph", pieces: readPieces(line.trim()) });
  }
  return blocks;
}

export function citedIds(reply: string, known: string[]) {
  return [...new Set([...reply.matchAll(/\[\[([a-z-]+)\]\]/g)].map(([, id]) => id))].filter((id) => known.includes(id));
}

// The server sends these only when the person asked for a source, and only from its own lists.
export type Reference = { kind: "verse"; title: string } | { kind: "link"; title: string; url: string } | { kind: "book" | "video"; id: string; title: string };

// Only https, and only the sites the study texts come from. Anything else is not shown at all.
export function safeLink(address: string, sites: string[]) {
  const url = URL.parse(address);
  return url && url.protocol === "https:" && !url.username && !url.password && sites.some((site) => URL.parse(site)?.host === url.host) ? url.href : null;
}

export function plainReply(reply: string) {
  return reply.replace(/\s*\[\[[a-z-]*\]?\]?/g, "").replaceAll("**", "").trim();
}
