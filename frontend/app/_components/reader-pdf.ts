import type { PDFDocumentProxy } from "pdfjs-dist";
import { sessionFetch } from "../api-url";
import { coverSize, fitCover, mostCoverBytes, paintEdges } from "./cover-math";

const workerUrl = () => new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();

// The PDF code is a separate download, for when somebody opens or adds a book.
export async function openPdf(data: ArrayBuffer | Uint8Array) {
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdf.GlobalWorkerOptions.workerSrc = workerUrl();
  const support = `${window.location.origin}/pdf`;
  return pdf.getDocument({ data, standardFontDataUrl: `${support}/standard_fonts/`, cMapUrl: `${support}/cmaps/`, wasmUrl: `${support}/wasm/` });
}

// Downloads the PDF code without opening anything, so the phone has it when there is no internet.
export async function warmPdf() {
  const [, worker] = await Promise.all([import("pdfjs-dist/legacy/build/pdf.mjs"), fetch(workerUrl())]);
  if (!worker.ok) throw new Error("No reader");
}

export async function drawCover(book: PDFDocumentProxy) {
  const page = await book.getPage(1);
  const { width, height } = page.getViewport({ scale: 1 });
  const fit = fitCover(width, height);
  const canvas = Object.assign(document.createElement("canvas"), coverSize);
  try {
    await page.render({ canvas, viewport: page.getViewport(fit) }).promise;
    const paper = canvas.getContext("2d");
    if (paper) paintEdges(paper, fit);
    for (const quality of [0.82, 0.6, 0.4]) {
      const picture = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (picture?.type === "image/jpeg" && picture.size <= mostCoverBytes) return picture;
    }
    return null;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

// From the file on the uploader's own device, so nothing is downloaded for it. A file that cannot be drawn gets no picture.
export async function coverOfFile(file: File) {
  try {
    const task = await openPdf(await file.arrayBuffer());
    try {
      return await drawCover(await task.promise);
    } finally {
      void task.destroy();
    }
  } catch {
    return null;
  }
}

// A book without a picture still has its drawn cover, so a failure here is not shown.
export async function sendCover(id: string, picture: Blob | null) {
  if (!picture) return false;
  try {
    return (await sessionFetch(`/library/${id}/cover`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: picture }, 30_000)).ok;
  } catch {
    return false;
  }
}
