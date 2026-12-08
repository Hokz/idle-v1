// Catalog sections of the M0 page: every V1 assetKey drawn through the catalog,
// and the test map. With ?selfcheck=1 it also compares every drawn canvas
// pixel-by-pixel with the source PNG (native size, transparency, mirroring,
// anchoring) and writes the result as JSON into #selfcheck.
import { resolve, placement, blit } from '../assets/catalog.mjs';
import { parseMap, checkMap } from '../map/mapfile.mjs';
import { loadCatalog, drawRef, drawMap, imageFor } from './asset-renderer.js';

const MAP_URL = new URL('../../assets/maps/demo.json', import.meta.url);

function pixelsOf(img, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  return { width: w, height: h, data: x.getImageData(0, 0, w, h).data };
}

function sameRegion(a, b) {
  if (a.width !== b.width || a.height !== b.height) return false;
  for (let i = 0; i < a.data.length; i++) if (a.data[i] !== b.data[i]) return false;
  return true;
}

// Renders with the canvas path and with the software path (blit) and compares.
async function verifyDraw(cat, ref, { cols, rows, tx, ty, scale }) {
  const tile = 16;
  const cv = document.createElement('canvas');
  cv.width = cols * tile * scale; cv.height = rows * tile * scale;
  const ctx = cv.getContext('2d');
  const res = await drawRef(ctx, cat, ref, { tx, ty, scale });
  // pending visuals and retired keys must draw a placeholder, not fail
  if (res.status !== 'ok') return { key: ref.key, variant: ref.variant, status: res.status, ok: ['visual-pending', 'removed'].includes(res.status) };
  const src = pixelsOf(res.image, res.image.naturalWidth, res.image.naturalHeight);
  const fb = { width: cv.width, height: cv.height, data: new Uint8ClampedArray(cv.width * cv.height * 4) };
  blit(fb, src, res.placement);
  const got = { width: cv.width, height: cv.height, data: ctx.getImageData(0, 0, cv.width, cv.height).data };
  const nativeOk = res.image.naturalWidth === res.sprite.width * (res.sprite.frames ?? 1) && res.image.naturalHeight === res.sprite.height;
  let transparent = 0;
  for (let i = 3; i < src.data.length; i += 4) if (src.data[i] === 0) transparent++;
  return {
    key: ref.key, variant: ref.variant, facing: ref.facing, status: 'ok',
    native: { width: res.sprite.width, height: res.sprite.height, frames: res.sprite.frames ?? 1 },
    nativeSizeOk: nativeOk, transparentPixels: transparent,
    flipX: res.placement.flipX, cells: res.placement.cells,
    ok: nativeOk && sameRegion(got, fb),
  };
}

export async function renderCatalogSections(root, scale) {
  const cat = await loadCatalog();
  const sec = document.createElement('section');
  sec.id = 'catalog-v1';
  const h = document.createElement('h2');
  h.textContent = `Catálogo V1 por assetKey (${Object.keys(cat.assets).length})`;
  const grid = document.createElement('div');
  grid.className = 'grid';
  for (const key of Object.keys(cat.assets)) {
    const r = resolve(cat, key);
    const fig = document.createElement('figure');
    const cv = document.createElement('canvas');
    const w = r.status === 'ok' ? r.sprite.width : 16, hh = r.status === 'ok' ? r.sprite.height : 16;
    cv.width = w * scale; cv.height = hh * scale;
    cv.className = 'sprite';
    cv.dataset.key = key;
    cv.dataset.status = r.status;
    const ctx = cv.getContext('2d');
    // draw at the anchor tile so multi-cell sprites fit the canvas
    const tx = r.status === 'ok' ? Math.ceil((r.sprite.origin?.x ?? w - 16) / 16) : 0;
    const ty = r.status === 'ok' ? Math.ceil((r.sprite.origin?.y ?? hh - 16) / 16) : 0;
    await drawRef(ctx, cat, { key }, { tx, ty, scale });
    const cap = document.createElement('figcaption');
    cap.textContent = r.status === 'ok' ? key : `${key} (${r.status})`;
    fig.append(cv, cap);
    grid.append(fig);
  }
  sec.append(h, grid);

  const msec = document.createElement('section');
  msec.id = 'catalog-map';
  const mh = document.createElement('h2');
  const map = parseMap(await (await fetch(MAP_URL)).json());
  const issues = checkMap(map, cat);
  mh.textContent = `Mapa de teste (${map.width}x${map.height}, ${map.placements.length} referências, ${issues.length} pendentes/quebradas)`;
  const mcv = document.createElement('canvas');
  mcv.className = 'sprite map';
  mcv.width = map.width * 16 * scale; mcv.height = map.height * 16 * scale;
  await drawMap(mcv.getContext('2d'), cat, map, { scale });
  const note = document.createElement('p');
  note.className = 'note';
  note.textContent = 'Rato em (2,3) virado para leste e em (4,3) para oeste; pedra 2x2 ancorada em (6,4); Carrion Worm em (1,1) e Rotworm em (4,1).';
  msec.append(mh, mcv, note);
  root.prepend(msec, sec);
  return { cat, map, issues };
}

export async function selfCheck(cat, map) {
  const checks = [];
  // every V1 entry and variant at native size and at 3x
  for (const [key, e] of Object.entries(cat.assets)) {
    const refs = [{ key }, ...Object.keys(e.variants ?? {}).map((variant) => ({ key, variant }))];
    for (const ref of refs) {
      const r = resolve(cat, ref);
      const tx = r.status === 'ok' ? Math.ceil((r.sprite.origin?.x ?? r.sprite.width - 16) / 16) : 0;
      const ty = r.status === 'ok' ? Math.ceil((r.sprite.origin?.y ?? r.sprite.height - 16) / 16) : 0;
      for (const scale of [1, 3]) checks.push({ kind: 'entry', scale, ...(await verifyDraw(cat, ref, { cols: tx + 1, rows: ty + 1, tx, ty, scale })) });
    }
  }
  // direction: asymmetric rat, both facings
  for (const facing of ['west', 'east']) checks.push({ kind: 'direction', ...(await verifyDraw(cat, { key: 'creature.rat', facing }, { cols: 3, rows: 3, tx: 1, ty: 1, scale: 2 })) });
  // multi-cell: boulder anchored at (5,5) must cover cells (4..5, 4..5)
  const b = await verifyDraw(cat, { key: 'object.boulder' }, { cols: 8, rows: 8, tx: 5, ty: 5, scale: 1 });
  b.anchorOk = b.cells && b.cells.x0 === 4 && b.cells.y0 === 4 && b.cells.x1 === 5 && b.cells.y1 === 5;
  b.ok = b.ok && b.anchorOk;
  checks.push({ kind: 'multicell', ...b });
  // the rat east must differ from the rat west (the sprite is asymmetric)
  const img = await imageFor(cat, resolve(cat, 'creature.rat'));
  const src = pixelsOf(img, img.naturalWidth, img.naturalHeight);
  let asym = false;
  for (let y = 0; y < 16 && !asym; y++) for (let x = 0; x < 16; x++) {
    if (src.data[(y * src.width + x) * 4 + 3] !== src.data[(y * src.width + 15 - x) * 4 + 3]) { asym = true; break; }
  }
  checks.push({ kind: 'asymmetry', key: 'creature.rat', ok: asym });
  const failed = checks.filter((c) => !c.ok);
  const rendered = [...new Set(checks.filter((c) => c.kind === 'entry' && c.status === 'ok' && c.ok).map((c) => c.key + (c.variant ? `#${c.variant}` : '')))].sort();
  const pending = [...new Set(checks.filter((c) => c.kind === 'entry' && c.status === 'visual-pending').map((c) => c.key))].sort();
  const removed = [...new Set(checks.filter((c) => c.kind === 'entry' && c.status === 'removed').map((c) => c.key))].sort();
  return { ok: failed.length === 0, total: checks.length, failed, renderValidated: rendered, visualPending: pending, removed, mapIssues: checkMap(map, cat) };
}
