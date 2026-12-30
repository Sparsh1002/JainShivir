// The size of every cover picture. It has the usual shape of a printed book, and is sharp enough for the largest cover on a phone.
export const coverSize = { width: 360, height: 540 };
export const mostCoverBytes = 120 * 1024;

// Pages shaped like a book fill the cover. An A4 page only loses a little of its empty sides. A wide page, such as a slide, is shown whole in the middle.
export function fitCover(width: number, height: number) {
  const across = coverSize.width / width;
  const down = coverSize.height / height;
  const shape = width / height;
  const fills = shape > 0.63 && shape < 0.75;
  const scale = fills ? Math.max(across, down) : Math.min(across, down);
  return { scale, offsetX: (coverSize.width - width * scale) / 2, offsetY: fills ? 0 : (coverSize.height - height * scale) / 2, fills };
}

type Paper = { fillStyle: unknown; fillRect: (x: number, y: number, width: number, height: number) => void; getImageData: (x: number, y: number, width: number, height: number) => { data: ArrayLike<number> } };

// The space around a wide page gets the colour of the page's own corner.
export function paintEdges(paper: Paper, { offsetX, offsetY, fills }: ReturnType<typeof fitCover>) {
  if (fills) return;
  const { width, height } = coverSize;
  const [red, green, blue] = Array.from(paper.getImageData(Math.ceil(offsetX) + 2, Math.ceil(offsetY) + 2, 1, 1).data);
  paper.fillStyle = `rgb(${red}, ${green}, ${blue})`;
  const left = Math.ceil(offsetX);
  const top = Math.ceil(offsetY);
  if (left > 0) [0, width - left].forEach((x) => paper.fillRect(x, 0, left, height));
  if (top > 0) [0, height - top].forEach((y) => paper.fillRect(0, y, width, top));
}
