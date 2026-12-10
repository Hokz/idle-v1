// M20.1: the scene viewport. Every scene draws at the logical resolution
// 480 x 352 (15 x 11 SQM of 32 px); the viewport shows it at scale
//   s = min(available width / 480, available height / 352)
// centred, black around it, always 15:11, never stretched. "Escala inteira"
// rounds s down to a whole number (pixel-perfect); "Preencher" (default) uses
// all the room. Recomputed whenever the area changes size (ResizeObserver).
export const LOGICAL_W = 480;
export const LOGICAL_H = 352;
export const SCALE_MODES = { fill: 'Preencher', integer: 'Escala inteira' };

export function viewportScale(availW, availH, mode = 'fill') {
  const s = Math.min(availW / LOGICAL_W, availH / LOGICAL_H);
  if (!(s > 0)) return 0;
  return mode === 'integer' && s >= 1 ? Math.floor(s) : s;
}

// area: the element whose size is the room available; box: the element sized
// to 480*s x 352*s; onScale(s) is called after each change (the map canvas
// resizes its pixels there).
export function createViewport(area, box, { mode = () => 'fill', onScale = () => {} } = {}) {
  let last = '';
  function fit() {
    const w = area.clientWidth;
    const h = area.clientHeight;
    const s = viewportScale(w, h, mode());
    const key = `${w}x${h}|${s}`;
    if (key === last) return;
    last = key;
    box.style.width = `${LOGICAL_W * s}px`;
    box.style.height = `${LOGICAL_H * s}px`;
    box.style.setProperty('--s', String(s));
    onScale(s);
  }
  const ro = new ResizeObserver(fit);
  ro.observe(area);
  return { fit: () => { last = ''; fit(); }, stop: () => ro.disconnect() };
}
