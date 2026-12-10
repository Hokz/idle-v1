// The game screen. Only draws what the game sends and turns clicks into
// commands (M20.2): it never imports the engine and never changes the state.
// Everything arrives through the transport given to startGame (src/main.js):
// snapshots of the game (src/server/readmodel.js) and the result of each command.
import { FOODS } from '../data/food.js';
import { spellIconUrl } from './spell-icons.js';
import { HOTBAR_KEYS, TARGETS, MIN_CREATURES_MAX } from '../data/hotbar.js';
import { SPELLS } from '../data/spells.js';
import { GROUP_NAMES, ELEMENT_NAMES, SPELL_HEAL_BELOW, SPELL_MANA_RESERVE } from '../data/spells.js';
import { weaponOf } from '../data/weapons.js';
import { NAMES as FORGE_NAMES, DUST_TO_SLIVERS, SLIVERS_TO_CORE, DUST_LIMIT_MAX, DUST_LIMIT_STEP, CONVERGENCE_CLASS, TRANSFER_MIN_TIER } from '../data/forge.js';
import { SHOP_SELLS } from '../data/shop.js';
import { ITEMS, SLOTS, SLOT_NAMES } from '../data/items.js';
import { VOCATIONS, SKILL_NAMES } from '../data/vocations.js';
import { HUNTS } from '../data/hunts.js';
import { ACCOUNT_TYPES, CAPABILITY_NAMES } from '../data/capabilities.js';
import { SCALE_MODES, LANGUAGES } from '../data/prefs.js';
import { loadCatalog, drawRef } from './asset-renderer.js';
import { resolve } from '../assets/catalog.mjs';
import { createMapView } from './map-view.js';
import { VERSION } from '../version.js';
import { createViewport } from './viewport.js';
import { createLobbyView } from './lobby-view.js';
import { LOBBY_MAP } from '../data/lobby.js';
import { WINDOWS, WINDOW_IDS, SCENE_NAMES, MAX_BARS, MIN_HEIGHT, windowAllowed, normalizeLayout, defaultLayout, findWindow, isOpen, openWindow, toggleWindow, closeWindow, moveWindow, setWindow, setBars } from '../data/layout.js';

document.querySelector('.credits')?.prepend(`Versão ${VERSION} · `);

const app = document.getElementById('app');
let cat = null; // sprite catalog (loaded in startGame)
let transport = null;
let snap = null; // the last snapshot of the game (read only)
let state = null; // snap.state: the character as the game last sent it (read only)
let tab = 'hunts'; // the tab or window being drawn (drawTab)
let animFrame = 0;

// ---------------------------------------------------------------------------
// Commands (M20.2). cmd() sends one and resolves with its result once the game
// has answered (the snapshot that follows the command has arrived by then).

let cmdSeq = 0;
const waiting = new Map();
function cmd(type, args = {}) {
  const id = ++cmdSeq;
  return new Promise((done) => {
    waiting.set(id, done);
    transport.send({ id, type, accountId: snap?.account?.id ?? null, args });
  });
}
// Runs a command and redraws the open tab; a refusal is shown on the screen.
async function act(type, args) {
  const r = await cmd(type, args);
  if (!r.ok) notify(r.error);
  if (ui.who) { drawTab(true); draw(); }
  return r;
}
function notify(text) {
  ui.notice = { text, until: Date.now() + 4000 };
}
const can = (capability) => Boolean(snap?.caps?.includes(capability));
// Facts about an item for this character (problems, tier effect), from the snapshot.
const fact = (id, tier = 0) => snap?.items?.[`${id}|${tier ?? 0}`] ?? {};
// "Sword" or "Sword (tier 2)"
const itemName = (id, tier = 0) => (tier > 0 ? `${ITEMS[id].name} (tier ${tier})` : ITEMS[id].name);

// ---------------------------------------------------------------------------
// Small DOM helpers

function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}

// A canvas showing one assetKey at an integer scale (16x16 sprites).
function spriteCanvas(key, scale, facing) {
  const cv = el('canvas', { class: 'sprite', width: 16 * scale, height: 16 * scale });
  cv.dataset.key = key ?? '';
  if (facing) cv.dataset.facing = facing;
  cv.style.width = `${16 * scale}px`;
  cv.style.height = `${16 * scale}px`;
  paint(cv);
  return cv;
}

function paint(cv) {
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (!cv.dataset.key) return;
  const scale = cv.width / 16;
  drawRef(ctx, cat, { key: cv.dataset.key, facing: cv.dataset.facing || undefined }, { scale, frame: animFrame });
}

const fmt = (n) => Math.floor(n).toLocaleString('pt-BR');
const pct = (x) => `${Math.max(0, Math.min(100, x * 100)).toFixed(1)}%`;
function clock(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}h${String(m).padStart(2, '0')}m` : `${m}m${String(r).padStart(2, '0')}s`;
}

// ---------------------------------------------------------------------------
// Character creation (first time; there is no save in M1)

function showCreate() {
  app.className = '';
  document.documentElement.classList.remove('framed');
  if (credits) { credits.hidden = false; document.body.append(credits); }
  let chosen = 'knight';
  const name = el('input', { maxlength: 20, placeholder: 'Nome do personagem', autocomplete: 'off' });
  const cards = Object.values(VOCATIONS).map((v) => {
    const b = el('button', { class: 'voc', type: 'button', onclick: () => { chosen = v.id; mark(); } },
      spriteCanvas(v.assetKey, 4), el('b', {}, v.name),
      el('small', {}, `+${v.hpPerLevel} HP / +${v.manaPerLevel} mana por level`));
    b.dataset.voc = v.id;
    return b;
  });
  const mark = () => cards.forEach((c) => c.classList.toggle('on', c.dataset.voc === chosen));
  mark();
  const msg = el('p', { class: 'note' }, ui.createMsg ?? '');
  const start = async () => {
    const r = await cmd('newCharacter', { name: name.value, vocation: chosen });
    if (!r.ok) { msg.textContent = `Não deu: ${r.error}.`; return; }
    showGame();
  };
  const back = state ? el('button', { type: 'button', onclick: () => showGame() }, 'Voltar ao personagem atual') : null;
  ui.who = null;
  app.replaceChildren(el('section', { class: 'panel create' },
    el('h1', {}, 'Novo personagem'),
    msg,
    el('label', { class: 'name' }, 'Nome', name),
    el('div', { class: 'vocs' }, cards),
    el('button', { class: 'go', type: 'button', onclick: start }, 'Começar'), back));
  name.focus();
}

// ---------------------------------------------------------------------------
// Game screen

const ui = {};
// Phone: one tab open at a time, chosen in the tab grid (the phone layout of
// before M20.1). Desktop: windows in the side bars (M20.3), see below.
const TABS = ['hunts', 'equip', 'bag', 'forge', 'shop', 'skills', 'spells', 'loot', 'battle', 'log', 'game', 'gm', 'tuning'];
const TAB_NAMES = { hunts: 'Hunts', equip: 'Equip.', bag: 'Mochila', forge: 'Forja', shop: 'Loja', skills: 'Skills', spells: 'Magias', loot: 'Loot', battle: 'Battle List', log: 'Log', game: 'Opções', gm: 'Ferramentas de GM', tuning: 'Ferramentas de Dev' };
// A tab or window that edits game data needs its capability; without it, it is not shown (M20.2).
const tabAllowed = (t) => windowAllowed(t, sceneNow(), can, desktop.matches);
let mobileTab = 'hunts';
// the scene on screen: the lobby, or a hunt (death included)
const sceneNow = () => (state?.huntId ? 'hunt' : 'lobby');

function bar(kind, iconKey, label) {
  const fill = el('div', { class: 'fill' });
  const txt = el('div', { class: 'txt' });
  const icon = iconKey ? spriteCanvas(iconKey, 1) : el('div', { class: 'label' }, label);
  if (iconKey) icon.style.width = icon.style.height = '18px';
  return { root: el('div', { class: `bar ${kind}` }, icon, el('div', { class: 'track' }, fill, txt)), fill, txt };
}

function showGame() {
  app.className = 'playing';
  if (credits) credits.hidden = true; // in Opções > Sobre while playing (M20.3)
  const v = VOCATIONS[state.player.vocation];
  ui.hp = bar('hp', 'ui.icon_hp');
  ui.mana = bar('mana', 'ui.icon_mana');
  ui.xp = bar('xp', null, 'XP');
  ui.who = el('div', { class: 'who' });
  ui.fed = el('div', { class: 'fed' });
  const top = el('section', { class: 'panel top' },
    spriteCanvas(v.assetKey, 3), ui.who,
    el('div', { class: 'bars' }, ui.hp.root, ui.mana.root, ui.xp.root), ui.fed);

  ui.status = el('div', { class: 'status' });
  ui.noticeEl = el('div', { class: 'notice hidden' });
  ui.death = el('div', { class: 'death hidden' });
  ui.map = createMapView(cat);
  ui.lastTarget = null;
  ui.hotbar = el('div', { class: 'hotbar' });
  ui.hotbarMsg = el('div', { class: 'hotbar-msg' });
  ui.hotbarEdit = el('div', { class: 'hotbar-edit hidden' });
  ui.hotbarKey = '';
  // the map shows only during a hunt; the lobby is its own scene (M19, M20.5)
  ui.world = el('div', { class: 'world' }, ui.map.canvas);
  ui.lobbyView = createLobbyView(cat);
  ui.lobbyView.canvas.addEventListener('click', (e) => lobbyClick(e.clientX, e.clientY));
  ui.lobby = el('div', { class: 'lobby hidden' }, ui.lobbyView.canvas);
  if (new URLSearchParams(location.search).has('layoutcheck') || location.hostname === 'localhost') window.__lobbyCam = () => ui.lobbyView.camera; // for tools/ tests
  ui.lobbyAnim = { key: '', t0: 0, ms: 0 };
  ui.lobbyUsed = state.lobby?.used?.n ?? 0;
  // "Voltar ao lobby" exists once: top bar on desktop, status row on the phone
  ui.toLobby = el('button', { type: 'button', class: 'to-lobby hidden', onclick: () => act('leaveHunt') }, 'Voltar ao lobby');
  const arena = el('section', { class: 'panel arena' }, el('div', { class: 'status-row' }, ui.status, ui.toLobby), ui.noticeEl, ui.world, ui.lobby, ui.death,
    ui.hotbar, ui.hotbarMsg, ui.hotbarEdit);

  ui.session = el('div', { class: 'session' });
  const sess = el('section', { class: 'panel' }, ui.session);

  ui.tabBtns = TABS.map((t) => el('button', { type: 'button', onclick: () => { mobileTab = t; ui.sel = null; drawTab(true); } }, TAB_NAMES[t]));
  ui.tabBtns.forEach((b, i) => (b.dataset.tab = TABS[i]));
  ui.mobileBody = ui.tabBody = el('div');
  ui.tabsRow = el('div', { class: 'tabs' }, ui.tabBtns);
  ui.mobileHolder = { key: '' };
  const side = el('section', { class: 'panel side' }, ui.tabsRow, ui.mobileBody);

  ui.parts = { top, arena, sess, side, statusRow: arena.firstChild };
  ui.wins = {};
  ui.layouts = normalizeLayout(state.prefs?.layout);
  ui.layoutPending = 0;
  arrange();
  ui.lastFx = state.fxSeq;
  ui.shownTabs = null;
  drawTab(true);
  draw();
}

// ---------------------------------------------------------------------------
// M20.1: the frame. Desktop (>= 1024 px wide) is a full-screen grid: side bars
// of 176 px, the scene with a thin top bar and the scaled viewport, the hotkey
// row and the console row under it. Narrower screens keep the phone layout.
//
// M20.3: the side bars hold windows (title, minimize, close, height, internal
// scroll; drag by the title to reorder or move to another bar). Each scene has
// its own layout, kept in the save (state.prefs.layout, src/data/layout.js).
// Windows never float over the viewport.

const desktop = matchMedia('(min-width: 1024px)');
desktop.addEventListener('change', () => { if (ui.parts) { arrange(); drawTab(true); } });
const scaleMode = () => (state?.prefs?.scale === 'integer' ? 'integer' : 'fill'); // Opções > Tela (state.prefs, M20.2)
const credits = document.querySelector('.credits');

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

function arrange() {
  const { top, arena, sess, side, statusRow } = ui.parts;
  ui.viewport?.stop();
  ui.viewport = null;
  ui.barsKey = '';
  if (desktop.matches) {
    document.documentElement.classList.add('framed');
    ui.sceneName ??= el('span', { class: 'scene-name' });
    ui.fullBtn ??= el('button', { type: 'button', class: 'icon', title: 'Tela cheia', onclick: toggleFullscreen }, '⛶');
    ui.fullBtn.hidden = !document.fullscreenEnabled;
    ui.menuBtn ??= el('button', { type: 'button', class: 'menu-btn', 'aria-haspopup': 'true', onclick: (e) => { e.stopPropagation(); toggleMenu(); } }, 'Janelas ▾');
    ui.menuList ??= el('div', { class: 'menu-list hidden', role: 'menu' });
    ui.optionsBtn ??= el('button', { type: 'button', class: 'options-btn', onclick: () => changeLayout((l) => toggleWindow(l, 'game')) }, 'Opções');
    const topbar = el('div', { class: 'topbar' }, ui.sceneName, el('div', { class: 'menu' }, ui.menuBtn, ui.menuList), el('span', { class: 'grow' }), ui.toLobby, ui.fullBtn, ui.optionsBtn);
    const box = el('div', { class: 'viewport' }, ui.world, ui.lobby, ui.death);
    const area = el('div', { class: 'viewport-area' }, box);
    const scene = el('section', { class: 'scene' }, topbar, area);
    const shortcuts = el('section', { class: 'shortcuts' }, ui.hotbar, ui.hotbarMsg, ui.hotbarEdit);
    ui.consoleTabs ??= el('div', { class: 'console-tabs', role: 'tablist' });
    ui.consoleLines ??= el('ul', { class: 'log console-lines' });
    ui.consoleKey = '';
    const consoleRow = el('section', { class: 'console' }, el('div', { class: 'console-head' }, ui.consoleTabs, ui.status), ui.noticeEl, ui.consoleLines);
    // fixed content of two windows: Personagem (bars, food) and Hunt Analyser (session)
    windowEl('character').body.replaceChildren(top);
    windowEl('analyser').body.replaceChildren(ui.session);
    ui.sides = { left: el('aside', { class: 'sidebar', 'data-side': 'left' }), right: el('aside', { class: 'sidebar', 'data-side': 'right' }) };
    app.className = 'playing frame';
    app.replaceChildren(ui.sides.left, scene, shortcuts, consoleRow, ui.sides.right);
    renderBars();
    ui.viewport = createViewport(area, box, { mode: scaleMode, onScale: (sc) => { ui.map.resize(sc * (devicePixelRatio || 1)); ui.lobbyView.resize(sc * (devicePixelRatio || 1)); } });
  } else {
    document.documentElement.classList.remove('framed');
    ui.tabsRow.replaceChildren(...ui.tabBtns);
    side.replaceChildren(ui.tabsRow, ui.mobileBody);
    statusRow.replaceChildren(ui.status, ui.toLobby);
    arena.replaceChildren(statusRow, ui.noticeEl, ui.world, ui.lobby, ui.death, ui.hotbar, ui.hotbarMsg, ui.hotbarEdit);
    sess.replaceChildren(ui.session);
    top.remove();
    app.className = 'playing';
    app.replaceChildren(top, arena, sess, side);
    ui.mobileHolder.key = '';
    ui.map.resize();
    ui.lobbyView.resize();
  }
}

// --- the window menu (top bar) -------------------------------------------------

function toggleMenu(open = ui.menuList.classList.contains('hidden')) {
  ui.menuList.classList.toggle('hidden', !open);
  ui.menuBtn.classList.toggle('on', open);
  if (open) { drawMenu(); setTimeout(() => document.addEventListener('click', closeMenu, { once: true })); }
}
function closeMenu(e) {
  if (ui.menuList.contains(e?.target)) { setTimeout(() => document.addEventListener('click', closeMenu, { once: true })); return; }
  toggleMenu(false);
}
// every window this account may open in this scene; Opções has its own button
function drawMenu() {
  const lay = ui.layouts[sceneNow()];
  const dustFull = snap.forge.dustFull;
  ui.menuList.replaceChildren(...WINDOW_IDS.filter((id) => id !== 'game' && tabAllowed(id)).map((id) =>
    el('button', { type: 'button', role: 'menuitemcheckbox', 'aria-checked': String(isOpen(lay, id)), class: `${isOpen(lay, id) ? 'on' : ''}${id === 'forge' && dustFull ? ' alert' : ''}`,
      onclick: () => { changeLayout((l) => toggleWindow(l, id)); drawMenu(); } },
    el('span', { class: 'check' }, isOpen(lay, id) ? '✓' : ''), WINDOWS[id].name)),
  ...WINDOW_IDS.filter((id) => WINDOWS[id].reserved && (WINDOWS[id].scenes ?? [sceneNow()]).includes(sceneNow())).map((id) =>
    el('button', { type: 'button', disabled: true, title: 'Chega com o jogo online' }, el('span', { class: 'check' }, ''), `${WINDOWS[id].name} (online)`)));
}

// --- windows and bars -----------------------------------------------------------

// The layout of the scene with only the windows this account can see.
function visibleLayout(sc = sceneNow()) {
  const lay = ui.layouts[sc];
  const out = {};
  for (const s of ['left', 'right']) out[s] = lay[s].map((col) => col.filter((w) => tabAllowed(w.id)));
  return out;
}

// Changes the layout of the scene on screen, shows it at once and keeps it in
// the save (the game checks it: setPreference 'layout').
function changeLayout(fn) {
  const sc = sceneNow();
  const next = structuredClone(ui.layouts);
  next[sc] = fn(next[sc]);
  ui.layouts = next;
  renderBars();
  drawTab(true);
  ui.layoutPending++;
  cmd('setPreference', { key: 'layout', value: next }).then((r) => {
    ui.layoutPending--;
    if (!r.ok) notify(r.error);
  });
}

function windowEl(id) {
  if (ui.wins[id]) return ui.wins[id];
  const body = el('div', { class: 'win-body' });
  const name = el('span', { class: 'win-name' }, WINDOWS[id].name);
  const entry = () => { const at = findWindow(ui.layouts[sceneNow()], id); return at && ui.layouts[sceneNow()][at.side][at.col][at.index]; };
  const minBtn = el('button', { type: 'button', class: 'win-btn', title: 'Minimizar', onclick: () => changeLayout((l) => setWindow(l, id, { min: !entry()?.min })) }, '–');
  const closeBtn = el('button', { type: 'button', class: 'win-btn', title: 'Fechar', onclick: () => changeLayout((l) => closeWindow(l, id)) }, '×');
  const head = el('header', { class: 'win-head', draggable: 'true', title: 'Arraste para mover' }, name, minBtn, closeBtn);
  const grip = el('div', { class: 'win-grip', title: 'Arraste para mudar a altura' });
  const root = el('section', { class: `win${WINDOWS[id].fit ? ' fit' : ''}`, 'data-win': id }, head, body, grip);
  head.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
    ui.dragging = id;
    root.classList.add('dragging');
    app.classList.add('dragging-win');
  });
  head.addEventListener('dragend', () => {
    ui.dragging = null;
    root.classList.remove('dragging');
    app.classList.remove('dragging-win');
    clearDropMarks();
  });
  // height: drag the grip at the bottom edge
  grip.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    const y0 = e.clientY;
    const h0 = body.getBoundingClientRect().height;
    root.classList.add('sized');
    const move = (ev) => { body.style.height = `${Math.max(MIN_HEIGHT, h0 + ev.clientY - y0)}px`; };
    const up = (ev) => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', up);
      grip.removeEventListener('pointercancel', up);
      changeLayout((l) => setWindow(l, id, { h: Math.max(MIN_HEIGHT, h0 + ev.clientY - y0) }));
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);
  });
  // double click on the title: back to sharing the free height
  head.addEventListener('dblclick', () => changeLayout((l) => setWindow(l, id, { h: null })));
  ui.wins[id] = { id, root, body, name, key: '' };
  return ui.wins[id];
}

function clearDropMarks() {
  app.querySelectorAll('.drop-before, .drop-end').forEach((x) => x.classList.remove('drop-before', 'drop-end'));
}

// A bar (column) of windows; windows dropped on it go where the pointer is.
function barEl(side, col, wins) {
  const box = el('div', { class: 'sbar', 'data-col': col });
  box.append(...wins);
  const indexAt = (y) => {
    const list = [...box.querySelectorAll(':scope > .win:not(.dragging)')];
    const i = list.findIndex((w) => { const r = w.getBoundingClientRect(); return y < r.top + r.height / 2; });
    return { list, i };
  };
  box.addEventListener('dragover', (e) => {
    if (!ui.dragging) return;
    e.preventDefault();
    clearDropMarks();
    const { list, i } = indexAt(e.clientY);
    if (i >= 0) list[i].classList.add('drop-before'); else box.classList.add('drop-end');
  });
  box.addEventListener('dragleave', (e) => { if (!box.contains(e.relatedTarget)) clearDropMarks(); });
  box.addEventListener('drop', (e) => {
    e.preventDefault();
    const id = ui.dragging;
    if (!id) return;
    const { list, i } = indexAt(e.clientY);
    // index among all windows of the bar in the layout (hidden ones included)
    const lay = ui.layouts[sceneNow()];
    const ids = (lay[side][col] ?? []).map((w) => w.id);
    const before = i >= 0 ? list[i].dataset.win : null;
    const at = before ? ids.indexOf(before) : Infinity;
    clearDropMarks();
    changeLayout((l) => moveWindow(l, id, side, col, at));
  });
  return box;
}

// Draws the side bars of the scene when the layout or what can be seen changed.
function renderBars() {
  if (!ui.sides) return;
  const sc = sceneNow();
  const lay = visibleLayout(sc);
  const key = `${sc}|${JSON.stringify(lay)}`;
  if (key === ui.barsKey) return;
  ui.barsKey = key;
  for (const s of ['left', 'right']) {
    const cols = lay[s].map((col, ci) => barEl(s, ci, col.map((w) => {
      const x = windowEl(w.id);
      x.root.classList.toggle('min', w.min);
      x.root.classList.toggle('sized', w.h !== null);
      x.body.style.height = w.h !== null ? `${w.h}px` : '';
      x.key = ''; // draw its content again
      return x.root;
    })));
    // while a window is dragged, a side with room for another bar shows where to drop it
    if (cols.length < MAX_BARS) {
      const add = el('div', { class: 'new-bar', title: 'Solte aqui para criar uma barra' }, '+');
      add.addEventListener('dragover', (e) => { if (ui.dragging) { e.preventDefault(); add.classList.add('drop-end'); } });
      add.addEventListener('dragleave', () => add.classList.remove('drop-end'));
      add.addEventListener('drop', (e) => { e.preventDefault(); const id = ui.dragging; if (id) changeLayout((l) => moveWindow(l, id, s, l[s].length)); });
      if (s === 'left') cols.unshift(add); else cols.push(add);
    }
    if (s === 'left') cols.reverse(); // bar 0 is the one next to the scene
    ui.sides[s].replaceChildren(...cols);
    ui.sides[s].classList.toggle('empty', !lay[s].length);
  }
  if (!ui.menuList?.classList.contains('hidden')) drawMenu();
}

// Opções > Janelas (desktop): bars per side and Restaurar padrão, for the scene on screen.
function layoutOptions() {
  if (!desktop.matches) return null;
  const sc = sceneNow();
  const lay = ui.layouts[sc];
  const bars = (s, label) => el('div', { class: 'row' }, el('span', { class: 'grow' }, label),
    [0, 1, 2].map((n) => el('button', { type: 'button', class: lay[s].length === n ? 'on' : '', onclick: () => changeLayout((l) => setBars(l, s, n)) }, String(n))));
  return [
    el('h3', {}, `Janelas (${SCENE_NAMES[sc]})`),
    el('p', { class: 'note' }, 'Cada cena guarda a sua arrumação. Arraste uma janela pelo título para mudar a ordem ou a barra; puxe a borda de baixo para mudar a altura (duplo clique no título volta ao tamanho automático).'),
    bars('left', 'Barras à esquerda'),
    bars('right', 'Barras à direita'),
    el('button', { type: 'button', onclick: () => changeLayout(() => defaultLayout(sc)) }, 'Restaurar padrão'),
  ];
}

// A hunt to choose (Hunts window): level range, creatures, boss (M19).
function huntCard(h) {
  const range = !h.maxLevel ? `level ${h.minLevel}+` : h.maxLevel > h.minLevel ? `level ${h.minLevel} a ${h.maxLevel}` : `level ${h.minLevel}`;
  return el('button', {
    type: 'button', class: `hunt${h.current ? ' on' : ''}${h.unlocked ? '' : ' locked'}${h.recommended ? ' best' : ''}`, disabled: !h.unlocked && !can('gm.anyHunt'),
    title: !h.unlocked && can('gm.anyHunt') ? 'GM: entra sem o level mínimo' : null,
    onclick: () => act(h.unlocked ? 'enterHunt' : 'enterAnyHunt', { huntId: h.id }),
  }, el('div', {},
    el('b', {}, h.name, h.recommended ? el('span', { class: 'tag' }, 'recomendada') : null),
    el('small', {}, h.unlocked ? range : `bloqueada: precisa de level ${h.minLevel}`),
    el('small', {}, h.monsters.map((m) => m.name).join(', '), h.boss ? ` · chefe ${h.boss.name}` : '')),
  el('div', { class: 'icons' }, h.monsters.map((m) => spriteCanvas(m.assetKey, 2)), h.boss ? spriteCanvas(h.boss.assetKey, 2) : null));
}

// The walkable lobby (M20.5): the character walks on the map of the lobby; a
// click on a station or portal walks there and uses it (the game checks the
// distance and tells when it was used: state.lobby.used).
function drawLobby(vw) {
  const l = state.lobby;
  if (!l) return;
  // the step in progress counts down here between two updates of the game
  const key = `${l.x},${l.y},${l.move?.ms}`;
  const now = performance.now();
  if (key !== ui.lobbyAnim.key) ui.lobbyAnim = { key, t0: now, ms: l.move?.ms ?? 0 };
  const left = ui.lobbyAnim.ms - (now - ui.lobbyAnim.t0) * (snap.speed ?? 1);
  ui.lobbyView.draw(l, { name: state.player.name, assetKey: vw.vocation.assetKey }, vw.hunts, left, Math.floor(now / 160));
  if (l.used && l.used.n !== ui.lobbyUsed) {
    ui.lobbyUsed = l.used.n;
    const e = LOBBY_MAP.entities.find((x) => x.id === l.used.id);
    if (e?.kind === 'station') openStation(e.window);
    else if (e?.kind === 'portal' && l.used.locked) {
      const h = vw.hunts.find((x) => x.id === e.huntId);
      notify(`Portal de ${e.name}: precisa de level ${h?.minLevel ?? '?'}.`);
    }
  }
}

// Opens the window of a station (desktop) or its tab (phone).
function openStation(id) {
  if (!tabAllowed(id)) return;
  if (desktop.matches) {
    if (!isOpen(ui.layouts.lobby, id)) changeLayout((l) => openWindow(l, id));
    ui.wins[id]?.root.scrollIntoView({ block: 'nearest' });
    ui.wins[id]?.root.classList.add('flash');
    setTimeout(() => ui.wins[id]?.root.classList.remove('flash'), 700);
  } else {
    mobileTab = id;
    ui.sel = null;
    drawTab(true);
    ui.mobileBody.closest('.side')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function lobbyClick(x, y) {
  const c = ui.lobbyView.cellAt(x, y);
  if (!c || state?.huntId) return;
  const e = LOBBY_MAP.entities.find((q) => q.x === c.x && q.y === c.y);
  if (e) cmd('lobbyUse', { id: e.id });
  else cmd('lobbyMoveTo', c); // a wall or the outside is refused by the game: nothing happens
}

// "Alimentado 12:34 (máx 60:00) · Cheese: +5 vida +5 mana a cada 2 s" (M17)
function mmss(ms) {
  const t = Math.ceil(ms / 1000);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
function foodLine(f) {
  if (!f.fedMs) return `Com fome: coma algo para regenerar vida e mana a cada ${f.tickMs / 1000} s.`;
  const c = f.current;
  return `Alimentado ${mmss(f.fedMs)} (máx ${mmss(f.maxMs)}) · ${c.name}: +${c.hp} vida, +${c.mana} mana a cada ${f.tickMs / 1000} s`;
}

function setBar(b, value, max, text) {
  b.fill.style.width = pct(max ? value / max : 0);
  b.txt.textContent = text;
}

function draw() {
  const vw = snap.view;
  const p = state.player;
  ui.who.replaceChildren(p.name, ' ', el('span', {}, `Level ${p.level} ${vw.vocation.name}`));
  setBar(ui.hp, p.hp, vw.maxHp, `${fmt(Math.max(0, p.hp))} / ${fmt(vw.maxHp)}`);
  setBar(ui.mana, p.mana, vw.maxMana, `${fmt(p.mana)} / ${fmt(vw.maxMana)}`);
  setBar(ui.xp, vw.xpProgress, 1, `${pct(vw.xpProgress)} · faltam ${fmt(vw.xpNextLevel - p.xp)} XP`);

  ui.status.textContent = vw.status;
  if (desktop.matches) drawConsole();
  const inLobby = !state.huntId;
  ui.world.classList.toggle('hidden', inLobby);
  ui.lobby.classList.toggle('hidden', !inLobby);
  ui.toLobby.classList.toggle('hidden', inLobby);
  const notice = ui.notice && ui.notice.until > Date.now() ? ui.notice.text : '';
  if (ui.noticeEl.textContent !== notice) { ui.noticeEl.textContent = notice; ui.noticeEl.classList.toggle('hidden', !notice); }
  const shownTabs = TABS.filter(tabAllowed).join();
  if (shownTabs !== ui.shownTabs) {
    ui.shownTabs = shownTabs;
    ui.tabBtns.forEach((b) => { b.hidden = !tabAllowed(b.dataset.tab); });
    if (!tabAllowed(mobileTab)) { mobileTab = 'hunts'; drawTab(true); }
  }
  // the layout kept in the save wins once no change of ours is on the way
  if (!ui.layoutPending && state.prefs?.layout && JSON.stringify(state.prefs.layout) !== JSON.stringify(ui.layouts)) ui.layouts = normalizeLayout(state.prefs.layout);
  renderBars();
  if (ui.scaleShown !== scaleMode()) { ui.scaleShown = scaleMode(); ui.viewport?.fit(); }
  if (ui.sceneName) {
    const hunt = vw.hunts.find((h) => h.current);
    const name = inLobby ? 'Lobby' : `Hunt: ${hunt?.name ?? ''}`;
    if (ui.sceneName.textContent !== name) ui.sceneName.textContent = name;
  }
  if (inLobby) drawLobby(vw);
  const fedText = foodLine(vw.food);
  if (ui.fed.textContent !== fedText) { ui.fed.textContent = fedText; ui.fed.classList.toggle('hungry', !vw.food.fedMs); }
  drawHotbar();
  const dead = state.phase === 'dead' && state.lastDeath;
  ui.death.classList.toggle('hidden', !dead);
  if (dead) {
    const d = state.lastDeath;
    const key = `${d.t}|${vw.deadSeconds}`;
    if (ui.death.dataset.key !== key) {
      ui.death.dataset.key = key;
      ui.death.replaceChildren(spriteCanvas('ui.icon_death', 3), el('b', {}, `Morto por ${d.by}`),
        el('small', {}, `Perdeu ${fmt(d.xpLost)} XP e ${fmt(d.goldLost)} gold. Itens e equipamento ficam com você.`),
        el('small', {}, `Volta para a hunt em ${vw.deadSeconds} s.`));
    }
  }
  const m = vw.map;
  const target = m.creatures.find((c) => c.fighting);
  if (target) ui.lastTarget = target.sqm;
  const now = performance.now();
  for (const f of state.fx) {
    if (f.id <= ui.lastFx) continue;
    if (f.on === 'spell') { ui.map.flash(f.cells ?? [], f.element, now); continue; }
    if (f.on === 'shot') { // arrow, spear or wand bolt (M13); a miss says so where it lands
      ui.map.shot(f.from, f.to, f.element, f.miss, now);
      if (f.miss) ui.map.float('errou', '#9aa4b2', f.to, now, 900, 0);
      continue;
    }
    const at = f.x !== undefined ? { x: f.x, y: f.y } : f.on === 'loot' || f.on === 'monster' ? ui.lastTarget ?? m.player.sqm : m.player.sqm;
    if (f.on === 'loot') {
      if (f.amount) ui.map.float(`+${f.amount} gold`, '#ffd34d', at, now, 1600, 0);
      continue;
    }
    if (f.block && f.block !== 'none' && !f.amount) { // blocked by defense (puff) or armor (spark), M14
      ui.map.block(at, f.block, now);
      continue;
    }
    const heal = f.on === 'heal' || f.on === 'mana';
    const color = f.on === 'monster' || f.on === 'spellhit' ? '#ff4d4d' : f.on === 'player' ? '#ff8a3d' : f.on === 'mana' ? '#5aa8ff' : '#62e862';
    ui.map.float(heal ? `+${f.amount}` : f.amount ? `-${f.amount}${f.crit ? '!' : ''}` : '0', f.crit ? '#ffb020' : f.amount ? color : '#9aa4b2', at, now, f.crit ? 1300 : 1000, ((f.id * 37) % 16) - 8); // critical: orange with '!' (M14.3)
  }
  ui.lastFx = state.fxSeq;
  ui.map.draw(m, { name: p.name, hpFrac: Math.max(0, p.hp) / vw.maxHp, assetKey: vw.vocation.assetKey }, Math.floor(now / 160), now, { room: vw.room, banner: vw.banner });

  const s = vw.session;
  ui.session.replaceChildren(
    ...[[fmt(s.xpPerHour), 'XP/h'], [fmt(s.profitPerHour), 'lucro/h'], [fmt(s.kills), 'kills'], [fmt(s.deaths), 'mortes'], [clock(s.timeMs), 'tempo']]
      .map(([b, sm]) => el('div', {}, el('b', {}, b), el('small', {}, sm))));
  drawTab(false, vw);
}

// Redraws the open tab (phone) or every open window (desktop), each only when
// what it shows has changed.
function drawTab(force, vw = snap.view) {
  ui.tabBtns.forEach((b) => b.classList.toggle('on', b.dataset.tab === mobileTab));
  const dustFull = snap.forge.dustFull;
  ui.tabBtns.forEach((b) => b.classList.toggle('alert', b.dataset.tab === 'forge' && dustFull));
  ui.wins.forge?.root.classList.toggle('alert', dustFull);
  const targets = desktop.matches
    ? Object.values(visibleLayout()).flat(2).filter((w) => !w.min && !WINDOWS[w.id].fit && ui.wins[w.id]).map((w) => ({ id: w.id, body: ui.wins[w.id].body, holder: ui.wins[w.id] }))
    : [{ id: mobileTab, body: ui.mobileBody, holder: ui.mobileHolder }];
  for (const t of targets) {
    tab = t.id;
    ui.tabBody = t.body;
    ui.lastKey = t.holder.key;
    drawOne(force, vw);
    t.holder.key = ui.lastKey;
  }
}

function drawOne(force, vw) {
  let key;
  if (tab === 'hunts') key = `h${state.player.level}|${state.huntId}|${vw.boss && [vw.boss.fighting, vw.boss.kills]}|${vw.room && [vw.room.n, vw.room.cleared]}`;
  else if (tab === 'tuning') key = `t${JSON.stringify([snap.tuning?.values, snap.speed, state.account, snap.audit?.length])}|${ui.tuneMsg ?? ''}`;
  else if (tab === 'gm') key = `x${JSON.stringify([snap.worldRates, snap.audit?.length, state.huntId])}|${ui.gmMsg ?? ''}|${ui.inspect ? JSON.stringify(ui.inspect) : ''}`;
  else if (tab === 'game') key = `g${Math.floor(Date.now() / 5000)}|${ui.gameMsg ?? ''}|${JSON.stringify(state.prefs)}`;
  else if (tab === 'skills') key = `s${JSON.stringify(state.player.skills)}`;
  else if (tab === 'loot') key = `o${JSON.stringify([vw.session.gold, state.session.loot])}`;
  else if (tab === 'battle') key = `b${JSON.stringify(vw.map.creatures.map((c) => [c.uid, c.hp, c.fighting, c.attacking]))}`;
  else if (tab === 'spells') key = `m${JSON.stringify(snap.spells.map((x) => [x.min, x.max, x.problem, x.on, Math.ceil(x.waitMs / 1000)]))}`;
  else if (tab === 'forge') key = `f${JSON.stringify([state.equipment, state.equipmentTier, state.inventory, state.gold, state.forge, ui.forge])}`;
  else if (tab === 'equip' || tab === 'bag' || tab === 'shop') key = `${tab}${JSON.stringify([state.equipment, state.equipmentTier, state.inventory, state.gold, state.forge, state.settings, state.player.level, ui.sel])}`;
  else key = `l${state.log.length}|${state.log.at(-1)?.t}|${state.log.at(-1)?.text}`;
  if (!force && key === ui.lastKey) return;
  ui.lastKey = key;

  if (tab === 'tuning') {
    drawTuningTab();
  } else if (tab === 'gm') {
    drawGmTab();
  } else if (tab === 'game') {
    drawGameTab();
  } else if (tab === 'hunts') {
    const b = vw.boss;
    // M9: the boss comes after the last room of the hunt
    const r = vw.room;
    const bossCard = b ? el('div', { class: 'boss-card' }, spriteCanvas(b.assetKey, 3),
      el('div', {}, el('b', {}, `Chefe: ${b.name}`), el('small', {}, b.fighting ? 'lutando agora' : `aparece depois da sala ${r?.of ?? 10}`, ` · derrotado ${b.kills}x`)),
      r ? el('div', { class: 'room-pill' }, `Sala ${r.n}/${r.of}`) : null) : null;
    // during a hunt only the hunt in progress; the list is for the lobby (M20.3)
    show(bossCard, state.huntId ? null : el('div', { class: 'hunts' }, vw.hunts.map(huntCard)));
    return;
  } else if (tab === 'loot') {
    drawLoot(vw);
  } else if (tab === 'battle') {
    drawBattle(vw);
  } else if (tab === 'skills') {
    ui.tabBody.replaceChildren(el('div', { class: 'skills' }, vw.skills.map((sk) =>
      el('div', { class: 'skill' },
        el('b', {}, SKILL_NAMES[sk.id]), el('b', {}, String(sk.value)),
        el('div', { class: 'track' }, el('div', { class: 'fill', style: `width:${pct(sk.progress)}` })),
        el('small', {}, `${pct(sk.progress)} para o próximo (${fmt(sk.tries)} / ${fmt(sk.need)}${sk.id === 'magic' ? ' de mana gasta' : ''})`)))));
  } else if (tab === 'spells') {
    drawSpells();
  } else if (tab === 'forge') {
    show(forgePanel()); // its own tab again (user, 2026-12-09 22:22)
  } else if (tab === 'equip') {
    drawEquip(vw);
  } else if (tab === 'bag') {
    drawBag(vw);
  } else if (tab === 'shop') {
    drawShop(vw);
  } else {
    ui.tabBody.replaceChildren(el('ul', { class: 'log' }, [...state.log].reverse().map((l) =>
      el('li', { class: l.kind }, el('span', { class: 't' }, clock(l.t)), l.text))));
  }
}

// ---------------------------------------------------------------------------
// Spells (M12): what the character knows, what blocks each one, cooldowns.

function drawSpells() {
  const list = snap.spells;
  const rule = el('p', { class: 'note' }, `Uso automático pela barra de atalhos: o personagem percorre a barra do primeiro ao último atalho e usa o que estiver pronto. Cura abaixo de ${pct(SPELL_HEAL_BELOW)} de vida; ataque só com criatura na área e guardando ${pct(SPELL_MANA_RESERVE)} da mana para cura. Magia fora da barra não é usada sozinha. Limites em Ferramentas de Dev.`);
  ui.tabBody.replaceChildren(rule, el('div', { class: 'spells' }, list.map((x) => {
    const status = !x.on ? 'desligada em Ferramentas de Dev' : x.problem ? x.problem : x.waitMs > 0 ? `pronta em ${Math.ceil(x.waitMs / 1000)} s` : 'pronta';
    const groups = [GROUP_NAMES[x.group], x.secondary ? GROUP_NAMES[x.secondary] : null].filter(Boolean).join(' + ');
    const onBar = state.hotbar?.slots.findIndex((e) => e?.kind === 'spell' && e.id === x.id) ?? -1;
    return el('div', { class: `spell${x.problem || !x.on ? ' locked' : ''}` },
      el('img', { class: 'spell-icon', src: spellIconUrl(x.id), alt: '', width: 32, height: 32 }),
      el('b', {}, x.name, onBar >= 0 ? el('span', { class: 'onbar' }, ` ${HOTBAR_KEYS[onBar]}`) : null), el('small', { class: 'words' }, x.words),
      el('small', {}, `level ${x.level} · ${x.mana} mana · ${x.group === 'healing' ? 'cura' : 'dano'} ${fmt(x.min)}–${fmt(x.max)} (${ELEMENT_NAMES[x.element]}) · ${x.cooldownMs / 1000} s · ${groups}`),
      el('small', { class: 'status' }, status));
  })));
}

// ---------------------------------------------------------------------------
// Hotkey bar (M15): 12 slots under the map. Click or F1..F12 uses a slot; the
// character also goes through it on its own (order = priority). "editar" (or a
// right click on a slot) opens the editor: pick what goes on a slot, move it,
// turn its automatic use on or off; on a computer slots can be dragged.

function hotbarEntryIcon(x) {
  if (x.kind === 'item') return Object.assign(spriteCanvas(x.assetKey, 2), { className: 'sprite hk-icon' });
  return el('img', { class: 'hk-icon', src: spellIconUrl(x.id), alt: '', draggable: 'false' });
}

function slotTitle(x) {
  if (x.empty) return `${x.key}: vazio`;
  const what = x.kind === 'item' ? `${x.name} (${x.count} na mochila)` : `${x.name} (${x.words}) · ${x.mana} mana`;
  const auto = x.auto ? 'uso automático ligado' : 'só manual';
  return `${x.key}: ${what} · ${auto}${x.kind === 'spell' ? ` · ${condText(x)}` : ''}${x.problem ? ` · ${x.problem}` : ''}`;
}

// The conditions of a spell slot in words (M18).
function condText(x) {
  const c = x.cond ?? {};
  const out = [];
  if (x.group === 'healing') out.push(`cura abaixo de ${Math.round((c.hpBelow ?? SPELL_HEAL_BELOW) * 100)}% de vida`);
  else {
    out.push(`${c.minCreatures ?? 1}+ criatura${(c.minCreatures ?? 1) > 1 ? 's' : ''} na área`);
    if (x.aimed) out.push(`alvo: ${TARGETS[c.target ?? 'current']}`);
  }
  out.push(c.manaAbove != null ? `mana acima de ${Math.round(c.manaAbove * 100)}%` : x.group === 'healing' ? 'qualquer mana' : `guarda ${Math.round(SPELL_MANA_RESERVE * 100)}% de mana`);
  return out.join(' · ');
}

// Editor of the conditions of a spell slot (M18).
function strategyBox(x) {
  const c = x.cond ?? {};
  const set = (cond) => act('setHotkeyCond', { i: x.i, cond });
  const pctInput = (value, key, placeholder) => {
    const inp = el('input', { type: 'number', min: 0, max: 100, step: 1, class: 'num', placeholder, onchange: (e) => set({ [key]: e.target.value === '' ? null : Number(e.target.value) / 100 }) });
    if (value != null) inp.value = String(Math.round(value * 100));
    return inp;
  };
  const rows = [];
  if (x.group === 'attack') {
    const n = el('input', { type: 'number', min: 1, max: MIN_CREATURES_MAX, step: 1, class: 'num', onchange: (e) => set({ minCreatures: e.target.value }) });
    n.value = String(c.minCreatures ?? 1);
    rows.push(el('label', {}, 'Mínimo de criaturas na área', n));
    if (x.aimed) {
      const sel = el('select', { class: 'num wide', onchange: (e) => set({ target: e.target.value }) },
        Object.entries(TARGETS).map(([k, label]) => el('option', { value: k }, label)));
      sel.value = c.target ?? 'current';
      rows.push(el('label', {}, 'Alvo', sel));
    }
  } else {
    rows.push(el('label', {}, 'Curar com vida abaixo de (%)', pctInput(c.hpBelow, 'hpBelow', String(Math.round(SPELL_HEAL_BELOW * 100)))));
  }
  rows.push(el('label', {}, 'Usar só com mana acima de (%)', pctInput(c.manaAbove, 'manaAbove', x.group === 'attack' ? 'padrão' : '0')));
  return el('div', { class: 'strategy' }, el('h4', {}, 'Estratégia deste atalho'), el('div', { class: 'settings' }, rows),
    el('small', { class: 'note' }, `Agora: ${condText(x)}. Campo de mana vazio = regra padrão do jogo${x.group === 'attack' ? ` (depois de soltar, sobra ${Math.round(SPELL_MANA_RESERVE * 100)}% da mana para cura)` : ''}.`));
}


function drawHotbar() {
  const hv = snap.hotbar;
  const editing = ui.hotbarSel !== undefined && ui.hotbarSel !== null;
  const key = JSON.stringify([hv.slots.map((x) => [x.kind, x.id, x.auto, x.cond]), ui.hotbarSel, hv.custom]);
  if (key !== ui.hotbarKey) {
    ui.hotbarKey = key;
    ui.hotbarSlots = hv.slots.map((x) => {
      const b = el('button', { type: 'button', class: `hk${x.empty ? ' empty' : ''}${x.auto ? ' auto' : ''}${ui.hotbarSel === x.i ? ' sel' : ''}`, draggable: editing ? 'true' : 'false' });
      b.onclick = () => { if (editing) { ui.hotbarSel = x.i; drawHotbar(); } else act('useHotkey', { i: x.i }); };
      b.oncontextmenu = (e) => { e.preventDefault(); ui.hotbarSel = x.i; drawHotbar(); };
      b.ondragstart = (e) => e.dataTransfer.setData('text/plain', String(x.i));
      b.ondragover = (e) => e.preventDefault();
      b.ondrop = (e) => { e.preventDefault(); const from = Number(e.dataTransfer.getData('text/plain')); if (Number.isInteger(from) && from !== x.i) { ui.hotbarSel = x.i; act('moveHotkey', { from, to: x.i }); } };
      if (!x.empty) b.append(hotbarEntryIcon(x));
      if (x.cond?.minCreatures > 1) b.append(el('span', { class: 'min' }, `${x.cond.minCreatures}+`));
      const cd = el('span', { class: 'cd' });
      const secs = el('span', { class: 'secs' });
      const count = el('span', { class: 'count' });
      b.append(cd, secs, count, el('span', { class: 'key' }, x.key));
      return { b, cd, secs, count, last: '' };
    });
    const head = el('div', { class: 'hotbar-head' },
      el('small', {}, hv.custom ? 'Barra de atalhos (sua ordem = prioridade)' : 'Barra de atalhos (padrão automático)'),
      el('button', { type: 'button', class: `mini${editing ? ' on' : ''}`, onclick: () => { ui.hotbarSel = editing ? null : 0; drawHotbar(); } }, editing ? 'fechar' : 'editar'));
    ui.hotbar.replaceChildren(head, el('div', { class: 'hk-row' }, ui.hotbarSlots.map((s) => s.b)));
    drawHotbarEditor(hv);
  }
  // every frame: cooldown sweep, seconds left, counts, blocked slots
  hv.slots.forEach((x, i) => {
    const s = ui.hotbarSlots[i];
    const secs = x.leftMs > 0 ? Math.ceil(x.leftMs / 1000) : 0;
    const frac = x.totalMs > 0 ? x.leftMs / x.totalMs : 0;
    const k = `${secs}|${frac.toFixed(2)}|${x.count ?? ''}|${x.problem ?? ''}`;
    if (k === s.last) return;
    s.last = k;
    s.cd.style.background = frac > 0 ? `conic-gradient(#000a ${(frac * 360).toFixed(0)}deg, transparent 0)` : 'none';
    s.secs.textContent = secs > 0 ? String(secs) : '';
    s.count.textContent = x.kind === 'item' ? String(x.count) : '';
    s.b.classList.toggle('blocked', !x.empty && Boolean(x.problem));
    s.b.title = slotTitle(x);
  });
  const msg = hv.msg ?? '';
  if (ui.hotbarMsg.textContent !== msg) ui.hotbarMsg.textContent = msg;
}

function drawHotbarEditor(hv) {
  const i = ui.hotbarSel;
  ui.hotbarEdit.classList.toggle('hidden', i === null || i === undefined);
  if (i === null || i === undefined) return;
  const x = hv.slots[i];
  const pick = (entry) => act('setHotkey', { i, entry });
  const lvl = state.player.level;
  const spells = hv.choices.spells.map((id) => {
    const sp = SPELLS[id];
    const on = x.kind === 'spell' && x.id === id;
    return el('button', { type: 'button', class: `hk-pick${on ? ' on' : ''}${sp.level > lvl ? ' locked' : ''}`, title: `${sp.name} (${sp.words}) · level ${sp.level} · ${sp.mana} mana`, onclick: () => pick({ kind: 'spell', id, auto: x.auto ?? true }) },
      el('img', { src: spellIconUrl(id), alt: '', width: 24, height: 24 }), el('span', {}, sp.name));
  });
  const potions = hv.choices.potions.map((id) => {
    const it = ITEMS[id];
    const on = x.kind === 'item' && x.id === id;
    return el('button', { type: 'button', class: `hk-pick${on ? ' on' : ''}${fact(id).potionProblem ? ' locked' : ''}`, title: `${it.name} · level ${it.level}`, onclick: () => pick({ kind: 'item', id, auto: x.auto ?? true }) },
      spriteCanvas(it.assetKey, 1.5), el('span', {}, it.name));
  });
  const foods = hv.choices.foods.map((id) => {
    const it = ITEMS[id];
    const f = FOODS[id];
    const on = x.kind === 'item' && x.id === id;
    return el('button', { type: 'button', class: `hk-pick${on ? ' on' : ''}`, title: `${it.name} · +${f.hp} vida, +${f.mana} mana a cada 2 s por ${mmss(f.durationMs)}`, onclick: () => pick({ kind: 'item', id, auto: x.auto ?? true }) },
      spriteCanvas(it.assetKey, 1.5), el('span', {}, it.name));
  });
  ui.hotbarEdit.replaceChildren(
    el('div', { class: 'hk-edit-head' },
      el('b', {}, `${x.key}: ${x.empty ? 'vazio' : x.name}`),
      el('button', { type: 'button', class: 'mini', disabled: i === 0, title: 'Sobe a prioridade', onclick: () => { ui.hotbarSel = i - 1; act('moveHotkey', { from: i, to: i - 1 }); } }, '◀'),
      el('button', { type: 'button', class: 'mini', disabled: i === HOTBAR_KEYS.length - 1, title: 'Desce a prioridade', onclick: () => { ui.hotbarSel = i + 1; act('moveHotkey', { from: i, to: i + 1 }); } }, '▶'),
      x.empty ? null : checkbox('automático', x.auto, (on) => act('setHotkeyAuto', { i, on })),
      x.empty ? null : el('button', { type: 'button', class: 'mini', onclick: () => pick(null) }, 'limpar'),
      el('button', { type: 'button', class: 'mini', title: 'Volta para a barra que o jogo monta sozinho', onclick: () => act('resetHotbar') }, 'restaurar padrão')),
    x.kind === 'spell' ? strategyBox(x) : null,
    el('small', { class: 'note' }, 'Toque num atalho para escolher o que vai nele (magias, poções, comida). No computador dá para arrastar os atalhos. A ordem da barra é a prioridade do uso automático.'),
    el('h4', {}, 'Magias'), el('div', { class: 'hk-picks' }, spells),
    el('h4', {}, 'Poções'), el('div', { class: 'hk-picks' }, potions),
    el('h4', {}, 'Comida'), el('small', { class: 'note' }, 'No automático, come quando a comida anterior acaba.'), el('div', { class: 'hk-picks' }, foods));
}

// arrows and WASD walk in the lobby (M20.5), one request per step at most
const WALK_KEYS = { ArrowUp: 'north', ArrowRight: 'east', ArrowDown: 'south', ArrowLeft: 'west', w: 'north', d: 'east', s: 'south', a: 'west', W: 'north', D: 'east', S: 'south', A: 'west' };
let lastWalk = 0;
addEventListener('keydown', (e) => {
  if (!state || !ui.hotbar || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
  const dir = WALK_KEYS[e.key];
  if (dir && !state.huntId) {
    e.preventDefault();
    const now = performance.now();
    if (now - lastWalk >= 90) { lastWalk = now; cmd('lobbyWalk', { dir }); }
    return;
  }
  const i = HOTBAR_KEYS.indexOf(e.key);
  if (i < 0) return;
  e.preventDefault();
  act('useHotkey', { i });
});

// ---------------------------------------------------------------------------
// Equipment and bag

// A slot frame with an item drawn on top (or empty).
function slotCell(itemId, { count, tier = 0, label, selected, onclick } = {}) {
  const frame = spriteCanvas('ui.slot_frame', 3);
  const cell = el('button', { type: 'button', class: `slot${selected ? ' on' : ''}`, title: itemId ? itemName(itemId, tier) : label ?? '', onclick }, frame);
  if (itemId) cell.append(Object.assign(spriteCanvas(ITEMS[itemId].assetKey, 3), { className: 'sprite item' }));
  if (count > 1) cell.append(el('span', { class: 'count' }, String(count)));
  if (tier > 0) cell.append(el('span', { class: 'tier' }, `T${tier}`));
  return cell;
}

// Weapons (M13): what the basic attack does with it.
function weaponText(it) {
  if (it.slot !== 'weapon') return null;
  const w = weaponOf(it.id);
  if (w.type === 'wand') return `dano ${w.min}–${w.max} (${ELEMENT_NAMES[w.element]}) · alcance ${w.range} · +${w.mana} mana por tiro`;
  if (w.type === 'distance') return `distance · ataque ${w.attack}${w.ammo ? ` (com ${w.ammo === 'arrow' ? 'flecha' : 'bolt'})` : ''} · alcance ${w.range}${w.hitBonus ? ` · acerto +${w.hitBonus}%` : ''}`;
  return `melee · ataque ${w.attack}`;
}
const weaponPower = (id) => { if (!id || ITEMS[id]?.slot !== 'weapon') return 0; const w = weaponOf(id); return w.type === 'wand' ? (w.min + w.max) / 2 : w.attack; };

function statText(it) {
  const b = it.bonus ?? {};
  const f = FOODS[it.id];
  if (f) return `comida · +${f.hp} vida, +${f.mana} mana a cada 2 s por ${mmss(f.durationMs)}`;
  if (it.kind === 'potion') return `poção · ${it.restores === 'hp' ? 'vida' : 'mana'} +${Math.round(it.healPct * 100)}% · level ${it.level}`;
  return [
    weaponText(it),
    it.armor ? `armadura ${it.armor}` : null,
    it.defense ? `defesa ${it.defense}` : null,
    b.skill ? `+${b.skill} skill` : null,
    b.hpPct ? `+${b.hpPct}% HP` : null,
    b.manaPct ? `+${b.manaPct}% mana` : null,
    it.twoHanded ? 'duas mãos' : null,
  ].filter(Boolean).join(' · ');
}

// Basic attack now: type and damage range (Tibia formulas, M13).
function basicText() {
  const { w, min, max } = snap.basic;
  const kind = w.fist ? 'punho' : w.type === 'wand' ? 'wand/rod' : w.type;
  return `Ataque básico (${kind}${w.range > 1 ? `, alcance ${w.range}` : ''}) ${fmt(Math.round(min))}–${fmt(Math.round(max))}`;
}

// "+12 ataque, -2 armadura" against what is worn on the same slot.
function compareText(it) {
  const cur = state.equipment[it.slot] ? ITEMS[state.equipment[it.slot]] : {};
  const val = (x, k) => (k === 'attack' ? weaponPower(x.id) : k === 'def' ? (x.armor ?? 0) + (x.defense ?? 0) : k in (x.bonus ?? {}) ? x.bonus[k] : (x[k] ?? 0));
  const names = { attack: it.slot === 'weapon' && weaponOf(it.id).type === 'wand' ? ' dano médio' : ' ataque', def: ' armadura', skill: ' skill', hpPct: '% HP', manaPct: '% mana' };
  const parts = Object.entries(names).map(([k, n]) => [val(it, k) - val(cur, k), n]).filter(([d]) => d)
    .map(([d, n]) => `${d > 0 ? '+' : ''}${d}${n}`);
  const extra = it.twoHanded && state.equipment.shield ? ' (tira o escudo)' : '';
  return (parts.length ? parts.join(', ') : 'igual ao que você usa') + extra;
}

function details(id, buttons, { compare = true, tier = 0 } = {}) {
  const it = ITEMS[id];
  const problem = it.kind === 'equipment' ? fact(id, tier).equipProblem : null;
  return el('div', { class: 'details' },
    el('b', {}, itemName(id, tier)),
    el('small', {}, [statText(it), it.kind === 'equipment' ? (it.level ? `level ${it.level}` : 'qualquer level') : null, it.kind === 'equipment' ? `classe ${it.forgeClass} · tier ${tier}` : null, `vale ${fmt(it.value)} gold`].filter(Boolean).join(' · ')),
    tierEffectText(it, tier),
    problem ? el('small', { class: 'bad' }, `Não pode usar: ${problem}`) : null,
    compare && it.kind === 'equipment' && !problem ? el('small', { class: 'cmp' }, `Comparado ao atual: ${compareText(it)}`) : null,
    el('div', { class: 'row' }, buttons));
}

function show(...children) {
  ui.tabBody.replaceChildren(...children.filter(Boolean));
}

function drawEquip(vw) {
  const c = vw.combat;
  const auto = el('input', { type: 'checkbox', onchange: (e) => act('setSetting', { key: 'autoEquip', value: e.target.checked }) });
  auto.checked = state.settings.autoEquip;
  const sel = ui.sel?.from === 'slot' ? ui.sel.slot : null;
  const grid = el('div', { class: 'slots' }, SLOTS.map((slot) => el('div', { class: 'slot-wrap' },
    slotCell(state.equipment[slot], { tier: state.equipmentTier[slot], selected: sel === slot, onclick: () => { ui.sel = state.equipment[slot] ? { from: 'slot', slot } : null; drawTab(true); } }),
    el('small', {}, SLOT_NAMES[slot]))));
  const id = sel && state.equipment[sel];
  show(
    el('label', { class: 'auto' }, auto, ' Equipar automaticamente o que for melhor'),
    grid,
    el('p', { class: 'note' }, `${basicText()} · defesa ${c.defense} · armadura ${c.armorTotal} · mitigação ${c.mitigation}%` +
      (c.skill ? ` · +${c.skill} skill` : '') + (c.hpPct ? ` · +${c.hpPct}% HP` : '') + (c.manaPct ? ` · +${c.manaPct}% mana` : '')),
    tierEffectsLine(),
    id ? details(id, [el('button', { type: 'button', onclick: () => { ui.sel = null; act('unequip', { slot: sel }); } }, 'Tirar')], { compare: false, tier: state.equipmentTier[sel] }) : null);
}

// The tier effect of one item, in its description: "Tier 1: Onslaught 0,50% de chance".
const TIER_EFFECT_NAMES = { onslaught: 'Onslaught', ruse: 'Ruse', momentum: 'Momentum', transcendence: 'Transcendence' };
function tierEffectText(it, tier) {
  if (it.kind !== 'equipment') return null;
  const fx = fact(it.id, tier).tierEffect;
  if (!fx) return null;
  const pct = (x) => `${(x * 100).toFixed(2).replace('.', ',')}%`;
  if (fx.effect === 'amplification') return el('small', { class: 'tierfx' }, `Tier ${tier}: Amplification +${pct(fx.bonus)}`);
  const name = TIER_EFFECT_NAMES[fx.effect];
  const off = fx.effect === 'transcendence' && !snap.tierEffects.transcendenceOn ? ' · desligado em Ferramentas de Dev' : '';
  return el('small', { class: 'tierfx' }, `Tier ${tier}: ${name} ${pct(fx.chance)} de chance${off}`);
}

// "Onslaught 3,30% · Ruse 1,62% · ..." for the tiered items worn (M10.4)
function tierEffectsLine() {
  const t = snap.tierEffects;
  const pct = (x) => `${(x * 100).toFixed(2).replace('.', ',')}%`;
  const names = { onslaught: 'Onslaught', ruse: 'Ruse', momentum: 'Momentum', transcendence: t.transcendenceOn ? 'Transcendence' : 'Transcendence (desligado em Ferramentas de Dev)' };
  const parts = Object.entries(names).filter(([k]) => t[k].tier > 0).map(([k, n]) => `${n} ${pct(t[k].chance)}`);
  if (t.amplification.tier > 0) parts.push(`Amplification +${pct(t.amplification.bonus)}`);
  return parts.length ? el('p', { class: 'note' }, `Efeitos de tier: ${parts.join(' · ')}`) : null;
}

function drawBag(vw) {
  // a bag entry is picked by id and tier (M10: each tier is its own entry)
  const sel = ui.sel?.from === 'bag' ? ui.sel : null;
  const tierOf = (e) => e.tier ?? 0;
  const isSel = (e) => sel && sel.id === e.id && sel.tier === tierOf(e);
  const grid = el('div', { class: 'bag' }, state.inventory.map((e) =>
    slotCell(e.id, { count: e.count, tier: tierOf(e), selected: isSel(e), onclick: () => { ui.sel = { from: 'bag', id: e.id, tier: tierOf(e) }; drawTab(true); } })));
  const entry = state.inventory.find(isSel);
  const id = entry?.id ?? null;
  const tier = entry ? tierOf(entry) : 0;
  const it = id && ITEMS[id];
  const onBar = it && state.hotbar?.slots.some((e) => e?.kind === 'item' && e.id === id);
  const buttons = it ? [
    it.kind === 'equipment' ? el('button', { type: 'button', disabled: Boolean(fact(id, tier).equipProblem), onclick: () => { ui.sel = null; act('equip', { id, tier }); } }, 'Equipar') : null,
    fact(id, tier).usable ? el('button', { type: 'button', title: fact(id, tier).useProblem ?? '', onclick: () => act('useItem', { id }) }, it.kind === 'food' ? 'Comer' : 'Usar') : null,
    fact(id, tier).usable ? el('button', { type: 'button', onclick: () => act(onBar ? 'removeItemFromHotbar' : 'addItemToHotbar', { id }) }, onBar ? 'Tirar da barra' : 'Pôr na barra') : null,
    el('button', { type: 'button', onclick: () => { ui.sel = null; act('discard', { id, count: Infinity, tier }); } }, 'Jogar fora'),
  ] : [];
  const fv = snap.forge;
  show(
    el('div', { class: 'bag-head' }, spriteCanvas('item.gold_coin', 2), el('b', {}, `${fmt(state.gold)} gold`),
      el('span', {}, `Mochila ${vw.bag.used}/${vw.bag.size}`)),
    el('p', { class: `forge-line${fv.dustFull ? ' full' : ''}` },
      `${FORGE_NAMES.dust} ${fv.dust}/${fv.dustLimit} · ${FORGE_NAMES.sliver} ${fv.slivers} · ${FORGE_NAMES.core} ${fv.cores}`),
    state.inventory.length ? grid : el('p', { class: 'note' }, 'A mochila está vazia. O loot aparece aqui.'),
    it ? details(id, buttons, { tier }) : el('p', { class: 'note' }, 'Gold, platinum, gemas e recursos da forja não ocupam espaço.'));
}

// ---------------------------------------------------------------------------
// Potions bar and shop

function numberInput(value, { min, max, stepBy, onchange }) {
  const i = el('input', { type: 'number', min, max, step: stepBy, class: 'num', onchange: (e) => onchange(e.target.value) });
  i.value = value;
  return i;
}

// ---------------------------------------------------------------------------
// Exaltation Forge (M10.6). Rules live in src/engine/forge.js; this only shows
// the quote (cost and chance) before the player confirms, and the result after.

const FORGE_SUBS = { fusion: 'Fusão', transfer: 'Transferência', convert: 'Conversão' };

function forgeUi() {
  return (ui.forge ??= { sub: 'fusion', conv: false, a: null, b: null, successCore: false, protectCore: false, msg: null });
}

// Runs a forge command and keeps its result for the screen.
async function forgeAct(type, args = {}, { clear = true } = {}) {
  const f = forgeUi();
  const prev = state;
  const r = await cmd(type, args);
  const next = state;
  const line = next.log.at(-1);
  const last = next.forge.last;
  const fresh = last && last !== prev.forge.last && JSON.stringify(last) !== JSON.stringify(prev.forge.last);
  const changed = next.log.length !== prev.log.length || line?.text !== prev.log.at(-1)?.text;
  f.msg = !r.ok ? { text: r.error, kind: 'bad' } : changed && line ? { text: line.text, kind: line.kind === 'forge' ? (fresh && last.success === false ? (last.protected ? 'warn' : 'bad') : 'good') : 'bad' } : null;
  if (clear && line?.kind === 'forge') { f.a = null; f.b = null; }
  drawTab(true);
  draw();
}

// Cost and chance of a forge action, asked to the game (over a slow connection
// the answer takes a moment). null until it arrives.
function forgeQuote(name, args) {
  const key = `${name}|${JSON.stringify(args)}|${JSON.stringify([state.gold, state.inventory, state.forge, state.player.level])}`;
  ui.quotes ??= new Map();
  if (ui.quotes.has(key)) return ui.quotes.get(key);
  ui.quotes.set(key, null);
  if (ui.quotes.size > 200) ui.quotes.delete(ui.quotes.keys().next().value);
  cmd('query', { name, args }).then((r) => { ui.quotes.set(key, r.ok ? r.value : { problem: r.error }); drawTab(true); });
  return null;
}
const waitQuote = () => el('p', { class: 'note' }, 'Calculando custo e chance…');


const ref = (e) => ({ id: e.id, tier: e.tier ?? 0 });
const same = (x, e) => x && e && x.id === e.id && x.tier === (e.tier ?? 0);

// Bag equipment entries that pass `keep`.
const pickList = (keep) => state.inventory.filter((e) => ITEMS[e.id]?.kind === 'equipment' && keep(e));
// The picked item, or null once it is no longer in the bag (used up by the forge).
const stillThere = (keep, x) => (x && pickList(keep).some((e) => same(x, e)) ? x : null);

// Bag equipment entries that pass `keep`, as clickable cells.
function pickGrid(keep, picked, onpick) {
  const list = pickList(keep);
  if (!list.length) return el('p', { class: 'note' }, 'Nenhum item da mochila serve aqui.');
  return el('div', { class: 'bag' }, list.map((e) =>
    slotCell(e.id, { count: e.count, tier: e.tier ?? 0, selected: same(picked, e), onclick: () => { onpick(ref(e)); drawTab(true); } })));
}

function checkbox(label, checked, onchange, disabled = false) {
  const box = el('input', { type: 'checkbox', disabled, onchange: (e) => { onchange(e.target.checked); drawTab(true); } });
  box.checked = checked;
  return el('label', { class: 'check' }, box, ` ${label}`);
}

// Cost, chance and the problem (if any) before confirming.
function quoteBox(q, lines, button, onconfirm) {
  return el('div', { class: 'details forge-quote' },
    ...lines.filter(Boolean).map((l) => el('small', {}, l)),
    q.problem ? el('small', { class: 'bad' }, `Não dá: ${q.problem}`) : null,
    el('div', { class: 'row' }, el('button', { type: 'button', class: 'primary', disabled: Boolean(q.problem), onclick: onconfirm }, button)));
}

const costLine = (q) => `Custo: ${fmt(q.dust)} ${FORGE_NAMES.dust} · ${fmt(q.gold ?? 0)} gold${q.cores ? ` · ${q.cores} ${FORGE_NAMES.core}` : ''}`;
const pctTxt = (x) => `${Math.round(x * 1000) / 10}%`.replace('.', ',');

// The forge window: the Forja tab.
function forgePanel() {
  const f = forgeUi();
  const fv = snap.forge;
  const head = el('div', { class: 'forge-head' },
    el('b', {}, FORGE_NAMES.forge),
    el('p', { class: `forge-line${fv.dustFull ? ' full' : ''}` },
      `${FORGE_NAMES.dust} ${fmt(fv.dust)}/${fmt(fv.dustLimit)} · ${FORGE_NAMES.sliver} ${fmt(fv.slivers)} · ${FORGE_NAMES.core} ${fmt(fv.cores)} · ${fmt(state.gold)} gold`),
    fv.dustFull ? el('small', { class: 'cmp' }, `${FORGE_NAMES.dust} no limite: o que cair agora se perde. Use ou aumente o limite na Conversão.`) : null);
  const subs = el('div', { class: 'subtabs' }, Object.entries(FORGE_SUBS).map(([k, n]) =>
    el('button', { type: 'button', class: f.sub === k ? 'on' : '', onclick: () => { f.sub = k; f.a = f.b = null; f.msg = null; drawTab(true); } }, n)));
  const result = f.msg ? el('p', { class: `forge-result ${f.msg.kind}` }, f.msg.text) : null;
  let body;
  if (f.sub === 'convert') body = forgeConvert(fv);
  else if (f.sub === 'transfer') body = f.conv ? forgeConvTransfer(f) : forgeTransfer(f);
  else body = f.conv ? forgeConvFusion(f) : forgeFusion(f);
  const conv = f.sub !== 'convert'
    ? checkbox(`Convergence (só classe ${CONVERGENCE_CLASS})`, f.conv, (v) => { f.conv = v; f.a = f.b = null; f.msg = null; }) : null;
  return el('section', { class: 'forge-panel' }, head, subs, conv, result, ...[body].flat());
}

function forgeFusion(f) {
  const out = [el('h3', {}, 'Escolha o item: 2 iguais, do mesmo tier')];
  f.a = stillThere((e) => e.count >= 2, f.a);
  out.push(pickGrid((e) => e.count >= 2, f.a, (r) => { f.a = r; f.msg = null; }));
  if (!f.a) return out;
  const opts = { successCore: f.successCore, protectCore: f.protectCore };
  const q = forgeQuote('fusionQuote', { id: f.a.id, tier: f.a.tier, opts });
  out.push(checkbox(`1 ${FORGE_NAMES.core} para subir a chance`, f.successCore, (v) => { f.successCore = v; }));
  out.push(checkbox(`1 ${FORGE_NAMES.core} de proteção (se falhar)`, f.protectCore, (v) => { f.protectCore = v; }));
  if (!q) { out.push(waitQuote()); return out; }
  out.push(quoteBox(q, [
    `${itemName(f.a.id, f.a.tier)} → ${itemName(f.a.id, f.a.tier + 1)}`,
    costLine(q),
    `Chance de sucesso: ${pctTxt(q.success)}` + (q.protection ? ` · proteção na falha: ${pctTxt(q.protection)}` : ''),
    `Na falha, um item ${f.a.tier > 0 ? `cai para o tier ${f.a.tier - 1}` : 'é destruído'}.`,
  ], 'Fundir', () => forgeAct('fuse', { id: f.a.id, tier: f.a.tier, opts }, { clear: false })));
  return out;
}

function forgeTransfer(f) {
  const out = [el('h3', {}, `Origem: tier ${TRANSFER_MIN_TIER} ou mais (será destruída)`)];
  f.a = stillThere((e) => (e.tier ?? 0) >= TRANSFER_MIN_TIER, f.a);
  out.push(pickGrid((e) => (e.tier ?? 0) >= TRANSFER_MIN_TIER, f.a, (r) => { f.a = r; f.b = null; f.msg = null; }));
  if (!f.a) return out;
  const cls = ITEMS[f.a.id].forgeClass;
  out.push(el('h3', {}, `Destino: tier 0, classe ${cls}`));
  f.b = stillThere((e) => (e.tier ?? 0) === 0 && ITEMS[e.id].forgeClass === cls, f.b);
  out.push(pickGrid((e) => (e.tier ?? 0) === 0 && ITEMS[e.id].forgeClass === cls, f.b, (r) => { f.b = r; f.msg = null; }));
  if (!f.b) return out;
  const q = forgeQuote('transferQuote', { id: f.a.id, tier: f.a.tier, toId: f.b.id });
  if (!q) { out.push(waitQuote()); return out; }
  out.push(quoteBox(q, [
    `${itemName(f.a.id, f.a.tier)} → ${itemName(f.b.id, q.toTier)}`,
    costLine(q), 'Nunca falha. A origem é destruída.',
  ], 'Transferir', () => forgeAct('transfer', { id: f.a.id, tier: f.a.tier, toId: f.b.id })));
  return out;
}

const isConv = (e) => ITEMS[e.id].forgeClass === CONVERGENCE_CLASS;

function forgeConvFusion(f) {
  const out = [el('h3', {}, 'Item que sobe de tier')];
  f.a = stillThere(isConv, f.a);
  out.push(pickGrid(isConv, f.a, (r) => { f.a = r; f.b = null; f.msg = null; }));
  if (!f.a) return out;
  out.push(el('h3', {}, 'Item consumido: outro item, mesmo slot e mesmo tier'));
  f.b = stillThere((e) => isConv(e) && e.id !== f.a.id && ITEMS[e.id].slot === ITEMS[f.a.id].slot && (e.tier ?? 0) === f.a.tier, f.b);
  out.push(pickGrid((e) => isConv(e) && e.id !== f.a.id && ITEMS[e.id].slot === ITEMS[f.a.id].slot && (e.tier ?? 0) === f.a.tier, f.b, (r) => { f.b = r; f.msg = null; }));
  if (!f.b) return out;
  const q = forgeQuote('convergenceFusionQuote', { id: f.a.id, otherId: f.b.id, tier: f.a.tier });
  if (!q) { out.push(waitQuote()); return out; }
  out.push(quoteBox(q, [
    `${itemName(f.a.id, f.a.tier)} → ${itemName(f.a.id, f.a.tier + 1)}; ${itemName(f.b.id, f.b.tier)} é consumido`,
    costLine(q), 'Convergence nunca falha e não tem bônus.',
  ], 'Fundir (Convergence)', () => forgeAct('convergenceFuse', { id: f.a.id, otherId: f.b.id, tier: f.a.tier })));
  return out;
}

function forgeConvTransfer(f) {
  const out = [el('h3', {}, 'Origem: com tier (será destruída)')];
  f.a = stillThere((e) => isConv(e) && (e.tier ?? 0) >= 1, f.a);
  out.push(pickGrid((e) => isConv(e) && (e.tier ?? 0) >= 1, f.a, (r) => { f.a = r; f.b = null; f.msg = null; }));
  if (!f.a) return out;
  out.push(el('h3', {}, 'Destino: tier 0, qualquer slot'));
  f.b = stillThere((e) => isConv(e) && (e.tier ?? 0) === 0, f.b);
  out.push(pickGrid((e) => isConv(e) && (e.tier ?? 0) === 0, f.b, (r) => { f.b = r; f.msg = null; }));
  if (!f.b) return out;
  const q = forgeQuote('convergenceTransferQuote', { id: f.a.id, tier: f.a.tier, toId: f.b.id });
  if (!q) { out.push(waitQuote()); return out; }
  out.push(quoteBox(q, [
    `${itemName(f.a.id, f.a.tier)} → ${itemName(f.b.id, q.toTier)}`,
    costLine(q), 'Sem perda de tier. Nunca falha. A origem é destruída.',
  ], 'Transferir (Convergence)', () => forgeAct('convergenceTransfer', { id: f.a.id, tier: f.a.tier, toId: f.b.id })));
  return out;
}

function forgeConvert(fv) {
  const atMax = fv.dustLimit >= DUST_LIMIT_MAX;
  const row = (title, sub, label, can, run) => el('div', { class: 'details' },
    el('b', {}, title), el('small', {}, sub),
    el('div', { class: 'row' }, el('button', { type: 'button', class: 'primary', disabled: !can, onclick: run }, label)));
  return [
    row(`${DUST_TO_SLIVERS.dust} ${FORGE_NAMES.dust} → ${DUST_TO_SLIVERS.slivers} ${FORGE_NAMES.sliver}`, `Você tem ${fmt(fv.dust)} ${FORGE_NAMES.dust}.`,
      'Converter', fv.dust >= DUST_TO_SLIVERS.dust, () => forgeAct('convertDustToSlivers')),
    row(`${SLIVERS_TO_CORE.slivers} ${FORGE_NAMES.sliver} → ${SLIVERS_TO_CORE.cores} ${FORGE_NAMES.core}`, `Você tem ${fmt(fv.slivers)} ${FORGE_NAMES.sliver}.`,
      'Converter', fv.slivers >= SLIVERS_TO_CORE.slivers, () => forgeAct('convertSliversToCore')),
    row(`Aumentar o limite de ${FORGE_NAMES.dust}`, atMax ? `Limite máximo (${fmt(DUST_LIMIT_MAX)}).` : `${fmt(fv.dustLimit)} → ${fmt(Math.min(DUST_LIMIT_MAX, fv.dustLimit + DUST_LIMIT_STEP))} por ${fmt(fv.raiseCost)} ${FORGE_NAMES.dust}.`,
      'Aumentar', !atMax && fv.dust >= fv.raiseCost, () => forgeAct('raiseDustLimit')),
  ];
}

function drawShop() {
  const st = state.settings;
  // items for other vocations are hidden
  const buyRows = SHOP_SELLS.filter(({ id }) => !ITEMS[id].vocations || ITEMS[id].vocations.includes(state.player.vocation)).map(({ id, price }) => {
    const it = ITEMS[id];
    const problem = it.kind === 'potion' ? fact(id).potionProblem : fact(id).equipProblem;
    return el('div', { class: 'shop-row' }, spriteCanvas(it.assetKey, 2),
      el('div', {}, el('b', {}, it.name), el('small', {}, [it.kind === 'potion' ? `${it.restores === 'hp' ? 'vida' : 'mana'} +${Math.round(it.healPct * 100)}%` : statText(it), problem ? `(${problem})` : null].filter(Boolean).join(' '))),
      el('span', { class: 'price' }, `${fmt(price)}`),
      el('button', { type: 'button', disabled: state.gold < price, onclick: () => act('buy', { id, count: 1 }) }, '+1'),
      el('button', { type: 'button', disabled: state.gold < price * 10, onclick: () => act('buy', { id, count: 10 }) }, '+10'));
  });
  const sellable = state.inventory.filter((e) => ITEMS[e.id].value > 0);
  const lootIds = sellable.filter((e) => ITEMS[e.id].kind === 'loot');
  const sellRows = sellable.map((e) => {
    const it = ITEMS[e.id];
    return el('div', { class: 'shop-row' }, spriteCanvas(it.assetKey, 2),
      el('div', {}, el('b', {}, `${e.count}x ${itemName(e.id, e.tier ?? 0)}`), el('small', {}, `${fmt(it.value)} gold cada`)),
      el('span', { class: 'price' }, fmt(it.value * e.count)),
      el('button', { type: 'button', onclick: () => act('sell', { id: e.id, count: 1, tier: e.tier ?? 0 }) }, '1'),
      el('button', { type: 'button', onclick: () => act('sell', { id: e.id, count: Infinity, tier: e.tier ?? 0 }) }, 'Tudo'));
  });
  const toggle = (key, text) => {
    const c = el('input', { type: 'checkbox', onchange: (e) => act('setSetting', { key, value: e.target.checked }) });
    c.checked = st[key];
    return el('label', { class: 'auto' }, c, ` ${text}`);
  };
  show(
    el('div', { class: 'bag-head' }, spriteCanvas('item.gold_coin', 2), el('b', {}, `${fmt(state.gold)} gold`), el('span', {}, 'A loja funciona a qualquer momento')),
    el('h3', {}, 'Comprar'), el('div', { class: 'shop' }, buyRows),
    el('h3', {}, 'Vender'),
    sellRows.length ? el('div', { class: 'shop' }, sellRows) : el('p', { class: 'note' }, 'Nada para vender. Poções e o que você está usando não entram aqui.'),
    lootIds.length > 1 ? el('button', { type: 'button', onclick: async () => { for (const e of lootIds) await cmd('sell', { id: e.id, count: Infinity, tier: e.tier ?? 0 }); drawTab(true); } }, 'Vender todo o loot de criatura') : null,
    el('h3', {}, 'Ajustes'),
    el('div', { class: 'settings' },
      el('label', {}, 'Poção de vida abaixo de (% do HP) ', numberInput(Math.round(st.potionHp * 100), { min: 0, max: 95, stepBy: 5, onchange: (v) => act('setSetting', { key: 'potionHp', value: v / 100 }) })),
      el('label', {}, 'Poção de mana abaixo de (% da mana) ', numberInput(Math.round(st.potionMana * 100), { min: 0, max: 95, stepBy: 5, onchange: (v) => act('setSetting', { key: 'potionMana', value: v / 100 }) })),
      el('label', {}, 'Reabastecer até (0 desliga) ', numberInput(st.refill, { min: 0, max: 200, stepBy: 5, onchange: (v) => act('setSetting', { key: 'refill', value: v }) })),
      toggle('autoSell', 'Vender loot de criatura e gemas automaticamente')));
  // the mini boss chance is a world rate now: Ferramentas de GM (M20.2)
}

// ---------------------------------------------------------------------------
// Loop: draws the last snapshot the game sent (time moves on the game's side).

function frame() {
  if (snap?.state && ui.who) draw();
  requestAnimationFrame(frame);
}

setInterval(() => {
  animFrame++;
  for (const cv of document.querySelectorAll('canvas.sprite[data-key]')) if (cv.dataset.key) paint(cv);
}, 500);

function showSummary(sm) {
  const h = (ms) => clock(ms).replace(/s$/, 's');
  const rows = [
    ['Tempo fora', h(sm.elapsedMs) + (sm.capped ? ` (contam só ${h(snap.offlineMaxMs)})` : '')],
    ['Level', sm.levelTo > sm.levelFrom ? `${sm.levelFrom} → ${sm.levelTo}` : String(sm.levelTo)],
    ['XP', `${sm.xp >= 0 ? '+' : ''}${fmt(sm.xp)}`],
    ['Kills', fmt(sm.kills)], ['Chefes', fmt(sm.bosses)], ['Mortes', fmt(sm.deaths)],
    ['Gold', `${sm.gold >= 0 ? '+' : ''}${fmt(sm.gold)}`], ['Itens', fmt(sm.items)], ['Poções usadas', fmt(sm.potions)],
  ];
  const box = el('div', { class: 'modal' }, el('div', { class: 'panel' },
    el('div', { class: 'modal-head' }, spriteCanvas('ui.icon_offline', 2), el('b', {}, 'Enquanto você estava fora')),
    el('dl', { class: 'summary' }, rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
    el('button', { type: 'button', onclick: () => box.remove() }, 'Continuar')));
  document.body.append(box);
}

const copyText = (area, text) => { area.value = text; area.select(); navigator.clipboard?.writeText(text).catch(() => {}); };
const auditText = (a) => `${new Date(a.t).toLocaleString('pt-BR')} · ${ACCOUNT_TYPES[a.accountType] ?? a.accountType} · ${a.command}${a.ok ? '' : ` (recusado: ${a.error})`}` +
  (a.before !== null && a.before !== undefined ? ` · antes ${JSON.stringify(a.before)}` : '') + (a.after !== null && a.after !== undefined ? ` · depois ${JSON.stringify(a.after)}` : '');
function auditList(lines, n = 30) {
  if (!lines?.length) return el('p', { class: 'note' }, 'Nenhuma ação de GM, CM ou Dev ainda.');
  return el('ul', { class: 'log audit' }, [...lines].reverse().slice(0, n).map((a) => el('li', { class: a.ok ? '' : 'death' }, auditText(a))));
}

// Ferramentas de Dev (type 3, M20.2): every number of the game (the old Ajustes
// tab), speed, the account type, importing a save and the audit log.
function drawTuningTab() {
  const values = snap.tuning?.values ?? {};
  const setTuning = (next) => act('setTuning', { tuning: next });
  const area = el('textarea', { class: 'save-text', rows: 4, placeholder: 'Cole aqui ajustes exportados (JSON)' });
  const saveArea = el('textarea', { class: 'save-text', rows: 4, placeholder: 'Cole aqui um save exportado' });
  const shown = (f, v) => (f.unit === '%' ? +(v * 100).toFixed(4) : v);
  const stored = (f, v) => (f.unit === '%' ? Number(v) / 100 : Number(v));
  const unit = (f) => (f.unit === '%' ? '%' : f.unit === 'x' ? 'x' : f.unit);
  const groups = (snap.tuning?.groups ?? []).map((g) => el('details', { class: 'tune-group', open: Boolean(values[g.id]) || ui.tuneOpen === g.id },
    el('summary', {}, g.title, values[g.id] ? el('span', { class: 'tune-changed' }, ` · ${Object.keys(values[g.id]).length} alterado(s)`) : null),
    Object.entries(g.fields).map(([k, f]) => {
      const changed = g.values[k] !== g.defaults[k];
      const input = numberInput(shown(f, g.values[k]), { min: f.min !== undefined ? shown(f, f.min) : undefined, max: f.max !== undefined ? shown(f, f.max) : undefined, stepBy: shown(f, f.step ?? 1),
        onchange: (v) => { ui.tuneOpen = g.id; setTuning({ ...values, [g.id]: { ...(values[g.id] ?? {}), [k]: stored(f, v) } }); } });
      return el('label', { class: `tune-row${changed ? ' changed' : ''}` },
        el('span', {}, f.label, el('small', {}, ` padrão ${shown(f, g.defaults[k])}${unit(f) ? ' ' + unit(f) : ''}`)),
        el('span', {}, input, unit(f) ? ` ${unit(f)}` : ''));
    })));
  const acctType = el('select', { class: 'num wide', onchange: (e) => act('setState', { accountType: Number(e.target.value) }) },
    [0, 1, 2].map((t) => el('option', { value: t }, `${t} · ${ACCOUNT_TYPES[t]}`)));
  acctType.value = String(state.account?.type ?? 0);
  show(
    el('h3', {}, 'Ferramentas de Dev'),
    el('p', { class: 'note' }, `Sessão ${ACCOUNT_TYPES[snap.account.accountType]} (tipo ${snap.account.accountType}), ativada por ?dev=1. Isto não é segurança: no jogo online o tipo da conta vem do servidor.`),
    el('h3', {}, 'Velocidade (teste)'),
    can('dev.speed') ? el('div', { class: 'row' }, [1, 5, 20].map((x) => el('button', { type: 'button', class: snap.speed === x ? 'on' : '', onclick: () => act('setSpeed', { speed: x }) }, `${x}x`)),
      el('button', { type: 'button', title: 'Zera o painel de sessão', onclick: () => act('resetSession') }, 'zerar sessão')) : null,
    el('h3', {}, 'Conta salva neste navegador'),
    can('dev.state') ? el('label', { class: 'tune-row' }, el('span', {}, 'Tipo da conta sem ?dev=1'), acctType) : null,
    el('h3', {}, 'Números do jogo'),
    el('p', { class: 'note' }, 'O padrão segue o Tibia global; o que você mudar fica salvo neste navegador e vale na hora, sem mexer no código.'),
    ui.tuneMsg ? el('p', { class: 'note' }, ui.tuneMsg) : null,
    ...groups,
    el('div', { class: 'row' },
      el('button', { type: 'button', disabled: !Object.keys(values).length, onclick: () => { if (confirm('Voltar todos os números ao padrão?')) { setTuning({}); ui.tuneMsg = 'Tudo de volta ao padrão.'; } } }, 'Restaurar padrão'),
      el('button', { type: 'button', onclick: () => { copyText(area, JSON.stringify(values, null, 1)); ui.tuneMsg = 'Ajustes copiados.'; drawTab(true); } }, 'Exportar'),
      el('button', { type: 'button', onclick: async () => {
        let next;
        try { next = JSON.parse(area.value); } catch { ui.tuneMsg = 'Não é um JSON de ajustes válido.'; drawTab(true); return; }
        const r = await act('setTuning', { tuning: next });
        ui.tuneMsg = r.ok ? 'Ajustes importados.' : `Não deu: ${r.error}.`;
        drawTab(true);
      } }, 'Importar')),
    area,
    can('save.import') ? el('h3', {}, 'Importar save') : null,
    can('save.import') ? saveArea : null,
    can('save.import') ? el('button', { type: 'button', onclick: async () => {
      const r = await cmd('importSave', { text: saveArea.value });
      ui.tuneMsg = r.ok ? 'Save importado.' : `Não deu para importar: ${r.error}.`;
      if (r.ok) showGame(); else drawTab(true);
    } }, 'Importar save') : null,
    el('h3', {}, 'Auditoria'),
    auditList(snap.audit));
}

// Ferramentas de GM (types 1 and 2, M20.2): each part shows only with its capability.
function drawGmTab() {
  const parts = [el('h3', {}, 'Ferramentas de GM'),
    el('p', { class: 'note' }, `Conta ${ACCOUNT_TYPES[snap.account.accountType]}. Tudo o que é feito aqui fica no log de auditoria.`),
    ui.gmMsg ? el('p', { class: 'note' }, ui.gmMsg) : null];
  const done = (r, ok) => { ui.gmMsg = r.ok ? ok : `Não deu: ${r.error}.`; drawTab(true); };
  if (can('world.rates')) {
    parts.push(el('h3', {}, 'Mundo: taxas e eventos'));
    for (const w of snap.worldRates ?? []) {
      const f = w.field ?? {};
      const pctUnit = f.unit === '%';
      const input = numberInput(pctUnit ? Math.round(w.value * 100) : w.value, { min: pctUnit ? 0 : f.min, max: pctUnit ? 100 : f.max, stepBy: pctUnit ? 5 : f.step ?? 1,
        onchange: async (v) => done(await cmd('setWorldRate', { key: w.key, value: pctUnit ? Number(v) / 100 : Number(v) }), `${w.label} alterado.`) });
      parts.push(el('label', { class: 'tune-row' }, el('span', {}, w.label), el('span', {}, input, pctUnit ? ' %' : f.unit === 'x' ? ' x' : '')));
    }
  }
  if (can('staff.give')) {
    const ids = Object.keys(ITEMS).filter((id) => ITEMS[id].kind !== 'coin').sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
    const item = el('select', { class: 'num wide' }, ids.map((id) => el('option', { value: id }, ITEMS[id].name)));
    const tier = numberInput(0, { min: 0, max: 10, stepBy: 1, onchange: () => {} });
    const count = numberInput(1, { min: 1, max: 1000, stepBy: 1, onchange: () => {} });
    const kind = el('select', { class: 'num wide' }, [['gold', 'gold'], ['dust', FORGE_NAMES.dust], ['sliver', FORGE_NAMES.sliver], ['core', FORGE_NAMES.core]].map(([k, n]) => el('option', { value: k }, n)));
    const amount = numberInput(100, { min: 1, max: 1e9, stepBy: 1, onchange: () => {} });
    parts.push(el('h3', {}, 'Dar itens e recursos'),
      el('div', { class: 'settings' }, el('label', {}, 'Item ', item), el('label', {}, 'Tier ', tier), el('label', {}, 'Quantidade ', count),
        el('button', { type: 'button', onclick: async () => done(await cmd('giveItem', { id: item.value, tier: Number(tier.value), count: Number(count.value) }), 'Item entregue.') }, 'Criar item')),
      el('div', { class: 'settings' }, el('label', {}, 'Recurso ', kind), el('label', {}, 'Quantidade ', amount),
        el('button', { type: 'button', onclick: async () => done(await cmd('giveResource', { kind: kind.value, amount: Number(amount.value) }), 'Recurso entregue.') }, 'Dar')));
  }
  if (can('gm.broadcast')) {
    const text = el('input', { class: 'wide-text', maxlength: 200, placeholder: 'Mensagem para todos' });
    parts.push(el('h3', {}, 'Aviso global'), el('div', { class: 'row' }, text,
      el('button', { type: 'button', onclick: async () => done(await cmd('broadcast', { text: text.value }), 'Aviso enviado.') }, 'Enviar')));
  }
  if (can('gm.teleport')) {
    const x = numberInput(state.pos?.x ?? 0, { min: 0, max: 200, stepBy: 1, onchange: () => {} });
    const y = numberInput(state.pos?.y ?? 0, { min: 0, max: 10, stepBy: 1, onchange: () => {} });
    parts.push(el('h3', {}, 'Teleporte'),
      state.huntId ? el('div', { class: 'settings' }, el('label', {}, 'x ', x), el('label', {}, 'y ', y),
        el('button', { type: 'button', onclick: async () => done(await cmd('teleport', { x: Number(x.value), y: Number(y.value) }), 'Teleportado.') }, 'Teleportar'))
        : el('p', { class: 'note' }, 'Entre numa hunt para usar o teleporte (o lobby andável chega numa etapa seguinte). Como GM, hunts bloqueadas abrem na lista de hunts.'));
  }
  if (can('character.inspect')) {
    const area = el('textarea', { class: 'save-text', rows: 3, placeholder: 'Cole o save exportado do outro personagem' });
    parts.push(el('h3', {}, 'Ver outro personagem'), area,
      el('button', { type: 'button', onclick: async () => { const r = await cmd('inspectCharacter', { text: area.value }); ui.inspect = r.ok ? r.value : null; done(r, 'Personagem lido (só leitura).'); } }, 'Ver'),
      ui.inspect ? el('dl', { class: 'summary' }, Object.entries(ui.inspect).flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, typeof v === 'object' && v ? JSON.stringify(v) : String(v))])) : null);
  }
  if (can('audit.view')) parts.push(el('h3', {}, 'Auditoria'), auditList(snap.audit));
  show(...parts);
}

// Opções (every account, M20.2): personal preferences only. No game value here.
function drawGameTab() {
  const ago = snap.lastSave ? Math.round((Date.now() - snap.lastSave) / 1000) : null;
  const area = el('textarea', { class: 'save-text', rows: 4, placeholder: 'O save aparece aqui' });
  const prefs = state.prefs ?? {};
  const pref = (key, value) => act('setPreference', { key, value });
  const language = el('select', { class: 'num wide', onchange: (e) => pref('language', e.target.value) }, Object.entries(LANGUAGES).map(([k, n]) => el('option', { value: k }, n)));
  language.value = prefs.language ?? 'pt-BR';
  show(
    el('h3', {}, 'Opções'),
    el('p', { class: 'note' }, `Conta ${ACCOUNT_TYPES[snap.account.accountType]} · personagem ${state.player.name}.`),
    desktop.matches ? el('h3', {}, 'Tela') : null,
    desktop.matches ? el('div', { class: 'row' }, Object.entries(SCALE_MODES).map(([k, label]) =>
      el('button', { type: 'button', class: scaleMode() === k ? 'on' : '', title: k === 'integer' ? 'Pixels sempre inteiros; pode sobrar borda preta' : 'Usa todo o espaço disponível',
        onclick: () => pref('scale', k) }, label))) : null,
    ...(layoutOptions() ?? []),
    el('h3', {}, 'Som'),
    el('p', { class: 'note' }, 'O jogo ainda não tem som.'),
    el('h3', {}, 'Idioma'),
    language,
    el('h3', {}, 'Save'),
    el('p', { class: 'note' }, `O jogo salva sozinho neste navegador a cada 10 s e ao fechar. ${ago === null ? '' : `Último save há ${ago} s.`} Ao voltar, o tempo fora conta como offline (até ${clock(snap.offlineMaxMs)}).`),
    can('save.export') ? el('div', { class: 'row' },
      el('button', { type: 'button', onclick: async () => { const r = await cmd('exportSave'); if (r.ok) { copyText(area, r.value); ui.gameMsg = 'Save copiado. Guarde o texto em lugar seguro.'; } else ui.gameMsg = r.error; drawTab(true); } }, 'Exportar')) : null,
    area,
    ui.gameMsg ? el('p', { class: 'note' }, ui.gameMsg) : null,
    can('character.create') ? el('h3', {}, 'Recomeçar') : null,
    can('character.create') ? el('button', { type: 'button', class: 'danger', onclick: () => {
      if (!confirm('Criar outro personagem? O atual será substituído quando você confirmar a criação. Isto não tem volta.')) return;
      showCreate();
    } }, 'Novo personagem') : null,
    // credits and version (M20.3: no footer while playing)
    el('h3', {}, 'Sobre'),
    el('p', { class: 'note about' }, `Versão ${VERSION}. Arte provisória: `,
      el('a', { href: 'https://opengameart.org/content/dawnlike-16x16-universal-rogue-like-tileset-v181', target: '_blank', rel: 'noopener' }, 'DawnLike'),
      ' por DragonDePlatino, paleta de DawnBringer (CC-BY-SA 3.0). ',
      el('a', { href: 'gallery.html' }, 'Galeria de sprites (M0)'), '.'));
}

// ---------------------------------------------------------------------------
// The console under the scene (desktop, M20.4): the log of the game in tabs.

const CONSOLE_TABS = {
  geral: { name: 'Geral' },
  loot: { name: 'Loot', kinds: ['loot', 'shop'] },
  combate: { name: 'Combate', kinds: ['hit', 'hurt', 'heal', 'potion', 'death', 'boss', 'kill'] },
};
const CONSOLE_LINES = 80;
ui.consoleTab = 'geral';

function drawConsole() {
  const last = state.log.at(-1);
  const key = `${ui.consoleTab}|${state.log.length}|${last?.t}|${last?.text}`;
  if (key === ui.consoleKey) return;
  const tabsKey = ui.consoleTab;
  if (ui.consoleTabs.dataset.on !== tabsKey) {
    ui.consoleTabs.dataset.on = tabsKey;
    ui.consoleTabs.replaceChildren(...Object.entries(CONSOLE_TABS).map(([id, t]) =>
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(id === ui.consoleTab), class: id === ui.consoleTab ? 'on' : '', onclick: () => { ui.consoleTab = id; drawConsole(); } }, t.name)),
      // chat of the players in the lobby: reserved for the online game (M20.5)
      el('button', { type: 'button', role: 'tab', disabled: true, title: 'Conversa de quem está no lobby: chega com o jogo online' }, 'Local'));
  }
  ui.consoleKey = key;
  const kinds = CONSOLE_TABS[ui.consoleTab].kinds;
  const list = (kinds ? state.log.filter((l) => kinds.includes(l.kind)) : state.log).slice(-CONSOLE_LINES);
  const box = ui.consoleLines;
  const atBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 4;
  box.replaceChildren(...list.map((l) => el('li', { class: l.kind }, el('span', { class: 't' }, clock(l.t)), l.text)));
  if (atBottom || box.dataset.tab !== ui.consoleTab) box.scrollTop = box.scrollHeight;
  box.dataset.tab = ui.consoleTab;
}

// ---------------------------------------------------------------------------
// Loot da sessão and Battle List (M20.3)

function drawLoot(vw) {
  const list = state.session.loot ?? [];
  show(el('div', { class: 'loot-total' }, spriteCanvas('item.gold_coin', 1), el('b', {}, `${fmt(vw.session.gold)} gold`), el('small', {}, ' na sessão')),
    list.length ? el('ul', { class: 'loot-list' }, list.map((e) => el('li', {},
      spriteCanvas(ITEMS[e.id].assetKey, 2), el('span', { class: 'n' }, `${fmt(e.count)}x`), el('span', { class: 'name' }, ITEMS[e.id].name), el('small', {}, `${fmt(e.value)} gp`))))
      : el('p', { class: 'note' }, 'Nada saqueado nesta sessão ainda.'));
}

function drawBattle(vw) {
  const list = vw.map.creatures;
  show(list.length ? el('ul', { class: 'battle' }, list.map((c) => el('li', { class: `${c.fighting ? 'target' : ''}${c.attacking ? ' attacking' : ''}` },
    spriteCanvas(c.assetKey, 1),
    el('div', {}, el('span', {}, c.name, c.elite ? ' (mini boss)' : '', c.fiendish ? ' (fiendish)' : ''),
      el('div', { class: 'track' }, el('div', { class: 'fill', style: `width:${pct(c.hp / c.maxHp)}` }))))))
    : el('p', { class: 'note' }, 'Nenhuma criatura à vista.'));
}

// ---------------------------------------------------------------------------
// Start: listens to the game through the transport (src/main.js).

export async function startGame(t) {
  transport = t;
  cat = await loadCatalog();
  transport.on('snapshot', (ev) => {
    snap = ev.snap;
    state = snap.state;
    if (!state) { if (ui.who || !app.querySelector('.create')) showCreate(); return; }
    if (!ui.who && !app.querySelector('.create')) showGame();
  });
  transport.on('result', (ev) => {
    const done = waiting.get(ev.id);
    waiting.delete(ev.id);
    done?.(ev.result);
  });
  transport.on('offline', (ev) => { if (snap) showSummary(ev.summary); else ui.pendingSummary = ev.summary; });
  transport.on('notice', (ev) => { ui.createMsg = ev.text; if (!state) showCreate(); });
  requestAnimationFrame(frame);
}
