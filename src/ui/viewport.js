// The scene viewport (M20.1, rewritten in M22.6). The canvas fills the whole
// area the frame leaves for the scene, with no black bands, and every sprite is
// drawn at a WHOLE number of device pixels per logical pixel (pixel-perfect):
//   dpr = devicePixelRatio
//   k   = max(1, floor(min(areaW*dpr / 480, areaH*dpr / 352)))
// so at least 15 x 11 SQM of 32 px always fit. Room beyond that shows MORE MAP
// (the camera stays on the character), never a bigger zoom. The player may pick
// a fixed zoom (1x, 2x, 3x) in Opções, limited to what still shows 15 x 11.
// The size of the screen never reaches the engine: only the drawing changes.
export const LOGICAL_W = 480; // 15 SQM of 32 px: the least the scene shows
export const LOGICAL_H = 352; // 11 SQM
export const SQM = 32;
export { ZOOM_MODES } from '../data/prefs.js';

// The largest whole scale that still fits 15 x 11 SQM (never below 1).
export function autoScale(areaW, areaH, dpr = 1) {
  const k = Math.floor(Math.min((areaW * dpr) / LOGICAL_W, (areaH * dpr) / LOGICAL_H));
  return Math.max(1, Number.isFinite(k) ? k : 1);
}

// The scale for a zoom choice: 'auto' or 1/2/3, capped by autoScale.
export function integerScale(areaW, areaH, dpr = 1, zoom = 'auto') {
  const auto = autoScale(areaW, areaH, dpr);
  const n = Number(zoom);
  return zoom === 'auto' || !(n >= 1) ? auto : Math.min(Math.floor(n), auto);
}

// Everything the canvas needs for an area of areaW x areaH CSS px:
// device size of the canvas, scale k, and the SQM visible (+1 on each axis for
// the cell cut at the edges while walking).
export function viewportFor(areaW, areaH, dpr = 1, zoom = 'auto') {
  const k = integerScale(areaW, areaH, dpr, zoom);
  const devW = Math.max(1, Math.round(areaW * dpr));
  const devH = Math.max(1, Math.round(areaH * dpr));
  return { k, dpr, cssW: areaW, cssH: areaH, devW, devH, cols: Math.ceil(devW / (SQM * k)) + 1, rows: Math.ceil(devH / (SQM * k)) + 1 };
}

// area: the element whose size is the room for the scene; box: the element that
// holds the canvases (fills the area). onResize(v) gets viewportFor(...) after
// each change (the canvases take its device size there). Recomputed whenever
// the area changes size (ResizeObserver) or fit() is called (zoom changed).
export function createViewport(area, box, { zoom = () => 'auto', dpr = () => globalThis.devicePixelRatio || 1, onResize = () => {} } = {}) {
  let last = '';
  function fit() {
    const w = area.clientWidth;
    const h = area.clientHeight;
    if (!w || !h) return;
    const v = viewportFor(w, h, dpr(), zoom());
    const key = `${w}x${h}|${v.dpr}|${v.k}`;
    if (key === last) return;
    last = key;
    box.style.width = `${w}px`;
    box.style.height = `${h}px`;
    box.style.setProperty('--k', String(v.k));
    onResize(v);
  }
  const ro = new ResizeObserver(fit);
  ro.observe(area);
  return { fit: () => { last = ''; fit(); }, stop: () => ro.disconnect() };
}
