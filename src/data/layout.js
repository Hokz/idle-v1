// Windows and side bars (M20.3). Pure data and functions: the engine checks a
// layout the interface sends (setPreference 'layout') with normalizeLayout, and
// the interface changes it with the helpers below. No DOM here.
//
// A layout is kept per scene (lobby, hunt) in state.prefs.layout:
//   { lobby: { left: [col, col?], right: [col, col?], floating: [...], center }, hunt: {...} }
// Each side has 0 to 2 bars (columns) of 176 px; each column is a list of
// windows from top to bottom: { id, h, min }. h = body height in px (null: the
// window shares the free height of its bar), min = minimized (title only).
// M22.6: a window can also float over the scene, { id, x, y, w, h, min } in CSS
// px from the top-left of the screen; and the big windows (mode 'center':
// Forja, Magias, Hunts, Loja) open as one panel in the middle, `center` = its
// id or null (one at a time). So every window has a dock: 'left' | 'right'
// (bar `col`, position `index`), 'floating' (x, y, w, h) or 'center'.
// C4: a window opened from the menu floats in the middle of the screen the
// first time; `places` keeps where each closed window was (floating box or bar
// side/col) so it opens there again: { id: { x, y, w, h } | { side, col, h } }.

export const BAR_WIDTH = 176;
// K2: from the edge of the screen to the map, as in the client
// (OTClient gameinterface.otui): the bars of windows (BAR_WIDTH), then the action
// bar (ACTION_BAR_WIDTH, when Opções > Tela shows it), then the map. The action
// bars live inside the scene column, so they never touch the edge of the screen.
export const ACTION_BAR_WIDTH = 36;
export const FRAME_ORDER = ['sidebar', 'actionbar', 'map'];
// slots of the hotkey bar shown by each side action bar (the same 12 slots, split)
export const ACTION_BAR_SLOTS = { left: [0, 6], right: [6, 12] };
export const MAX_BARS = 2;
export const MIN_HEIGHT = 48;
export const MAX_HEIGHT = 2000;
export const SCENES = ['lobby', 'hunt'];
export const FLOAT_MIN_W = 140;
export const FLOAT_MAX_W = 1600;
export const FLOAT_DEFAULT = { w: 240, h: 260 };
export const SCENE_NAMES = { lobby: 'Lobby', hunt: 'Hunt' };

// Every window of the game. `fit`: takes the height of its content. `icon`:
// 16x16 assetKey in the title (containers, M21.3).
// `needs`: capability to see it (src/data/capabilities.js); without it the
// window and its menu entry do not appear. `scenes`: where it can be open.
// `mode: 'center'` (M22.6): opens as the big panel in the middle of the screen,
// never in a side bar (it can be popped out to float).
// `menu: false` (M23.2): not listed in the menu; another window opens it.
export const WINDOWS = {
  character: { name: 'Personagem', fit: true },
  skills: { name: 'Skills' },
  equip: { name: 'Equipamento', fit: true }, // M21.4: the panel takes its own height
  bag: { name: 'Mochila', icon: 'ui.icon_bag' },
  shop: { name: 'Loja', icon: 'ui.icon_shop', scenes: ['lobby'], mode: 'center' }, // not during a hunt (M20.4)
  sellall: { name: 'Vender tudo', icon: 'ui.icon_shop', scenes: ['lobby'], mode: 'center', menu: false }, // opened by the Loja button (M23.2)
  forge: { name: 'Forja', scenes: ['lobby', 'hunt'], mode: 'center' }, // in the hunt only the Conversão tab works (2026-12-10)
  spells: { name: 'Magias', scenes: ['lobby'], mode: 'center', menu: false }, // not during a hunt (M20.4); desktop: tab Arquivo Mágico of the Cyclopedia (D3)
  hotkeys: { name: 'Hotkeys', mode: 'center' }, // editor of the hotkey bar (M23.6), also during a hunt; Ctrl+K
  bestiary: { name: 'Bestiary', mode: 'center', menu: false }, // C2: read only, lobby and hunt; desktop: tab of the Cyclopedia (D3)
  cyclopedia: { name: 'Cyclopedia', mode: 'center' }, // D3: Bestiary, Personagem, Arquivo Mágico as tabs [OTCLIENT modules/game_cyclopedia]
  prey: { name: 'Prey', mode: 'center' }, // C6: three slots, lobby and hunt
  tasks: { name: 'Task Board', mode: 'center' }, // C7: Bounty, Semanais, Talismã
  soulpit: { name: 'Soulpit', mode: 'center' }, // C9: cores, start (lobby), the waves during the challenge
  // H3: read only, lobby and hunt [OTCLIENT modules/game_blessing]; `skin`: its first
  // floating size is --<skin>-w x --<skin>-body-h of src/ui/otc-skin.css (615x410 in the client)
  blessings: { name: 'Bênçãos', skin: 'bless' },
  settings: { name: 'Ajustes', fit: true, needs: 'play.automation' }, // M21.1: closed until opened from the menu
  hunts: { name: 'Hunts', scenes: ['lobby'], mode: 'center' }, // another hunt only from the lobby (M22.1)
  loot: { name: 'Loot da sessão', icon: 'ui.icon_bag', scenes: ['hunt'] },
  analyser: { name: 'Hunt Analyser', fit: true, scenes: ['hunt'] },
  battle: { name: 'Battle List', scenes: ['hunt'] },
  log: { name: 'Log', phone: true }, // desktop: the console under the scene (M20.4)
  game: { name: 'Opções' },
  gm: { name: 'Ferramentas de GM', needsAny: ['character.inspect', 'gm.teleport', 'gm.broadcast', 'world.rates', 'staff.give', 'audit.view'] },
  tuning: { name: 'Ferramentas de Dev', needs: 'dev.balance' },
  systems: { name: 'Sistemas (integração)', mode: 'center', needs: 'dev.tools' }, // I1: status, contratos e mocks de cada sistema (src/integration/)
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

export const isCenter = (id) => WINDOWS[id]?.mode === 'center';

const win = (id, h = null, min = false) => ({ id, h, min });

// "Restaurar layout padrão". Lobby: Personagem + Equipamento | Mochila (Hunts
// opens in the middle since M22.6). Hunt: Personagem + Skills | Loot da sessão
// + Battle List + Hunt Analyser. Nothing floats, no panel in the middle.
export const DEFAULT_LAYOUT = {
  lobby: { left: [[win('character'), win('equip')]], right: [[win('bag')]], floating: [], center: null, places: {} },
  hunt: { left: [[win('character'), win('skills')]], right: [[win('loot'), win('battle'), win('analyser')]], floating: [], center: null, places: {} },
};

export const defaultLayout = (scene) => structuredClone(DEFAULT_LAYOUT[scene]);
export const defaultLayouts = () => structuredClone(DEFAULT_LAYOUT);

const clampNum = (v, lo, hi, d) => (Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v))) : d);

// A floating window's box, valid numbers (the screen limits are applied by
// clampToScreen when it is drawn and when it is moved).
function floatEntry(id, w) {
  return {
    id,
    x: clampNum(w?.x, -10000, 10000, 40),
    y: clampNum(w?.y, -10000, 10000, 60),
    w: clampNum(w?.w, FLOAT_MIN_W, FLOAT_MAX_W, FLOAT_DEFAULT.w),
    h: clampNum(w?.h, MIN_HEIGHT, MAX_HEIGHT, FLOAT_DEFAULT.h),
    min: Boolean(w?.min),
  };
}

// Any value -> a valid layout for one scene: known windows only, each window
// once, 0 to 2 bars per side, heights clamped; the big windows (mode 'center')
// never in a bar (M22.6: a layout saved before leaves them out). Null/invalid
// -> the default.
export function normalizeScene(layout, scene) {
  if (!layout || typeof layout !== 'object') return defaultLayout(scene);
  const seen = new Set();
  const ok = (id) => WINDOWS[id] && !seen.has(id) && (!WINDOWS[id].scenes || WINDOWS[id].scenes.includes(scene));
  const out = {};
  for (const side of ['left', 'right']) {
    const cols = Array.isArray(layout[side]) ? layout[side].slice(0, MAX_BARS) : [];
    out[side] = cols.map((col) => (Array.isArray(col) ? col : []).flatMap((w) => {
      const id = typeof w === 'string' ? w : w?.id;
      if (!ok(id) || isCenter(id)) return [];
      seen.add(id);
      const h = Number.isFinite(w?.h) ? Math.round(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, w.h))) : null;
      return [win(id, h, Boolean(w?.min))];
    }));
  }
  out.floating = (Array.isArray(layout.floating) ? layout.floating : []).flatMap((w) => {
    if (!ok(w?.id)) return [];
    seen.add(w.id);
    return [floatEntry(w.id, w)];
  });
  out.center = typeof layout.center === 'string' && ok(layout.center) && isCenter(layout.center) ? layout.center : null;
  if (out.center) seen.add(out.center);
  out.places = {};
  for (const [id, p] of Object.entries(layout.places && typeof layout.places === 'object' ? layout.places : {})) {
    if (!ok(id) || !p || typeof p !== 'object') continue;
    if ('x' in p) { const { x, y, w, h } = floatEntry(id, p); out.places[id] = { x, y, w, h }; } else if ((p.side === 'left' || p.side === 'right') && !isCenter(id)) {
      out.places[id] = { side: p.side, col: clampNum(p.col, 0, MAX_BARS - 1, 0), h: Number.isFinite(p.h) ? clampNum(p.h, MIN_HEIGHT, MAX_HEIGHT, null) : null };
    }
  }
  return out;
}

// A floating box kept inside a screen of sw x sh px: at least its title (and
// most of its width) stays reachable, and it is never wider/taller than the screen.
export function clampToScreen(box, sw, sh, title = 24) {
  const w = Math.max(FLOAT_MIN_W, Math.min(box.w, sw));
  const h = Math.max(MIN_HEIGHT, Math.min(box.h, Math.max(MIN_HEIGHT, sh - title)));
  const x = Math.round(Math.min(Math.max(0, box.x), Math.max(0, sw - w)));
  const y = Math.round(Math.min(Math.max(0, box.y), Math.max(0, sh - title)));
  return { ...box, x, y, w: Math.round(w), h: Math.round(h) };
}

export function normalizeLayout(layouts) {
  const out = {};
  for (const scene of SCENES) out[scene] = normalizeScene(layouts?.[scene], scene);
  return out;
}

// Where a window is: { side, col, index } in a bar, { side: 'floating', index }
// floating, { side: 'center' } as the panel in the middle, or null (closed).
export function findWindow(layout, id) {
  for (const side of ['left', 'right']) {
    for (let col = 0; col < layout[side].length; col++) {
      const index = layout[side][col].findIndex((w) => w.id === id);
      if (index >= 0) return { side, col, index };
    }
  }
  const f = (layout.floating ?? []).findIndex((w) => w.id === id);
  if (f >= 0) return { side: 'floating', index: f };
  if (layout.center === id) return { side: 'center' };
  return null;
}

// The entry of a window in the layout ({ id, h, min } or the floating box).
export function windowEntry(layout, id) {
  const at = findWindow(layout, id);
  if (!at || at.side === 'center') return at ? { id, h: null, min: false } : null;
  return at.side === 'floating' ? layout.floating[at.index] : layout[at.side][at.col][at.index];
}

// Takes a window out of wherever it is (in a copy).
function detach(l, id) {
  const at = findWindow(l, id);
  if (!at) return null;
  if (at.side === 'center') { l.center = null; return { id, h: null, min: false }; }
  if (at.side === 'floating') return l.floating.splice(at.index, 1)[0];
  return l[at.side][at.col].splice(at.index, 1)[0];
}
const withShape = (layout) => { const l = structuredClone(layout); l.floating ??= []; l.center ??= null; l.places ??= {}; return l; };

export const isOpen = (layout, id) => Boolean(findWindow(layout, id));

// The helpers below return a new layout and never change the one given.

// Closing remembers where the window was (C4); the middle panel is not kept,
// a big window opens there anyway.
export function closeWindow(layout, id) {
  const l = withShape(layout);
  const at = findWindow(l, id);
  const old = detach(l, id);
  if (at?.side === 'floating') l.places[id] = { x: old.x, y: old.y, w: old.w, h: old.h };
  else if (at?.side === 'left' || at?.side === 'right') l.places[id] = { side: at.side, col: at.col, h: old.h };
  else if (at) delete l.places[id];
  return l;
}

// Opens a window where it was when closed (C4). The first time: a big window
// (mode 'center') opens as the panel in the middle, in place of the one there;
// another window floats at `box` (the interface gives the middle of the
// screen), or without a box goes to the end of the last right bar (one is added
// if the right side has none). An open window is left where it is.
export function openWindow(layout, id, box = null) {
  if (isOpen(layout, id)) return layout;
  const l = withShape(layout);
  const place = l.places[id];
  delete l.places[id];
  if (place && 'x' in place) { l.floating.push(floatEntry(id, place)); return l; }
  if (place?.side && !isCenter(id)) {
    if (!l[place.side].length) l[place.side].push([]);
    l[place.side][Math.min(place.col, l[place.side].length - 1)].push(win(id, place.h));
    return l;
  }
  if (isCenter(id)) { l.center = id; return l; }
  if (box) { l.floating.push(floatEntry(id, { ...FLOAT_DEFAULT, ...box })); return l; }
  if (!l.right.length) l.right.push([]);
  l.right[l.right.length - 1].push(win(id));
  return l;
}

// The box of a window opened in the middle of a screen of sw x sh px; each
// window already floating moves the next one 24 px, so they do not hide each other.
// `size` { w, h }: a window with its own size (H3), else FLOAT_DEFAULT.
export function middleBox(layout, sw, sh, size = null) {
  const k = 24 * (layout.floating?.length ?? 0);
  const { w, h } = size?.w > 0 && size?.h > 0 ? size : FLOAT_DEFAULT;
  return clampToScreen({ w, h, x: (sw - w) / 2 + k, y: (sh - h) / 2 + k }, sw, sh);
}

// Lets a window float at box { x, y, w, h } (from a bar or the middle).
export function floatWindow(layout, id, box = {}) {
  const l = withShape(layout);
  const old = detach(l, id);
  l.floating.push(floatEntry(id, { ...FLOAT_DEFAULT, min: old?.min ?? false, ...box }));
  return l;
}

// A floating big window goes back to the middle of the screen.
export function centerWindow(layout, id) {
  if (!isCenter(id)) return layout;
  const l = withShape(layout);
  detach(l, id);
  l.center = id;
  return l;
}

export const toggleWindow = (layout, id, box) => (isOpen(layout, id) ? closeWindow(layout, id) : openWindow(layout, id, box));

// Moves a window to bar `col` of `side`, before position `index` (end if
// omitted). A bar that does not exist yet is added (up to 2 per side).
// A floating window dropped on a bar docks there again; a big window (mode
// 'center') never goes into a bar.
export function moveWindow(layout, id, side, col, index = Infinity) {
  const from = findWindow(layout, id);
  if (!from || isCenter(id)) return layout;
  const l = withShape(layout);
  const old = detach(l, id);
  const w = win(id, from.side === 'floating' ? null : old.h, old.min);
  if (from.side === side && from.col === col && index > from.index) index -= 1;
  col = Math.min(col, MAX_BARS - 1);
  while (l[side].length <= col) l[side].push([]);
  const target = l[side][Math.min(col, l[side].length - 1)];
  target.splice(Math.max(0, Math.min(index, target.length)), 0, w);
  return l;
}

export function setWindow(layout, id, patch) {
  const at = findWindow(layout, id);
  if (!at || at.side === 'center') return layout;
  const l = withShape(layout);
  if (at.side === 'floating') { l.floating[at.index] = floatEntry(id, { ...l.floating[at.index], ...patch }); return l; }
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
  const l = withShape(layout);
  while (l[side].length < n) l[side].push([]);
  while (l[side].length > n) {
    const gone = l[side].pop();
    if (l[side].length) l[side][l[side].length - 1].push(...gone);
  }
  return l;
}
