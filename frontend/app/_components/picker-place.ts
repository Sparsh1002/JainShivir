// Where a picker opens, and what Back does while it is open.
type Box = { left: number; top: number; right: number; bottom: number };
type Size = { width: number; height: number };

const gap = 8;
const edge = 12;

// Under its field, or above it, or beside it. Never over the field and never outside the window. When nothing is high enough,
// it takes the larger side and scrolls.
export function placeBeside(field: Box, size: Size, view: Size) {
  const inside = (value: number, length: number, whole: number) => Math.max(edge, Math.min(value, whole - length - edge));
  const below = view.height - field.bottom - gap - edge;
  const above = field.top - gap - edge;
  const left = inside(field.left, size.width, view.width);
  // Kept inside also when the page is scrolled until the field is out of sight.
  if (size.height <= below) return { side: "below" as const, left, top: inside(field.bottom + gap, size.height, view.height), height: size.height };
  if (size.height <= above) return { side: "above" as const, left, top: inside(field.top - gap - size.height, size.height, view.height), height: size.height };
  const height = Math.min(size.height, view.height - 2 * edge);
  const top = inside(field.top, height, view.height);
  if (view.width - field.right - gap - edge >= size.width) return { side: "right" as const, left: field.right + gap, top, height };
  if (field.left - gap - edge >= size.width) return { side: "left" as const, left: field.left - gap - size.width, top, height };
  return below >= above
    ? { side: "below" as const, left, top: field.bottom + gap, height: Math.max(0, below) }
    : { side: "above" as const, left, top: edge, height: Math.max(0, above) };
}

// On a phone an open picker is one more place in the browser's history with the same address, on top of the place its sheet
// may have (see group-history.ts), so Back closes only the picker.
const isOverPicker = () => (window.history.state as { overPicker?: boolean } | null)?.overPicker === true;
let pickers = 0;
let leaving = false;

// Takes the place away again, also one that a reload left behind. It waits, because one picker can follow another at once.
export function leavePicker() {
  queueMicrotask(() => {
    if (pickers || leaving || !isOverPicker()) return;
    leaving = true;
    window.addEventListener("popstate", () => { leaving = false; }, { once: true });
    window.history.back();
  });
}

export function holdPicker(onBack: () => void) {
  const { history, location } = window;
  const back = () => { if (!isOverPicker()) onBack(); };
  pickers += 1;
  if (!isOverPicker()) history.pushState({ ...history.state, overPicker: true }, "", location.hash);
  window.addEventListener("popstate", back);
  return () => {
    pickers -= 1;
    window.removeEventListener("popstate", back);
    leavePicker();
  };
}
