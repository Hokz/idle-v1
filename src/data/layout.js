// Windows and side bars (M20.3). Pure data and functions: the engine checks a
// layout the interface sends (setPreference 'layout') with normalizeLayout, and
// the interface changes it with the helpers below. No DOM here.
//
// A layout is kept per scene (lobby, hunt) in state.prefs.layout:
//   { lobby: { left: [col, col?], right: [col, col?] }, hunt: {...} }
// Each side has 0 to 2 bars (columns) of 176 px; each column is a list of
// windows from top to bottom: { id, h, min }. h = body height in px (null: the
// window shares the free height of its bar), min = minimized (title only).

export const BAR_WIDTH = 176;
export const MAX_BARS = 2;
export const MIN_HEIGHT = 48;
export const MAX_HEIGHT = 2000;
export const SCENES = ['lobby', 'hunt'];
export const SCENE_NAMES = { lobby: 'Lobby', hunt: 'Hunt' };

// Every window of the game. `fit`: takes the height of its content. `icon`:
// 16x16 assetKey in the title (containers, M21.3).
// `needs`: capability to see it (src/data/capabilities.js); without it the
// window and its menu entry do not appear. `scenes`: where it can be open.
export const WINDOWS = {
  character: { name: 'Personagem', fit: true },
  skills: { name: 'Skills' },
  equip: { name: 'Equipamento', fit: true }, // M21.4: the panel takes its own height
  bag: { name: 'Mochila', icon: 'ui.icon_bag' },
  shop: { name: 'Loja', icon: 'ui.icon_shop', scenes: ['lobby'] }, // not during a hunt (M20.4)
  forge: { name: 'Forja', scenes: ['lobby'] }, // not during a hunt (M20.4)
  spells: { name: 'Magias', scenes: ['lobby'] }, // not during a hunt (M20.4)
  settings: { name: 'Ajustes', fit: true, needs: 'play.automation' }, // M21.1: closed until opened from the menu
  hunts: { name: 'Hunts', scenes: ['lobby'] }, // another hunt only from the lobby (M22.1)
  loot: { name: 'Loot da sessão', icon: 'ui.icon_bag', scenes: ['hunt'] },
  analyser: { name: 'Hunt Analyser', fit: true, scenes: ['hunt'] },
  battle: { name: 'Battle List', scenes: ['hunt'] },
  log: { name: 'Log', phone: true }, // desktop: the console under the scene (M20.4)
  game: { name: 'Opções' },
  gm: { name: 'Ferramentas de GM', needsAny: ['character.inspect', 'gm.teleport', 'gm.broadcast', 'world.rates', 'staff.give', 'audit.view'] },
  tuning: { name: 'Ferramentas de Dev', needs: 'dev.balance' },
  // reserved for the online game (M20.5): listed in the menu, turned off
  players: { name: 'Jogadores no lobby', scenes: ['lobby'], reserved: true },
};
export const WINDOW_IDS = Object.keys(WINDOWS);

// Can this account see this window in this scene? `can` = (capability) => bool.
export function windowAllowed(id, scene, can, desktop = false) {
  const w = WINDOWS[id];
  if (!w || w.reserved) return false;
  if (w.scenes && !w.scenes.includes(scene)) return false;
  if (w.phone && desktop) return false;
  if (w.needs && !can(w.needs)) return false;
  if (w.needsAny && !w.needsAny.some(can)) return false;
  return true;
}

const win = (id, h = null, min = false) => ({ id, h, min });

// "Restaurar padrão". Lobby: Personagem + Equipamento | Mochila + Hunts.
// Hunt: Personagem + Skills | Loot da sessão + Battle List + Hunt Analyser.
export const DEFAULT_LAYOUT = {
  lobby: { left: [[win('character'), win('equip')]], right: [[win('bag'), win('hunts')]] },
  hunt: { left: [[win('character'), win('skills')]], right: [[win('loot'), win('battle'), win('analyser')]] },
};

export const defaultLayout = (scene) => structuredClone(DEFAULT_LAYOUT[scene]);
export const defaultLayouts = () => structuredClone(DEFAULT_LAYOUT);

// Any value -> a valid layout for one scene: known windows only, each window
// once, 0 to 2 bars per side, heights clamped. Null/invalid -> the default.
export function normalizeScene(layout, scene) {
  if (!layout || typeof layout !== 'object') return defaultLayout(scene);
  const seen = new Set();
  const out = {};
  for (const side of ['left', 'right']) {
    const cols = Array.isArray(layout[side]) ? layout[side].slice(0, MAX_BARS) : [];
    out[side] = cols.map((col) => (Array.isArray(col) ? col : []).flatMap((w) => {
      const id = typeof w === 'string' ? w : w?.id;
      if (!WINDOWS[id] || seen.has(id)) return [];
      if (WINDOWS[id].scenes && !WINDOWS[id].scenes.includes(scene)) return [];
      seen.add(id);
      const h = Number.isFinite(w?.h) ? Math.round(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, w.h))) : null;
      return [win(id, h, Boolean(w?.min))];
    }));
  }
  return out;
}

export function normalizeLayout(layouts) {
  const out = {};
  for (const scene of SCENES) out[scene] = normalizeScene(layouts?.[scene], scene);
  return out;
}

// Where a window is: { side, col, index } or null.
export function findWindow(layout, id) {
  for (const side of ['left', 'right']) {
    for (let col = 0; col < layout[side].length; col++) {
      const index = layout[side][col].findIndex((w) => w.id === id);
      if (index >= 0) return { side, col, index };
    }
  }
  return null;
}

export const isOpen = (layout, id) => Boolean(findWindow(layout, id));

// The helpers below return a new layout and never change the one given.

export function closeWindow(layout, id) {
  const l = structuredClone(layout);
  const at = findWindow(l, id);
  if (at) l[at.side][at.col].splice(at.index, 1);
  return l;
}

// Opens a window at the end of the last right bar (one is added if the right
// side has none); an open window is left where it is.
export function openWindow(layout, id, side = 'right') {
  if (isOpen(layout, id)) return layout;
  const l = structuredClone(layout);
  if (!l[side].length) l[side].push([]);
  l[side][l[side].length - 1].push(win(id));
  return l;
}

export const toggleWindow = (layout, id) => (isOpen(layout, id) ? closeWindow(layout, id) : openWindow(layout, id));

// Moves a window to bar `col` of `side`, before position `index` (end if
// omitted). A bar that does not exist yet is added (up to 2 per side).
export function moveWindow(layout, id, side, col, index = Infinity) {
  const from = findWindow(layout, id);
  if (!from) return layout;
  const l = structuredClone(layout);
  const [w] = l[from.side][from.col].splice(from.index, 1);
  if (from.side === side && from.col === col && index > from.index) index -= 1;
  col = Math.min(col, MAX_BARS - 1);
  while (l[side].length <= col) l[side].push([]);
  const target = l[side][Math.min(col, l[side].length - 1)];
  target.splice(Math.max(0, Math.min(index, target.length)), 0, w);
  return l;
}

export function setWindow(layout, id, patch) {
  const at = findWindow(layout, id);
  if (!at) return layout;
  const l = structuredClone(layout);
  Object.assign(l[at.side][at.col][at.index], patch);
  return normalizeSceneShape(l);
}
const normalizeSceneShape = (l) => {
  for (const side of ['left', 'right']) for (const col of l[side]) for (const w of col) {
    if (w.h !== null) w.h = Math.round(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, w.h)));
  }
  return l;
};

// 0 to 2 bars on a side. Removing a bar moves its windows to the bar left on
// that side; with no bar left they are closed.
export function setBars(layout, side, n) {
  n = Math.max(0, Math.min(MAX_BARS, Math.floor(n)));
  const l = structuredClone(layout);
  while (l[side].length < n) l[side].push([]);
  while (l[side].length > n) {
    const gone = l[side].pop();
    if (l[side].length) l[side][l[side].length - 1].push(...gone);
  }
  return l;
}
