const running = new WeakSet<HTMLElement>();

// True while the person has words selected in this box. The page must not move away under their finger.
function selecting(box: HTMLElement) {
  const chosen = window.getSelection();
  return Boolean(chosen && !chosen.isCollapsed && chosen.anchorNode && box.contains(chosen.anchorNode));
}

// Moves a box to its end in small steps, one for each frame, for as long as "wanted" says so.
export function followEnd(box: HTMLElement, wanted: () => boolean, atOnce: boolean) {
  if (atOnce) {
    if (wanted()) box.scrollTop = box.scrollHeight;
    return;
  }
  if (running.has(box)) return;
  running.add(box);
  const step = () => {
    const left = box.scrollHeight - box.clientHeight - box.scrollTop;
    if (left < 1 || !box.isConnected || !wanted() || selecting(box)) return void running.delete(box);
    box.scrollTop += Math.max(1, left * 0.14);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
