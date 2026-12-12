// The hunt map on a canvas, drawn like the Tibia client: VIEW_COLS x VIEW_ROWS
// SQM of 32 px around the character, sprites anchored at the bottom-right of
// their SQM (big ones spill up and left), drawn row by row, with names and
// health bars on top. Only draws: positions come from the engine (mapView).
import { resolve, imageUrl, resolveOutfit } from '../assets/catalog.mjs';
import { imageFor } from './asset-renderer.js';
import { el } from './dom.js';
import { createClientFont } from './client-font.js';
import { floatPos, addFloat, FLOAT_MS, lootMs, lootReel, lootPos, addLoot, stackPattern, addSay, sayTick, SAY_COLORS, effectFrame, effectFrameByPhases } from './fx.js';
import { SQM_PX, VIEW_COLS, VIEW_ROWS, TERRAIN_RANK } from '../data/map.js';
import { geometryOf, DOOR_KEY } from '../map/hunt-map.mjs';
import { bordersAt } from '../map/borders.mjs';
import { stackOrder, phaseFrame, stripFrame } from './tile-stack.mjs';
import { createLight } from './light.js';
import { CONDITION_HUD } from '../data/condition-hud.js';
import { CONDITIONS } from '../data/conditions.js';
import { skinVar, urlOf } from './local-skin.js';

const RES = 2; // canvas pixels per logical pixel on the phone layout, for crisp text
const LOGICAL_W = VIEW_COLS * SQM_PX; // 480 (M20.1: the logical resolution of every scene)
const LOGICAL_H = VIEW_ROWS * SQM_PX; // 352
export const MINIBOSS_COLOR = '#ff3bf5'; // outline and name of a mini boss

// The name over a creature on the map: a boss is "Chefe X"; a mini boss is only
// its name (M24.3: normal size, told apart by the pink outline and pink name).
export function creatureLabel(c) {
  return c.boss ? `Chefe ${c.name}` : c.name;
}
const FIENDISH_COLOR = '#ff8a1f'; // orange glow on the name of a fiendish creature (M10.2)
// Echo Raids (F1): "Echo Warden" and "Empowered Creature" have names of their own
// look [WIKI Echo_Warden]; the colours are ours, a glow like the fiendish one.
export const WARDEN_COLOR = '#b05cff'; // violet glow on the name of an Echo Warden
export const EMPOWERED_COLOR = '#3fe0d0'; // cyan glow on a creature the Warden empowers
const glowOf = ({ fiendish, warden, empowered }) => (fiendish ? FIENDISH_COLOR : warden ? WARDEN_COLOR : empowered ? EMPOWERED_COLOR : null);
// Forge markers (D2), as the client draws them [OTCLIENT src/client/creature.cpp]:
// a static 11x11 icon at backgroundRect.x + 15.5 + 12, backgroundRect.y + 5,
// where backgroundRect is the health bar (so: its right edge, 5 px down); the
// stack count 2 px right of the icon, in white, only when > 0. Fiendish has none.
export const FORGE_ICON_PX = 11; // [OTCLIENT data/images/game/creatureicons/modifications.png] 9 icons of 11x11
export const FORGE_ICON_DY = 5; // [OTCLIENT src/client/creature.cpp] backgroundRect.y + 5
export const FORGE_COUNT_GAP = 2; // [OTCLIENT src/client/creature.cpp] number 2 px right of the icon
export const FORGE_COUNT_COLOR = '#ffffff'; // [OTCLIENT src/client/creature.cpp] white

// Which forge marker a creature shows, and where, for a health bar whose
// top-right corner is (barRight, barTop). null when it has none. An Echo Warden
// or an empowered creature (F1) gets its own icon in the same place (the forge
// one wins on a creature that has both).
export function forgeMarker(c, barRight, barTop) {
  if (!c.fiendish && !c.stacks && !c.warden && !c.empowered) return null;
  const x = barRight, y = barTop + FORGE_ICON_DY;
  if (!c.fiendish && !c.stacks) return { key: c.warden ? 'ui.icon_echo_warden' : 'ui.icon_empowered', x, y, count: null, countX: x + FORGE_ICON_PX + FORGE_COUNT_GAP };
  return {
    key: c.fiendish ? 'ui.icon_fiendish' : 'ui.icon_influenced',
    x, y,
    count: c.fiendish ? null : String(c.stacks),
    countX: x + FORGE_ICON_PX + FORGE_COUNT_GAP,
  };
}
// K1: condition icons over a creature, the client's 9x9 flags [OTCLIENT
// data/images/game/states/player-state-flags.png, clip (clip - 1) x 9, 0, 9, 9]
export const COND_HUD_PX = 9;
export const COND_HUD_GAP = 1; // px between two icons of the row (ours)

// The pile over a creature, fixed here once (K1, PO decision Q4). From the creature up:
//   1. the health bar (28 x 4, its top 5 px above the SQM); right of it ONE row, in
//      the order of HUD_ROW: the forge / Echo marker with its count (D2, F1), the
//      condition icons the client marks visibleHud (K1), the charm icon (K3).
//      K3 only adds its drawer to the row (rowItems.charm); nothing above moves.
//   2. the name, 20 px above the SQM.
//   3. above the name, the shared lane where spoken text, damage numbers and the
//      loot reel rise (fx.js); they never take the row of 1.
export const HUD_ROW = ['forge', 'conditions', 'charm'];

// x of each condition icon of the row, starting at x0 (the row's next free px).
export const conditionSlots = (types, x0) => types.map((type, i) => ({ type, x: x0 + i * (COND_HUD_PX + COND_HUD_GAP) }));

const FLASH_MS = 450; // how long a spell area stays lit (M12)
const BLOCK_MS = 500; // puff (defense) and spark (armor), M14
const SHOT_MS = 220;
const RARE_GLOW = '#5ab4ff'; // shine behind a rare item in the loot reel
const LOOT_ICON = 16; // px of an item icon in the loot rising from a corpse (half a SQM) // flight time of an arrow, spear or wand bolt (M13)
const LOOT_GAP = 3; // px between two icons of the reel, so the column reads clean
export const ELEMENT_COLORS = { physical: '#d9d9d9', fire: '#ff7a1a', energy: '#b06bff', earth: '#4fc94f', ice: '#7fd6ff', holy: '#ffe36b', death: '#8a1f2e', heal: '#62e862' };

// The same marker in the Battle List (D2): the icon, then the count beside it.
export function forgeBadgeEl(cat, c) {
  const m = forgeMarker(c, 0, 0);
  if (!m) return null;
  const r = resolve(cat, m.key);
  const title = c.fiendish ? 'Fiendish' : c.stacks ? `Influenciada: ${c.stacks}` : c.warden ? 'Echo Warden' : 'Fortalecida pelo Echo Warden';
  return el('span', { class: 'forge-mark', title },
    r.status === 'ok' ? el('img', { src: imageUrl(cat, r).href, width: FORGE_ICON_PX, height: FORGE_ICON_PX, alt: '' }) : null,
    m.count ? el('b', {}, m.count) : null);
}

// E4: a missile's picture by direction [OTCLIENT missile.cpp setDirection]: the
// strip holds the 3 x 3 patterns, row by row from north-west; x = sign(dx) + 1,
// y = sign(dy) + 1. Its flight lasts 150 ms x sqrt(distance in SQM).
export const missilePattern = (dx, dy) => (Math.sign(dy) + 1) * 3 + Math.sign(dx) + 1;
export const missileMs = (from, to) => 150 * Math.sqrt(Math.hypot(to.x - from.x, to.y - from.y));

export function createMapView(cat) {
  const canvas = document.createElement('canvas');
  canvas.className = 'mapview';
  canvas.width = VIEW_COLS * SQM_PX * RES;
  canvas.height = VIEW_ROWS * SQM_PX * RES;
  const ctx = canvas.getContext('2d');
  const images = new Map(); // url -> HTMLImageElement | null (loading)
  const floats = []; // { amount, kind, text, color, crit, x, y, t0 } (M24.2)
  const loots = []; // { entries: [{ key, count, gold }], x, y, t0 }: loot rising from the corpse
  const font = createClientFont(); // the client's font when the player has it locally, else Verdana 11 (M24.2)
  if (typeof fetch === 'function' && typeof Image === 'function') font.load();
  const flashes = []; // spell areas (M12): { cells, color, t0 }
  const shots = []; // projectiles (M13): { from, to, color, t0, miss }
  const blocks = []; // blocked hits (M14): { x, y, kind, t0 }
  const says = []; // words over the character: { x, y, lines: [{ text, until }] }
  const magics = []; // magic effects (CONST_ME_*): { key, x, y, t0 }
  // M22.6: canvas pixels per logical pixel (a whole number on the desktop) and
  // the logical size seen: 480 x 352 on the phone, more map on a big screen.
  let scale = RES, viewW = LOGICAL_W, viewH = LOGICAL_H;
  let textScale = RES; // device px per text px: the screen's own pixel on the desktop
  let last = null; // what the last draw showed, for creatureAt

  function image(r) {
    const key = `${r.visual.pack}/${r.visual.sprite}`;
    if (!images.has(key)) {
      images.set(key, null);
      imageFor(cat, r).then((img) => images.set(key, img));
    }
    return images.get(key);
  }

  // The sprite's silhouette in one colour (for the mini boss outline), cached.
  const tints = new Map();
  function tinted(img, sx, sy, sw, sh, color) {
    const key = `${img.src}|${sx}|${sy}|${color}`;
    let c = tints.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = sw; c.height = sh;
      const t = c.getContext('2d');
      t.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      t.globalCompositeOperation = 'source-in';
      t.fillStyle = color;
      t.fillRect(0, 0, sw, sh);
      tints.set(key, c);
    }
    return c;
  }

  // Draws assetKey with its bottom-right corner at screen pixel (bx, by).
  // `outline` draws a coloured border around the sprite (mini boss, M22.5).
  // (x, y): the map SQM, for the client's position patterns (E2).
  const phases = new Map(); // assetKey -> { frame, until }: animation by phase (E2)
  let drawNow = 0;
  const light = createLight(() => document.createElement('canvas')); // E3
  const fixed = new Map(); // "x,y" -> stack of a SQM with no door nor corpse (E2)
  let fixedMeta = null, fixedG = null;
  function sprite(key, bx, by, { facing, moving = false, anim = 0, outline = null, x = 0, y = 0, quiet = false, outfit = null } = {}) {
    const r = outfit ? resolveOutfit(cat, outfit) : resolve(cat, key); // E4: the outfit's colours when the local pack has them
    if (r.status !== 'ok') {
      if (quiet) return 0; // a ground or border with no picture: nothing, not a red square
      ctx.fillStyle = '#7a2e2e';
      ctx.fillRect(bx - SQM_PX, by - SQM_PX, SQM_PX, SQM_PX);
      return SQM_PX;
    }
    const img = image(r);
    if (!img) return SQM_PX;
    const s = r.sprite;
    const scale = r.fit ? SQM_PX / r.tile : SQM_PX / (r.tile ?? 16);
    const w = s.width * scale, h = s.height * scale;
    let frame = 0;
    if (s.walkFrames) frame = moving ? s.walkFrames[anim % s.walkFrames.length] : 0;
    else {
      // E2: with the client's flags, each frame lasts its own phase and the
      // picture follows the SQM's pattern; without them, the map's counter
      const m = s.dirs ? null : cat.meta?.[key];
      let phase = 0;
      if (m?.phases?.length > 1) {
        if (!phases.has(key)) phases.set(key, {});
        phase = phaseFrame(phases.get(key), m.phases, drawNow);
      }
      frame = stripFrame(m, s.frames ?? 1, { x, y, phase, anim });
    }
    const row = s.dirs ? Math.max(0, s.dirs.indexOf(facing ?? 'south')) : 0;
    const flip = !s.dirs && facing && s.facing && { east: 'west', west: 'east' }[facing] === s.facing;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (outline) {
      const sil = tinted(img, frame * s.width, row * s.height, s.width, s.height, outline);
      ctx.save();
      if (flip) { ctx.translate(bx, by - h); ctx.scale(-1, 1); }
      const ox = flip ? 0 : bx - w, oy = flip ? 0 : by - h;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) ctx.drawImage(sil, ox + dx * 1.5, oy + dy * 1.5, w, h);
      ctx.restore();
    }
    if (flip) {
      ctx.translate(bx, by - h);
      ctx.scale(-1, 1);
      ctx.drawImage(img, frame * s.width, row * s.height, s.width, s.height, 0, 0, w, h);
    } else {
      ctx.drawImage(img, frame * s.width, row * s.height, s.width, s.height, bx - w, by - h, w, h);
    }
    ctx.restore();
    return h;
  }

  // The forge marker right of the health bar (D2): the icon from the catalog
  // (local pack: the client's), then the stack count. Static, no animation.
  function marker(m) {
    const r = resolve(cat, m.key);
    const img = r.status === 'ok' ? image(r) : null;
    if (img) ctx.drawImage(img, 0, 0, r.sprite.width, r.sprite.height, m.x, m.y, FORGE_ICON_PX, FORGE_ICON_PX);
    if (m.count) font.draw(ctx, m.count, m.countX, m.y, FORGE_COUNT_COLOR);
  }

  // K1: one condition icon of the row: the client's flag strip (local skin), else the
  // catalog picture (ui.condition_<type>), else a square of the element's colour.
  let condSheet = null; // { url } of the local skin's strip, read once per frame
  function sheetImage(url) {
    if (!images.has(url)) {
      images.set(url, null);
      const img = new Image();
      img.onload = () => images.set(url, img);
      img.src = url;
    }
    return images.get(url);
  }
  function conditionIcon(type, x, y) {
    const clip = CONDITION_HUD[type]?.clip;
    const sheet = condSheet?.url && clip ? sheetImage(condSheet.url) : null;
    if (sheet) { ctx.drawImage(sheet, (clip - 1) * COND_HUD_PX, 0, COND_HUD_PX, COND_HUD_PX, x, y, COND_HUD_PX, COND_HUD_PX); return; }
    const r = resolve(cat, `ui.condition_${type}`);
    const img = r.status === 'ok' ? image(r) : null;
    if (img) { ctx.drawImage(img, 0, 0, r.sprite.width, r.sprite.height, x, y, COND_HUD_PX, COND_HUD_PX); return; }
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y, COND_HUD_PX, COND_HUD_PX);
    ctx.fillStyle = ELEMENT_COLORS[CONDITIONS[type]?.element] ?? '#9a9a9a';
    ctx.fillRect(x + 1, y + 1, COND_HUD_PX - 2, COND_HUD_PX - 2);
  }
  // The row right of the health bar (HUD_ROW): each drawer gets the next free x and
  // returns the next free x after what it drew.
  const rowItems = {
    forge(o, x, y) {
      const m = forgeMarker(o, x, y);
      if (!m) return x;
      marker(m);
      return (m.count ? m.countX + font.measure(ctx, m.count) : m.x + FORGE_ICON_PX) + FORGE_COUNT_GAP;
    },
    conditions(o, x, y) {
      const slots = conditionSlots(o.conditions ?? [], x);
      for (const s of slots) conditionIcon(s.type, s.x, y + FORGE_ICON_DY);
      return slots.length ? slots.at(-1).x + COND_HUD_PX + COND_HUD_GAP : x;
    },
  };

  function label(text, hpFrac, cx, top, { you = false, boss = false, elite = false, stacks = 0, fiendish = false, warden = false, empowered = false, conditions = [] } = {}) {
    const color = hpFrac > 0.6 ? '#3fd13f' : hpFrac > 0.3 ? '#e8d33a' : hpFrac > 0.1 ? '#e8742a' : '#d13030';
    const nameColor = boss ? '#ff6b6b' : elite ? MINIBOSS_COLOR : you ? '#3fd13f' : color;
    // the client's font for names too (M24.2), just above the health bar
    const tw = font.measure(ctx, text);
    const glow = glowOf({ fiendish, warden, empowered });
    if (glow) {
      ctx.save();
      ctx.shadowColor = glow;
      ctx.shadowBlur = 6;
      font.draw(ctx, text, cx - tw / 2, top - 20, nameColor);
      ctx.restore();
    } else font.draw(ctx, text, cx - tw / 2, top - 20, nameColor);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = '#000';
    ctx.fillRect(cx - 14, top - 5, 28, 4);
    ctx.fillStyle = color;
    ctx.fillRect(cx - 13, top - 4, Math.max(0, Math.round(26 * hpFrac)), 2);
    let x = cx + 14;
    for (const id of HUD_ROW) if (rowItems[id]) x = rowItems[id]({ stacks, fiendish, warden, empowered, conditions }, x, top - 5);
  }

  // Names, health bars, numbers and spoken text are drawn in screen pixels, as
  // the client does [OTCLIENT mapview.cpp drawTexts after the map is scaled]:
  // the map grows with the zoom, the text keeps its size. fn(f) gets f, the
  // factor from logical map px to text px. On the phone (one canvas scaled by
  // the page) text and map keep growing together, as before.
  function inText(fn) {
    const f = scale / textScale;
    ctx.save();
    ctx.setTransform(textScale, 0, 0, textScale, 0, 0);
    fn(f);
    ctx.restore();
  }

  // m: engine mapView(); player: { name, hpFrac }; anim: animation counter;
  // hud: { room, banner } from view().
  function draw(m, player, anim, now, hud = {}) {
    // everything below is in logical pixels, times a whole scale (M22.6): text,
    // names and damage grow with it, and every position is a whole pixel
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, viewW, viewH);
    // the camera follows the character: its SQM in the middle of what is seen
    const offX = Math.floor((viewW - SQM_PX) / 2), offY = Math.floor((viewH - SQM_PX) / 2);
    const px = (x) => Math.round((x - m.player.x) * SQM_PX) + offX;
    const py = (y) => Math.round((y - m.player.y) * SQM_PX) + offY;
    const x0 = Math.floor(m.player.x - offX / SQM_PX) - 2, x1 = Math.ceil(m.player.x + (viewW - offX) / SQM_PX) + 2;
    const y0 = Math.floor(m.player.y - offY / SQM_PX) - 1, y1 = Math.ceil(m.player.y + (viewH - offY) / SQM_PX) + 2;

    drawNow = now;
    const meta = cat.meta ?? null;
    // E2: every SQM is a stack drawn in the client's order (src/ui/tile-stack.mjs):
    // ground and borders first, for the whole view; then, row by row, the
    // bottom and common items of each SQM (map objects, corpses oldest first)
    // and the creatures standing there; top items last, over every creature.
    // Items with elevation lift what comes after them on their SQM.
    const corpsesAt = new Map();
    for (const c of m.corpses ?? []) {
      const k = `${c.x},${c.y}`;
      if (!corpsesAt.has(k)) corpsesAt.set(k, []);
      corpsesAt.get(k).push({ key: c.assetKey });
    }
    // a door is open once its room is cleared (and every door behind the character)
    // E5: the hunt's map, drawn by code or hand-made (src/map/hunt-map.mjs)
    const G = geometryOf(m.huntId);
    const doorKey = (x) => (G.doorRoom(x) <= m.openThrough ? 'object.door_open' : 'object.door_closed');
    const tiles = new Map(); // "x,y" -> { x, y, order, lift }
    if (fixedMeta !== meta || fixedG !== G || fixed.size > 50000) { fixed.clear(); fixedMeta = meta; fixedG = G; }
    for (let x = x0; x <= x1 + 1; x++) for (let y = y0; y <= y1; y++) {
      const k = `${x},${y}`;
      const obj = G.objectAt(x, y);
      const door = obj === 'object.door' || obj === DOOR_KEY;
      const corpses = corpsesAt.get(k);
      // the map never changes but for doors and corpses: the rest of each stack is kept
      const still = !corpses && !door;
      let st = still ? fixed.get(k) : null;
      if (!st) {
        const ground = G.groundKey(x, y); // none where a hand-made map has no ground: black
        const stack = ground ? [{ key: ground }, ...bordersAt(G.terrainAt, x, y, TERRAIN_RANK).map((key) => ({ key }))] : [];
        if (obj) stack.push({ key: door ? doorKey(x) : obj });
        if (corpses) stack.push(...corpses);
        st = { x, y, ...stackOrder(stack, meta) };
        if (still) fixed.set(k, st);
      }
      tiles.set(k, st);
    }
    const draw1 = (t, layers) => {
      for (const it of t.order) if (layers.includes(it.layer)) sprite(it.key, px(t.x) + SQM_PX, py(t.y) + SQM_PX - it.lift, { anim, x: t.x, y: t.y, quiet: it.layer === 'ground' || it.layer === 'clip' });
    };
    for (const t of tiles.values()) draw1(t, ['ground', 'clip']);

    // everything standing on the map, in drawing order: by row, then column
    // (a SQM's items before a creature at the same place)
    const things = [];
    for (const t of tiles.values()) if (t.order.some((it) => it.layer === 'bottom' || it.layer === 'common')) things.push({ kind: 'tile', t, x: t.x, y: t.y, oy: t.y, k: 0 });
    for (const c of m.creatures) things.push({ kind: 'creature', c, x: c.x, y: c.y, oy: Math.max(c.y, c.sqm.y), k: 1 });
    things.push({ kind: 'player', x: m.player.x, y: m.player.y, oy: Math.max(m.player.y, m.player.sqm.y), k: 1 });
    things.sort((a, b) => a.oy - b.oy || a.x - b.x || a.k - b.k);
    const liftAt = (x, y) => tiles.get(`${Math.round(x)},${Math.round(y)}`)?.lift ?? 0;

    // spell areas: the SQM hit light up in the colour of the element, then fade
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      const k = (now - f.t0) / FLASH_MS;
      if (k >= 1) { flashes.splice(i, 1); continue; }
      ctx.globalAlpha = 0.55 * (1 - k);
      ctx.fillStyle = f.color;
      for (const c of f.cells) ctx.fillRect(px(c.x) + 2, py(c.y) + 2, SQM_PX - 4, SQM_PX - 4);
      ctx.globalAlpha = 1;
    }
    last = { m, offX, offY };
    const target = m.creatures.find((c) => c.fighting) ?? m.creatures.find((c) => c.locked); // the clicked one while walking to it
    if (target) { // red square on the target, like the client
      ctx.strokeStyle = '#ff2b2b';
      ctx.lineWidth = 1;
      ctx.strokeRect(px(target.x) + 0.5, py(target.y) + 0.5, SQM_PX - 1, SQM_PX - 1);
    }
    const labels = [];
    // K1: the local skin's flag strip, when it has one (the public link draws the fallbacks)
    condSheet = document.documentElement?.classList?.contains('skin-local') ? { url: urlOf(skinVar('--cond-sheet-img')) } : null;
    for (const t of things) {
      if (t.kind === 'tile') { draw1(t.t, ['bottom', 'common']); continue; }
      const bx = px(t.x) + SQM_PX, by = py(t.y) + SQM_PX - liftAt(t.x, t.y);
      if (t.kind === 'creature') {
        // mini boss (M24.3): normal size and anchor, only the pink outline and pink name
        sprite(t.c.assetKey, bx, by, { facing: t.c.facing, moving: t.c.moving, anim, outline: t.c.elite ? MINIBOSS_COLOR : null });
        const name = creatureLabel(t.c);
        labels.push((f) => label(name, t.c.hp / t.c.maxHp, (bx - SQM_PX / 2) * f, (by - SQM_PX) * f, { boss: t.c.boss, elite: t.c.elite, stacks: t.c.stacks, fiendish: t.c.fiendish, warden: t.c.warden, empowered: t.c.empowered, conditions: t.c.conditions }));
      } else {
        sprite(player.assetKey, bx, by, { facing: m.player.facing, moving: m.player.moving, anim, outfit: player.outfit });
        labels.push((f) => label(player.name, player.hpFrac, (bx - SQM_PX / 2) * f, (by - SQM_PX) * f, { you: true, conditions: player.conditions }));
      }
    }
    for (const t of tiles.values()) draw1(t, ['top']);
    // magic effects over their SQM, frame by frame (e.g. the blue sparkles of a potion)
    for (let i = magics.length - 1; i >= 0; i--) {
      const e = magics[i];
      if (!magicEffect(e, now - e.t0, px(e.x) + SQM_PX, py(e.y) + SQM_PX)) magics.splice(i, 1);
    }
    // E3: the light map over everything on the map, under the names and texts
    const L = m.light; // from the engine's mapView (balance.js: AMBIENT_LIGHT, LIGHT_SCALE, LIGHT_ON)
    if (L?.on && L.ambient < 255) {
      const sources = [];
      const at = (x, y, lift, l) => sources.push({ x: px(x) + SQM_PX / 2, y: py(y) + SQM_PX / 2 - lift, brightness: l.brightness, color: l.color });
      if (meta) {
        for (const t of tiles.values()) for (const it of t.order) if (meta[it.key]?.light) at(t.x, t.y, it.lift, meta[it.key].light);
        for (const c of m.creatures) if (meta[c.assetKey]?.light) at(c.x, c.y, 0, meta[c.assetKey].light);
        for (const e of magics) if (meta[e.key]?.light) at(e.x, e.y, 0, meta[e.key].light);
      }
      const own = meta?.[player.assetKey]?.light;
      at(m.player.x, m.player.y, liftAt(m.player.x, m.player.y), own && own.brightness > L.player.brightness ? own : L.player);
      light.draw(ctx, sources, { ...L, sqmPx: SQM_PX, w: viewW, h: viewH });
    }
    inText((f) => { for (const l of labels) l(f); });
    // what the character says, where the client puts it; the numbers are drawn on top of it
    sayTick(says, now);
    // [OTCLIENT statictext.cpp drawText + creature.cpp drawInformation]: the block's bottom
    // is 27 px below the top of the name (SQM top + 5 in the client), so it sits over the bar
    inText((f) => { for (const b of says) sayBlock(b, (px(b.x) + SQM_PX / 2) * f, py(b.y) * f + SAY_BOTTOM); });

    // projectiles: the client's missile flying from the character to the creature
    // (E4), else a short streak
    for (let i = shots.length - 1; i >= 0; i--) {
      const f = shots[i];
      const k = (now - f.t0) / (f.key ? missileMs(f.from, f.to) : SHOT_MS);
      if (k >= 1) { shots.splice(i, 1); continue; }
      const cx = (t) => px(f.from.x + (f.to.x - f.from.x) * t) + SQM_PX / 2;
      const cy = (t) => py(f.from.y + (f.to.y - f.from.y) * t) + SQM_PX / 2;
      if (f.key) { missile(f, cx(k) + SQM_PX / 2, cy(k) + SQM_PX / 2); continue; }
      ctx.globalAlpha = f.miss ? 0.6 : 1;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx(Math.max(0, k - 0.25)), cy(Math.max(0, k - 0.25)));
      ctx.lineTo(cx(k), cy(k));
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillRect(cx(k) - 1, cy(k) - 1, 2, 2);
      ctx.globalAlpha = 1;
      ctx.lineCap = 'butt';
    }

    // hits with no damage: a yellow spark (armor) or a grey puff (anything else), M22.2
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i];
      const k = (now - b.t0) / BLOCK_MS;
      if (k >= 1) { blocks.splice(i, 1); continue; }
      const cx = px(b.x) + SQM_PX / 2, cy = py(b.y) + SQM_PX / 2;
      ctx.globalAlpha = 1 - k;
      if (b.kind !== 'armor') {
        ctx.fillStyle = '#c8d0dc';
        for (let j = 0; j < 5; j++) {
          const ang = (j / 5) * Math.PI * 2 + 0.4;
          const r = 3 + k * 8;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 3.5 * (1 - k * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = '#ffe14d';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let j = 0; j < 8; j++) {
          const ang = (j / 8) * Math.PI * 2;
          const r0 = 2 + k * 4, r1 = (j % 2 ? 6 : 10) * (0.6 + k * 0.6);
          ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
          ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // floating numbers [OTCLIENT animatedtext.cpp] (M24.2): 1 s, up 48 px in a
    // straight line, fading after 833 ms; a critical hit gets a short burst
    inText((k) => {
      for (let i = floats.length - 1; i >= 0; i--) {
        const f = floats[i];
        const t = now - f.t0;
        if (t >= FLOAT_MS) { floats.splice(i, 1); continue; }
        if (t < 0) continue; // waits its turn behind the number before it on this SQM
        const w = font.measure(ctx, f.text);
        const at = floatPos(t, px(f.x) * k, py(f.y) * k, SQM_PX * k, w);
        if (f.crit && t < 300) critBurst((px(f.x) + SQM_PX / 2) * k, (py(f.y) + SQM_PX / 2) * k, t / 300);
        ctx.globalAlpha = at.alpha;
        font.draw(ctx, f.text, at.x, at.y, f.color);
        ctx.globalAlpha = 1;
      }
    });
    // loot rising from the corpse: coin + gold, then the items picked up
    for (let i = loots.length - 1; i >= 0; i--) {
      const f = loots[i];
      const t = now - f.t0;
      if (t >= lootMs(f.entries.length)) { loots.splice(i, 1); continue; }
      lootPile(f, t, px(f.x), py(f.y));
    }
    hudLayer(hud, now);
  }

  // One loot pile, a little reel: icons only (the coin pile shows the amount),
  // in a straight column over the SQM; a new one comes up from the corpse and
  // pushes the column up.
  function lootPile(f, t, sx, sy) {
    const n = f.entries.length, total = lootMs(n);
    f.entries.forEach((e, i) => {
      const reel = lootReel(t, i, n);
      if (!reel) return;
      const at = lootPos(t, sx, sy - 4 - reel.rows * (LOOT_ICON + LOOT_GAP), SQM_PX, LOOT_ICON, total);
      ctx.globalAlpha = at.alpha * reel.alpha;
      if (e.rare) rareGlow(at.x, at.y, t);
      icon(e.key, at.x, at.y, LOOT_ICON, e.gold ? e.count : 0);
      ctx.globalAlpha = 1;
    });
  }

  // Bluish shine behind a rare item (worth more than RARE_VALUE), gently pulsing.
  function rareGlow(x, y, t) {
    ctx.save();
    ctx.shadowColor = RARE_GLOW;
    ctx.shadowBlur = 6 + 3 * Math.sin(t / 90);
    ctx.fillStyle = 'rgba(90, 170, 255, 0.55)';
    ctx.fillRect(x - 1, y - 1, LOOT_ICON + 2, LOOT_ICON + 2);
    ctx.restore();
  }

  // An item's sprite fitted in a size x size box at (x, y). A coin pile with
  // `stacks` in the local pack shows the picture for `count` coins (Tibia's
  // gold changes with the amount); the repository art has one picture.
  function icon(key, x, y, size, count) {
    let r = resolve(cat, key);
    if (r.status !== 'ok') return;
    const stack = count && r.sprite.stacks && cat.packManifests[r.visual.pack]?.sprites?.[r.sprite.stacks];
    if (stack) r = { ...r, visual: { ...r.visual, sprite: r.sprite.stacks }, sprite: stack };
    const img = image(r);
    if (!img) return;
    const s = r.sprite;
    const k = size / Math.max(s.width, s.height);
    const w = Math.round(s.width * k), h = Math.round(s.height * k);
    const frame = stack ? stackPattern(count, s.frames ?? 1) % (s.frames ?? 1) : 0;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, frame * s.width, 0, s.width, s.height, Math.round(x + (size - w) / 2), Math.round(y + size - h), w, h);
    ctx.restore();
  }

  // Room counter in the corner and the big message in the middle.
  function hudLayer({ room, banner }, now) {
    ctx.textBaseline = 'top';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000';
    if (room) {
      ctx.font = 'bold 10px Verdana, system-ui, sans-serif';
      ctx.textAlign = 'left';
      const text = room.boss ? `Sala ${room.n}/${room.of} · chefe!` : room.cleared ? `Sala ${room.n}/${room.of} · limpa` : `Sala ${room.n}/${room.of} · ${room.killed}/${room.total}`;
      ctx.strokeText(text, 5, 5);
      ctx.fillStyle = room.boss ? '#ff6b6b' : '#fff';
      ctx.fillText(text, 5, 5);
    }
    if (banner) {
      ctx.font = 'bold 15px Verdana, system-ui, sans-serif';
      ctx.textAlign = 'center';
      const y = Math.round(viewH * 0.28);
      ctx.strokeText(banner, Math.round(viewW / 2), y);
      ctx.fillStyle = '#ffd34d';
      ctx.fillText(banner, Math.round(viewW / 2), y);
    }
    ctx.textBaseline = 'alphabetic';
  }

  // fl: floatFor(effect); joins a number of the same colour on the same SQM (M24.2)
  function float(fl, at, now) {
    addFloat(floats, fl, at, now);
  }

  // Lines of one block centred on cx, the last one with its bottom at `bottom`,
  // kept inside the map like the client's (rect.bind).
  const SAY_LINE = 16; // the font's height: one line of the client's text box
  const SAY_BOTTOM = -20 + 27; // name top (label) + 27
  function sayBlock(b, cx, bottom) {
    const top0 = Math.max(0, bottom - b.lines.length * SAY_LINE);
    b.lines.forEach((l, i) => {
      const w = font.measure(ctx, l.text);
      const x = Math.min(Math.max(0, cx - w / 2), (viewW * scale) / textScale - w); // the view's width in text px
      font.draw(ctx, l.text, x, top0 + i * SAY_LINE, l.color);
    });
  }

  // One frame of a magic effect, bottom-right on (bx, by). false = it ended
  // (or has no picture: nothing is drawn).
  function magicEffect(e, t, bx, by) {
    const r = resolve(cat, e.key);
    if (r.status !== 'ok') return false;
    const s = r.sprite, frames = s.frames ?? 1;
    const ph = cat.meta?.[e.key]?.phases;
    const timed = ph?.length === frames;
    const frame = timed ? effectFrameByPhases(t, ph) : effectFrame(t, frames);
    if (frame === null) return false;
    const img = image(r);
    if (!img) return true;
    const k = SQM_PX / (r.tile ?? 16);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, frame * s.width, 0, s.width, s.height, bx - s.width * k, by - s.height * k, s.width * k, s.height * k);
    ctx.restore();
    return true;
  }

  function say(text, at, now, kind = 'spell') {
    addSay(says, text, at, now, SAY_COLORS[kind] ?? SAY_COLORS.spell);
  }

  function magic(effect, at, now) {
    magics.push({ key: `effect.${effect}`, x: at.x, y: at.y, t0: now });
  }

  // fl: lootFloat(effect); two corpses on one SQM at once join
  function loot(fl, at, now) {
    addLoot(loots, fl, at, now);
  }

  // Critical hit (M24.2): the catalog has no client effect for it, so a short
  // burst of golden rays around the SQM (original art).
  function critBurst(cx, cy, k) {
    ctx.save();
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = 1.5;
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * Math.PI * 2;
      const r0 = 6 + k * 6, r1 = 11 + k * 8;
      ctx.beginPath();
      ctx.moveTo(Math.round(cx + Math.cos(a) * r0), Math.round(cy + Math.sin(a) * r0));
      ctx.lineTo(Math.round(cx + Math.cos(a) * r1), Math.round(cy + Math.sin(a) * r1));
      ctx.stroke();
    }
    ctx.restore();
  }

  // A spell on the map (E4): the client's effect on every SQM hit and its
  // missile to the target, when the pack has them; else the SQM light up in
  // the colour of the element (M12). fx: { effect, missile, from, to } by name.
  function flash(cells, element, now, fx = {}) {
    const key = fx.effect && `effect.${fx.effect}`;
    if (key && resolve(cat, key).status === 'ok') for (const c of cells) magics.push({ key, x: c.x, y: c.y, t0: now });
    else flashes.push({ cells, color: ELEMENT_COLORS[element] ?? '#ffffff', t0: now });
    if (fx.missile && fx.from && fx.to) shot(fx.from, fx.to, element, false, now, fx.missile);
  }

  function shot(from, to, element, miss, now, missileName = null) {
    const key = missileName && `missile.${missileName}`;
    shots.push({ from, to, color: ELEMENT_COLORS[element] ?? '#ffffff', t0: now, miss, key: key && resolve(cat, key).status === 'ok' ? key : null });
  }

  // One missile sprite, bottom-right on (bx, by), the picture of its direction
  // (missilePattern).
  function missile(f, bx, by) {
    const r = resolve(cat, f.key);
    const img = image(r);
    if (!img) return;
    const s = r.sprite, n = s.frames ?? 1;
    const frame = n >= 9 ? missilePattern(f.to.x - f.from.x, f.to.y - f.from.y) : 0;
    const k = SQM_PX / (r.tile ?? 16);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = f.miss ? 0.6 : 1;
    ctx.drawImage(img, frame * s.width, 0, s.width, s.height, Math.round(bx - s.width * k), Math.round(by - s.height * k), s.width * k, s.height * k);
    ctx.restore();
  }

  function block(at, kind, now) {
    blocks.push({ x: at.x, y: at.y, kind, t0: now });
  }

  // Phone: resize(k) = 480 x 352 logical px at k canvas px each (the page scales
  // the canvas). Desktop (M22.6): resize(k, { devW, devH }) = the canvas takes the
  // device size of the whole scene area, k a whole number, and shows
  // devW/k x devH/k logical px: more map on a bigger screen, never a fraction.
  function resize(k = RES, dev = null) {
    scale = k;
    textScale = dev ? Math.max(1, Math.round(globalThis.devicePixelRatio || 1)) : k;
    const w = Math.max(1, Math.round(dev ? dev.devW : LOGICAL_W * k));
    const h = Math.max(1, Math.round(dev ? dev.devH : LOGICAL_H * k));
    viewW = w / k;
    viewH = h / k;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
  }

  // The creature under a click (client coordinates), or null.
  function creatureAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    if (!last || !r.width || !r.height) return null;
    const gx = last.m.player.x + (((clientX - r.left) / r.width) * viewW - last.offX) / SQM_PX;
    const gy = last.m.player.y + (((clientY - r.top) / r.height) * viewH - last.offY) / SQM_PX;
    const hit = last.m.creatures.filter((c) => gx >= c.x && gx < c.x + 1 && gy >= c.y && gy < c.y + 1);
    return hit.at(-1) ?? null;
  }

  return { canvas, draw, creatureAt, float, loot, say, magic, flash, shot, block, resize, get view() { return { scale, viewW, viewH, cols: viewW / SQM_PX, rows: viewH / SQM_PX }; } };
}
