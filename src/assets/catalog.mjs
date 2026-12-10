// Asset catalog contract (gi.game-assets 1.x). Pure module: no DOM, no fetch.
// Used by the game, by the future Map/Assets editors and by the Node tests.
//
// Three identities are kept apart:
//   assetKey  -> stable game identity ("creature.rat"); what saves and maps store
//   source    -> reference-catalog identity (class + id); lives in Global-Idle_Assets, not here
//   visual    -> physical location (pack + sprite in that pack's manifest); may move freely

export const FORMAT = 'gi.game-assets';
export const SUPPORTED_MAJOR = 1;
export const KEY_RE = /^(creature|boss|item|tile|object|outfit|effect|missile|ui|spell)\.[a-z0-9_]+$/;

export class IncompatibleVersionError extends Error {
  constructor(found, expected) {
    super(`incompatible catalog: ${found} (this reader understands ${expected}.x)`);
    this.name = 'IncompatibleVersionError';
    this.found = found;
  }
}

export function parseVersion(v) {
  const m = /^(\d+)\.(\d+)$/.exec(String(v ?? ''));
  if (!m) return null;
  return { major: Number(m[1]), minor: Number(m[2]) };
}

// Reads a game-assets document. A different major version is refused; a newer
// minor version is read and its unknown fields are left untouched.
export function parseGameAssets(doc, { packManifests = {} } = {}) {
  if (!doc || doc.format !== FORMAT) throw new IncompatibleVersionError(String(doc?.format), `${FORMAT} ${SUPPORTED_MAJOR}`);
  const ver = parseVersion(doc.version);
  if (!ver || ver.major !== SUPPORTED_MAJOR) throw new IncompatibleVersionError(`${FORMAT} ${doc.version}`, `${FORMAT} ${SUPPORTED_MAJOR}`);
  return { doc, version: ver, assets: doc.assets ?? {}, packs: doc.packs ?? {}, packManifests };
}

// Resolves a reference { key, variant?, facing? } to something drawable.
// Never throws for data problems: returns a status the caller can show.
//   ok | unknown-key | removed | variant-removed | visual-pending | sprite-missing
export function resolve(cat, ref) {
  const key = typeof ref === 'string' ? ref : ref?.key;
  const variant = typeof ref === 'string' ? undefined : ref?.variant;
  const entry = cat.assets[key];
  if (!entry) return { status: 'unknown-key', key };
  if (entry.removed) return { status: 'removed', key, replacedBy: entry.replacedBy ?? null };
  let visual = entry.visual ?? null;
  let variantStatus = null;
  if (variant !== undefined && variant !== null) {
    const v = entry.variants?.[variant];
    if (!v) return { status: 'variant-removed', key, variant };
    if (v.removed) return { status: 'variant-removed', key, variant };
    visual = v.visual ?? null;
    variantStatus = v.visualStatus;
  }
  const visualStatus = variantStatus ?? entry.visualStatus ?? (visual ? 'available' : 'pending');
  if (!visual || visualStatus === 'pending') {
    return { status: 'visual-pending', key, variant, entry, reason: entry.pendingReason ?? null };
  }
  const pack = cat.packs[visual.pack];
  const manifest = cat.packManifests[visual.pack];
  const sprite = manifest?.sprites?.[visual.sprite];
  if (!pack || !sprite) return { status: 'sprite-missing', key, variant, entry, visual };
  // visual-level facing/origin override the pack's defaults
  const merged = { ...sprite };
  if (visual.facing) merged.facing = visual.facing;
  if (visual.origin) merged.origin = visual.origin;
  return { status: 'ok', key, variant, entry, visual, pack, sprite: merged, tile: manifest.tile ?? 16, fit: manifest.fit === true };
}

// Where to cut the source image and where to put it, in pixels, for a sprite
// placed on map tile (tx, ty). Multi-cell sprites anchor at their bottom-right
// cell by default: `origin` is the image pixel that lands on the anchor tile's
// top-left corner. `facing` mirrors horizontally when it is the opposite of the
// sprite's native facing; north/south have no art and fall back to native.
export function placement(sprite, { tx = 0, ty = 0, tile = 16, scale = 1, frame = 0, facing } = {}) {
  const w = sprite.width, h = sprite.height;
  const origin = sprite.origin ?? { x: w - tile, y: h - tile };
  const frames = sprite.frames ?? 1;
  const native = sprite.facing ?? null;
  let flipX = false;
  let directionFallback = false;
  if (facing && native) {
    const opp = { east: 'west', west: 'east' };
    if (opp[facing] === native) flipX = true;
    else if (facing !== native) directionFallback = true;
  } else if (facing && !native) {
    directionFallback = true;
  }
  return {
    sx: (frame % frames) * w, sy: 0, sw: w, sh: h,
    dx: (tx * tile - origin.x) * scale, dy: (ty * tile - origin.y) * scale,
    dw: w * scale, dh: h * scale,
    flipX, directionFallback,
    cells: { x0: tx - Math.ceil(origin.x / tile), y0: ty - Math.ceil(origin.y / tile), x1: tx + Math.ceil((w - origin.x) / tile) - 1, y1: ty + Math.ceil((h - origin.y) / tile) - 1 },
  };
}

// Software blit of one placement into an RGBA framebuffer { width, height, data }.
// Mirrors exactly what the canvas renderer does; used by tests and tools.
export function blit(fb, img, p) {
  const s = p.dw / p.sw;
  for (let y = 0; y < p.dh; y++) {
    for (let x = 0; x < p.dw; x++) {
      const ix = Math.floor(x / s), iy = Math.floor(y / s);
      const sx = p.sx + (p.flipX ? p.sw - 1 - ix : ix);
      const sy = p.sy + iy;
      const si = (sy * img.width + sx) * 4;
      if (img.data[si + 3] === 0) continue;
      const X = p.dx + x, Y = p.dy + y;
      if (X < 0 || Y < 0 || X >= fb.width || Y >= fb.height) continue;
      const di = (Y * fb.width + X) * 4;
      fb.data[di] = img.data[si]; fb.data[di + 1] = img.data[si + 1]; fb.data[di + 2] = img.data[si + 2]; fb.data[di + 3] = img.data[si + 3];
    }
  }
}

// Lists every problem of a game-assets document against its pack manifests.
export function validateGameAssets(cat) {
  const problems = [];
  for (const [key, e] of Object.entries(cat.assets)) {
    if (!KEY_RE.test(key)) problems.push(`${key}: invalid assetKey`);
    if (e.removed) continue;
    const visuals = [['', e.visual, e.visualStatus], ...Object.entries(e.variants ?? {}).map(([n, v]) => [`#${n}`, v.visual, v.visualStatus])];
    for (const [suffix, vis, st] of visuals) {
      if (!vis) {
        if (st && st !== 'pending') problems.push(`${key}${suffix}: visualStatus ${st} without a visual`);
        continue;
      }
      if (!cat.packs[vis.pack]) problems.push(`${key}${suffix}: unknown pack ${vis.pack}`);
      else if (!cat.packManifests[vis.pack]?.sprites?.[vis.sprite]) problems.push(`${key}${suffix}: sprite ${vis.pack}/${vis.sprite} not found`);
    }
  }
  return problems;
}

// Loads game-assets.json and every pack manifest it names. `readJson(url)` is
// fetch-based in the browser and fs-based in Node. Pack manifest paths are
// relative to game-assets.json, so a pack folder can move by editing one line.
export async function loadGameAssets(url, readJson) {
  const base = new URL(url);
  const doc = await readJson(base);
  const packManifests = {};
  const packBase = {};
  for (const [id, p] of Object.entries(doc.packs ?? {})) {
    const murl = new URL(p.manifest, base);
    try {
      packManifests[id] = await readJson(murl);
      packBase[id] = new URL('.', murl);
    } catch {
      packManifests[id] = null;
    }
  }
  const cat = parseGameAssets(doc, { packManifests });
  cat.packBase = packBase;
  return cat;
}

// Local sprite override. A pack manifest with an `assets` map (assetKey -> sprite
// name) is registered as pack `local` and repoints those keys to it; every other
// key keeps its bundled visual. The pack lives in the gitignored local-sprites/
// folder: it is for art the player owns on their own machine and is never
// committed or published. Returns a new catalog; `cat` is left untouched.
export const LOCAL_PACK = 'local';
export function applyLocalPack(cat, manifest, baseUrl) {
  if (!manifest || typeof manifest !== 'object' || !manifest.sprites || !manifest.assets) return cat;
  const assets = { ...cat.assets };
  const applied = [];
  for (const [key, sprite] of Object.entries(manifest.assets)) {
    const entry = assets[key];
    if (!entry || entry.removed || !manifest.sprites[sprite]) continue;
    assets[key] = { ...entry, visual: { pack: LOCAL_PACK, sprite }, visualStatus: 'available' };
    applied.push(key);
  }
  return {
    ...cat,
    assets,
    packs: { ...cat.packs, [LOCAL_PACK]: { manifest: 'local-sprites/pack.json', provenance: manifest.provenance ?? null, local: true } },
    packManifests: { ...cat.packManifests, [LOCAL_PACK]: manifest },
    packBase: { ...cat.packBase, [LOCAL_PACK]: new URL('.', baseUrl) },
    localApplied: applied,
  };
}

// Where to draw a sprite from a `fit` pack (sprites of any size, such as 32x32
// or 64x64): scaled to fit the tile x tile cell at (tx, ty), centred
// horizontally and resting on the cell's bottom edge.
export function fitPlacement(sprite, { tx = 0, ty = 0, tile = 16, scale = 1, frame = 0, facing } = {}) {
  const w = sprite.width, h = sprite.height;
  const cell = tile * scale;
  const s = cell / Math.max(w, h);
  const dw = Math.round(w * s), dh = Math.round(h * s);
  // Sprites with one row per direction (sprite.dirs): pick the row, no flipping.
  // With walkFrames, frame 0 is standing still and the others are steps.
  const dirs = sprite.dirs ?? null;
  const row = dirs ? Math.max(0, dirs.indexOf(facing ?? 'south')) : 0;
  const col = sprite.walkFrames ? 0 : frame % (sprite.frames ?? 1);
  const native = sprite.facing ?? null;
  const flipX = Boolean(!dirs && facing && native && { east: 'west', west: 'east' }[facing] === native);
  return {
    sx: col * w, sy: row * h, sw: w, sh: h,
    dx: tx * cell + Math.floor((cell - dw) / 2), dy: ty * cell + cell - dh, dw, dh,
    flipX, directionFallback: false,
  };
}

// URL of the image file that holds a resolved sprite.
export function imageUrl(cat, resolved) {
  return new URL(resolved.sprite.file, cat.packBase[resolved.visual.pack]);
}

// E4: a character's outfit { id, head, body, legs, feet, addons }. The local
// pack may hold one picture per combination of colours (built on the PC,
// colorized like the client); its sprite is named by outfitSpriteName. Without
// it, the outfit's own assetKey (outfit.<id>) is drawn, as before.
export const outfitSpriteName = (o) => `outfit_${o.id}_${o.head}_${o.body}_${o.legs}_${o.feet}_${o.addons ?? 0}`;
export function resolveOutfit(cat, o) {
  const r = resolve(cat, `outfit.${o.id}`);
  const name = outfitSpriteName(o);
  const s = r.status === 'ok' && cat.packManifests[r.visual.pack]?.sprites?.[name];
  return s ? { ...r, visual: { ...r.visual, sprite: name }, sprite: s } : r;
}
