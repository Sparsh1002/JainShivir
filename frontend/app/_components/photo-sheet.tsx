"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import type { AccountMessages } from "../_i18n/account-messages";
import type { AvatarMessages } from "../_i18n/avatar-messages";
import { placeMessages } from "../_i18n/place-messages";
import { sessionFetch } from "../api-url";
import { Avatar } from "./avatar";
import { AvatarBuilder, avatarCode, avatarDraft, type AvatarDraft } from "./avatar-builder";
import { Icon } from "./icon";
import { PhotoCropper, openPhoto } from "./photo-cropper";
import type { Face, Profile } from "./profile";
import { send } from "./resource";
import { Sheet } from "./sheet";
import { pageLocale, Unsaved } from "./trouble";
import { useSheetPlace } from "./use-sheet-place";

// Three steps in one sheet: where the picture comes from, then either the photo's position or the drawn avatar.
export function PhotoSheet({ profile, face, copy, avatarText, onChange, onClose }: {
  profile: Profile; face: Face; copy: AccountMessages; avatarText: AvatarMessages; onChange: (profile: Profile, message: string) => void; onClose: () => void;
}) {
  const [opened, setOpened] = useState<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState<{ start: AvatarDraft; now: AvatarDraft } | null>(null);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<"unreadable" | "unavailable" | null>(null);
  // The phone's camera came back without a picture. A page is not told whether it was refused, so the gallery is offered either way.
  const [noPicture, setNoPicture] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const text = copy.photo;

  const changed = Boolean(opened) || drawing !== null && JSON.stringify(drawing.now) !== JSON.stringify(drawing.start);
  const mayLeave = () => !changed || window.confirm(avatarText.leave);
  function toChoices() {
    setOpened(null);
    setDrawing(null);
    setProblem(null);
  }
  function back() {
    if (!opened && !drawing) return onClose();
    if (mayLeave()) toChoices();
    return false;
  }
  useSheetPlace(true, back);
  const choosing = !opened && !drawing;
  useEffect(() => {
    const input = camera.current;
    const empty = () => setNoPicture(true);
    input?.addEventListener("cancel", empty);
    return () => input?.removeEventListener("cancel", empty);
  }, [choosing]);

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setNoPicture(false);
    setProblem(null);
    setWorking(true);
    try {
      setOpened(await openPhoto(file));
    } catch {
      setProblem("unreadable");
    }
    setWorking(false);
  }

  // The square is drawn again in the browser, so the location and camera details inside the original file are never sent.
  async function upload(photo: Blob | null) {
    if (!photo) return setProblem("unreadable");
    setProblem(null);
    setWorking(true);
    try {
      const response = await sessionFetch("/profile/photo", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: photo }, 30_000);
      if (!response.ok) throw new Error("Upload failed");
      const saved = await response.json() as { photo: string };
      onChange({ ...profile, photo: saved.photo }, copy.saved);
      onClose();
    } catch {
      setProblem("unavailable");
      setWorking(false);
    }
  }

  async function change(path: string, body: object | undefined, next: Profile, message: string) {
    if (working) return;
    setProblem(null);
    setWorking(true);
    const { ok } = await send(path, body);
    setWorking(false);
    if (!ok) return setProblem("unavailable");
    onChange(next, message);
    onClose();
  }

  function saveAvatar(draft: AvatarDraft) {
    const avatar = avatarCode(draft);
    void change("/profile/avatar", { avatar }, { ...profile, avatar, photo: null }, copy.saved);
  }

  const alert = problem && <p role="alert">{problem === "unreadable" ? text.unreadable : <Unsaved>{copy.unavailable}</Unsaved>}</p>;
  return (
    <Sheet title={opened ? text.crop : drawing ? avatarText.heading : text.heading} close={copy.close} mayClose={mayLeave} onClose={onClose}>
      {opened ? (
        <>
          <PhotoCropper photo={opened} copy={copy} saving={working} onBack={() => { if (mayLeave()) toChoices(); }} onUse={(photo) => void upload(photo)} />
          {alert}
        </>
      ) : drawing ? (
        <AvatarBuilder name={profile.displayName} draft={drawing.now} text={avatarText} copy={copy} photo={Boolean(profile.photo)} working={working} problem={problem !== null}
          ready={changed || Boolean(profile.photo && profile.avatar)} onDraft={(now) => setDrawing({ ...drawing, now })}
          onBack={() => { if (mayLeave()) toChoices(); }} onSave={() => saveAvatar(drawing.now)} />
      ) : (
        <>
          <div className="photo-now" data-tone="family"><Avatar name={profile.displayName} face={face} /></div>
          <div className="photo-sources">
            <button type="button" className="photo-camera" data-tone="home" disabled={working} onClick={() => camera.current?.click()}><Icon name="camera" />{text.camera}</button>
            <button type="button" data-tone="quizzes" disabled={working} onClick={() => gallery.current?.click()}><Icon name="image" />{text.gallery}</button>
            <button type="button" data-tone="shivir" disabled={working} onClick={() => {
              const start = avatarDraft(profile.displayName, profile.avatar);
              setProblem(null);
              setDrawing({ start, now: start });
            }}><Icon name="palette" />{avatarText.heading}</button>
          </div>
          <input ref={camera} type="file" accept="image/*" capture="user" hidden aria-label={text.camera} onChange={(event) => void pick(event)} />
          <input ref={gallery} type="file" accept="image/*" hidden aria-label={text.gallery} onChange={(event) => void pick(event)} />
          {alert}
          {noPicture && <div className="instead" data-tone="library" role="status"><Icon name="image" /><span>{placeMessages[pageLocale()].permissions.camera.instead}</span>
            <button type="button" className="secondary" disabled={working} onClick={() => gallery.current?.click()}>{text.gallery}</button></div>}
          <p className="role-hint">{avatarText.seen}</p>
          {profile.photo && (
            <button type="button" className="auth-link photo-remove" disabled={working}
              onClick={() => void change("/profile/photo/remove", undefined, { ...profile, photo: null }, text.removed)}><Icon name="trash" />{text.remove}</button>
          )}
        </>
      )}
    </Sheet>
  );
}
