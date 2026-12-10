// Browser renderer for the asset catalog: draws by assetKey on a canvas.
// Geometry comes from placement() in src/assets/catalog.mjs, the same function
// the Node tests use, so direction and anchoring are tested once for both.
import { loadGameAssets, resolve, placement, fitPlacement, imageUrl, applyLocalPack } from '../assets/catalog.mjs';

const CATALOG_URL = new URL('../../assets/catalog/game-assets.json', import.meta.url);
// Optional, gitignored: sprites the player keeps only on their own machine.
const LOCAL_PACK_URL = new URL('../../local-sprites/pack.json', import.meta.url);
const images = new Map();

export async function loadCatalog(url = CATALOG_URL, { local = true } = {}) {
  const cat = await loadGameAssets(url, async (u) => {
    const r = await fetch(u);
    if (!r.ok) throw new Error(`${r.status} ${u}`);
    return r.json();
  });
  if (!local) return cat;
  try {
    const r = await fetch(LOCAL_PACK_URL, { cache: 'no-cache' });
    if (!r.ok) return cat;
    const out = applyLocalPack(cat, await r.json(), LOCAL_PACK_URL);
    if (out.localApplied?.length) console.info(`sprites locais: ${out.localApplied.length} assetKeys de local-sprites/`);
    out.meta = await loadMeta(out.localApplied ?? []);
    return out;
  } catch {
    return cat;
  }
}

// E1/E2: the client flags of the local sprites (layer, elevation, light,
// phases...), from local-sprites/meta.json. Only for keys the local pack
// draws: the flags describe the client's picture, not the repository's art.
// No file = null, and the map draws as before.
const LOCAL_META_URL = new URL('../../local-sprites/meta.json', import.meta.url);
async function loadMeta(keys) {
  try {
    const r = await fetch(LOCAL_META_URL, { cache: 'no-cache' });
    if (!r.ok) return null;
    const all = (await r.json()).assets ?? {};
    const meta = Object.fromEntries(keys.filter((k) => all[k]).map((k) => [k, all[k]]));
    console.info(`meta local: ${Object.keys(meta).length} assetKeys com flags do cliente`);
    return meta;
  } catch {
    return null;
  }
}

export function imageFor(cat, resolved) {
  const url = imageUrl(cat, resolved).href;
  if (!images.has(url)) {
    images.set(url, new Promise((ok) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => ok(null);
      img.src = url;
    }));
  }
  return images.get(url);
}

function placeholder(ctx, x, y, w, h, label, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#fff';
  ctx.setLineDash([2, 2]);
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = '#fff';
  ctx.font = `${Math.max(7, Math.floor(h / 4))}px system-ui`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2, w - 2);
  ctx.restore();
}

const STATUS_LABEL = {
  'visual-pending': ['pendente', '#6b5b2e'],
  'unknown-key': ['chave?', '#7a2e2e'],
  removed: ['removido', '#7a2e2e'],
  'variant-removed': ['variante?', '#7a2e2e'],
  'sprite-missing': ['sem png', '#7a2e2e'],
};

// Draws one reference at map tile (tx, ty). Returns the resolve() result plus the placement used.
export async function drawRef(ctx, cat, ref, { tx = 0, ty = 0, scale = 1, frame = 0, tile = 16 } = {}) {
  const r = resolve(cat, ref);
  if (r.status !== 'ok') {
    const [label, color] = STATUS_LABEL[r.status] ?? ['?', '#444'];
    placeholder(ctx, tx * tile * scale, ty * tile * scale, tile * scale, tile * scale, label, color);
    return { ...r };
  }
  const img = await imageFor(cat, r);
  const p = r.fit
    ? fitPlacement(r.sprite, { tx, ty, tile, scale, frame, facing: ref.facing })
    : placement(r.sprite, { tx, ty, tile: r.tile, scale, frame, facing: ref.facing });
  if (!img) {
    placeholder(ctx, p.dx, p.dy, p.dw, p.dh, 'sem png', '#7a2e2e');
    return { ...r, status: 'sprite-missing', placement: p };
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (p.flipX) {
    ctx.translate(p.dx + p.dw, p.dy);
    ctx.scale(-1, 1);
    ctx.drawImage(img, p.sx, p.sy, p.sw, p.sh, 0, 0, p.dw, p.dh);
  } else {
    ctx.drawImage(img, p.sx, p.sy, p.sw, p.sh, p.dx, p.dy, p.dw, p.dh);
  }
  ctx.restore();
  return { ...r, placement: p, image: img };
}

// Draws a whole gi.map document, layer by layer.
export async function drawMap(ctx, cat, map, { scale = 1, tile = 16 } = {}) {
  const results = [];
  for (const layer of map.layers) {
    const ps = map.placements.filter((p) => p.layer === layer).sort((a, b) => a.y - b.y || a.x - b.x);
    for (const p of ps) results.push({ ref: p, result: await drawRef(ctx, cat, p, { tx: p.x, ty: p.y, scale, tile }) });
  }
  return results;
}
