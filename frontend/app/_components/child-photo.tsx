"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { accountMessages } from "../_i18n/account-messages";
import { childMessages } from "../_i18n/child-messages";
import type { Locale } from "../_i18n/messages";
import { sessionFetch } from "../api-url";
import { Avatar } from "./avatar";
import { Icon } from "./icon";
import { openPhoto } from "./photo-cropper";
import { send } from "./resource";

// "path" is the child's own address, and "version" changes with every new photo.
type Saved = { path: string; version: string | null | undefined };

// Fetched like other private data, because the photo needs the session.
function useChildPhoto({ path, version }: Saved, active: boolean) {
  const [picture, setPicture] = useState<{ version: string; url: string } | null>(null);
  useEffect(() => {
    if (!version || !active) return;
    const controller = new AbortController();
    let url: string | null = null;
    void (async () => {
      try {
        const response = await sessionFetch(`${path}/photo`, { signal: controller.signal });
        if (!response.ok) return;
        const content = await response.blob();
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(content);
        setPicture({ version, url });
      } catch {
        // The first letter of the name stays when the photo cannot be loaded.
      }
    })();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [path, version, active]);
  return version && picture?.version === version ? picture.url : null;
}

// A long list loads a photo only when its row comes near the screen.
export function ChildFace({ name, ...saved }: Saved & { name: string }) {
  const place = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!place.current || near) return;
    const watcher = new IntersectionObserver((entries) => { if (entries.some(({ isIntersecting }) => isIntersecting)) setNear(true); }, { rootMargin: "200px" });
    watcher.observe(place.current);
    return () => watcher.disconnect();
  }, [near]);
  const photo = useChildPhoto(saved, near);
  return <span className="child-face" ref={place}><Avatar name={name} face={{ photo, avatar: null }} /></span>;
}

// A photo that is chosen but not sent yet. null means that the saved one goes away.
type Chosen = { photo: Blob; url: string } | null;

export function usePhotoDraft(saved: Saved) {
  const [chosen, setChosen] = useState<Chosen | undefined>(undefined);
  const [opened, setOpened] = useState<HTMLCanvasElement | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const shown = useChildPhoto(saved, chosen === undefined);
  const url = chosen?.url;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  return {
    opened, unreadable, changed: chosen !== undefined,
    url: chosen === undefined ? shown : chosen?.url ?? null,
    present: chosen === undefined ? Boolean(saved.version) : chosen !== null,
    async open(file: File) {
      setUnreadable(false);
      try {
        setOpened(await openPhoto(file));
      } catch {
        setUnreadable(true);
      }
    },
    close: () => setOpened(null),
    // The square is drawn again in the browser, so the place and the camera details of the file are never sent.
    use(photo: Blob | null) {
      setOpened(null);
      if (photo) setChosen({ photo, url: URL.createObjectURL(photo) });
      else setUnreadable(true);
    },
    remove: () => { setUnreadable(false); setChosen(saved.version ? null : undefined); },
    reset: () => { setUnreadable(false); setChosen(undefined); },
    // Gives the server's answer, or true when it is saved.
    async save(path: string): Promise<true | "invalid_photo" | "unavailable"> {
      if (chosen === undefined) return true;
      if (chosen === null) return (await send(`${path}/photo/remove`)).ok || "unavailable";
      try {
        const response = await sessionFetch(`${path}/photo`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: chosen.photo }, 30_000);
        return response.ok || (response.status === 400 ? "invalid_photo" : "unavailable");
      } catch {
        return "unavailable";
      }
    },
  };
}
export type PhotoDraft = ReturnType<typeof usePhotoDraft>;

export function PhotoField({ name, photo, locale, working }: { name: string; photo: PhotoDraft; locale: Locale; working: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const text = childMessages[locale];
  const account = accountMessages[locale].photo;
  function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void photo.open(file);
  }
  return (
    <div className="child-photo">
      <button type="button" className="auth-link" disabled={working} onClick={() => input.current?.click()}>
        <Avatar name={name || "?"} face={{ photo: photo.url, avatar: null }} />
        <span><Icon name="camera" />{photo.present ? text.changePhoto : text.addPhoto}</span>
      </button>
      {photo.present && <button type="button" className="auth-link" disabled={working} onClick={photo.remove}>{account.remove}</button>}
      <input ref={input} type="file" accept="image/*" hidden aria-label={text.addPhoto} onChange={pick} />
    </div>
  );
}
