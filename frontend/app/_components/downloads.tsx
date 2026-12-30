"use client";

import { learningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { offlineMessages } from "../_i18n/offline-messages";
import { BookCover, BookProgress, sizeText } from "./book-cover";
import { Icon } from "./icon";
import { Kamal } from "./kamal";
import { KeepRow, removeDownload } from "./keep-row";
import type { Item } from "./library";
import { isOlder, keptSize, readWithdrawn, removeBooks, useKept } from "./offline-books";
import { readPlace } from "./places";
import { Loading } from "./placeholders";
import { fill } from "./resource";

// Every book on this phone: in the library, and when the whole app has no internet.
// "documents" is the library's own list when it is there, which knows about downloads that are still on their way and about new editions.
export function Downloads({ locale, accountId, documents = [], onOpen, onBrowse }: { locale: Locale; accountId: string; documents?: Item[]; onOpen: (item: Item) => void; onBrowse?: () => void }) {
  const text = offlineMessages[locale];
  const { categories } = learningMessages[locale].library;
  const { books, busy, problems, withdrawn, ready } = useKept();
  const kept = Object.values(books);
  const newest = (id: string) => documents.find((item) => item.id === id);
  // Still on their way, or stopped, and nothing of them is stored yet.
  const coming = documents.filter(({ id }) => !books[id] && (id in busy || id in problems));
  // A new edition arrives beside the old one, which stays readable until then.
  const updating = kept.flatMap(({ item }) => { const now = newest(item.id); return now && (item.id in busy || isOlder(books[item.id], now)) ? [now] : []; });
  if (!ready) return <Loading shape="people" rows={3} />;
  return (
    <div className="downloads">
      {withdrawn.length > 0 && <div className="inline-notice" role="status"><p>{fill(text.storage.withdrawn, { titles: withdrawn.join(", ") })}</p><button type="button" className="secondary" onClick={readWithdrawn}>{text.storage.noted}</button></div>}
      {[...coming, ...updating].length > 0 && <ul className="link-list downloads-coming">{[...coming, ...updating].map((item) => <li key={item.id}><strong>{item.title}</strong><ul><KeepRow item={item} locale={locale} /></ul></li>)}</ul>}
      {kept.length > 0 ? (
        <>
          <div className="kept-total"><strong>{fill(text.storage.total, { size: sizeText(keptSize(books)) })}</strong>
            <button type="button" className="secondary" onClick={() => { if (window.confirm(text.storage.confirm)) void removeBooks(Object.keys(books)).catch(() => undefined); }}><Icon name="trash" />{text.storage.removeAll}</button></div>
          <ul className="downloads-list">
            {kept.map(({ item, size }) => {
              const place = readPlace(accountId, item.id);
              return (
                <li key={item.id}>
                  <button type="button" className="reading-card" onClick={() => onOpen(item)}><BookCover item={item} small />
                    <span><strong>{item.title}</strong>{place && <BookProgress {...place} />}
                      <small>{[place ? fill(text.of, { page: place.at, total: place.total }) : categories[item.category], sizeText(size)].join(", ")}</small></span></button>
                  <button type="button" className="round-button" aria-label={fill(text.removeOne, { title: item.title })} onClick={() => removeDownload(item, locale)}><Icon name="trash" /></button>
                </li>
              );
            })}
          </ul>
          <p className="role-hint">{text.storage.hint}</p>
        </>
      ) : !coming.length && (
        <div className="empty"><Kamal mood="calm" /><strong>{text.storage.emptyTitle}</strong><p>{text.storage.empty}</p>
          {onBrowse && <button type="button" onClick={onBrowse}><Icon name="book" />{text.storage.browse}</button>}</div>
      )}
    </div>
  );
}
