// Text of the map in the Tibia client's font (M24.2): floating numbers and the
// creatures' names. [OTCLIENT data/setup.otml: animated texts and names use
// "verdana-11px-rounded"; data/fonts/verdana-11px-rounded.otfont: glyph 16x16,
// height 16, spacing -3, space 4 px; texture verdana-11px-rounded_cp1252.png]
//
// The client's font is client art: it is NEVER in the repo. When the player has
// it in local-sprites/fonts/ (gitignored, like the local sprites) it is used as
// a bitmap font; without it, the fallback is canvas "bold 11px Verdana" with a
// 1 px black outline drawn in 8 directions. Always whole pixels.
//
//   const font = createClientFont();  font.load() (optional)
//   font.measure(ctx, text) -> px      font.draw(ctx, text, x, top, color)
export const FONT_FILES = {
  otfont: new URL('../../local-sprites/fonts/verdana-11px-rounded.otfont', import.meta.url),
  png: new URL('../../local-sprites/fonts/verdana-11px-rounded_cp1252.png', import.meta.url),
};
export const FALLBACK_FONT = 'bold 11px Verdana, system-ui, sans-serif';
export const DEFAULTS = { glyphW: 16, glyphH: 16, height: 16, spacing: -3, spaceWidth: 4, firstGlyph: 32 };
const OUTLINE = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

// "glyph-size: 16 16", "height: 16", "spacing: -3 0", "space-width: 4", "first-glyph: 32"
export function parseOtfont(text) {
  const out = { ...DEFAULTS };
  for (const line of String(text).split(/\r?\n/)) {
    const m = line.match(/^\s*([a-z-]+)\s*:\s*(.+?)\s*$/);
    if (!m) continue;
    const nums = m[2].split(/\s+/).map(Number);
    if (m[1] === 'glyph-size' && nums.length >= 2) [out.glyphW, out.glyphH] = nums;
    else if (m[1] === 'height') out.height = nums[0];
    else if (m[1] === 'spacing') out.spacing = nums[0];
    else if (m[1] === 'space-width') out.spaceWidth = nums[0];
    else if (m[1] === 'first-glyph') out.firstGlyph = nums[0];
  }
  return out;
}

// Width of each glyph: its last column with a visible pixel + 1, like OTClient's
// calculateGlyphsWidthsAutomatically. alphaAt(x, y) of the texture.
export function glyphWidths(meta, texW, texH, alphaAt) {
  const perRow = Math.floor(texW / meta.glyphW);
  const widths = new Array(256).fill(0);
  for (let g = meta.firstGlyph; g < 256; g++) {
    const i = g - meta.firstGlyph;
    const gx = (i % perRow) * meta.glyphW, gy = Math.floor(i / perRow) * meta.glyphH;
    if (gy + meta.glyphH > texH) break;
    let w = 0;
    for (let x = meta.glyphW - 1; x >= 0 && !w; x--) for (let y = 0; y < meta.glyphH; y++) if (alphaAt(gx + x, gy + y) > 0) { w = x + 1; break; }
    widths[g] = w;
  }
  widths[32] = meta.spaceWidth;
  return { widths, perRow };
}

const cp1252 = (ch) => { const c = ch.charCodeAt(0); return c < 256 ? c : 63; };

export function createClientFont() {
  let bmp = null; // { img, meta, widths, perRow }
  const cache = new Map(); // `${text}|${color}` -> tinted canvas

  async function load() {
    try {
      const [res, img] = await Promise.all([fetch(FONT_FILES.otfont), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = FONT_FILES.png.href; })]);
      const meta = res.ok ? parseOtfont(await res.text()) : { ...DEFAULTS };
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const data = g.getImageData(0, 0, img.width, img.height).data;
      bmp = { img: c, meta, ...glyphWidths(meta, img.width, img.height, (x, y) => data[(y * img.width + x) * 4 + 3]) };
      cache.clear();
      console.info('fonte do cliente: local-sprites/fonts/verdana-11px-rounded');
    } catch { bmp = null; } // no local font: fallback
  }

  function measure(ctx, text) {
    if (!bmp) { ctx.font = FALLBACK_FONT; return Math.round(ctx.measureText(text).width) + 2; }
    let w = 0;
    for (const ch of text) w += bmp.widths[cp1252(ch)] + bmp.meta.spacing;
    return Math.max(0, w - bmp.meta.spacing);
  }

  function tinted(text, color) {
    const key = `${text}|${color}`;
    let c = cache.get(key);
    if (c) return c;
    const { meta, widths, perRow } = bmp;
    // the white glyphs with their dark border, once
    const glyphs = document.createElement('canvas');
    glyphs.width = Math.max(1, measure(null, text));
    glyphs.height = meta.height;
    const gg = glyphs.getContext('2d');
    let x = 0;
    for (const ch of text) {
      const code = cp1252(ch), i = code - meta.firstGlyph;
      if (i >= 0) gg.drawImage(bmp.img, (i % perRow) * meta.glyphW, Math.floor(i / perRow) * meta.glyphH, meta.glyphW, meta.glyphH, x, 0, meta.glyphW, meta.glyphH);
      x += widths[code] + meta.spacing;
    }
    // the client multiplies the white glyph by the colour; the dark border stays dark.
    // The mask is ONE drawImage: destination-in clears everything outside the image
    // drawn, so masking glyph by glyph left only the last one (names vanished).
    c = document.createElement('canvas');
    c.width = glyphs.width;
    c.height = glyphs.height;
    const g = c.getContext('2d');
    g.drawImage(glyphs, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(glyphs, 0, 0);
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    cache.set(key, c);
    return c;
  }

  // top-left at (x, top), whole pixels
  function draw(ctx, text, x, top, color) {
    x = Math.round(x); top = Math.round(top);
    if (bmp) { ctx.drawImage(tinted(text, color), x, top); return; }
    ctx.font = FALLBACK_FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#000';
    for (const [dx, dy] of OUTLINE) ctx.fillText(text, x + 1 + dx, top + 1 + dy);
    ctx.fillStyle = color;
    ctx.fillText(text, x + 1, top + 1);
  }

  return { load, measure, draw, get bitmap() { return Boolean(bmp); } };
}
