"use client";

import { useEffect } from "react";
import { learningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { viewerMessages } from "../_i18n/viewer-messages";
import { stopMusic } from "./ambience";
import { OpenedItem, type Shelf } from "./library";
import { useKept } from "./offline-books";
import { useResource } from "./resource";

// One book or video, opened over the page the person is on. The server decides again whether they may open it.
export default function LibraryItem({ id, locale, accountId, close, opening, gone, onClose }: {
  id: string; locale: Locale; accountId: string; close: string; opening: string; gone: string; onClose: () => void;
}) {
  const { data, failed } = useResource<Shelf>("/library", true, accountId);
  const { books } = useKept();
  // Without internet, a book kept on this phone still opens.
  const item = data ? data.documents.find((other) => other.id === id) : failed ? books[id]?.item : undefined;
  const silent = item?.kind !== undefined && item.kind !== "pdf";
  useEffect(() => { if (silent) stopMusic(); }, [silent]);
  if (item) return <OpenedItem item={item} locale={locale} text={learningMessages[locale].library} viewer={viewerMessages[locale]} accountId={accountId} close={close} onClose={onClose} />;
  return <p className="role-hint" role="status">{data || failed ? gone : opening}</p>;
}
