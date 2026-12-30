"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { ChatMessages } from "../_i18n/chat-messages";
import type { Locale } from "../_i18n/messages";
import { safeLink, type Reference } from "./companion-text";
import { Icon, type IconName } from "./icon";
import { fill } from "./resource";

const icons: Record<Reference["kind"], IconName> = { verse: "quote", link: "globe", book: "book", video: "video" };
const LibraryItem = dynamic(() => import("./library-item"));

// Shown only when the person asked for a source. The server picks every one from its own lists, and an address is checked once more here.
export function References({ items, sites, copy, locale, accountId, close }: {
  items: Reference[]; sites: string[]; copy: ChatMessages["references"]; locale: Locale; accountId: string; close: string;
}) {
  const [opened, setOpened] = useState<string | null>(null);
  const shown = items.flatMap((item): Reference[] => {
    if (item.kind !== "link") return [item];
    const url = safeLink(item.url, sites);
    return url ? [{ ...item, url }] : [];
  });
  if (!shown.length) return <p className="reply-note">{copy.none}</p>;
  return (
    <div className="chat-references">
      <strong>{copy.title}</strong>
      <ul>
        {shown.map((item) => (
          <li className="chat-reference" key={"id" in item ? item.id : item.title}>
            <Icon name={icons[item.kind]} /><span>{item.title}<small>{copy.kinds[item.kind]}</small></span>
            {item.kind === "link" && <a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={fill(copy.outside, { title: item.title })}>{copy.open}</a>}
            {"id" in item && <button type="button" aria-label={fill(copy.inApp, { title: item.title })} onClick={() => setOpened(item.id)}>{copy.open}</button>}
          </li>
        ))}
      </ul>
      {opened && <LibraryItem id={opened} locale={locale} accountId={accountId} close={close} opening={copy.opening} gone={copy.gone} onClose={() => setOpened(null)} />}
    </div>
  );
}
