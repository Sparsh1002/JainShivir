"use client";

import { useEffect, useRef, useState } from "react";
import type { DailyMessages } from "../_i18n/daily-messages";
import { Icon } from "./icon";
import { Sadhak, type Look } from "./sadhak";
import { Sheet } from "./sheet";
import { SwitchRow } from "./switch-row";
import { CouldNotLoad } from "./trouble";

const pictureColors = {
  home: ["#f07a1c", "#cf1f4b"], staff: ["#7a35d8", "#c0247f"], library: ["#0a63c9", "#0a7f8c"], shivir: ["#12804a", "#08636b"], night: ["#3b1470", "#8a1a6b"],
} as const;
type PictureColor = keyof typeof pictureColors;
const width = 1080;
const height = 1350;

function wrap(pen: CanvasRenderingContext2D, text: string, room: number) {
  const rows: string[] = [];
  let row = "";
  for (const word of text.split(" ")) {
    const longer = row ? `${row} ${word}` : word;
    if (row && pen.measureText(longer).width > room) {
      rows.push(row);
      row = word;
    } else row = longer;
  }
  return [...rows, row];
}

// The figure takes its colours from the stylesheet, so they are written into a copy before it becomes a picture.
async function pictureOf(figure: SVGSVGElement) {
  const copy = figure.cloneNode(true) as SVGSVGElement;
  const from = figure.querySelectorAll("*");
  copy.querySelectorAll<SVGElement>("*").forEach((element, index) => {
    const style = getComputedStyle(from[index]);
    for (const name of ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "display", "opacity"]) element.style.setProperty(name, style.getPropertyValue(name));
    element.style.animation = "none";
  });
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", "720");
  copy.setAttribute("height", String(720 * figure.viewBox.baseVal.height / figure.viewBox.baseVal.width));
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  return image;
}

type Verse = { lines: string[]; meaning: string; source: string; appName: string };

async function draw(canvas: HTMLCanvasElement, verse: Verse, color: PictureColor, figure: SVGSVGElement | null, current: () => boolean) {
  const style = getComputedStyle(canvas);
  const display = style.getPropertyValue("--display");
  const body = style.getPropertyValue("--body");
  const [person] = await Promise.all([
    figure ? pictureOf(figure).catch(() => null) : null,
    document.fonts.load(`700 60px ${display}`, verse.lines[0]), document.fonts.load(`500 40px ${body}`, verse.meaning),
  ]);
  const pen = canvas.getContext("2d");
  if (!pen || !current()) return;
  const [from, to] = pictureColors[color];
  const paint = pen.createLinearGradient(0, 0, width, height);
  paint.addColorStop(0, from);
  paint.addColorStop(1, to);
  pen.fillStyle = paint;
  pen.fillRect(0, 0, width, height);
  pen.fillStyle = "#ffffff14";
  for (const [x, y, size] of [[960, 90, 260], [90, 1240, 320], [900, 1120, 150]]) {
    pen.beginPath();
    pen.arc(x, y, size, 0, Math.PI * 2);
    pen.fill();
  }
  pen.textAlign = "center";
  pen.fillStyle = "#ffffff";
  const write = (text: string, font: string, line: number, top: number, room = 900) => {
    pen.font = font;
    for (const row of wrap(pen, text, room)) {
      pen.fillText(row, width / 2, top);
      top += line;
    }
    return top;
  };
  let top = 150;
  for (const line of verse.lines) top = write(line, `700 58px ${display}`, 86, top, 990);
  pen.fillStyle = "#ffd98a";
  pen.fillRect(width / 2 - 60, top - 30, 120, 6);
  pen.fillStyle = "#ffffff";
  top = write(verse.meaning, `500 46px ${body}`, 68, top + 66, 900);
  pen.fillStyle = "#ffe7b8";
  top = write(verse.source, `500 32px ${body}`, 46, top + 14);
  const room = height - 110 - top;
  if (person && room > 160) {
    const tall = Math.min(room, 440);
    const wide = tall * person.width / person.height;
    pen.drawImage(person, (width - wide) / 2, height - 105 - tall, wide, tall);
  }
  pen.fillStyle = "#ffffff";
  pen.font = `700 44px ${display}`;
  pen.fillText(verse.appName, width / 2, height - 46);
}

// Turns today's verse into a picture for WhatsApp status and family groups. It is made on the device and never uploaded.
export function VersePicture({ verse, look, copy, onClose }: { verse: Verse; look: Look; copy: DailyMessages["picture"]; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const figure = useRef<HTMLDivElement>(null);
  const [color, setColor] = useState<PictureColor>("staff");
  const [withPerson, setWithPerson] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);

  // A slower earlier drawing must not land on top of the latest choice.
  useEffect(() => {
    let current = true;
    if (canvas.current) {
      draw(canvas.current, verse, color, withPerson ? figure.current?.querySelector("svg") ?? null : null, () => current)
        .then(() => { if (current) { setReady(true); setFailed(false); } }, () => { if (current) setFailed(true); });
    }
    return () => { current = false; };
  }, [verse, color, withPerson, attempt]);

  async function send(share: boolean) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.current?.toBlob(resolve, "image/png"));
    if (!blob) return setFailed(true);
    const file = new File([blob], "jinalya-gatha.png", { type: "image/png" });
    if (share && "canShare" in navigator && navigator.canShare({ files: [file] })) {
      // Closing the share window is not an error.
      return navigator.share({ files: [file] }).catch(() => undefined);
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }

  return (
    <Sheet title={copy.heading} close={copy.close} onClose={onClose}>
      <div className="verse-picture">
        <canvas ref={canvas} data-wait={!ready || undefined} width={width} height={height} role="img" aria-label={`${verse.lines.join(" ")} ${verse.meaning}`} />
        <div className="verse-figure" ref={figure} aria-hidden="true"><Sadhak look={look} pose="vandan" /></div>
        <fieldset className="swatches"><legend>{copy.color}</legend>
          {(Object.keys(pictureColors) as PictureColor[]).map((value) => (
            <label key={value}><input type="radio" name="picture-color" aria-label={copy.colors[value]} checked={color === value} onChange={() => setColor(value)} />
              <span style={{ background: `linear-gradient(135deg, ${pictureColors[value].join(", ")})` }} /></label>
          ))}
        </fieldset>
        <ul className="link-list"><SwitchRow icon="person" tone="family" label={copy.person} hint={copy.personHint} checked={withPerson} onToggle={() => setWithPerson(!withPerson)} /></ul>
        {failed && <CouldNotLoad small trouble="broken" onRetry={() => setAttempt((value) => value + 1)}>{copy.failed}</CouldNotLoad>}
        <div className="form-actions">
          <button type="button" className="gold" disabled={!ready} onClick={() => void send(true)}><Icon name="share" />{copy.share}</button>
          <button type="button" className="secondary" disabled={!ready} onClick={() => void send(false)}><Icon name="download" />{copy.save}</button>
        </div>
      </div>
    </Sheet>
  );
}