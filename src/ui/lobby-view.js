// The walkable lobby on a canvas (M20.5): the map of src/data/lobby.js seen
// through the same 15x11 window of 32 px cells as a hunt, following the
// character. Only draws and turns clicks into cells: where the character is
// and where it goes come from the game (state.lobby).
import { resolve } from '../assets/catalog.mjs';
import { imageFor } from './asset-renderer.js';
import { SQM_PX, VIEW_COLS, VIEW_ROWS, variantKey, TERRAIN_RANK } from '../data/map.js';
import { LOBBY_MAP, LOBBY_STEP_MS, lobbyBorderAt } from '../data/lobby.js';
import { bordersAt } from '../map/borders.mjs';
import { createClientFont } from './client-font.js';
import { createLight } from './light.js';

const RES = 2; // canvas pixels per logical pixel on the phone, for crisp text
const LOGICAL_W = VIEW_COLS * SQM_PX; // 480
const LOGICAL_H = VIEW_ROWS * SQM_PX; // 352
const MAP_W = LOBBY_MAP.width * SQM_PX;
const MAP_H = LOBBY_MAP.height * SQM_PX;

// The ground the hunts use (E2): the lobby's grass and sand become the grass and
// dirt terrains, with their 4 pictures and the borders between them; around
// the map, grass.
const TERRAIN_OF = { grass: 'grass', sand: 'dirt' };
const TERRAIN = new Map(LOBBY_MAP.placements.filter((p) => p.layer === 'ground').map((p) => [`${p.x},${p.y}`, TERRAIN_OF[p.variant] ?? 'grass']));
export const lobbyTerrainAt = (x, y) => TERRAIN.get(`${x},${y}`) ?? 'grass';
export const lobbyGround = (x, y) => [variantKey(lobbyTerrainAt(x, y), x, y), ...bordersAt(lobbyTerrainAt, x, y, TERRAIN_RANK)];

export function createLobbyView(cat) {
  const canvas = document.createElement('canvas');
  canvas.className = 'mapview lobbyview';
  const ctx = canvas.getContext('2d');
  const images = new Map();
  let ground = null; // the ground layer drawn once, when all its images are in
  let k = RES;
  let viewW = LOGICAL_W, viewH = LOGICAL_H; // logical px seen (M22.6: more on a big screen)
  let textScale = RES; // device px per text px: names keep the client's size on the desktop (as the hunt)
  const font = createClientFont();
  if (typeof fetch === 'function' && typeof Image === 'function') font.load();
  const light = createLight(() => document.createElement('canvas')); // E3

  function image(r) {
    const key = `${r.visual.pack}/${r.visual.sprite}`;
    if (!images.has(key)) {
      images.set(key, null);
      imageFor(cat, r).then((img) => { images.set(key, img); ground = null; });
    }
    return images.get(key);
  }

  // assetKey with the bottom-right corner of its sprite at (bx, by), like the hunt map;
  // a missing visual is a placeholder the size of a cell.
  function sprite(c, ref, bx, by) {
    const r = resolve(cat, ref);
    if (r.status !== 'ok') {
      c.fillStyle = '#6b5b2e';
      c.fillRect(bx - SQM_PX, by - SQM_PX, SQM_PX, SQM_PX);
      c.strokeStyle = '#fff';
      c.setLineDash([3, 3]);
      c.strokeRect(bx - SQM_PX + 0.5, by - SQM_PX + 0.5, SQM_PX - 1, SQM_PX - 1);
      c.setLineDash([]);
      return false;
    }
    const img = image(r);
    if (!img) return false;
    const s = r.sprite;
    const scale = SQM_PX / (r.fit ? r.tile : r.tile ?? 16);
    const w = s.width * scale, h = s.height * scale;
    const row = s.dirs ? Math.max(0, s.dirs.indexOf(ref.facing ?? 'south')) : 0;
    const flip = !s.dirs && ref.facing && s.facing && { east: 'west', west: 'east' }[ref.facing] === s.facing;
    const frame = ref.moving && s.walkFrames ? s.walkFrames[(ref.anim ?? 0) % s.walkFrames.length] : 0;
    c.save();
    c.imageSmoothingEnabled = false;
    if (flip) { c.translate(bx, by - h); c.scale(-1, 1); c.drawImage(img, frame * s.width, row * s.height, s.width, s.height, 0, 0, w, h); }
    else c.drawImage(img, frame * s.width, row * s.height, s.width, s.height, bx - w, by - h, w, h);
    c.restore();
    return true;
  }

  function drawGround() {
    const g = document.createElement('canvas');
    g.width = MAP_W;
    g.height = MAP_H;
    const c = g.getContext('2d');
    let complete = true;
    for (let y = 0; y < LOBBY_MAP.height; y++) for (let x = 0; x < LOBBY_MAP.width; x++) {
      for (const key of lobbyGround(x, y)) if (!sprite(c, { key }, (x + 1) * SQM_PX, (y + 1) * SQM_PX)) complete = false;
    }
    return complete ? g : null;
  }

  // A name centred on cx with its bottom at y (logical map px), in the client's
  // font at the screen's own size, like the names of the hunt.
  function text(str, cx, y, color) {
    const f = k / textScale;
    const w = font.measure(ctx, str);
    font.draw(ctx, str, Math.round((cx - cam.x) * f - w / 2), Math.round((y - cam.y) * f) - 14, color);
  }

  let cam = { x: 0, y: 0 };
  // Where the character is drawn: its cell minus what is left of the step in
  // progress (msLeft comes from the game and counts down here between updates).
  function playerAt(l, msLeft) {
    const f = l.move ? Math.max(0, Math.min(1, msLeft / LOBBY_STEP_MS)) : 0;
    return { x: l.x - (l.move?.dx ?? 0) * f, y: l.y - (l.move?.dy ?? 0) * f };
  }

  // lobby: state.lobby; me: { name, assetKey }; hunts: snapshot view of the hunts
  // (recommendedLevel; all open, M22.1); msLeft: step left now; anim: walk frame.
  function draw(lobby, me, hunts, msLeft, anim, lit = null) {
    if (!ground) ground = drawGround();
    const pos = playerAt(lobby, msLeft);
    // camera on the character (M22.6: always in the middle; around the map the
    // scenery of lobbyBorderAt, never black), whole pixels at a whole scale
    cam = {
      x: Math.round(pos.x * SQM_PX - Math.floor((viewW - SQM_PX) / 2)),
      y: Math.round(pos.y * SQM_PX - Math.floor((viewH - SQM_PX) / 2)),
    };
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    const cx0 = Math.floor(cam.x / SQM_PX) - 1, cx1 = Math.ceil((cam.x + viewW) / SQM_PX) + 1;
    const cy0 = Math.floor(cam.y / SQM_PX) - 1, cy1 = Math.ceil((cam.y + viewH) / SQM_PX) + 1;
    const border = [];
    for (let y = cy0; y <= cy1; y++) for (let x = cx0; x <= cx1; x++) {
      if (x >= 0 && y >= 0 && x < LOBBY_MAP.width && y < LOBBY_MAP.height) continue;
      for (const key of lobbyGround(x, y)) sprite(ctx, { key }, (x + 1) * SQM_PX, (y + 1) * SQM_PX);
      const obj = lobbyBorderAt(x, y);
      if (obj) border.push({ y, x, ref: { key: obj } });
    }
    if (ground) ctx.drawImage(ground, 0, 0);
    // objects, people and the character, row by row (lower rows in front)
    const things = LOBBY_MAP.placements.filter((p) => p.layer === 'objects' || p.layer === 'creatures').map((p) => ({ y: p.y, x: p.x, ref: p }));
    things.push(...border);
    things.push({ y: pos.y, x: pos.x, ref: { key: me.assetKey, facing: lobby.facing, moving: Boolean(lobby.move), anim }, me: true });
    things.sort((a, b) => a.y - b.y || a.x - b.x);
    for (const t of things) sprite(ctx, t.ref, (t.x + 1) * SQM_PX, (t.y + 1) * SQM_PX);
    ctx.restore();
    // E3: the same light map as the hunt, the character always lit
    if (lit?.on && lit.ambient < 255) {
      const at = (x, y, l) => ({ x: (x + 0.5) * SQM_PX - cam.x, y: (y + 0.5) * SQM_PX - cam.y, brightness: l.brightness, color: l.color });
      const sources = [at(pos.x, pos.y, lit.player)];
      for (const p of LOBBY_MAP.placements) { const l = cat.meta?.[p.key]?.light; if (l) sources.push(at(p.x, p.y, l)); }
      light.draw(ctx, sources, { ...lit, sqmPx: SQM_PX, w: viewW, h: viewH });
    }
    // names: portals (hunt and recommended level), stations, the character
    ctx.save();
    ctx.setTransform(textScale, 0, 0, textScale, 0, 0);
    for (const e of LOBBY_MAP.entities) {
      const cx = (e.x + 0.5) * SQM_PX;
      if (e.kind === 'portal') {
        const h = hunts.find((x) => x.id === e.huntId);
        text(e.name, cx, e.y * SQM_PX + 2, '#e8e0ff');
        text(`lvl ${h?.recommendedLevel ?? ''}+`, cx, (e.y + 1) * SQM_PX + 10, '#b9a6ff');
      } else {
        text(e.name, cx, e.y * SQM_PX - 1, '#ffe7a6');
      }
    }
    text(me.name, (pos.x + 0.5) * SQM_PX, pos.y * SQM_PX - 2, '#3fd13f');
    ctx.restore();
  }

  // The map cell under a click, from client coordinates.
  function cellAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const lx = ((clientX - r.left) / r.width) * viewW + cam.x;
    const ly = ((clientY - r.top) / r.height) * viewH + cam.y;
    return { x: Math.floor(lx / SQM_PX), y: Math.floor(ly / SQM_PX) };
  }

  // Phone: resize(k) = 480 x 352 logical px. Desktop (M22.6): resize(k, { devW,
  // devH }) = the whole scene area in device px at the whole scale k.
  function resize(scale = RES, dev = null) {
    k = scale;
    textScale = dev ? Math.max(1, Math.round(globalThis.devicePixelRatio || 1)) : k;
    canvas.width = Math.max(1, Math.round(dev ? dev.devW : LOGICAL_W * k));
    canvas.height = Math.max(1, Math.round(dev ? dev.devH : LOGICAL_H * k));
    viewW = canvas.width / k;
    viewH = canvas.height / k;
  }
  resize();

  return { canvas, draw, cellAt, resize, get camera() { return { ...cam }; }, get scale() { return k; } };
}
