// The app draws a photo at 512 pixels before sending it. This leaves room for other phones and stops picture bombs.
const maxSide = 1024;
const startOfScan = 0xda;
const endOfImage = 0xd9;
// Tables that are needed to draw the picture: Huffman, quantization, and restart interval.
const tables = [0xc4, 0xdb, 0xdd];
// The three kinds of JPEG that browsers show.
const frames = [0xc0, 0xc1, 0xc2];

// Only the parts that draw the picture are copied. The place, the time, the phone, comments, small previews,
// and anything after the end stay behind. null when it is not a whole, small JPEG.
export function cleanJpeg(content: Buffer): Buffer | null {
  if (content[0] !== 0xff || content[1] !== 0xd8) return null;
  const kept = [content.subarray(0, 2)];
  let at = 2;
  let framed = false;
  let scanned = false;
  while (at < content.length) {
    if (content[at] !== 0xff) return null;
    while (content[at + 1] === 0xff) at += 1;
    const marker = content[at + 1];
    if (marker === endOfImage) return scanned ? Buffer.concat([...kept, content.subarray(at, at + 2)]) : null;
    if (at + 4 > content.length) return null;
    const end = at + 2 + content.readUInt16BE(at + 2);
    if (end < at + 4 || end > content.length) return null;
    const part = content.subarray(at, end);
    at = end;

    if (frames.includes(marker)) {
      if (framed || part.length < 9) return null;
      const height = part.readUInt16BE(5);
      const width = part.readUInt16BE(7);
      if (!height || !width || height > maxSide || width > maxSide) return null;
      framed = true;
      kept.push(part);
    } else if (marker === startOfScan) {
      if (!framed) return null;
      // The picture itself has no length. It goes on until a marker that is neither an escaped byte nor a restart.
      for (;;) {
        at = content.indexOf(0xff, at);
        if (at < 0 || at + 1 >= content.length) return null;
        const next = content[at + 1];
        if (next !== 0 && !(next >= 0xd0 && next <= 0xd7)) break;
        at += 2;
      }
      kept.push(content.subarray(end - part.length, at));
      scanned = true;
    } else if (tables.includes(marker) || (marker === 0xee && part.length === 16 && part.toString("latin1", 4, 9) === "Adobe")) {
      // The short Adobe part says how the colours are stored.
      kept.push(part);
    }
  }
  return null;
}
