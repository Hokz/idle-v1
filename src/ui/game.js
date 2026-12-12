// The game screen. Only draws what the game sends and turns clicks into
// commands (M20.2): it never imports the engine and never changes the state.
// Everything arrives through the transport given to startGame (src/main.js):
// snapshots of the game (src/server/readmodel.js) and the result of each command.
import { FOODS } from '../data/food.js';
import { spellIconUrl, useSpellCatalog, ELEMENT_COLORS } from './spell-icons.js';
import { HOTBAR_KEYS, TARGETS, MIN_CREATURES_MAX } from '../data/hotbar.js';
import { SPELLS } from '../data/spells.js';
import { GROUP_NAMES, ELEMENT_NAMES, SPELL_HEAL_BELOW, SPELL_MANA_RESERVE } from '../data/spells.js';
import { weaponOf } from '../data/weapons.js';
import { NAMES as FORGE_NAMES, DUST_TO_SLIVERS, SLIVERS_TO_CORE, DUST_LIMIT_MAX, DUST_LIMIT_STEP, CONVERGENCE_CLASS, TRANSFER_MIN_TIER } from '../data/forge.js';
import { SHOP_SELLS } from '../data/shop.js';
import { ITEMS } from '../data/items.js';
import { MONSTERS } from '../data/monsters.js';
import { VOCATIONS, SKILL_NAMES } from '../data/vocations.js';
import { HUNTS } from '../data/hunts.js';
import { ACCOUNT_TYPES, CAPABILITY_NAMES } from '../data/capabilities.js';
import { ZOOM_MODES, ACTIONBAR_MODES, LANGUAGES } from '../data/prefs.js';
import { cooldownGroups, spellsCooling } from './cooldown-bar.js';
import { loadCatalog, drawRef } from './asset-renderer.js';
import { resolve } from '../assets/catalog.mjs';
import { createMapView, MINIBOSS_COLOR, forgeBadgeEl } from './map-view.js';
import { conditionIcons, conditionTimes, onCreature } from './condition-icons.js';
import { skinVar } from './local-skin.js';
import { systemsView } from './system-view.js';
import { createConnector } from '../integration/connector.js';
import { TARGET_ORDERS, DEFAULT_TARGETING } from '../data/targeting.js';
import { VERSION } from '../version.js';
import { createViewport } from './viewport.js';
import { createLobbyView } from './lobby-view.js';
import { el, numberInput, fmt } from './dom.js';
import { settingsView } from './settings-view.js';
import { shopView } from './shop-view.js';
import { containerGrid, containerColumns } from './container-view.js';
import { equipView } from './equip-view.js';
import { LOBBY_MAP } from '../data/lobby.js';
import { zeroHitEffect, floatFor, lootFloat } from './fx.js';
import { sellAllView } from './sell-all-view.js';
import { installTooltips } from './tooltip.js';
import { resetControl } from './reset-control.js';
import { hotkeyEditorView } from './hotkey-editor.js';
import { bestiaryWindowView } from './bestiary-view.js';
import { cyclopediaView, magicArchiveView } from './cyclopedia-view.js';
import { bosstiaryTabView } from './bosstiary-view.js';
import { soulpitView } from './soulpit-view.js';
import { charmsTabView } from './charms-view.js';
import { preyWindowView, clockHM } from './prey-view.js';
import { taskBoardView } from './tasks-view.js';
import { blessingsWindowView } from './blessings-view.js';
import { installHotkeyDrag } from './hotkey-drag.js';
import { canBlacklist, isBlacklisted } from '../data/loot-list.js';
import { FRAME_ORDER, ACTION_BAR_SLOTS, WINDOWS, WINDOW_IDS, SCENE_NAMES, MAX_BARS, MIN_HEIGHT, FLOAT_MIN_W, windowAllowed, normalizeLayout, defaultLayout, findWindow, windowEntry, isOpen, isCenter, openWindow, toggleWindow, closeWindow, moveWindow, setWindow, setBars, floatWindow, centerWindow, clampToScreen, middleBox } from '../data/layout.js';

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
  const about = el('p', { class: 'voc-about' });
  const mark = () => { cards.forEach((c) => c.classList.toggle('on', c.dataset.voc === chosen)); about.textContent = VOCATIONS[chosen].description; };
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
    about,
    el('button', { class: 'go', type: 'button', onclick: start }, 'Começar'), back));
  name.focus();
}

// ---------------------------------------------------------------------------
// Game screen

const ui = { cyclo: { tab: 'bestiary' } }; // cyclo: open tab of the Cyclopedia (D3)
// Phone: one tab open at a time, chosen in the tab grid (the phone layout of
// before M20.1). Desktop: windows in the side bars (M20.3), see below.
const TABS = ['hunts', 'equip', 'bag', 'forge', 'shop', 'settings', 'skills', 'spells', 'hotkeys', 'bestiary', 'blessings', 'loot', 'battle', 'log', 'game', 'gm', 'tuning'];
const TAB_NAMES = { hunts: 'Hunts', equip: 'Equip.', bag: 'Mochila', forge: 'Forja', shop: 'Loja', sellall: 'Vender tudo', settings: 'Ajustes', skills: 'Skills', spells: 'Magias', hotkeys: 'Hotkeys', bestiary: 'Bestiary', blessings: 'Bênçãos', loot: 'Loot', battle: 'Battle List', log: 'Log', game: 'Opções', gm: 'Ferramentas de GM', tuning: 'Ferramentas de Dev' };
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
  // H4: `.sym` shows the skin's own bar symbol (hp/mana) in place of the sprite when the local skin has one
  // K1: `.val` is the client's value right of the bar (desktop panel); the phone keeps `.txt` over it
  const val = el('div', { class: 'val' });
  return { root: el('div', { class: `bar ${kind}` }, icon, el('span', { class: 'sym' }), el('div', { class: 'track' }, fill, txt), val), fill, txt, val };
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
  ui.conds = el('div', { class: 'conditions' }); // G1: icons under the HP bar
  ui.condsKey = '';
  const top = el('section', { class: 'panel top' },
    spriteCanvas(v.assetKey, 3), ui.who,
    el('div', { class: 'bars' }, ui.hp.root, ui.conds, ui.mana.root, ui.xp.root), ui.fed);

  ui.status = el('div', { class: 'status' });
  ui.noticeEl = el('div', { class: 'notice hidden' });
  ui.death = el('div', { class: 'death-panel hidden' });
  ui.map = createMapView(cat);
  ui.lastTarget = null;
  ui.hotbar = el('div', { class: 'hotbar' });
  ui.cdBar = el('div', { class: 'cd-bar', title: 'Cooldown dos grupos de magia' }); // M21.5
  ui.cdItems = null;
  ui.sideSlots = [];
  ui.hotbarMsg = el('div', { class: 'hotbar-msg' });
  ui.hotbarKey = '';
  // the map shows only during a hunt; the lobby is its own scene (M19, M20.5)
  ui.world = el('div', { class: 'world' }, ui.map.canvas);
  ui.map.canvas.addEventListener('click', (e) => { const c = ui.map.creatureAt(e.clientX, e.clientY); if (c && state?.huntId) act('attackCreature', { uid: c.uid }); });
  ui.lobbyView = createLobbyView(cat);
  ui.lobbyView.canvas.addEventListener('click', (e) => lobbyClick(e.clientX, e.clientY));
  ui.boostedCard = el('div', { class: 'boosted-card hidden', name: 'boosted-card' }); // C3: Criatura do dia
  ui.notice = el('div', { class: 'lobby-notice hidden', name: 'lobby-notice', role: 'alert' }); // Q3: why it came back from the hunt
  ui.lobby = el('div', { class: 'lobby hidden' }, ui.lobbyView.canvas, ui.boostedCard, ui.notice);
  if (new URLSearchParams(location.search).has('layoutcheck') || location.hostname === 'localhost') window.__lobbyCam = () => ui.lobbyView.camera; // for tools/ tests
  ui.lobbyAnim = { key: '', t0: 0, ms: 0 };
  ui.lobbyUsed = state.lobby?.used?.n ?? 0;
  // "Voltar ao lobby" exists once: top bar on desktop, status row on the phone
  ui.toLobby = el('button', { type: 'button', class: 'to-lobby hidden', onclick: () => act('leaveHunt') }, 'Voltar ao lobby');
  const arena = el('section', { class: 'panel arena' }, el('div', { class: 'status-row' }, ui.status, ui.toLobby), ui.noticeEl, ui.world, ui.lobby, ui.death,
    ui.cdBar, ui.hotbar, ui.hotbarMsg);

  ui.session = el('div', { class: 'session' });
  ui.sessionReset ??= resetControl({ scope: 'analyser', act }); // phone: the Analyser is this panel (M23.5)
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
// M22.6: the scene fills its whole area at a whole scale (more map on a bigger
// screen); a window dragged out of the bars floats over the scene; Loja, Forja,
// Magias and Hunts open as one big panel in the middle (Esc closes it); Ctrl+H
// hides every bar and window to see only the game. Drag = pointer events
// (mouse and touch).

// windows whose content is built once (arrange) instead of drawn by drawTab
const FIXED_WINDOWS = new Set(['character', 'analyser']);
const desktop = matchMedia('(min-width: 1024px)');
desktop.addEventListener('change', () => { if (ui.parts) { arrange(); drawTab(true); } });
const actionbarMode = () => (String(state?.prefs?.actionbar ?? 'baixo') in ACTIONBAR_MODES ? String(state?.prefs?.actionbar ?? 'baixo') : 'baixo'); // K2: Opções > Tela
const zoomMode = () => (String(state?.prefs?.zoom ?? 'auto') in ZOOM_MODES ? String(state?.prefs?.zoom ?? 'auto') : 'auto'); // Opções > Tela (M22.6)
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
    ui.optionsBtn ??= el('button', { type: 'button', class: 'options-btn', onclick: () => changeLayout((l) => toggleWindow(l, 'game', middleBox(l, innerWidth, innerHeight))) }, 'Opções');
    const topbar = el('div', { class: 'topbar' }, ui.sceneName, el('div', { class: 'menu' }, ui.menuBtn, ui.menuList), el('span', { class: 'grow' }), ui.toLobby, ui.fullBtn, ui.optionsBtn);
    const box = el('div', { class: 'viewport' }, ui.world, ui.lobby, ui.death);
    const area = el('div', { class: 'viewport-area' }, box);
    // K2: the side action bars sit between the bars of windows and the map (FRAME_ORDER)
    ui.actionSides = { left: el('div', { class: 'action-side', 'data-side': 'left' }), right: el('div', { class: 'action-side', 'data-side': 'right' }) };
    const piece = (k, side) => (k === 'map' ? area : ui.actionSides[side]);
    const inner = FRAME_ORDER.slice(FRAME_ORDER.indexOf('sidebar') + 1);
    const row = el('div', { class: 'scene-row' }, inner.map((k) => piece(k, 'left')), [...inner].reverse().slice(1).map((k) => piece(k, 'right')));
    ui.actionbarShown = null;
    ui.hotbarKey = '';
    const scene = el('section', { class: 'scene' }, topbar, row);
    const shortcuts = el('section', { class: 'shortcuts' }, ui.cdBar, ui.hotbar, ui.hotbarMsg);
    ui.consoleTabs ??= el('div', { class: 'console-tabs', role: 'tablist' });
    ui.consoleLines ??= el('ul', { class: 'log console-lines' });
    ui.consoleKey = '';
    const consoleRow = el('section', { class: 'console' }, el('div', { class: 'console-head' }, ui.consoleTabs, ui.status), ui.noticeEl, ui.consoleLines);
    // fixed content of two windows: Personagem (bars, food) and Hunt Analyser (session)
    windowEl('character').body.replaceChildren(top);
    windowEl('analyser').body.replaceChildren(ui.session);
    ui.sides = { left: el('aside', { class: 'sidebar', 'data-side': 'left' }), right: el('aside', { class: 'sidebar', 'data-side': 'right' }) };
    ui.floatLayer = el('div', { class: 'float-layer' });
    ui.centerLayer = el('div', { class: 'center-layer' });
    ui.dragGhost = el('div', { class: 'drag-ghost hidden' });
    app.className = `playing frame${ui.hideAll ? ' hide-ui' : ''}`;
    app.replaceChildren(ui.sides.left, scene, shortcuts, consoleRow, ui.sides.right, ui.floatLayer, ui.centerLayer, ui.dragGhost);
    renderBars();
    // the canvases take the device size of the whole area at a whole scale (M22.6)
    ui.viewport = createViewport(area, box, { zoom: zoomMode, onResize: (v) => { ui.view = v; ui.map.resize(v.k, v); ui.lobbyView.resize(v.k, v); } });
  } else {
    ui.actionSides = null;
    ui.hotbarKey = '';
    document.documentElement.classList.remove('framed');
    ui.tabsRow.replaceChildren(...ui.tabBtns);
    side.replaceChildren(ui.tabsRow, ui.mobileBody);
    statusRow.replaceChildren(ui.status, ui.toLobby);
    arena.replaceChildren(statusRow, ui.noticeEl, ui.world, ui.lobby, ui.death, ui.cdBar, ui.hotbar, ui.hotbarMsg);
    sess.replaceChildren(el('div', { class: 'sess-head' }, ui.sessionReset), ui.session);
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
  ui.menuList.replaceChildren(...WINDOW_IDS.filter((id) => id !== 'game' && WINDOWS[id].menu !== false && tabAllowed(id)).map((id) =>
    el('button', { type: 'button', role: 'menuitemcheckbox', 'aria-checked': String(isOpen(lay, id)), class: `${isOpen(lay, id) ? 'on' : ''}${id === 'forge' && dustFull ? ' alert' : ''}`,
      onclick: () => { changeLayout((l) => toggleWindow(l, id, middleBox(l, innerWidth, innerHeight, skinSize(id)))); drawMenu(); } },
    el('span', { class: 'check' }, isOpen(lay, id) ? '✓' : ''), menuIcon(id), WINDOWS[id].name)),
  ...WINDOW_IDS.filter((id) => WINDOWS[id].reserved && (WINDOWS[id].scenes ?? [sceneNow()]).includes(sceneNow())).map((id) =>
    el('button', { type: 'button', disabled: true, title: 'Chega com o jogo online' }, el('span', { class: 'check' }, ''), `${WINDOWS[id].name} (online)`)));
}

// H4: the skin's picture of a window in the menu (hud.menu.icons), nothing when it has none
const menuIcon = (id) => (skinVar(`--menu-icon-${id}`) ? el('span', { class: 'micon', style: `--micon:var(--menu-icon-${id})` }) : '');

// --- windows and bars -----------------------------------------------------------

// The layout of the scene with only the windows this account can see.
function visibleLayout(sc = sceneNow()) {
  const lay = ui.layouts[sc];
  const out = {};
  for (const s of ['left', 'right']) out[s] = lay[s].map((col) => col.filter((w) => tabAllowed(w.id)));
  out.floating = (lay.floating ?? []).filter((w) => tabAllowed(w.id));
  out.center = lay.center && tabAllowed(lay.center) ? lay.center : null;
  return out;
}
// Every open window of a layout, docked, floating or in the middle: [{ id, min }].
const openEntries = (lay) => [...lay.left.flat(), ...lay.right.flat(), ...lay.floating, ...(lay.center ? [{ id: lay.center, min: false }] : [])];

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

// H3: the first floating size of a window with its own (WINDOWS[id].skin), from otc-skin.css
function skinSize(id) {
  const k = WINDOWS[id]?.skin;
  if (!k) return null;
  const v = (n) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--${k}-${n}`));
  return { w: v('w'), h: v('body-h') };
}

const RESET_WINDOWS = { analyser: 'analyser', loot: 'loot' };
function windowEl(id) {
  if (ui.wins[id]) return ui.wins[id];
  const body = el('div', { class: 'win-body' });
  const name = el('span', { class: 'win-name' }, WINDOWS[id].name);
  const entry = () => windowEntry(ui.layouts[sceneNow()], id);
  const minBtn = el('button', { type: 'button', class: 'win-btn win-min', title: 'Minimizar', onclick: () => changeLayout((l) => setWindow(l, id, { min: !entry()?.min })) }, '–');
  // big windows (M22.6): pop out of the middle to float, or back to the middle
  const popBtn = el('button', { type: 'button', class: 'win-btn win-pop', onclick: () => {
    const at = findWindow(ui.layouts[sceneNow()], id);
    if (at?.side === 'center') {
      const r = root.getBoundingClientRect();
      changeLayout((l) => floatWindow(l, id, clampToScreen({ x: r.left + 40, y: r.top + 40, w: Math.min(r.width, 520), h: Math.min(r.height - 30, 480) }, innerWidth, innerHeight)));
    } else changeLayout((l) => centerWindow(l, id));
  } }, '⇱');
  const closeBtn = el('button', { type: 'button', class: 'win-btn win-close', title: 'Fechar (Esc no painel do meio)', onclick: () => changeLayout((l) => closeWindow(l, id)) }, '×');
  const icon = WINDOWS[id].icon ? Object.assign(spriteCanvas(WINDOWS[id].icon, 1), { className: 'sprite win-icon' }) : null;
  const reset = RESET_WINDOWS[id] ? resetControl({ scope: RESET_WINDOWS[id], act }) : null; // M23.5
  const head = el('header', { class: 'win-head', title: 'Arraste para mover' }, icon, name, reset, popBtn, minBtn, closeBtn);
  const grip = el('div', { class: 'win-grip', title: 'Arraste para mudar a altura' });
  const corner = el('div', { class: 'win-resize', title: 'Arraste para mudar o tamanho' });
  const root = el('section', { class: `win${WINDOWS[id].fit ? ' fit' : ''}`, 'data-win': id }, head, body, grip, corner);
  head.addEventListener('pointerdown', (e) => startDrag(e, id, root, head));
  // height (docked): drag the grip at the bottom edge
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
  // size (floating): drag the bottom-right corner
  corner.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    corner.setPointerCapture(e.pointerId);
    const x0 = e.clientX, y0 = e.clientY;
    const w0 = root.getBoundingClientRect().width, h0 = body.getBoundingClientRect().height;
    const size = (ev) => ({ w: Math.max(FLOAT_MIN_W, w0 + ev.clientX - x0), h: Math.max(MIN_HEIGHT, h0 + ev.clientY - y0) });
    const move = (ev) => { const s = size(ev); root.style.width = `${s.w}px`; body.style.height = `${s.h}px`; };
    const up = (ev) => {
      corner.removeEventListener('pointermove', move);
      corner.removeEventListener('pointerup', up);
      corner.removeEventListener('pointercancel', up);
      const e0 = entry();
      changeLayout((l) => setWindow(l, id, clampToScreen({ ...e0, ...size(ev) }, innerWidth, innerHeight)));
    };
    corner.addEventListener('pointermove', move);
    corner.addEventListener('pointerup', up);
    corner.addEventListener('pointercancel', up);
  });
  // double click on the title: back to sharing the free height
  head.addEventListener('dblclick', () => changeLayout((l) => setWindow(l, id, { h: null })));
  ui.wins[id] = { id, root, body, name, popBtn, key: '' };
  return ui.wins[id];
}

function clearDropMarks() {
  app.querySelectorAll('.drop-before, .drop-end').forEach((x) => x.classList.remove('drop-before', 'drop-end'));
}

// Where a window dragged to (x, y) would go: a bar (side, col, before which
// window), a new bar, or nowhere (it floats there). Big windows never dock.
function dropTarget(id, x, y) {
  const under = document.elementFromPoint(x, y);
  if (isCenter(id) || !under) return null;
  const add = under.closest?.('.new-bar');
  if (add) return { add, side: add.dataset.side };
  const box = under.closest?.('.sbar');
  if (!box) return null;
  const list = [...box.querySelectorAll(':scope > .win:not(.dragging)')];
  const i = list.findIndex((w) => { const r = w.getBoundingClientRect(); return y < r.top + r.height / 2; });
  return { box, side: box.dataset.side, col: Number(box.dataset.col), before: i >= 0 ? list[i] : null };
}

// M22.6: drag a window by its title with pointer events (mouse and touch). A
// short move is still a click; past 4 px a ghost follows the pointer; dropped on
// a bar it docks there (before the window under the pointer), on "+" it makes a
// new bar, anywhere else it floats where it was let go.
function startDrag(e, id, root, head) {
  if (e.button !== 0 || e.target.closest('button')) return;
  const x0 = e.clientX, y0 = e.clientY;
  const r0 = root.getBoundingClientRect();
  let on = false, target = null;
  head.setPointerCapture(e.pointerId);
  const ghost = ui.dragGhost;
  const move = (ev) => {
    if (!on && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
    if (!on) {
      on = true;
      root.classList.add('dragging');
      app.classList.add('dragging-win');
      ghost.classList.remove('hidden');
      ghost.style.width = `${Math.max(FLOAT_MIN_W, r0.width)}px`;
      ghost.style.height = `${Math.min(r0.height, 320)}px`;
    }
    ghost.style.left = `${r0.left + ev.clientX - x0}px`;
    ghost.style.top = `${r0.top + ev.clientY - y0}px`;
    clearDropMarks();
    target = dropTarget(id, ev.clientX, ev.clientY);
    if (target?.add) target.add.classList.add('drop-end');
    else if (target?.before) target.before.classList.add('drop-before');
    else if (target?.box) target.box.classList.add('drop-end');
    ghost.classList.toggle('docking', Boolean(target));
  };
  const up = (ev) => {
    head.removeEventListener('pointermove', move);
    head.removeEventListener('pointerup', up);
    head.removeEventListener('pointercancel', up);
    if (!on) return;
    root.classList.remove('dragging');
    app.classList.remove('dragging-win');
    ghost.classList.add('hidden');
    clearDropMarks();
    if (ev.type === 'pointercancel') return;
    const lay = ui.layouts[sceneNow()];
    if (target?.add) { changeLayout((l) => moveWindow(l, id, target.side, l[target.side].length)); return; }
    if (target?.box) {
      const ids = (lay[target.side][target.col] ?? []).map((w) => w.id);
      const at = target.before ? ids.indexOf(target.before.dataset.win) : Infinity;
      changeLayout((l) => moveWindow(l, id, target.side, target.col, at));
      return;
    }
    const old = windowEntry(lay, id);
    const box = { x: r0.left + ev.clientX - x0, y: r0.top + ev.clientY - y0, w: findWindow(lay, id)?.side === 'floating' ? old.w : Math.max(FLOAT_MIN_W, Math.min(r0.width, 520)),
      h: findWindow(lay, id)?.side === 'floating' ? old.h : Math.max(MIN_HEIGHT, Math.min(root.querySelector('.win-body').getBoundingClientRect().height || 240, 480)) };
    changeLayout((l) => (findWindow(l, id)?.side === 'floating' ? setWindow(l, id, clampToScreen({ ...old, x: box.x, y: box.y }, innerWidth, innerHeight)) : floatWindow(l, id, clampToScreen(box, innerWidth, innerHeight))));
  };
  head.addEventListener('pointermove', move);
  head.addEventListener('pointerup', up);
  head.addEventListener('pointercancel', up);
}

// A bar (column) of windows; a window dragged over it goes where the pointer is.
function barEl(side, col, wins) {
  const box = el('div', { class: 'sbar', 'data-col': col, 'data-side': side });
  box.append(...wins);
  return box;
}

// The classes and size of a window for where it is now.
function placeWindow(x, w, where) {
  x.root.classList.toggle('floating', where === 'floating');
  x.root.classList.toggle('center', where === 'center');
  x.root.classList.toggle('min', Boolean(w.min) && where !== 'center');
  x.root.classList.toggle('sized', where === 'floating' || (where === 'bar' && w.h !== null));
  x.root.style.left = where === 'floating' ? `${w.x}px` : '';
  x.root.style.top = where === 'floating' ? `${w.y}px` : '';
  x.root.style.width = where === 'floating' ? `${w.w}px` : '';
  x.body.style.height = where === 'floating' ? `${w.h}px` : where === 'bar' && w.h !== null ? `${w.h}px` : '';
  x.popBtn.hidden = !isCenter(x.id) || where === 'bar';
  x.popBtn.textContent = where === 'center' ? '⇱' : '▣';
  x.popBtn.title = where === 'center' ? 'Soltar (janela flutuante)' : 'Voltar para o meio da tela';
  x.key = ''; // draw its content again
  return x.root;
}

// Draws the side bars, the floating windows and the panel in the middle of the
// scene when the layout or what can be seen changed.
function renderBars() {
  if (!ui.sides) return;
  const sc = sceneNow();
  const lay = visibleLayout(sc);
  const key = `${sc}|${JSON.stringify(lay)}|${innerWidth}x${innerHeight}`;
  if (key === ui.barsKey) return;
  ui.barsKey = key;
  for (const s of ['left', 'right']) {
    const cols = lay[s].map((col, ci) => barEl(s, ci, col.map((w) => placeWindow(windowEl(w.id), w, 'bar'))));
    // while a window is dragged, a side with room for another bar shows where to drop it
    if (cols.length < MAX_BARS) {
      const add = el('div', { class: 'new-bar', 'data-side': s, title: 'Solte aqui para criar uma barra' }, '+');
      if (s === 'left') cols.unshift(add); else cols.push(add);
    }
    if (s === 'left') cols.reverse(); // bar 0 is the one next to the scene
    ui.sides[s].replaceChildren(...cols);
    ui.sides[s].classList.toggle('empty', !lay[s].length);
  }
  // floating windows stay on the screen (a smaller window moves them in)
  ui.floatLayer.replaceChildren(...lay.floating.map((w) => placeWindow(windowEl(w.id), clampToScreen(w, innerWidth, innerHeight), 'floating')));
  ui.centerLayer.replaceChildren(...(lay.center ? [placeWindow(windowEl(lay.center), { id: lay.center }, 'center')] : []));
  ui.centerLayer.classList.toggle('open', Boolean(lay.center));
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
    el('p', { class: 'note' }, 'Cada cena guarda a sua arrumação. Uma janela aberta pelo menu aparece no meio da tela e, depois de fechada, volta a abrir onde você a deixou. Arraste uma janela pelo título para mudar a ordem ou a barra, ou solte fora das barras para deixá-la flutuando sobre o jogo (o canto de baixo muda o tamanho). Loja, Forja, Magias e Hunts abrem no meio da tela (Esc fecha). Ctrl+H esconde e mostra todas as barras e janelas.'),
    bars('left', 'Barras à esquerda'),
    bars('right', 'Barras à direita'),
    el('button', { type: 'button', onclick: () => changeLayout(() => defaultLayout(sc)) }, `Restaurar layout padrão (${SCENE_NAMES[sc]})`),
  ];
}

// A hunt to choose (Hunts window): level range, creatures, boss (M19).
export function recommendedRange(h) {
  const lo = h.recommendedLevel;
  return `Recomendado: level ${!h.maxLevel ? `${lo}+` : h.maxLevel > lo ? `${lo}–${h.maxLevel}` : lo}`;
}

function huntCard(h) {
  return el('button', {
    type: 'button', class: `hunt${h.current ? ' on' : ''}${h.recommended ? ' best' : ''}`,
    onclick: () => act('enterHunt', { huntId: h.id }),
  }, el('div', {},
    el('b', {}, h.name, h.recommended ? el('span', { class: 'tag' }, 'recomendada') : null, h.boosted ? el('span', { class: 'tag boosted', title: 'Tem a criatura do dia: XP ×2 · Loot ×2 · Respawn ×2' }, '★ boosted') : null, h.boss?.boosted ? el('span', { class: 'tag boosted', title: 'Boss do dia: kill conta 3x no Bosstiary · Loot +250%' }, '★ boss do dia') : null),
    el('small', {}, recommendedRange(h)),
    el('small', {}, h.monsters.map((m) => m.name).join(', '), h.boss ? ` · chefe ${h.boss.name}` : '')),
  el('div', { class: 'icons' }, h.monsters.map((m) => spriteCanvas(m.assetKey, 2)), h.boss ? spriteCanvas(h.boss.assetKey, 2) : null));
}

// The walkable lobby (M20.5): the character walks on the map of the lobby; a
// click on a station or portal walks there and uses it (the game checks the
// distance and tells when it was used: state.lobby.used).
// C3: the boosted creature of the day (the client shows it on the login screen; here in the lobby)
// C8: and the boosted boss of the day under it
function drawBoostedCard(b, bb) {
  const key = `${b ? `${b.id}|${b.day}` : ''}/${bb ? `${bb.id}|${bb.day}` : ''}`;
  if (key === ui.boostedKey) return;
  ui.boostedKey = key;
  ui.boostedCard.classList.toggle('hidden', !b && !bb);
  ui.boostedCard.replaceChildren(
    b ? el('div', { class: 'boosted-row' }, spriteCanvas(b.assetKey, 2), el('div', {}, el('small', {}, 'Criatura do dia'), el('b', {}, b.name), el('small', {}, 'XP ×2 · Loot ×2 · Respawn ×2'))) : '',
    bb ? el('div', { class: 'boosted-row', name: 'boosted-boss' }, spriteCanvas(bb.assetKey, 2), el('div', {}, el('small', {}, 'Boss do dia'), el('b', {}, bb.name), el('small', {}, `Kill conta ${bb.killBonus}x · Loot +${bb.lootBonus}%`))) : '');
}

function drawLobby(vw) {
  const l = state.lobby;
  ui.notice.classList.toggle('hidden', !vw.notice); // Q3
  if (ui.notice.textContent !== (vw.notice ?? '')) ui.notice.textContent = vw.notice ?? '';
  if (!l) return;
  // the step in progress counts down here between two updates of the game
  const key = `${l.x},${l.y},${l.move?.ms}`;
  const now = performance.now();
  if (key !== ui.lobbyAnim.key) ui.lobbyAnim = { key, t0: now, ms: l.move?.ms ?? 0 };
  const left = ui.lobbyAnim.ms - (now - ui.lobbyAnim.t0) * (snap.speed ?? 1);
  ui.lobbyView.draw(l, { name: state.player.name, assetKey: vw.vocation.assetKey }, vw.hunts, left, Math.floor(now / 160), vw.light);
  drawBoostedCard(vw.boosted, vw.boostedBoss);
  if (l.used && l.used.n !== ui.lobbyUsed) {
    ui.lobbyUsed = l.used.n;
    const e = LOBBY_MAP.entities.find((x) => x.id === l.used.id);
    if (e?.kind === 'station') openStation(e.window);
  }
}

// Opens the window of a station (desktop) or its tab (phone).
function openStation(id) {
  if (!tabAllowed(id)) return;
  if (desktop.matches && (id === 'spells' || id === 'bestiary')) { // D3: these are tabs of the Cyclopedia on the desktop
    ui.cyclo.tab = id === 'spells' ? 'magic' : id;
    id = 'cyclopedia';
  }
  if (desktop.matches) {
    if (!isOpen(ui.layouts.lobby, id)) changeLayout((l) => openWindow(l, id, middleBox(l, innerWidth, innerHeight)));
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
  const v = fmt(Math.max(0, Math.floor(value)));
  if (b.val.textContent !== v) b.val.textContent = v;
}

function draw() {
  const vw = snap.view;
  const p = state.player;
  ui.who.replaceChildren(p.name, ' ', el('span', {}, `Level ${p.level} ${vw.vocation.name}`));
  setBar(ui.hp, p.hp, vw.maxHp, `${fmt(Math.max(0, p.hp))} / ${fmt(vw.maxHp)}`);
  const condsKey = vw.conditions.map((c) => c.type).join();
  if (condsKey !== ui.condsKey) { ui.condsKey = condsKey; const n = conditionIcons(cat, vw.conditions); ui.conds.replaceWith(n); ui.conds = n; }
  conditionTimes(ui.conds, p.conditions ?? []); // K1: the time left in the tooltips, same nodes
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
  if (ui.zoomShown !== zoomMode()) { ui.zoomShown = zoomMode(); ui.viewport?.fit(); }
  if (ui.actionSides && ui.actionbarShown !== actionbarMode()) { ui.actionbarShown = actionbarMode(); app.dataset.actionbar = ui.actionbarShown; ui.hotbarKey = ''; ui.viewport?.fit(); } // K2
  if (ui.sceneName) {
    const hunt = vw.hunts.find((h) => h.current);
    const name = inLobby ? 'Lobby' : `Hunt: ${hunt?.name ?? ''}`;
    if (ui.sceneName.textContent !== name) ui.sceneName.textContent = name;
  }
  if (inLobby) drawLobby(vw);
  const fedText = foodLine(vw.food);
  if (ui.fed.textContent !== fedText) { ui.fed.textContent = fedText; ui.fed.classList.toggle('hungry', !vw.food.fedMs); }
  drawHotbar();
  // after a death or a completed hunt: restart from room 1 or go to the lobby
  const ch = vw.choice;
  ui.death.classList.toggle('hidden', !ch);
  if (ch) {
    const d = state.lastDeath;
    const key = `${ch.kind}|${d?.t}|${ch.seconds}`;
    if (ui.death.dataset.key !== key) {
      ui.death.dataset.key = key;
      const btn = (choice, text) => el('button', { type: 'button', name: `choice-${choice}`, class: choice === ch.default ? 'default' : '', onclick: () => act('chooseAfterRun', { choice }) }, text);
      const head = ch.kind === 'death' && d
        ? [spriteCanvas('ui.icon_death', 3), el('b', {}, `Morto por ${d.by}`),
          el('small', {}, deathText(d))]
        : [el('b', {}, 'Hunt completa!'), el('small', {}, 'Reiniciar as salas ou voltar ao lobby para vender o loot e reabastecer?')];
      ui.death.replaceChildren(...head,
        el('div', { class: 'choice' }, btn('restart', 'Reiniciar hunt'), btn('lobby', 'Voltar ao lobby')),
        el('small', {}, `${ch.default === 'lobby' ? 'Lobby' : 'Nova rodada'} em ${ch.seconds} s (padrão em Ajustes).`));
    }
  }
  const m = vw.map;
  const target = m.creatures.find((c) => c.fighting);
  if (target) ui.lastTarget = target.sqm;
  const now = performance.now();
  for (const f of state.fx) {
    if (f.id <= ui.lastFx) continue;
    if (f.on === 'spell') { ui.map.flash(f.cells ?? [], f.element, now, f); continue; } // E4: client effect + missile by name
    if (f.on === 'say') { ui.map.say(f.text, m.player.sqm, now, f.kind); continue; } // spell words (yellow), "Aaaah..." (orange)
    if (f.on === 'magic') { ui.map.magic(f.effect, m.player.sqm, now); continue; } // e.g. blue sparkles of a potion
    if (f.on === 'shot') { // arrow, spear or wand bolt (M13); a miss puffs on the target (M22.2)
      ui.map.shot(f.from, f.to, f.element, f.miss, now, f.missile);
      continue;
    }
    if (f.on === 'xp') { // XP of a kill: white, over the character; kills close together join (M24.2)
      const fl = floatFor(f);
      if (fl) ui.map.float(fl, m.player.sqm, now);
      continue;
    }
    const at = f.x !== undefined ? { x: f.x, y: f.y } : f.on === 'loot' || f.on === 'monster' ? ui.lastTarget ?? m.player.sqm : m.player.sqm;
    if (f.on === 'loot') {
      const fl = lootFloat(f); // coin + gold and the items picked, rising from the corpse
      if (fl) ui.map.loot(fl, at, now);
      continue;
    }
    const zero = zeroHitEffect(f); // no damage: spark (armor) or puff, never a "0" (M22.2)
    if (zero) { ui.map.block(at, zero, now); continue; }
    const fl = floatFor(f); // client colours and animation (M24.2)
    if (fl) ui.map.float(fl, at, now);
  }
  ui.lastFx = state.fxSeq;
  // K1: the conditions the client shows over a creature (visibleHud); the engine keeps them on
  // state.monster / state.creatures, mapView() does not carry them
  const condsOf = new Map([...(state.creatures ?? []), state.monster].filter(Boolean).map((c) => [c.uid ?? 0, c.conditions ?? []]));
  for (const c of m.creatures) c.conditions = onCreature((condsOf.get(c.uid) ?? []).map((x) => x.type));
  ui.map.draw(m, { name: p.name, hpFrac: Math.max(0, p.hp) / vw.maxHp, assetKey: vw.vocation.assetKey, outfit: vw.outfit, conditions: onCreature(vw.conditions.map((c) => c.type)) }, Math.floor(now / 160), now, { room: vw.room, banner: vw.banner });

  const s = vw.session;
  ui.session.replaceChildren(
    // XP = what the character got; XP bruta = the creatures' base XP, like the client's Analyser (M24.1)
    ...[[fmt(s.xp), 'XP'], [fmt(s.xpPerHour), 'XP/h'], [fmt(s.rawXp ?? 0), 'XP bruta'], [fmt(s.rawXpPerHour ?? 0), 'XP bruta/h'], [fmt(s.profitPerHour), 'lucro/h'], [fmt(s.lootPerHour ?? 0), 'loot/h'], [fmt(s.kills), 'kills'], [fmt(s.deaths), 'mortes'], [clock(s.timeMs), 'tempo']]
      .map(([b, sm]) => el('div', {}, el('b', {}, b), el('small', {}, sm))),
    // what the loot list left in the corpses (M23.3)
    s.boostedXp ? el('small', { class: 'boosted-xp', name: 'analyser-boosted' }, `XP do boosted ×2: +${fmt(s.boostedXp)}`) : '', // C3
    ...snap.prey.slots.filter((x) => x.monsterId).map((x) => el('small', { class: 'prey-active', name: 'analyser-prey' }, `Prey: ${MONSTERS[x.monsterId].name} · ${x.bonusName} +${x.percent}% · ${clockHM(x.msLeft)}`)), // C6
    s.echoRaids || s.wardens ? el('small', { class: 'echo', name: 'analyser-echo' }, `Echo Raids: ${fmt(s.echoRaids ?? 0)} · Wardens mortos: ${fmt(s.wardens ?? 0)}`) : '', // F1
    s.ignored?.items ? el('small', { class: 'ignored', name: 'analyser-ignored' }, `ignorado: ${fmt(s.ignored.items)} ${s.ignored.items === 1 ? 'item' : 'itens'}, valor ${fmt(s.ignored.value)}`) : '',
    damageBlock('dealt', 'Dano causado', s.damage?.dealt), damageBlock('taken', 'Dano recebido', s.damage?.taken));
  drawTab(false, vw);
}

// One side of the Analyser's damage: total, per hour, then by element and by source.
const DMG_ELEMENTS = { ...ELEMENT_NAMES, lifedrain: 'dreno de vida', manadrain: 'dreno de mana', drown: 'afogamento' };
function damageBlock(side, title, d) {
  if (!d?.total) return '';
  const row = ([k, n], name, color) => el('div', {}, el('span', color ? { style: `color:${color}` } : {}, name), el('b', {}, `${fmt(n)} (${Math.round(n * 100 / d.total)}%)`));
  return el('div', { class: 'dmg', name: `analyser-${side}` },
    el('b', { class: 'dmg-head' }, title),
    el('div', {}, el('span', {}, 'total'), el('b', {}, `${fmt(d.total)} · ${fmt(d.perHour)}/h`)),
    el('small', {}, 'por elemento'), ...d.byElement.map((e) => row(e, DMG_ELEMENTS[e[0]] ?? e[0], ELEMENT_COLORS[e[0]]?.[0])),
    el('small', {}, 'por fonte'), ...d.bySource.map((e) => row(e, e[0])));
}

// Redraws the open tab (phone) or every open window (desktop), each only when
// what it shows has changed.
function drawTab(force, vw = snap.view) {
  ui.tabBtns.forEach((b) => b.classList.toggle('on', b.dataset.tab === mobileTab));
  const dustFull = snap.forge.dustFull;
  ui.tabBtns.forEach((b) => b.classList.toggle('alert', b.dataset.tab === 'forge' && dustFull));
  ui.wins.forge?.root.classList.toggle('alert', dustFull);
  const targets = desktop.matches
    ? openEntries(visibleLayout()).filter((w) => !w.min && !FIXED_WINDOWS.has(w.id) && ui.wins[w.id]).map((w) => ({ id: w.id, body: ui.wins[w.id].body, holder: ui.wins[w.id] }))
    : [{ id: mobileTab, body: ui.mobileBody, holder: ui.mobileHolder }];
  for (const t of targets) {
    tab = t.id;
    ui.tabBody = t.body;
    ui.lastKey = t.holder.key;
    drawOne(force, vw);
    t.holder.key = ui.lastKey;
  }
}

// Columns of a container grid in the body being drawn (M21.3), from its usable width.
const CONTAINER_TABS = new Set(['bag', 'loot', 'shop', 'forge']);
function bodyCols() {
  const b = ui.tabBody;
  const w = b?.clientWidth ?? 0;
  if (!w) return 4;
  const cs = getComputedStyle(b);
  return containerColumns(w - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0));
}

function drawOne(force, vw) {
  let key;
  if (tab === 'hunts') key = `h${state.player.level}|${state.huntId}|${vw.boss && [vw.boss.fighting, vw.boss.kills]}|${vw.room && [vw.room.n, vw.room.cleared]}`;
  else if (tab === 'tuning') key = `t${JSON.stringify([snap.tuning?.values, snap.speed, state.account, snap.audit?.length])}|${ui.tuneMsg ?? ''}`;
  else if (tab === 'gm') key = `x${JSON.stringify([snap.worldRates, snap.audit?.length, state.huntId])}|${ui.gmMsg ?? ''}|${ui.inspect ? JSON.stringify(ui.inspect) : ''}`;
  else if (tab === 'game') key = `g${Math.floor(Date.now() / 5000)}|${ui.gameMsg ?? ''}|${JSON.stringify(state.prefs)}`;
  else if (tab === 'skills') key = `s${JSON.stringify(state.player.skills)}|${vw.lowLevelBonus}|${vw.stamina?.min}`;
  else if (tab === 'loot') key = `o${JSON.stringify([vw.session.gold, state.session.loot, state.session.ignored, state.settings.lootBlacklist, ui.sel])}`;
  else if (tab === 'battle') key = `b${JSON.stringify([vw.map.creatures.map((c) => [c.uid, c.hp, c.fighting, c.attacking, c.locked]), state.settings.targeting])}`;
  else if (tab === 'spells') key = `m${JSON.stringify([snap.spells.map((x) => [x.min, x.max, x.problem, x.on, Math.ceil(x.waitMs / 1000)]), state.hotbar?.slots, ui.wins.spells?.root.className])}`;
  else if (tab === 'settings') key = `a${JSON.stringify([state.settings, state.gold, state.inventory, state.player.level, ui.settingsView?.addKind])}`;
  else if (tab === 'forge') key = `f${JSON.stringify([state.equipment, state.equipmentTier, state.inventory, state.gold, state.forge, ui.forge, Boolean(state.huntId)])}`;
  else if (tab === 'equip' || tab === 'bag' || tab === 'shop') key = `${tab}${JSON.stringify([state.equipment, state.equipmentTier, state.inventory, state.gold, state.forge, state.settings, state.player.level, ui.sel, tab === 'shop' ? [ui.shopView?.sel, state.player.blessings] : null])}`;
  else if (tab === 'hotkeys') key = `k${JSON.stringify([snap.hotbar.slots.map((x) => [x.kind, x.id, x.auto, x.cond]), state.inventory, state.player.level, ui.hotkeyView])}`;
  else if (tab === 'bestiary') key = `y${JSON.stringify([state.bestiary, ui.bestiaryView])}`;
  else if (tab === 'cyclopedia') key = `z${JSON.stringify([ui.cyclo, ui.bestiaryView, ui.cyclo.tab === 'bestiary' ? state.bestiary : null, ui.cyclo.tab === 'charms' ? [ui.charmsView, snap.charms, state.gold] : null, ui.cyclo.tab === 'bosstiary' ? snap.bosstiary : null, ui.cyclo.tab === 'soulpit' ? snap.soulpit : null, ui.cyclo.tab === 'character' ? [state.player.skills, vw.lowLevelBonus, vw.stamina?.min] : null, ui.cyclo.tab === 'magic' ? [ui.magicView, snap.spells.map((x) => [x.min, x.max, x.problem]), state.hotbar?.slots, state.player.level] : null])}`;
  else if (tab === 'tasks') key = `q${JSON.stringify([snap.tasks, ui.taskView])}`;
  else if (tab === 'soulpit') key = `sp${JSON.stringify([snap.soulpit, Math.ceil((snap.soulpit.run?.timeLeftMs ?? 0) / 1000)])}`;
  else if (tab === 'prey') key = `p${JSON.stringify([snap.prey.slots.map((x) => [x.list, x.monsterId, x.bonus, x.value, Math.ceil(x.msLeft / 60000), x.freeReroll]), state.gold >= snap.prey.rerollPrice])}`;
  else if (tab === 'blessings') key = `n${JSON.stringify([snap.blessings, state.deathLog?.length, state.deathLog?.at(-1)?.t, ui.blessView])}`;
  else if (tab === 'sellall') key = `v${JSON.stringify([state.inventory, state.equipment, state.settings.neverSell])}`;
  else if (tab === 'systems') key = `y${Math.floor(Date.now() / 2000)}|${JSON.stringify(ui.sysView)}`; // I1
  else key = `l${state.log.length}|${state.log.at(-1)?.t}|${state.log.at(-1)?.text}`;
  if (CONTAINER_TABS.has(tab)) key += `|c${bodyCols()}`; // redraw when the window changes width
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
    ui.tabBody.replaceChildren(...skillsNodes(vw));
  } else if (tab === 'cyclopedia') {
    show(...cyclopediaView({ view: ui.cyclo, icon: cyclopediaIcon, redraw: () => drawTab(true), pane: (id) => (
      id === 'bestiary' ? bestiaryWindowView({ data: snap.bestiary, sprite: spriteCanvas, itemName, view: (ui.bestiaryView ??= {}), redraw: () => drawTab(true) })
        : id === 'bosstiary' ? bosstiaryTabView({ data: snap.bosstiary, sprite: spriteCanvas })
        : id === 'soulpit' ? soulpitView({ data: snap.soulpit, sprite: spriteCanvas, act })
        : id === 'charms' ? charmsTabView({ data: snap.charms, names: Object.fromEntries(Object.entries(MONSTERS).map(([k, m]) => [k, m.name])), act, view: (ui.charmsView ??= {}), redraw: () => drawTab(true) })
        : id === 'character' ? skillsNodes(vw)
          : magicArchiveView({ view: (ui.magicView ??= {}), me: { vocation: state.player.vocation, level: state.player.level }, mine: snap.spells, slots: state.hotbar?.slots ?? [], keys: HOTBAR_KEYS, icon: spellIconUrl, act, openHotkeys: () => changeLayout((l) => openWindow(l, 'hotkeys')), close: () => changeLayout((l) => closeWindow(l, 'cyclopedia')), redraw: () => drawTab(true) })) }));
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
  } else if (tab === 'hotkeys') {
    drawHotkeys();
  } else if (tab === 'tasks') {
    show(...taskBoardView({ data: snap.tasks, act, view: (ui.taskView ??= {}), redraw: () => drawTab(true) }));
  } else if (tab === 'soulpit') {
    show(...soulpitView({ data: snap.soulpit, sprite: spriteCanvas, act }));
  } else if (tab === 'blessings') {
    show(...blessingsWindowView({ data: snap.blessings, deaths: state.deathLog ?? [], clock, view: (ui.blessView ??= {}), redraw: () => drawTab(true) }));
  } else if (tab === 'prey') {
    show(...preyWindowView({ data: snap.prey, sprite: spriteCanvas, act, gold: state.gold }));
  } else if (tab === 'bestiary') {
    ui.bestiaryView ??= {};
    show(...bestiaryWindowView({ data: snap.bestiary, sprite: spriteCanvas, itemName, view: ui.bestiaryView, redraw: () => drawTab(true) }));
  } else if (tab === 'sellall') {
    drawSellAll(() => changeLayout((l) => openWindow(l, 'shop')));
  } else if (tab === 'systems') {
    // I1: the integration layer's preview; mocks are shown here only (a Dev window)
    ui.connector ??= createConnector({ cmd, snapshot: () => snap, mocks: true });
    show(...systemsView({ connector: ui.connector, view: (ui.sysView ??= {}), redraw: () => drawTab(true) }));
  } else if (tab === 'settings') {
    drawSettings();
  } else {
    ui.tabBody.replaceChildren(el('ul', { class: 'log' }, [...state.log].reverse().map((l) =>
      el('li', { class: l.kind }, el('span', { class: 't' }, clock(l.t)), l.text))));
  }
}

// What a death took (G3); an old save's lastDeath still has goldLost.
function deathText(d) {
  const parts = [`Perdeu ${fmt(d.xpLost)} XP`];
  if (d.levelTo != null && d.levelTo < d.levelFrom) parts.push(`caiu para o level ${d.levelTo}`);
  if (d.goldLost) parts.push(`${fmt(d.goldLost)} gold`);
  const items = d.itemsLost ?? [];
  parts.push(items.length ? `${items.reduce((n, e) => n + e.count, 0)} itens perdidos` : 'nenhum item perdido');
  if (d.blessingsLost) parts.push(`as bênçãos acabaram`);
  return `${parts.join(', ')}.`;
}

// Skills with their progress (window Skills and the Cyclopedia tab Personagem).
function skillsNodes(vw) {
  const bonus = vw.lowLevelBonus ? el('p', { class: 'note low-level', name: 'low-level-bonus' }, `Bônus de level baixo: +${Math.round(vw.lowLevelBonus * 100)}% de experiência (até o level 50)`) : null; // M24.1
  const st = vw.stamina; // G3
  const stamina = st ? el('p', { class: `note stamina${st.mult < 1 ? ' bad' : ''}`, name: 'stamina' }, `Stamina ${st.text} de ${Math.floor(st.max / 60)}:00${st.mult !== 1 ? ` (experiência x${st.mult}${st.mult < 1 ? ', sem loot' : ''})` : ''}`) : null;
  return [bonus ?? '', stamina ?? '', el('div', { class: 'skills' }, vw.skills.map((sk) =>
    el('div', { class: 'skill' },
      el('b', {}, SKILL_NAMES[sk.id]), el('b', {}, String(sk.value)),
      el('div', { class: 'track' }, el('div', { class: 'fill', style: `width:${pct(sk.progress)}` })),
      el('small', {}, `${pct(sk.progress)} para o próximo (${fmt(sk.tries)} / ${fmt(sk.need)}${sk.id === 'magic' ? ' de mana gasta' : ''})`))))];
}

// Icon of a Cyclopedia tab button (D3): the game's own art.
function cyclopediaIcon(id) {
  if (id === 'magic') return el('img', { src: spellIconUrl('fire_wave'), alt: '', width: 24, height: 24 });
  if (id === 'charms') return el('span', { class: 'cy-glyph', 'aria-hidden': 'true' }, '✦');
  if (id === 'soulpit') return Object.assign(spriteCanvas('item.soul_core', 1.5), { className: 'sprite' });
  if (id === 'bosstiary') return Object.assign(spriteCanvas('boss.rat_king', 1.5), { className: 'sprite' });
  const key = id === 'bestiary' ? 'creature.rat' : VOCATIONS[state.player.vocation]?.assetKey;
  return Object.assign(spriteCanvas(key, 1.5), { className: 'sprite' });
}

// ---------------------------------------------------------------------------
// Spells (M12): what the character knows, what blocks each one, cooldowns.

function drawSpells() {
  const list = snap.spells;
  const rule = el('p', { class: 'note' }, `Uso automático pela barra de atalhos: o personagem percorre a barra do primeiro ao último atalho e usa o que estiver pronto. Cura abaixo de ${pct(SPELL_HEAL_BELOW)} de vida; ataque só com criatura na área e guardando ${pct(SPELL_MANA_RESERVE)} da mana para cura. Magia fora da barra não é usada sozinha. Limites em Ferramentas de Dev.`);
  if (desktop.matches && ui.wins.spells?.root.classList.contains('center')) { ui.tabBody.replaceChildren(rule, spellsTable(list)); return; }
  ui.tabBody.replaceChildren(rule, el('div', { class: 'spells' }, list.map((x) => {
    const status = !x.on ? 'desligada em Ferramentas de Dev' : x.problem ? x.problem : x.waitMs > 0 ? `pronta em ${Math.ceil(x.waitMs / 1000)} s` : 'pronta';
    const groups = [GROUP_NAMES[x.group], x.secondary ? GROUP_NAMES[x.secondary] : null].filter(Boolean).join(' + ');
    const onBar = state.hotbar?.slots.findIndex((e) => e?.kind === 'spell' && e.id === x.id) ?? -1;
    return el('div', { class: `spell${x.problem || !x.on ? ' locked' : ''}`, 'data-spell': x.id },
      el('img', { class: 'spell-icon', src: spellIconUrl(x.id), alt: '', width: 32, height: 32 }),
      el('b', {}, x.name, onBar >= 0 ? el('span', { class: 'onbar' }, ` ${HOTBAR_KEYS[onBar]}`) : null), el('small', { class: 'words' }, x.words),
      el('small', {}, `level ${x.level} · ${x.mana} mana · ${x.group === 'healing' ? 'cura' : 'dano'} ${fmt(x.min)}–${fmt(x.max)} (${ELEMENT_NAMES[x.element]}) · ${x.cooldownMs / 1000} s · ${groups}`),
      el('small', { class: 'status' }, status));
  })));
}

// Magias in the big panel (M22.6): one row per spell. "Barra" turns a spell on
// (puts it on the first free slot of the hotkey bar, automatic use on) or off
// (takes it off the bar): spells off the bar are never cast on their own.
function spellsTable(list) {
  const slots = state.hotbar?.slots ?? [];
  const head = ['', 'Magia', 'Palavras', 'Level', 'Mana', 'Cooldown', 'Grupo', 'Dano / cura', 'Estado', 'Barra'];
  return el('table', { class: 'spells-table' },
    el('thead', {}, el('tr', {}, head.map((h) => el('th', {}, h)))),
    el('tbody', {}, list.map((x) => {
      const status = !x.on ? 'desligada (Dev)' : x.problem ? x.problem : x.waitMs > 0 ? `pronta em ${Math.ceil(x.waitMs / 1000)} s` : 'pronta';
      const groups = [GROUP_NAMES[x.group], x.secondary ? GROUP_NAMES[x.secondary] : null].filter(Boolean).join(' + ');
      const onBar = slots.findIndex((e) => e?.kind === 'spell' && e.id === x.id);
      const free = slots.findIndex((e) => !e);
      const toggle = onBar >= 0
        ? el('button', { type: 'button', class: 'on', title: 'Tirar da barra de atalhos', onclick: () => act('hotkeyClear', { slot: onBar }) }, `${HOTBAR_KEYS[onBar]} ✓`)
        : el('button', { type: 'button', disabled: free < 0 || Boolean(x.problem), title: free < 0 ? 'A barra está cheia' : x.problem ?? 'Pôr no primeiro atalho livre', onclick: () => act('hotkeySet', { slot: free, ref: { kind: 'spell', id: x.id } }) }, 'Ligar');
      return el('tr', { class: x.problem || !x.on ? 'locked' : '', 'data-spell': x.id, title: 'Arraste para um atalho da barra' },
        el('td', {}, el('img', { class: 'spell-icon', src: spellIconUrl(x.id), alt: '', width: 32, height: 32 })),
        el('td', {}, el('b', {}, x.name)), el('td', { class: 'words' }, x.words), el('td', {}, String(x.level)), el('td', {}, String(x.mana)),
        el('td', {}, `${x.cooldownMs / 1000} s`), el('td', {}, groups),
        el('td', {}, `${x.group === 'healing' ? 'cura' : 'dano'} ${fmt(x.min)}–${fmt(x.max)} (${ELEMENT_NAMES[x.element]})`),
        el('td', { class: 'status' }, status), el('td', {}, toggle));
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


// The cooldown bar (M21.5), like the Tibia client's (K2: modules/game_cooldown):
// one icon per group some spell of the game uses (src/ui/cooldown-bar.js), lit
// while blocked; then the spells whose own cooldown runs. The phone keeps the
// time track under each icon.
const GROUP_ICONS = { attack: '⚔', healing: '✚', support: '✦', special: 'Sp', crippling: 'Cr', focus: 'Fo', ultimatestrikes: 'US', greatbeams: 'GB', burstsofnature: 'BN', virtue: 'Vi', stance: 'St' };
function drawCooldownBar(blocked) {
  if (!ui.cdItems) {
    ui.cdItems = cooldownGroups().map((g) => {
      const fill = el('span', { class: 'cd-fill' });
      const sweep = el('span', { class: 'cd-sweep' });
      const item = el('span', { class: 'cd-group', 'data-group': g.group, title: GROUP_NAMES[g.group] ?? g.group }, el('span', { class: 'cd-icon' }, GROUP_ICONS[g.group] ?? g.group.slice(0, 2), sweep), el('span', { class: 'cd-track' }, fill));
      item.style.setProperty('--cdg-x', `var(--cdg-x-${g.group})`); // K2: clip of its icon in the client's sheet
      return { item, fill, sweep, last: '' };
    });
    ui.cdSpells = el('span', { class: 'cd-spells' });
    ui.cdSpellsKey = '';
    ui.cdBar.replaceChildren(...ui.cdItems.map((x) => x.item), el('span', { class: 'cd-sep' }), ui.cdSpells);
  }
  cooldownGroups(blocked).forEach((g, i) => {
    const x = ui.cdItems[i];
    const frac = g.totalMs > 0 ? g.leftMs / g.totalMs : 0;
    const k = frac.toFixed(3);
    if (k === x.last) return;
    x.last = k;
    x.fill.style.width = `${(frac * 100).toFixed(1)}%`;
    x.sweep.style.setProperty('--cd-deg', `${(frac * 360).toFixed(0)}deg`);
    x.item.classList.toggle('busy', frac > 0);
    x.item.title = `${GROUP_NAMES[g.group] ?? g.group}${g.leftMs > 0 ? `: ${(g.leftMs / 1000).toFixed(1)} s` : ': livre'}`;
  });
  const cooling = spellsCooling(state);
  const key = cooling.map((c) => c.id).join();
  if (key !== ui.cdSpellsKey) {
    ui.cdSpellsKey = key;
    ui.cdSpellEls = cooling.map((c) => {
      const sweep = el('span', { class: 'cd-sweep' });
      return { sweep, span: el('span', { class: 'cd-spell', title: SPELLS[c.id]?.name ?? c.id }, el('img', { src: spellIconUrl(c.id), alt: '' }), sweep) };
    });
    ui.cdSpells.replaceChildren(...ui.cdSpellEls.map((x) => x.span));
  }
  cooling.forEach((c, i) => ui.cdSpellEls[i].sweep.style.setProperty('--cd-deg', `${((c.leftMs / c.totalMs) * 360).toFixed(0)}deg`));
}

// One slot of the hotkey bar (M15, M23.6): the bottom bar and the side action
// bars (K2) are views of the same slot; click uses, right click = menu, drag edits.
function hotkeySlot(x) {
  const b = el('button', { type: 'button', class: `hk${x.empty ? ' empty' : ''}${x.auto ? ' auto' : ''}`, 'data-hk-slot': x.i, 'data-hk-empty': x.empty ? '1' : '0' });
  b.onclick = () => act('useHotkey', { i: x.i });
  b.oncontextmenu = (e) => { e.preventDefault(); hotkeyMenu(e, x); };
  if (!x.empty) b.append(hotbarEntryIcon(x));
  if (x.kind === 'item') b.dataset.id = x.id; // item tooltip (M23.4)
  if (x.cond?.minCreatures > 1) b.append(el('span', { class: 'min' }, `${x.cond.minCreatures}+`));
  const cd = el('span', { class: 'cd' });
  const secs = el('span', { class: 'secs' });
  const count = el('span', { class: 'count' });
  b.append(cd, secs, count, el('span', { class: 'key' }, x.key));
  return { b, cd, secs, count, last: '' };
}

function drawHotbar() {
  const hv = snap.hotbar;
  drawCooldownBar(hv.groups ?? []);
  const sides = ui.actionSides && ui.actionbarShown !== 'baixo';
  const key = JSON.stringify([hv.slots.map((x) => [x.kind, x.id, x.auto, x.cond]), hv.custom, sides]);
  if (key !== ui.hotbarKey) {
    ui.hotbarKey = key;
    ui.hotbarSlots = hv.slots.map(hotkeySlot);
    const head = el('div', { class: 'hotbar-head' },
      el('small', {}, hv.custom ? 'Barra de atalhos (sua ordem = prioridade)' : 'Barra de atalhos (padrão automático)'),
      el('button', { type: 'button', class: 'mini', title: 'Editor de hotkeys (Ctrl+K)', onclick: () => openHotkeys() }, 'editar'));
    ui.hotbar.replaceChildren(head, el('div', { class: 'hk-row' }, ui.hotbarSlots.map((s) => s.b)));
    // K2: the side action bars, the same slots split in two (ACTION_BAR_SLOTS)
    ui.sideSlots = sides ? hv.slots.map(hotkeySlot) : [];
    if (ui.actionSides) for (const side of ['left', 'right']) ui.actionSides[side].replaceChildren(...ui.sideSlots.slice(...ACTION_BAR_SLOTS[side]).map((s) => s.b));
  }
  // every frame: cooldown sweep, seconds left, counts, blocked slots
  hv.slots.forEach((x, i) => {
    for (const s of [ui.hotbarSlots[i], ui.sideSlots[i]]) {
      if (!s) continue;
      const secs = x.leftMs > 0 ? Math.ceil(x.leftMs / 1000) : 0;
      const frac = x.totalMs > 0 ? x.leftMs / x.totalMs : 0;
      const k = `${secs}|${frac.toFixed(2)}|${x.count ?? ''}|${x.problem ?? ''}`;
      if (k === s.last) continue;
      s.last = k;
      // H4: game.css draws the sweep (conic gradient, or the skin's frame strip) from these
      s.cd.classList.toggle('busy', frac > 0);
      s.cd.style.setProperty('--cd-deg', `${(frac * 360).toFixed(0)}deg`);
      s.cd.style.setProperty('--cd-frame', (frac * 100).toFixed(0));
      s.secs.textContent = secs > 0 ? String(secs) : '';
      s.count.textContent = x.kind === 'item' ? String(x.count) : '';
      s.b.classList.toggle('blocked', !x.empty && Boolean(x.problem));
      if (x.kind === 'item') s.b.dataset.title = slotTitle(x); else s.b.title = slotTitle(x);
    }
  });
  const msg = hv.msg ?? '';
  if (ui.hotbarMsg.textContent !== msg) ui.hotbarMsg.textContent = msg;
}

// What follows the pointer while dragging a hotkey (M23.6).
function hotkeyGhost(p) {
  if (p.from === 'none') return el('div', { class: 'hk' }, el('span', { class: 'hk-none' }, '∅'));
  const ref = p.from === 'slot' ? snap.hotbar.slots[p.slot] : p.ref;
  if (!ref || ref.empty) return null;
  return el('div', { class: 'hk' }, ref.kind === 'item' ? Object.assign(spriteCanvas(ITEMS[ref.id].assetKey, 2), { className: 'sprite hk-icon' }) : el('img', { class: 'hk-icon', src: spellIconUrl(ref.id), alt: '' }));
}

// Right click on the hotkey bar (M23.6): "Editar hotkeys" and "Remover".
function hotkeyMenu(e, x) {
  ui.hkMenu?.remove();
  const close = () => { ui.hkMenu?.remove(); ui.hkMenu = null; };
  ui.hkMenu = el('div', { class: 'hk-menu', role: 'menu' },
    el('button', { type: 'button', role: 'menuitem', onclick: () => { close(); openHotkeys(x.i); } }, 'Editar hotkeys'),
    x.empty ? null : el('button', { type: 'button', role: 'menuitem', onclick: () => { close(); act('hotkeyClear', { slot: x.i }); } }, `Remover (${x.key})`));
  ui.hkMenu.style.left = `${Math.min(e.clientX, innerWidth - 170)}px`;
  ui.hkMenu.style.top = `${Math.max(4, e.clientY - 70)}px`;
  document.body.append(ui.hkMenu);
  setTimeout(() => document.addEventListener('pointerdown', (ev) => { if (!ui.hkMenu?.contains(ev.target)) close(); }, { once: true }));
}

// The editor of hotkeys (M23.6): big panel on desktop, its own tab on the phone.
function openHotkeys(slot = null) {
  ui.hotkeyView ??= {};
  if (Number.isInteger(slot)) ui.hotkeyView.sel = slot;
  if (desktop.matches) changeLayout((l) => openWindow(l, 'hotkeys'));
  else { mobileTab = 'hotkeys'; drawTab(true); }
}

function drawHotkeys() {
  ui.hotkeyView ??= {};
  show(...hotkeyEditorView({ state, hv: snap.hotbar, act, sprite: spriteCanvas, spellIcon: spellIconUrl, strategy: strategyBox, view: ui.hotkeyView, redraw: () => drawTab(true) }));
}

// M22.6: Ctrl+H hides/shows every side bar and window (only the game on
// screen); Esc closes the big panel in the middle.
addEventListener('keydown', (e) => {
  if (!ui.sides || !desktop.matches) return;
  if (e.ctrlKey && !e.altKey && !e.metaKey && (e.key === 'k' || e.key === 'K')) { // editor of hotkeys, like the client (M23.6)
    e.preventDefault();
    if (ui.layouts[sceneNow()]?.center === 'hotkeys') changeLayout((l) => closeWindow(l, 'hotkeys'));
    else openHotkeys();
    return;
  }
  if (e.ctrlKey && !e.altKey && !e.metaKey && (e.key === 'h' || e.key === 'H')) {
    e.preventDefault();
    ui.hideAll = !ui.hideAll;
    app.classList.toggle('hide-ui', ui.hideAll);
    return;
  }
  if (e.key === 'Escape' && ui.layouts[sceneNow()]?.center) {
    e.preventDefault();
    const id = ui.layouts[sceneNow()].center;
    changeLayout((l) => closeWindow(l, id));
  }
});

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

// Weapons (M13): what the basic attack does with it.
function weaponText(it) {
  if (it.slot !== 'weapon') return null;
  const w = weaponOf(it.id);
  if (w.type === 'wand') return `dano ${w.min}–${w.max} (${ELEMENT_NAMES[w.element]}) · alcance ${w.range} · +${w.mana} mana por tiro`;
  if (w.type === 'distance') return `distance · ataque ${w.attack}${w.ammo ? ` (com ${w.ammo === 'arrow' ? 'flecha' : 'bolt'})` : ''} · alcance ${w.range}${w.hitBonus ? ` · acerto +${w.hitBonus}%` : ''}`;
  return `melee · ataque ${w.attack}`;
}
const SKILL_TEXT = { sword: 'sword', axe: 'axe', club: 'club', fist: 'fist', distance: 'distance', shielding: 'shielding', magic: 'magic level' };
const ELEMENT_TEXT = { physical: 'físico', fire: 'fogo', earth: 'terra', energy: 'energia', ice: 'gelo', holy: 'sagrado', death: 'morte' };
// "sword +4, magic level +1" and "proteção fogo +8%" of an item (M22.3)
const skillsText = (sk = {}) => Object.entries(sk).map(([k, n]) => `${SKILL_TEXT[k] ?? k} ${n > 0 ? '+' : ''}${n}`).join(', ');
const protText = (pr = {}) => Object.entries(pr).map(([k, n]) => `${ELEMENT_TEXT[k] ?? k} ${n > 0 ? '+' : ''}${n}%`).join(', ');

function statText(it) {
  const f = FOODS[it.id];
  if (f) return `comida · +${f.hp} vida, +${f.mana} mana a cada 2 s por ${mmss(f.durationMs)}`;
  if (it.kind === 'potion') return `poção · ${it.restores === 'hp' ? 'vida' : 'mana'} +${it.min}-${it.max}${it.level ? ` · level ${it.level}` : ''}`;
  if (it.kind === 'rune') return `runa · ${it.charges} ${it.charges === 1 ? 'carga' : 'cargas'} · level ${it.level}, magic level ${it.magicLevel}`; // G2
  if (it.kind === 'ammo') return `munição de ${it.ammoType === 'arrow' ? 'bow' : 'crossbow'} · vai para o quiver`; // Q1
  return [
    it.quiverSlots ? `quiver · guarda ${it.quiverSlots * 100}` : null, // Q1
    weaponText(it),
    it.armor ? `armadura ${it.armor}` : null,
    it.defense ? `defesa ${it.defense}` : null,
    it.skills ? skillsText(it.skills) : null,
    it.protection ? `proteção ${protText(it.protection)}` : null,
    it.level ? `level ${it.level}` : null,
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
  const val = (x, k) => (k === 'attack' ? (x.slot === 'weapon' ? x.attack ?? 0 : 0) : k === 'def' ? (x.armor ?? 0) + (x.defense ?? 0) : (x.skills?.[k] ?? 0));
  const names = { attack: it.slot === 'weapon' && weaponOf(it.id).type === 'wand' ? ' dano médio' : ' ataque', def: ' armadura',
    ...Object.fromEntries(Object.keys(SKILL_TEXT).map((k) => [k, ` ${SKILL_TEXT[k]}`])) };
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
  const sel = ui.sel?.from === 'slot' ? ui.sel.slot : null;
  show(...equipView({
    state, sprite: spriteCanvas, selected: sel, act, inHunt: Boolean(state.huntId), details,
    onSlot: (slot) => { ui.sel = !slot || sel === slot ? null : { from: 'slot', slot }; drawTab(true); },
    onBackpack: () => openStation('bag'),
    below: [
      el('p', { class: 'note' }, `${basicText()} · defesa ${c.defense} · armadura ${c.armorTotal} · mitigação ${c.mitigation}%` +
        (Object.keys(c.skills ?? {}).length ? ` · ${skillsText(c.skills)}` : '')),
      tierEffectsLine(),
    ],
  }));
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
  const grid = containerGrid(state.inventory, { cols: bodyCols(), sprite: spriteCanvas, capacity: vw.bag.size, isSelected: isSel,
    onpick: (e) => { ui.sel = isSel(e) ? null : { from: 'bag', id: e.id, tier: tierOf(e) }; drawTab(true); } });
  const entry = state.inventory.find(isSel);
  const id = entry?.id ?? null;
  const tier = entry ? tierOf(entry) : 0;
  const it = id && ITEMS[id];
  const onBar = it && state.hotbar?.slots.some((e) => e?.kind === 'item' && e.id === id);
  const buttons = it ? [
    it.kind === 'equipment' ? el('button', { type: 'button', disabled: Boolean(fact(id, tier).equipProblem), onclick: () => { ui.sel = null; act('equip', { id, tier }); } }, 'Equipar') : null,
    fact(id, tier).usable ? el('button', { type: 'button', title: fact(id, tier).useProblem ?? '', onclick: () => act('useItem', { id }) }, it.kind === 'food' ? 'Comer' : 'Usar') : null,
    fact(id, tier).usable ? el('button', { type: 'button', onclick: () => act(onBar ? 'removeItemFromHotbar' : 'addItemToHotbar', { id }) }, onBar ? 'Tirar da barra' : 'Pôr na barra') : null,
    lootListButton(id),
    el('button', { type: 'button', onclick: () => { ui.sel = null; act('discard', { id, count: Infinity, tier }); } }, 'Jogar fora'),
  ] : [];
  const fv = snap.forge;
  show(
    el('div', { class: 'container-head' }, el('b', {}, `${fmt(state.gold)} gold`), el('span', { class: 'grow' }), el('small', {}, `${vw.bag.used}/${vw.bag.size}`)),
    grid,
    it ? details(id, buttons, { tier }) : null,
    el('p', { class: `forge-line${fv.dustFull ? ' full' : ''}` },
      `${FORGE_NAMES.dust} ${fv.dust}/${fv.dustLimit} · ${FORGE_NAMES.sliver} ${fv.slivers} · ${FORGE_NAMES.core} ${fv.cores}`));
}

// ---------------------------------------------------------------------------
// Potions bar and shop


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
  return containerGrid(list, { cols: bodyCols(), sprite: spriteCanvas, isSelected: (e) => same(picked, e), onpick: (e) => { onpick(ref(e)); drawTab(true); } });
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
  const inHunt = Boolean(state.huntId); // in the hunt only Conversão; the engine refuses the rest too
  if (inHunt && f.sub !== 'convert') { f.sub = 'convert'; f.a = f.b = null; }
  const head = el('div', { class: 'forge-head' },
    el('b', {}, FORGE_NAMES.forge),
    el('p', { class: `forge-line${fv.dustFull ? ' full' : ''}` },
      `${FORGE_NAMES.dust} ${fmt(fv.dust)}/${fmt(fv.dustLimit)} · ${FORGE_NAMES.sliver} ${fmt(fv.slivers)} · ${FORGE_NAMES.core} ${fmt(fv.cores)} · ${fmt(state.gold)} gold`),
    fv.dustFull ? el('small', { class: 'cmp' }, `${FORGE_NAMES.dust} no limite: o que cair agora se perde. Use ou aumente o limite na Conversão.`) : null);
  const subs = el('div', { class: 'subtabs' }, Object.entries(FORGE_SUBS).map(([k, n]) =>
    el('button', { type: 'button', class: f.sub === k ? 'on' : '', disabled: inHunt && k !== 'convert', title: inHunt && k !== 'convert' ? 'Só no lobby' : null, onclick: () => { f.sub = k; f.a = f.b = null; f.msg = null; drawTab(true); } }, n)));
  const huntNote = inHunt ? el('small', { class: 'cmp' }, 'Na hunt só a Conversão. Fusão e Transferência ficam no lobby.') : null;
  const result = f.msg ? el('p', { class: `forge-result ${f.msg.kind}` }, f.msg.text) : null;
  let body;
  if (f.sub === 'convert') body = forgeConvert(fv);
  else if (f.sub === 'transfer') body = f.conv ? forgeConvTransfer(f) : forgeTransfer(f);
  else body = f.conv ? forgeConvFusion(f) : forgeFusion(f);
  const conv = f.sub !== 'convert'
    ? checkbox(`Convergence (só classe ${CONVERGENCE_CLASS})`, f.conv, (v) => { f.conv = v; f.a = f.b = null; f.msg = null; }) : null;
  return el('section', { class: 'forge-panel' }, head, subs, huntNote, conv, result, ...[body].flat());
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
  ui.shopView ??= {};
  // in the big panel Comprar and Vender sit side by side: half the width each (M22.6)
  const wide = desktop.matches && ui.wins.shop?.root.classList.contains('center');
  const cols = wide ? containerColumns(Math.floor(((ui.tabBody?.clientWidth || 900) - 40) / 2)) : bodyCols();
  // Vender tudo (M23.2): the big panel on desktop; on the phone inside the Loja tab
  if (ui.shopView.sellAll) { drawSellAll(() => { ui.shopView.sellAll = false; drawTab(true); }); return; }
  const openSellAll = () => {
    if (desktop.matches) changeLayout((l) => openWindow(l, 'sellall'));
    else { ui.shopView.sellAll = true; drawTab(true); }
  };
  show(...shopView({ state, act, cmd, sprite: spriteCanvas, fact, statText, itemName, redraw: () => drawTab(true), cols, view: ui.shopView, openSellAll, blessings: snap.blessings }));
}

function drawSellAll(close) {
  ui.sellAllView ??= {};
  show(...sellAllView({ state, act, sprite: spriteCanvas, itemName, view: ui.sellAllView, redraw: () => drawTab(true), close }));
}

// Ajustes (M21.1): potions, refill and automation, a window of its own.
function drawSettings() {
  ui.settingsView ??= {};
  ui.settingsView.redraw = () => drawTab(true);
  show(...settingsView({ state, act, sprite: spriteCanvas, view: ui.settingsView }));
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
      el('button', { type: 'button', title: 'Zera o painel de sessão', onclick: () => act('resetSession', { scope: 'all' }) }, 'zerar sessão')) : null,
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
    desktop.matches ? el('div', { class: 'row' }, el('span', { class: 'grow' }, 'Zoom'), Object.entries(ZOOM_MODES).map(([k, label]) =>
      el('button', { type: 'button', class: zoomMode() === k ? 'on' : '', title: k === 'auto' ? 'O maior zoom inteiro que ainda mostra 15×11 SQM; o resto da tela mostra mais mapa' : 'Zoom fixo (limitado ao que mostra pelo menos 15×11 SQM)',
        onclick: () => pref('zoom', k) }, label))) : null,
    desktop.matches ? el('div', { class: 'row' }, el('span', { class: 'grow' }, 'Barra de atalhos'), Object.entries(ACTIONBAR_MODES).map(([k, label]) =>
      el('button', { type: 'button', class: actionbarMode() === k ? 'on' : '', title: 'Onde ficam os 12 atalhos. Só muda a tela: os mesmos atalhos, o mesmo uso automático.',
        onclick: () => pref('actionbar', k) }, label))) : null,
    desktop.matches && ui.view ? el('p', { class: 'note' }, `Escala ${ui.view.k}× · ${Math.floor(ui.view.devW / (32 * ui.view.k))}×${Math.floor(ui.view.devH / (32 * ui.view.k))} SQM visíveis. Pixels sempre inteiros, sem faixas pretas.`) : null,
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

// "Não pegar este item" / "Voltar a pegar" (loot list, M23.3); null for gold.
function lootListButton(id) {
  if (!canBlacklist(id)) return null;
  const on = isBlacklisted(state, id);
  return el('button', { type: 'button', name: 'loot-list', title: on ? 'Está na lista negra de loot (Ajustes)' : 'Fica no corpo: não vai para a mochila', onclick: () => act('setLootBlacklist', { id, on: !on }) }, on ? 'Voltar a pegar' : 'Não pegar este item');
}

function drawLoot(vw) {
  const list = state.session.loot ?? [];
  const ig = vw.session.ignored;
  const sel = ui.sel?.from === 'loot' && list.some((e) => e.id === ui.sel.id) ? ui.sel : null;
  const pick = (e) => { ui.sel = sel?.id === e.id ? null : { from: 'loot', id: e.id }; drawTab(true); };
  const toggle = (e) => { if (canBlacklist(e.id)) act('setLootBlacklist', { id: e.id, on: !isBlacklisted(state, e.id) }); };
  if (!desktop.matches) ui.lootReset ??= resetControl({ scope: 'loot', act }); // phone: in the tab (desktop: window title)
  show(el('div', { class: 'container-head' }, el('b', {}, `${fmt(vw.session.gold)} gold`), el('small', {}, 'na sessão'), desktop.matches ? null : el('span', { class: 'grow' }), desktop.matches ? null : ui.lootReset),
    containerGrid(list, { cols: bodyCols(), sprite: spriteCanvas, fillRow: true, isSelected: (e) => sel?.id === e.id, onpick: pick, oncontext: toggle,
      title: (e) => `${fmt(e.count)}x ${ITEMS[e.id].name} · ${fmt(e.value)} gold no total${isBlacklisted(state, e.id) ? ' · na lista negra' : ''} · clique direito: ${isBlacklisted(state, e.id) ? 'voltar a pegar' : 'não pegar'}` }),
    sel ? el('div', { class: 'row' }, el('b', {}, ITEMS[sel.id].name), lootListButton(sel.id)) : null,
    ig?.items ? el('p', { class: 'note', name: 'loot-ignored' }, `Ignorado: ${fmt(ig.items)} ${ig.items === 1 ? 'item' : 'itens'}, valor ${fmt(ig.value)} gold`) : null,
    list.length ? null : el('p', { class: 'note' }, 'Nada saqueado nesta sessão ainda.'));
}

// Target priority (saved) on top; a click on a creature attacks it, a second
// click goes back to the priority.
function drawBattle(vw) {
  const list = vw.map.creatures;
  const t = { ...DEFAULT_TARGETING, ...state.settings.targeting };
  // the head is built once and kept: redrawn on every hit, an open list would close
  if (!ui.battleHead) {
    ui.battleOrder = el('select', { name: 'target-order', title: 'Qual criatura atacar primeiro', onchange: (e) => act('setTargeting', { order: e.target.value }) },
      Object.entries(TARGET_ORDERS).map(([k, name]) => el('option', { value: k }, name)));
    ui.battleSpecial = el('input', { type: 'checkbox', name: 'target-special', onchange: (e) => act('setTargeting', { special: e.target.checked }) });
    ui.battleHead = el('div', { class: 'battle-prio' }, ui.battleOrder,
      el('label', { title: 'Mini boss e boss, depois fiendish, depois influenciadas (mais stacks primeiro)' }, ui.battleSpecial, ' Especiais primeiro'));
  }
  ui.battleOrder.value = t.order;
  ui.battleSpecial.checked = t.special;
  const body = list.length ? el('ul', { class: 'battle' }, list.map((c) => el('li', { class: `${c.fighting ? 'target' : ''}${c.attacking ? ' attacking' : ''}${c.locked ? ' locked' : ''}`, title: c.locked ? 'Clique para voltar à prioridade' : 'Clique para atacar', onclick: () => act('attackCreature', { uid: c.locked ? null : c.uid }) },
    spriteCanvas(c.assetKey, 1),
    el('div', {}, el('span', c.elite ? { style: `color:${MINIBOSS_COLOR}` } : {}, c.name), forgeBadgeEl(cat, c), // mini boss: name only, in pink (M22.5); forge marker as on the map (D2)
      el('div', { class: 'track' }, el('div', { class: 'fill', style: `width:${pct(c.hp / c.maxHp)}` }))))))
    : el('p', { class: 'note' }, 'Nenhuma criatura à vista.');
  if (ui.tabBody.firstChild === ui.battleHead && ui.tabBody.children.length === 2) ui.tabBody.lastChild.replaceWith(body);
  else show(ui.battleHead, body);
}

// ---------------------------------------------------------------------------
// Start: listens to the game through the transport (src/main.js).

export async function startGame(t) {
  transport = t;
  installTooltips(document.body, { stateOf: () => state, act }); // item balloon (M23.4)
  installHotkeyDrag(document.body, { act, isUsable: (id) => ['potion', 'food'].includes(ITEMS[id]?.kind) && (snap?.hotbar?.choices ? [...snap.hotbar.choices.potions, ...snap.hotbar.choices.foods].includes(id) : true), ghostOf: hotkeyGhost }); // M23.6
  cat = await loadCatalog();
  useSpellCatalog(cat);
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
