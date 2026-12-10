// The light map (E3), as the client does it [OTCLIENT src/client/lightview.cpp]:
// a small canvas filled with the ambient light, one radial glow per light
// source added on top ('lighter'), then laid over the scene with 'multiply'.
// It is a quarter of the view on each side and scaled up smooth: cheap, and
// a glow has no hard edges anyway. Redrawn only when a source, the ambient or
// the camera changed.
import { from8bit } from '../data/colors.js';

export const LIGHT_DOWNSCALE = 4; // logical px per light-map px

const rgb = (c) => [1, 3, 5].map((i) => parseInt(from8bit(c).slice(i, i + 2), 16));

// The ambient colour at a level 0..255: the 8-bit colour dimmed by the level.
export function ambientRgb(level, color) {
  return rgb(color).map((v) => Math.round((v * level) / 255));
}

// What the light map shows, as a key: same key, same picture (positions to
// the light map's own pixel: a glow moving less than that is not redrawn).
// sources: [{ x, y (logical px of the glow's centre), brightness, color }]
export function lightKey(sources, ambient, scale, w, h) {
  return `${ambient}|${scale}|${w}x${h}|${sources.map((s) => `${Math.round(s.x / LIGHT_DOWNSCALE)},${Math.round(s.y / LIGHT_DOWNSCALE)},${s.brightness},${s.color}`).join(';')}`;
}

// createLight(makeCanvas): { draw(ctx, sources, opts) } draws the light map
// over ctx (in logical px, whatever its transform). Does nothing when off or
// at full ambient light: then the scene is exactly the scene.
export function createLight(makeCanvas) {
  let cv = null, key = null, redraws = 0;
  function draw(ctx, sources, { ambient, color, scale, on, sqmPx, w, h }) {
    if (!on || ambient >= 255) return false;
    const lw = Math.max(1, Math.ceil(w / LIGHT_DOWNSCALE)), lh = Math.max(1, Math.ceil(h / LIGHT_DOWNSCALE));
    if (!cv) cv = makeCanvas();
    if (cv.width !== lw || cv.height !== lh) { cv.width = lw; cv.height = lh; key = null; }
    const k = lightKey(sources, ambient, scale, w, h);
    if (k !== key) {
      key = k;
      redraws++;
      const l = cv.getContext('2d');
      l.setTransform(1 / LIGHT_DOWNSCALE, 0, 0, 1 / LIGHT_DOWNSCALE, 0, 0);
      l.globalCompositeOperation = 'source-over';
      const [r, g, b] = ambientRgb(ambient, color);
      l.fillStyle = `rgb(${r},${g},${b})`;
      l.fillRect(0, 0, w, h);
      l.globalCompositeOperation = 'lighter';
      for (const s of sources) {
        const rad = s.brightness * sqmPx * scale;
        if (rad <= 0) continue;
        const [sr, sg, sb] = rgb(s.color);
        const grad = l.createRadialGradient(s.x, s.y, 0, s.x, s.y, rad);
        grad.addColorStop(0, `rgba(${sr},${sg},${sb},1)`);
        grad.addColorStop(1, `rgba(${sr},${sg},${sb},0)`);
        l.fillStyle = grad;
        l.fillRect(s.x - rad, s.y - rad, rad * 2, rad * 2);
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cv, 0, 0, w, h);
    ctx.restore();
    return true;
  }
  return { draw, get redraws() { return redraws; } };
}
