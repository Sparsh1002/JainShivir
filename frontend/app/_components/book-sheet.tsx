"use client";

import type { ExtraMessages } from "../_i18n/extra-messages";
import type { LearningMessages } from "../_i18n/learning-messages";
import type { Locale } from "../_i18n/messages";
import { offlineMessages } from "../_i18n/offline-messages";
import { viewerMessages } from "../_i18n/viewer-messages";
import { BookCover, BookProgress, sizeText } from "./book-cover";
import { Icon } from "./icon";
import { KeepRow } from "./keep-row";
import type { Item } from "./library";
import { readPlace } from "./places";
import { fill } from "./resource";
import { Sheet } from "./sheet";

// Everything about one book or video, so the shelf itself stays calm.
export function BookSheet({ item, copy, extra, locale, accountId, saved, working, onSave, onOpen, onPublish, onRemove, onClose }: {
  item: Item; copy: LearningMessages; extra: ExtraMessages["library"]; locale: Locale; accountId: string; saved: boolean; working: boolean;
  onSave: () => void; onOpen: () => void; onPublish: (published: boolean) => void; onRemove: () => void; onClose: () => void;
}) {
  const text = copy.library;
  const viewer = viewerMessages[locale];
  const place = readPlace(accountId, item.id);
  const book = item.kind === "pdf";
  const facts = [text.categories[item.category], text.languages[item.language], book ? "PDF" : item.kind === "video" ? text.video : text.youtube, item.fileSize ? sizeText(item.fileSize) : ""].filter(Boolean).join(", ");
  return (
    <Sheet title={item.title} close={copy.back} onClose={onClose}>
      <div className="book-sheet">
        <div className="book-about">
          <BookCover item={item} />
          <div>
            <p>{facts}</p>
            <p>{item.shivirName}</p>
            {!item.published && <span className="card-badge">{text.draft}</span>}
            {place && book && <p className="book-place"><BookProgress {...place} />{fill(offlineMessages[locale].of, { page: place.at, total: place.total })}</p>}
          </div>
        </div>
        {item.description && <p>{item.description}</p>}
        <button type="button" onClick={onOpen}><Icon name={book ? "book" : "play"} />{book ? place ? fill(viewer.resume, { page: place.at }) : text.read : place ? viewer.resumeVideo : text.watch}</button>
        <ul className="link-list">
          <KeepRow item={item} locale={locale} />
          <li><button type="button" className="link-row" aria-pressed={saved} onClick={onSave}><span className="feature-icon" data-tone="quizzes" data-on={saved || undefined}><Icon name="bookmark" /></span>
            <span className="row-text">{fill(saved ? extra.unsave : extra.save, { title: item.title })}</span></button></li>
        </ul>
        {(item.canPublish || item.canRemove) && (
          <div className="form-actions">
            {item.canPublish && <button type="button" className={item.published ? "secondary" : "gold"} disabled={working} onClick={() => onPublish(!item.published)}>{item.published ? text.unpublish : text.publish}</button>}
            {item.canRemove && <button type="button" className="secondary" data-warn disabled={working} onClick={onRemove}><Icon name="trash" />{text.remove}</button>}
          </div>
        )}
      </div>
    </Sheet>
  );
}
