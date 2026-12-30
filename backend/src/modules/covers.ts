export const maxCoverBytes = 120 * 1024;
const widest = 800;
const tallest = 1200;

// The size of a JPEG, read from its own header. Null when the bytes are not a complete JPEG.
function jpegSize(content: Buffer) {
  if (content.length < 4 || content.readUInt16BE(0) !== 0xffd8 || content.readUInt16BE(content.length - 2) !== 0xffd9) return null;
  let at = 2;
  while (at + 9 <= content.length) {
    if (content[at] !== 0xff) return null;
    const marker = content[at + 1];
    // A marker can be padded with more 0xff bytes.
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    // The start of a frame, in any of its kinds. C4, C8, and CC are tables.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { width: content.readUInt16BE(at + 7), height: content.readUInt16BE(at + 5) };
    }
    // The picture itself has started without a frame, or a part has no length.
    if (marker === 0xda || marker < 0xc0) return null;
    at += 2 + content.readUInt16BE(at + 2);
  }
  return null;
}

// Trust the bytes, not the type the browser sent. A cover is small, and stands upright like a book.
export function isCover(content: Buffer) {
  if (content.length > maxCoverBytes) return false;
  const size = jpegSize(content);
  return size !== null && size.width >= 100 && size.width <= widest && size.height > size.width && size.height <= tallest;
}
