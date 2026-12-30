"use client";

import { useState } from "react";
import { offlineMessages } from "../_i18n/offline-messages";
import type { Locale } from "../_i18n/messages";
import { apiUrl } from "../api-url";
import { Icon } from "./icon";
import type { Item } from "./library";
import { DownloadButton } from "./keep-row";
import { useKept } from "./offline-books";
import { readPlace } from "./places";
import { fill } from "./resource";

export const categoryTones: Record<Item["category"], string> = { sutra: "home", stavan: "family", story: "quizzes", lesson: "shivir", other: "library" };
// A small file is not nothing.
export const sizeText = (bytes: number) => `${Math.max(bytes && 0.1, bytes / 1024 / 1024).toFixed(1)} MB`;

// The first page of a book, or a drawn cover with the title when there is no picture. A video always has the drawn one, with a play sign.
// The picture is small and has its own address, so a whole PDF is never loaded for it.
export function BookCover({ item, small }: { item: Item; small?: boolean }) {
  const { coverUrl } = useKept().books[item.id] ?? {};
  const [broken, setBroken] = useState("");
  const src = item.kind !== "pdf" ? null : coverUrl ?? (item.cover ? apiUrl(`/library/${item.id}/cover?v=${item.cover}`).href : null);
  return (
    <span className="cover" data-tone={categoryTones[item.category]} data-kind={item.kind === "pdf" ? "book" : "video"} data-small={small || undefined} aria-hidden="true">
      {src && broken !== src
        // The size is fixed by the styles, and next/image cannot send the login with the request.
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={src} alt="" width={360} height={540} loading="lazy" decoding="async" crossOrigin={src === coverUrl ? undefined : "use-credentials"} draggable={false} onError={() => setBroken(src)} />
        : <span className="cover-drawn"><Icon name={item.kind === "pdf" ? "book" : "play"} />{!small && <strong>{item.title}</strong>}</span>}
    </span>
  );
}

export function BookProgress({ at, total }: { at: number; total: number }) {
  return <span className="book-progress" aria-hidden="true"><i style={{ width: `${Math.min(100, at / total * 100)}%` }} /></span>;
}

// One book on the shelf. The cover opens it, and the three dots open everything else.
export function BookCard({ item, locale, accountId, note, onOpen, onMore }: {
  item: Item; locale: Locale; accountId: string; note: string; onOpen: (item: Item) => void; onMore?: (item: Item) => void;
}) {
  const text = offlineMessages[locale];
  const place = readPlace(accountId, item.id);
  const pages = item.kind === "pdf" && place;
  return (
    <li className="book" data-tone={categoryTones[item.category]}>
      <button type="button" className="book-open" onClick={() => onOpen(item)}>
        <span className="cover-place"><BookCover item={item} /></span>
        <strong>{item.title}</strong>
      </button>
      <DownloadButton item={item} locale={locale} onMore={onMore && (() => onMore(item))} />
      <div className="book-foot">
        <span>{place && <BookProgress {...place} />}<small>{pages ? fill(text.of, { page: pages.at, total: pages.total }) : note}</small></span>
        {onMore && <button type="button" className="round-button" aria-label={fill(text.about, { title: item.title })} onClick={() => onMore(item)}><Icon name="more" /></button>}
      </div>
    </li>
  );
}
