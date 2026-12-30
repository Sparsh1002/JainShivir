import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const folder = new URL("../public/audio/page/", import.meta.url);
const names = readdirSync(folder).sort();

// The samples of a plain 16-bit WAV with one channel, from -1 to 1.
function readSound(name) {
  const file = readFileSync(new URL(name, folder));
  assert.equal(file.toString("latin1", 0, 4) + file.toString("latin1", 8, 12), "RIFFWAVE", name);
  assert.deepEqual([file.readUInt16LE(20), file.readUInt16LE(22), file.readUInt16LE(34)], [1, 1, 16], name);
  const start = file.indexOf("data", 12, "latin1") + 8;
  const samples = Array.from({ length: (file.length - start) / 2 }, (_, index) => file.readInt16LE(start + index * 2) / 32768);
  return { rate: file.readUInt32LE(24), samples, size: file.length };
}

test("the reader knows every page turn sound, and they stay small", () => {
  const code = readFileSync(new URL("../app/_components/reader-sound.ts", import.meta.url), "utf8");
  assert.deepEqual([...code.matchAll(/public\/audio\/page\/([\w-]+\.wav)/g)].map(([, name]) => name).sort(), names);
  assert.ok(names.length >= 3);
  assert.ok(names.reduce((sum, name) => sum + readSound(name).size, 0) < 100_000);
});

test("every page turn sound is short, quiet, prompt, and free of clicks at its ends", () => {
  for (const name of names) {
    const { rate, samples } = readSound(name);
    const length = samples.length / rate;
    assert.ok(length >= 0.25 && length <= 0.45, `${name} lasts ${length} s`);
    const peak = Math.max(...samples.map(Math.abs));
    assert.ok(peak > 0.03 && peak < 0.13, `${name} peaks at ${peak}`);
    assert.ok(samples.findIndex((value) => Math.abs(value) > peak * 0.1) / rate < 0.03, `${name} starts late`);
    assert.ok(Math.abs(samples[0]) < 0.001 && Math.abs(samples.at(-1)) < 0.001, `${name} clicks`);
  }
});
