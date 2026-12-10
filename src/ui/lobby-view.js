// The walkable lobby on a canvas (M20.5): the map of src/data/lobby.js seen
// through the same 15x11 window of 32 px cells as a hunt, following the
// character. Only draws and turns clicks into cells: where the character is
// and where it goes come from the game (state.lobby).
import { resolve } from '../assets/catalog.mjs';
import { imageFor } from './asset-renderer.js';
import { SQM_PX, VIEW_COLS, VIEW_ROWS } from '../data/map.js';
import { LOBBY_MAP, LOBBY_STEP_MS } from '../data/lobby.js';

const RES = 2; // canvas pixels per logical pixel on the phone, for crisp text
const LOGICAL_W = VIEW_COLS * SQM_PX; // 480
const LOGICAL_H = VIEW_ROWS * SQM_PX; // 352
const MAP_W = LOBBY_MAP.width * SQM_PX;
const MAP_H = LOBBY_MAP.height * SQM_PX;

export function createLobbyView(cat) {
  const canvas = document.createElement('canvas');
  canvas.className = 'mapview lobbyview';
  const ctx = canvas.getContext('2d');
  const images = new Map();
  let ground = null; // the ground layer drawn once, when all its images are in
  let k = RES;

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
    for (const p of LOBBY_MAP.placements) {
      if (p.layer !== 'ground') continue;
      if (!sprite(c, p, (p.x + 1) * SQM_PX, (p.y + 1) * SQM_PX)) complete = false;
    }
    return complete ? g : null;
  }

  function text(str, cx, y, color, size = 9) {
    ctx.font = `bold ${size}px Verdana, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000';
    ctx.strokeText(str, cx, y);
    ctx.fillStyle = color;
    ctx.fillText(str, cx, y);
  }

  let cam = { x: 0, y: 0 };
  // Where the character is drawn: its cell minus what is left of the step in
  // progress (msLeft comes from the game and counts down here between updates).
  function playerAt(l, msLeft) {
    const f = l.move ? Math.max(0, Math.min(1, msLeft / LOBBY_STEP_MS)) : 0;
    return { x: l.x - (l.move?.dx ?? 0) * f, y: l.y - (l.move?.dy ?? 0) * f };
  }

  // lobby: state.lobby; me: { name, assetKey }; hunts: snapshot view of the hunts
  // (unlocked, minLevel); msLeft: step left now; anim: walk frame.
  function draw(lobby, me, hunts, msLeft, anim) {
    if (!ground) ground = drawGround();
    const pos = playerAt(lobby, msLeft);
    // camera on the character, kept inside the map
    cam = {
      x: Math.max(0, Math.min(MAP_W - LOGICAL_W, (pos.x + 0.5) * SQM_PX - LOGICAL_W / 2)),
      y: Math.max(0, Math.min(MAP_H - LOGICAL_H, (pos.y + 0.5) * SQM_PX - LOGICAL_H / 2)),
    };
    ctx.setTransform(canvas.width / LOGICAL_W, 0, 0, canvas.height / LOGICAL_H, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.save();
    ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
    if (ground) ctx.drawImage(ground, 0, 0);
    // objects, people and the character, row by row (lower rows in front)
    const things = LOBBY_MAP.placements.filter((p) => p.layer === 'objects' || p.layer === 'creatures').map((p) => ({ y: p.y, x: p.x, ref: p }));
    things.push({ y: pos.y, x: pos.x, ref: { key: me.assetKey, facing: lobby.facing, moving: Boolean(lobby.move), anim }, me: true });
    things.sort((a, b) => a.y - b.y || a.x - b.x);
    for (const t of things) sprite(ctx, t.ref, (t.x + 1) * SQM_PX, (t.y + 1) * SQM_PX);
    // names: portals (hunt and level; red when locked), stations, the character
    for (const e of LOBBY_MAP.entities) {
      const cx = (e.x + 0.5) * SQM_PX;
      if (e.kind === 'portal') {
        const h = hunts.find((x) => x.id === e.huntId);
        const open = h?.unlocked;
        text(e.name, cx, e.y * SQM_PX + 2, open ? '#e8e0ff' : '#ff9a9a', 8);
        text(open ? `lvl ${h?.minLevel ?? ''}` : `🔒 lvl ${h?.minLevel ?? ''}`, cx, (e.y + 1) * SQM_PX + 10, open ? '#b9a6ff' : '#ff9a9a', 7);
      } else {
        text(e.name, cx, e.y * SQM_PX - 1, '#ffe7a6', 8);
      }
    }
    text(me.name, (pos.x + 0.5) * SQM_PX, pos.y * SQM_PX - 2, '#3fd13f');
    ctx.restore();
  }

  // The map cell under a click, from client coordinates.
  function cellAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const lx = ((clientX - r.left) / r.width) * LOGICAL_W + cam.x;
    const ly = ((clientY - r.top) / r.height) * LOGICAL_H + cam.y;
    return { x: Math.floor(lx / SQM_PX), y: Math.floor(ly / SQM_PX) };
  }

  function resize(scale = RES) {
    k = scale;
    canvas.width = Math.max(1, Math.round(LOGICAL_W * k));
    canvas.height = Math.max(1, Math.round(LOGICAL_H * k));
  }
  resize();

  return { canvas, draw, cellAt, resize, get camera() { return { ...cam }; }, get scale() { return k; } };
}
