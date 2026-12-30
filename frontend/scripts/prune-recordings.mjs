// Keep only Navkar recordings listed by voice-texts.mjs; rewrite recorded.json; delete other mp3s.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { entryOf, wanted } from "./voice-texts.mjs";

const root = fileURLToPath(new URL("../public/audio/v6/", import.meta.url));
const recordedPath = fileURLToPath(new URL("../app/_i18n/recorded.json", import.meta.url));
const keep = new Set([...wanted.values()].map((item) => entryOf(item)));
const recorded = Object.fromEntries([...wanted].map(([key, item]) => [key, entryOf(item)]));
writeFileSync(recordedPath, `${JSON.stringify(recorded, null, 2)}\n`);

let removed = 0;
for (const voice of ["woman", "man"]) {
  const dir = `${root}${voice}`;
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".mp3")) continue;
    const file = name.slice(0, -4);
    if (keep.has(file)) continue;
    rmSync(`${dir}/${name}`);
    removed++;
  }
}
console.log(`Kept ${keep.size} Navkar clip(s) per voice. Removed ${removed} unused mp3 files. Updated recorded.json.`);
