// E5: the map editor (development tool, never on the player's path). Opened by
// ?editor=1 on a Dev account (src/main.js). Edits gi.map files: ground, objects,
// the collision layer, spawn points and the hunt entrance; saves and opens .json.
// Ground borders are not stored: they are drawn by the E2 rule (borders.mjs)
// from the terrain of each SQM, here and in the game alike.
//
// The editing operations are pure functions on a map document (tested); the
// screen below only calls them and draws.
import { el } from './dom.js';
import { newMap, place, parseMap, serializeMap, checkMap, COLLISION_KEY } from '../map/mapfile.mjs';
import { huntGeometry, terrainOfKey } from '../map/hunt-map.mjs';
import { bordersAt } from '../map/borders.mjs';
import { TERRAIN_RANK, variantKey } from '../data/map.js';
import { HUNTS } from '../data/hunts.js';
import { resolve } from '../assets/catalog.mjs';

// What the editor paints on. 'spawns' and 'start' are not gi.map layers: they
// are the map's `spawns` list and `start` point (src/map/hunt-map.mjs).
export const EDIT_LAYERS = { ground: 'Chão', objects: 'Objetos', collision: 'Colisão', spawns: 'Spawns', start: 'Entrada da hunt' };
export const TOOLS = { brush: 'Pincel', bucket: 'Balde', eraser: 'Borracha', picker: 'Conta-gotas' };

// Palette of the catalog by kind. Ground: one entry per terrain (painted with
// its variations, like the game) and the other plain tiles; borders are left
// out (the rule lays them). Objects: everything but corpses and collision.
// Creatures: what a spawn point can hold (creature.<monster id>).
export function editorPalette(cat) {
  const keys = Object.keys(cat.assets);
  const terrains = TERRAIN_RANK.filter((t) => keys.some((k) => terrainOfKey(k) === t)).map((t) => `terrain:${t}`);
  return {
    ground: [...terrains, ...keys.filter((k) => k.startsWith('tile.') && !terrainOfKey(k) && !k.includes('_border_'))],
    objects: keys.filter((k) => k.startsWith('object.') && !k.startsWith('object.corpse_') && k !== COLLISION_KEY),
    creatures: keys.filter((k) => k.startsWith('creature.')).map((k) => k.slice('creature.'.length)),
  };
}

// The key a brush puts on (x, y): a terrain becomes one of its variations.
export const brushKey = (brush, x, y) => (brush?.startsWith('terrain:') ? variantKey(brush.slice(8), x, y) : brush);
const keyAt = (doc, layer, x, y) => doc.placements.find((p) => p.layer === layer && p.x === x && p.y === y)?.key ?? null;
const inside = (doc, x, y) => x >= 0 && y >= 0 && x < doc.width && y < doc.height;

export function paint(doc, layer, x, y, brush) {
  if (!inside(doc, x, y)) return doc;
  if (layer === 'collision') place(doc, { x, y, layer, key: COLLISION_KEY });
  else if (layer === 'start') doc.start = { x, y };
  else if (layer === 'spawns') {
    doc.spawns = (doc.spawns ?? []).filter((s) => s.x !== x || s.y !== y);
    doc.spawns.push({ x, y, creature: brush.creature, count: brush.count, respawn: brush.respawn });
  } else if (brush) place(doc, { x, y, layer, key: brushKey(brush, x, y) });
  return doc;
}

export function erase(doc, layer, x, y) {
  if (layer === 'spawns') doc.spawns = (doc.spawns ?? []).filter((s) => s.x !== x || s.y !== y);
  else if (layer !== 'start') doc.placements = doc.placements.filter((p) => !(p.layer === layer && p.x === x && p.y === y));
  return doc;
}

// Bucket: paints every SQM joined to (x, y) by its sides that holds the same
// thing on that layer (a terrain counts as one thing, whatever its variation).
export function bucket(doc, layer, x, y, brush) {
  if (!inside(doc, x, y) || layer === 'spawns' || layer === 'start') return paint(doc, layer, x, y, brush);
  const same = (k) => (layer === 'ground' ? terrainOfKey(k) ?? k : k);
  const at = new Map(doc.placements.filter((p) => p.layer === layer).map((p) => [`${p.x},${p.y}`, p.key]));
  const want = same(at.get(`${x},${y}`) ?? null);
  const seen = new Set([`${x},${y}`]);
  const todo = [[x, y]];
  while (todo.length) {
    const [cx, cy] = todo.pop();
    paint(doc, layer, cx, cy, brush);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy, k = `${nx},${ny}`;
      if (seen.has(k) || !inside(doc, nx, ny) || same(at.get(k) ?? null) !== want) continue;
      seen.add(k);
      todo.push([nx, ny]);
    }
  }
  return doc;
}

// Eyedropper: what is on (x, y) in that layer, as a brush (a terrain's
// variation gives back the terrain).
export function pick(doc, layer, x, y) {
  if (layer === 'spawns') {
    const s = (doc.spawns ?? []).find((q) => q.x === x && q.y === y);
    return s ? { creature: s.creature, count: s.count, respawn: s.respawn } : null;
  }
  const k = keyAt(doc, layer, x, y);
  return layer === 'ground' && terrainOfKey(k) ? `terrain:${terrainOfKey(k)}` : k;
}

// --- the screen

const CELL = 16; // px of a SQM at zoom 1 (the art of the repository is 16 px)

// drawRef: the catalog renderer (asset-renderer.js), given by tests that have no Image
export async function startMapEditor(root, { cat, fetchText, drawRef = null }) {
  drawRef ??= (await import('./asset-renderer.js')).drawRef;
  const st = { doc: newMap(30, 20), name: 'novo', layer: 'ground', tool: 'brush', brush: null, zoom: 2, grid: true,
    spawn: { creature: editorPalette(cat).creatures[0] ?? 'rat', count: 2, respawn: 60 } };
  st.doc.spawns = [];
  const pal = editorPalette(cat);
  const cv = el('canvas', { class: 'map-editor-canvas' });
  const status = el('div', { class: 'map-editor-status' });
  const issues = el('div', { class: 'map-editor-issues' });
  const side = el('div', { class: 'map-editor-side' });
  const bar = el('div', { class: 'map-editor-bar' });
  root.replaceChildren(el('div', { class: 'map-editor' }, bar, el('div', { class: 'map-editor-main' }, side, el('div', { class: 'map-editor-view' }, cv)), status, issues));

  const icon = (key) => {
    const c = el('canvas', { width: 32, height: 32 });
    const r = resolve(cat, key);
    if (r.status === 'ok') drawRef(c.getContext('2d'), cat, key, { scale: 2, tile: CELL });
    return c;
  };
  const choose = (brush) => { st.brush = brush; drawSide(); };

  function drawBar() {
    const btn = (label, on, onclick, name) => el('button', { type: 'button', class: on ? 'on' : '', name, onclick }, label);
    const file = el('input', { type: 'file', accept: '.json,application/json', onchange: async (e) => {
      const f = e.target.files?.[0];
      if (f) open(await f.text(), f.name.replace(/\.json$/, ''));
    } });
    const wIn = el('input', { type: 'number', min: 1, name: 'ed-new-w', class: 'num' }), hIn = el('input', { type: 'number', min: 1, name: 'ed-new-h', class: 'num' });
    wIn.value = st.doc.width; hIn.value = st.doc.height;
    bar.replaceChildren(
      el('label', {}, 'Novo ', wIn, '×', hIn),
      btn('Criar', false, () => {
        const w = Math.round(Number(wIn.value)), h = Math.round(Number(hIn.value));
        if (w > 0 && h > 0) { st.doc = newMap(w, h); st.doc.spawns = []; st.name = 'novo'; redraw(); }
      }, 'ed-new'),
      el('label', { class: 'map-editor-open' }, 'Abrir…', file),
      ...HUNTS.filter((h) => h.map).map((h) => btn(`Abrir ${h.name}`, false, async () => open(await fetchText(h.map), h.id), `ed-open-${h.id}`)),
      btn('Salvar', false, save, 'ed-save'),
      el('span', { class: 'sep' }),
      ...Object.entries(TOOLS).map(([k, n]) => btn(n, st.tool === k, () => { st.tool = k; drawBar(); }, `ed-tool-${k}`)),
      el('span', { class: 'sep' }),
      ...Object.entries(EDIT_LAYERS).map(([k, n]) => btn(n, st.layer === k, () => { st.layer = k; st.brush = null; drawBar(); drawSide(); }, `ed-layer-${k}`)),
      el('span', { class: 'sep' }),
      btn('−', false, () => { st.zoom = Math.max(1, st.zoom - 1); redraw(); }, 'ed-zoom-out'),
      el('span', {}, `zoom ${st.zoom}x`),
      btn('+', false, () => { st.zoom = Math.min(6, st.zoom + 1); redraw(); }, 'ed-zoom-in'),
      btn('Grade', st.grid, () => { st.grid = !st.grid; drawBar(); redraw(); }, 'ed-grid'),
    );
  }

  function drawSide() {
    const item = (brush, label, key) => el('button', { type: 'button', class: `map-editor-item${st.brush === brush ? ' on' : ''}`, title: label, onclick: () => choose(brush) }, icon(key), el('span', {}, label));
    let list;
    if (st.layer === 'ground') list = pal.ground.map((b) => item(b, b.startsWith('terrain:') ? `${b.slice(8)} (variações)` : b, brushKey(b, 0, 0)));
    else if (st.layer === 'objects') list = pal.objects.map((b) => item(b, b, b));
    else if (st.layer === 'spawns') {
      const sel = el('select', { name: 'ed-spawn-creature', onchange: (e) => { st.spawn.creature = e.target.value; } }, pal.creatures.map((c) => el('option', { value: c, selected: c === st.spawn.creature }, c)));
      const num = (k, label) => { const i = el('input', { type: 'number', min: k === 'count' ? 1 : 0, name: `ed-spawn-${k}`, onchange: (e) => { st.spawn[k] = Math.max(Number(e.target.min), Math.round(Number(e.target.value) || 0)); } }); i.value = st.spawn[k]; return el('label', {}, label, i); };
      list = [el('label', {}, 'Criatura', sel), num('count', 'Quantidade'), num('respawn', 'Respawn (s)'), el('p', { class: 'note' }, 'Clique no mapa para pôr o spawn. As portas (object.door_closed) dividem o mapa em áreas: cada área é uma sala.')];
    } else if (st.layer === 'collision') list = [el('p', { class: 'note' }, 'Pincel marca o SQM como bloqueado; borracha libera.')];
    else list = [el('p', { class: 'note' }, 'Clique onde o personagem entra na hunt.')];
    side.replaceChildren(el('h3', {}, EDIT_LAYERS[st.layer]), ...list);
  }

  function open(text, name) {
    try {
      st.doc = parseMap(text);
      st.doc.spawns ??= [];
      st.name = name;
      redraw();
    } catch (e) { status.textContent = `Não abriu: ${e.message}`; }
  }

  function save() {
    const a = el('a', { href: URL.createObjectURL(new Blob([serializeMap(st.doc)], { type: 'application/json' })), download: `${st.name}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  let drawing = null;
  async function redraw() {
    const d = st.doc, k = st.zoom, px = CELL * k;
    cv.width = d.width * px;
    cv.height = d.height * px;
    const ctx = cv.getContext('2d');
    const run = (drawing = {});
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, cv.width, cv.height);
    const G = huntGeometry(d);
    const draw = (key, x, y) => drawRef(ctx, cat, key, { tx: x, ty: y, scale: k, tile: CELL });
    for (let y = 0; y < d.height; y++) for (let x = 0; x < d.width; x++) {
      const g = G.groundKey(x, y);
      if (!g) continue;
      await draw(g, x, y);
      for (const b of bordersAt(G.terrainAt, x, y, TERRAIN_RANK)) await draw(b, x, y);
      if (run !== drawing) return; // a newer redraw started
    }
    for (const p of d.placements.filter((q) => q.layer === 'objects').sort((a, b) => a.y - b.y || a.x - b.x)) await draw(p.key, p.x, p.y);
    ctx.fillStyle = 'rgba(255, 40, 40, 0.35)';
    for (const p of d.placements) if (p.layer === 'collision') ctx.fillRect(p.x * px, p.y * px, px, px);
    for (const s of d.spawns ?? []) {
      await draw(`creature.${s.creature}`, s.x, s.y);
      ctx.strokeStyle = '#ffd84a';
      ctx.strokeRect(s.x * px + 0.5, s.y * px + 0.5, px - 1, px - 1);
      ctx.fillStyle = '#ffd84a';
      ctx.font = `${Math.max(9, 5 * k)}px sans-serif`;
      ctx.fillText(`${s.count}`, s.x * px + 2, s.y * px + px - 3);
    }
    if (d.start) {
      ctx.strokeStyle = '#3cff6a';
      ctx.lineWidth = 2;
      ctx.strokeRect(d.start.x * px + 1, d.start.y * px + 1, px - 2, px - 2);
      ctx.lineWidth = 1;
    }
    if (st.grid) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.beginPath();
      for (let x = 0; x <= d.width; x++) { ctx.moveTo(x * px + 0.5, 0); ctx.lineTo(x * px + 0.5, cv.height); }
      for (let y = 0; y <= d.height; y++) { ctx.moveTo(0, y * px + 0.5); ctx.lineTo(cv.width, y * px + 0.5); }
      ctx.stroke();
    }
    const bad = checkMap(d, cat).filter((i) => i.layer !== 'collision');
    const areas = G.rooms;
    status.textContent = `${st.name} · ${d.width}x${d.height} SQM · ${areas} ${areas === 1 ? 'área' : 'áreas'} · ${(d.spawns ?? []).length} spawns · ${bad.length ? `${bad.length} referências quebradas` : 'nenhuma referência quebrada'}`;
    issues.replaceChildren(...bad.slice(0, 50).map((i) => el('div', {}, `${i.x},${i.y} ${i.layer}: ${i.key} (${i.status}${i.replacedBy ? ` → ${i.replacedBy}` : ''})`)));
  }

  const cellOf = (e) => {
    const r = cv.getBoundingClientRect(), px = CELL * st.zoom;
    const kx = r.width ? cv.width / r.width : 1, ky = r.height ? cv.height / r.height : 1; // the canvas may be shown scaled
    return [Math.floor((e.clientX - r.left) * kx / px), Math.floor((e.clientY - r.top) * ky / px)];
  };
  let down = false, last = '';
  const apply = (e) => {
    const [x, y] = cellOf(e);
    if (`${x},${y}` === last) return;
    last = `${x},${y}`;
    const brush = st.layer === 'spawns' ? st.spawn : st.brush;
    if (st.tool === 'picker') {
      const got = pick(st.doc, st.layer, x, y);
      if (got && st.layer === 'spawns') st.spawn = got; else if (got) st.brush = got;
      st.tool = 'brush'; drawBar(); drawSide(); return;
    }
    if (st.tool === 'eraser') erase(st.doc, st.layer, x, y);
    else if (!brush && (st.layer === 'ground' || st.layer === 'objects')) { status.textContent = 'Escolha algo na paleta.'; return; }
    else if (st.tool === 'bucket') bucket(st.doc, st.layer, x, y, brush);
    else paint(st.doc, st.layer, x, y, brush);
    redraw();
  };
  cv.addEventListener('pointerdown', (e) => { down = true; last = ''; apply(e); });
  cv.addEventListener('pointermove', (e) => { if (down && st.tool !== 'bucket' && st.tool !== 'picker') apply(e); });
  globalThis.addEventListener?.('pointerup', () => { down = false; });

  drawBar();
  drawSide();
  await redraw();
  return st;
}
