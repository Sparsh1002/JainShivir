"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { AccountMessages } from "../_i18n/account-messages";
import { Icon } from "./icon";

const side = 512;
const longestEdge = 1600;
const maxZoom = 4;
type View = { x: number; y: number; zoom: number };
const centered: View = { x: 0, y: 0, zoom: 1 };

function redraw(source: CanvasImageSource, width: number, height: number, turned = false) {
  const canvas = document.createElement("canvas");
  canvas.width = turned ? height : width;
  canvas.height = turned ? width : height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");
  if (turned) {
    context.translate(height, 0);
    context.rotate(Math.PI / 2);
  }
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

// Throws when the browser cannot read the file. A smaller copy keeps dragging smooth with a large camera photo.
export async function openPhoto(file: File) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, longestEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = redraw(bitmap, Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
  bitmap.close();
  return canvas;
}

// Keeps the photo covering the whole square.
function fit(photo: HTMLCanvasElement, { x, y, zoom }: View): View {
  const nextZoom = Math.min(maxZoom, Math.max(1, zoom));
  const scale = side / Math.min(photo.width, photo.height) * nextZoom;
  const roomX = (photo.width * scale - side) / 2;
  const roomY = (photo.height * scale - side) / 2;
  return { x: Math.min(roomX, Math.max(-roomX, x)), y: Math.min(roomY, Math.max(-roomY, y)), zoom: nextZoom };
}

export function PhotoCropper({ photo: opened, copy, saving, onBack, onUse }: {
  photo: HTMLCanvasElement; copy: AccountMessages; saving: boolean; onBack: () => void; onUse: (photo: Blob | null) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const [photo, setPhoto] = useState(opened);
  const [view, setView] = useState(centered);
  const text = copy.photo;

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const scale = side / Math.min(photo.width, photo.height) * view.zoom;
    const width = photo.width * scale;
    const height = photo.height * scale;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, side, side);
    context.imageSmoothingQuality = "high";
    context.drawImage(photo, (side - width) / 2 + view.x, (side - height) / 2 + view.y, width, height);
  }, [photo, view]);

  const change = (update: (current: View) => View) => setView((current) => fit(photo, update(current)));
  const zoomTo = (zoom: (current: number) => number) => change((current) => {
    const next = Math.min(maxZoom, Math.max(1, zoom(current.zoom)));
    return { x: current.x * next / current.zoom, y: current.y * next / current.zoom, zoom: next };
  });

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const before = pointers.current.get(event.pointerId);
    if (!before) return;
    const after = { x: event.clientX, y: event.clientY };
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    pointers.current.set(event.pointerId, after);
    if (other) {
      const spread = Math.hypot(before.x - other.x, before.y - other.y);
      if (spread > 0) zoomTo((zoom) => zoom * Math.hypot(after.x - other.x, after.y - other.y) / spread);
      return;
    }
    const ratio = side / event.currentTarget.getBoundingClientRect().width;
    change((current) => ({ ...current, x: current.x + (after.x - before.x) * ratio, y: current.y + (after.y - before.y) * ratio }));
  }

  function nudge(event: KeyboardEvent) {
    const [x, y] = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[event.key] ?? [0, 0];
    if (!x && !y) return;
    event.preventDefault();
    change((current) => ({ ...current, x: current.x + x, y: current.y + y }));
  }

  const release = (event: PointerEvent) => { pointers.current.delete(event.pointerId); };

  return (
    <>
      <p>{text.cropHint}</p>
      <div className="crop-layout">
        <div className="cropper">
          <canvas ref={canvas} width={side} height={side} tabIndex={0} role="application" aria-label={text.area} onKeyDown={nudge}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
            }}
            onPointerMove={move} onPointerUp={release} onPointerCancel={release}
            onWheel={(event) => zoomTo((zoom) => zoom * (event.deltaY < 0 ? 1.08 : 0.92))} />
        </div>
        <div>
          <div className="cropper-tools">
            <label htmlFor="photo-zoom">{text.zoom}</label>
            <input id="photo-zoom" type="range" min={1} max={maxZoom} step={0.01} value={view.zoom}
              onChange={(event) => zoomTo(() => Number(event.target.value))} />
            <button type="button" className="secondary" onClick={() => {
              setPhoto(redraw(photo, photo.width, photo.height, true));
              setView(centered);
            }}><Icon name="turn" />{text.turn}</button>
          </div>
          <div className="sheet-actions">
            <button type="button" className="secondary" disabled={saving} onClick={onBack}>{text.back}</button>
            <button type="button" aria-busy={saving} disabled={saving} onClick={() => canvas.current?.toBlob(onUse, "image/jpeg", 0.88)}>
              {saving ? copy.saving : text.use}</button>
          </div>
        </div>
      </div>
    </>
  );
}
