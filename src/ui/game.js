// M1 game screen. Only draws the state and forwards clicks to the engine:
// every game rule lives in src/engine/ and src/data/.
import { createCharacter, selectHunt, resetSession, step, view, MAX_FRAME_MS, equip, unequip, discard, setAutoEquip, equipProblem, buy, sell, setSetting, potionProblem, itemName, useHotkey, setHotkey, moveHotkey, setHotkeyAuto, setHotkeyCond, resetHotbar, hotbarView, useItem, addItemToHotbar, removeItemFromHotbar } from '../engine/engine.js';
import { isUsable, itemProblem } from '../engine/hotbar.js';
import { FOODS } from '../data/food.js';
import { spellIconUrl } from './spell-icons.js';
import { HOTBAR_KEYS, TARGETS, MIN_CREATURES_MAX } from '../data/hotbar.js';
import { SPELLS } from '../data/spells.js';
import {
  forgeView, fusionQuote, fuse, transferQuote, transfer, convergenceFusionQuote, convergenceFuse,
  convergenceTransferQuote, convergenceTransfer, convertDustToSlivers, convertSliversToCore, raiseDustLimit,
} from '../engine/forge.js';
import { tierEffectsView, itemTierEffect } from '../engine/tier-effects.js';
import { spellsView } from '../engine/spells.js';
import { GROUP_NAMES, ELEMENT_NAMES, SPELL_HEAL_BELOW, SPELL_MANA_RESERVE } from '../data/spells.js';
import { spendsMana, basicAttackRange } from '../engine/engine.js';
import { weaponOf } from '../data/weapons.js';
import { NAMES as FORGE_NAMES, DUST_TO_SLIVERS, SLIVERS_TO_CORE, DUST_LIMIT_MAX, DUST_LIMIT_STEP, CONVERGENCE_CLASS, TRANSFER_MIN_TIER } from '../data/forge.js';
import { SHOP_SELLS } from '../data/shop.js';
import { offline, OFFLINE_SUMMARY_MS } from '../engine/engine.js';
import { offlineMaxMs } from '../engine/engine.js';
import { applyTuning, cleanTuning, tuningGroups } from '../data/tuning.js';
import { serialize, deserialize, SAVE_KEY } from '../save/save.js';
import { ITEMS, SLOTS, SLOT_NAMES } from '../data/items.js';
import { VOCATIONS, SKILL_NAMES } from '../data/vocations.js';
import { loadCatalog, drawRef } from './asset-renderer.js';
import { resolve } from '../assets/catalog.mjs';
import { createMapView } from './map-view.js';
import { VERSION } from '../version.js';
import { createViewport, SCALE_MODES } from './viewport.js';

document.querySelector('.credits')?.prepend(`Versão ${VERSION} · `);

// Numbers edited on the Ajustes tab (kept in this browser, not in the save).
const TUNING_KEY = 'idle-v1.tuning';
let tuning = {};
try { tuning = applyTuning(JSON.parse(localStorage.getItem(TUNING_KEY) ?? '{}')); } catch { tuning = applyTuning({}); }
function setTuning(next) {
  tuning = applyTuning(next);
  if (Object.keys(tuning).length) localStorage.setItem(TUNING_KEY, JSON.stringify(tuning));
  else localStorage.removeItem(TUNING_KEY);
}

const app = document.getElementById('app');
const cat = await loadCatalog();
let state = null;
let speed = 1;
let lastFrame = 0;
let tab = 'hunts';
let animFrame = 0;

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
  const start = () => {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    state = createCharacter({ name: name.value, vocation: chosen, seed });
    save();
    showGame();
  };
  app.replaceChildren(el('section', { class: 'panel create' },
    el('h1', {}, 'Novo personagem'),
    el('label', { class: 'name' }, 'Nome', name),
    el('div', { class: 'vocs' }, cards),
    el('button', { class: 'go', type: 'button', onclick: start }, 'Começar')));
  name.focus();
}

// ---------------------------------------------------------------------------
// Game screen

const ui = {};
const TABS = ['hunts', 'equip', 'bag', 'forge', 'shop', 'skills', 'spells', 'log', 'game', 'tuning'];
const TAB_NAMES = { hunts: 'Hunts', equip: 'Equip.', bag: 'Mochila', forge: 'Forja', shop: 'Loja', skills: 'Skills', spells: 'Magias', log: 'Log', game: 'Jogo', tuning: 'Ajustes' };

function bar(kind, iconKey, label) {
  const fill = el('div', { class: 'fill' });
  const txt = el('div', { class: 'txt' });
  const icon = iconKey ? spriteCanvas(iconKey, 1) : el('div', { class: 'label' }, label);
  if (iconKey) icon.style.width = icon.style.height = '18px';
  return { root: el('div', { class: `bar ${kind}` }, icon, el('div', { class: 'track' }, fill, txt)), fill, txt };
}

function showGame() {
  app.className = 'playing';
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
  ui.death = el('div', { class: 'death hidden' });
  ui.map = createMapView(cat);
  ui.lastTarget = null;
  ui.hotbar = el('div', { class: 'hotbar' });
  ui.hotbarMsg = el('div', { class: 'hotbar-msg' });
  ui.hotbarEdit = el('div', { class: 'hotbar-edit hidden' });
  ui.hotbarKey = '';
  // lobby (M19): where the character stands before choosing a hunt; the map
  // shows only during a hunt
  ui.world = el('div', { class: 'world' }, ui.map.canvas);
  ui.lobby = el('div', { class: 'lobby hidden' });
  ui.lobbyKey = '';
  ui.toLobby = el('button', { type: 'button', class: 'to-lobby hidden', onclick: () => { state = selectHunt(state, null); save(); draw(); } }, 'Voltar ao lobby');
  const arena = el('section', { class: 'panel arena' }, el('div', { class: 'status-row' }, ui.status, ui.toLobby), ui.world, ui.lobby, ui.death,
    ui.hotbar, ui.hotbarMsg, ui.hotbarEdit);

  ui.session = el('div', { class: 'session' });
  ui.speedBtns = [1, 5, 20].map((x) => el('button', { type: 'button', onclick: () => { speed = x; drawSpeed(); } }, `${x}x`));
  const sess = el('section', { class: 'panel' }, ui.session,
    el('div', { class: 'speed' }, 'velocidade (teste):', ui.speedBtns,
      el('button', { type: 'button', title: 'Zera o painel de sessão', onclick: () => { state = resetSession(state); } }, 'zerar')));

  ui.tabBtns = TABS.map((t) => el('button', { type: 'button', onclick: () => { tab = t; ui.sel = null; drawTab(true); } }, TAB_NAMES[t]));
  ui.tabBtns.forEach((b, i) => (b.dataset.tab = TABS[i]));
  ui.tabBody = el('div');
  ui.tabsRow = el('div', { class: 'tabs' }, ui.tabBtns);
  const side = el('section', { class: 'panel side' }, ui.tabsRow, ui.tabBody);

  ui.parts = { top, arena, sess, side, statusRow: arena.firstChild };
  arrange();
  ui.lastFx = state.fxSeq;
  ui.lastKey = '';
  drawSpeed();
  drawTab(true);
  draw();
}

// ---------------------------------------------------------------------------
// M20.1: the frame. Desktop (>= 1024 px wide) puts the same panels in a
// full-screen grid: side bars of 176 px, the scene with a thin top bar and the
// scaled viewport, the hotkey row and the console row under it. Narrower
// screens keep the phone layout exactly as before.

const desktop = matchMedia('(min-width: 1024px)');
desktop.addEventListener('change', () => { if (ui.parts) arrange(); });
const PREFS_KEY = 'idle-v1.prefs'; // personal preferences of this browser (not game data)
let prefs = {};
try { prefs = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') ?? {}; } catch { prefs = {}; }
function setPref(k, v) {
  prefs = { ...prefs, [k]: v };
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* private mode */ }
}
const scaleMode = () => (prefs.scale === 'integer' ? 'integer' : 'fill');
const credits = document.querySelector('.credits');

function sidebar(side, wide, ...children) {
  return el('aside', { class: 'sidebar', 'data-side': side }, el('div', { class: `sbar${wide ? ' wide' : ''}` }, ...children));
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

function arrange() {
  const { top, arena, sess, side, statusRow } = ui.parts;
  const optionsBtn = ui.tabBtns[TABS.indexOf('game')];
  ui.viewport?.stop();
  ui.viewport = null;
  if (desktop.matches) {
    document.documentElement.classList.add('framed');
    ui.sceneName ??= el('span', { class: 'scene-name' });
    ui.fullBtn ??= el('button', { type: 'button', class: 'icon', title: 'Tela cheia', onclick: toggleFullscreen }, '⛶');
    ui.fullBtn.hidden = !document.fullscreenEnabled;
    optionsBtn.textContent = 'Opções';
    const menu = el('nav', { class: 'menu' }, ui.tabBtns.filter((b) => b !== optionsBtn));
    const topbar = el('div', { class: 'topbar' }, ui.sceneName, menu, el('span', { class: 'grow' }), ui.toLobby, ui.fullBtn, optionsBtn);
    const box = el('div', { class: 'viewport' }, ui.world, ui.lobby, ui.death);
    const area = el('div', { class: 'viewport-area' }, box);
    const scene = el('section', { class: 'scene' }, topbar, area);
    const shortcuts = el('section', { class: 'shortcuts' }, ui.hotbar, ui.hotbarMsg, ui.hotbarEdit);
    const consoleRow = el('section', { class: 'console' }, ui.status, sess);
    side.replaceChildren(ui.tabBody);
    const left = sidebar('left', false, top);
    // two bars side by side: Loja and Forja need the width until the windows of M20.3
    const right = sidebar('right', true, side, credits ?? '');
    app.className = 'playing frame';
    app.replaceChildren(left, scene, shortcuts, consoleRow, right);
    ui.viewport = createViewport(area, box, { mode: scaleMode, onScale: (sc) => ui.map.resize(sc * (devicePixelRatio || 1)) });
  } else {
    document.documentElement.classList.remove('framed');
    optionsBtn.textContent = TAB_NAMES.game;
    ui.tabsRow.replaceChildren(...ui.tabBtns);
    side.replaceChildren(ui.tabsRow, ui.tabBody);
    statusRow.replaceChildren(ui.status, ui.toLobby);
    arena.replaceChildren(statusRow, ui.world, ui.lobby, ui.death, ui.hotbar, ui.hotbarMsg, ui.hotbarEdit);
    sess.style.removeProperty('display');
    app.className = 'playing';
    app.replaceChildren(top, arena, sess, side);
    if (credits) document.body.insertBefore(credits, app.nextSibling);
    ui.map.resize();
  }
}

// A hunt to choose (lobby and Hunts tab): level range, creatures, boss (M19).
function huntCard(h) {
  const range = !h.maxLevel ? `level ${h.minLevel}+` : h.maxLevel > h.minLevel ? `level ${h.minLevel} a ${h.maxLevel}` : `level ${h.minLevel}`;
  return el('button', {
    type: 'button', class: `hunt${h.current ? ' on' : ''}${h.unlocked ? '' : ' locked'}${h.recommended ? ' best' : ''}`, disabled: !h.unlocked,
    onclick: () => { state = selectHunt(state, h.id); save(); draw(); },
  }, el('div', {},
    el('b', {}, h.name, h.recommended ? el('span', { class: 'tag' }, 'recomendada') : null),
    el('small', {}, h.unlocked ? range : `bloqueada: precisa de level ${h.minLevel}`),
    el('small', {}, h.monsters.map((m) => m.name).join(', '), h.boss ? ` · chefe ${h.boss.name}` : '')),
  el('div', { class: 'icons' }, h.monsters.map((m) => spriteCanvas(m.assetKey, 2)), h.boss ? spriteCanvas(h.boss.assetKey, 2) : null));
}

const LOBBY_TABS = [['equip', 'Equipamento'], ['bag', 'Mochila'], ['shop', 'Loja'], ['forge', 'Forja'], ['spells', 'Magias']];
function drawLobby(vw) {
  const p = state.player;
  const key = `${p.level}|${state.gold}|${state.inventory.length}|${JSON.stringify(state.equipment)}|${tab}`;
  if (key === ui.lobbyKey) return;
  ui.lobbyKey = key;
  const hunts = vw.hunts;
  const best = hunts.find((h) => h.recommended);
  const open = hunts.filter((h) => h.unlocked);
  const next = hunts.find((h) => !h.unlocked);
  const gear = SLOTS.map((slot) => state.equipment[slot]).filter(Boolean);
  ui.lobby.replaceChildren(
    el('div', { class: 'lobby-head' },
      spriteCanvas(vw.vocation.assetKey, 4),
      el('div', {}, el('h2', {}, 'Lobby'),
        el('small', {}, `${p.name}, level ${p.level} ${vw.vocation.name} · ${fmt(state.gold)} gold`),
        el('small', {}, best ? `Hunt recomendada para o seu level: ${best.name}.` : ''),
        next ? el('small', {}, `Próxima hunt: ${next.name} no level ${next.minLevel}.`) : null),
      el('div', { class: 'lobby-gear' }, gear.map((id) => spriteCanvas(ITEMS[id].assetKey, 2)))),
    el('div', { class: 'lobby-links' }, LOBBY_TABS.map(([t, label]) =>
      el('button', { type: 'button', class: tab === t ? 'on' : '', onclick: () => { tab = t; ui.sel = null; drawTab(true); ui.lobbyKey = ''; draw(); if (!desktop.matches) ui.tabBody.closest('.side')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, label))),
    el('h3', {}, 'Escolha a hunt'),
    el('div', { class: 'hunts' }, [...open].reverse().map(huntCard), next ? huntCard(next) : null));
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

function drawSpeed() {
  ui.speedBtns.forEach((b, i) => b.classList.toggle('on', [1, 5, 20][i] === speed));
}

function setBar(b, value, max, text) {
  b.fill.style.width = pct(max ? value / max : 0);
  b.txt.textContent = text;
}

function draw() {
  const vw = view(state);
  const p = state.player;
  ui.who.replaceChildren(p.name, ' ', el('span', {}, `Level ${p.level} ${vw.vocation.name}`));
  setBar(ui.hp, p.hp, vw.maxHp, `${fmt(Math.max(0, p.hp))} / ${fmt(vw.maxHp)}`);
  setBar(ui.mana, p.mana, vw.maxMana, `${fmt(p.mana)} / ${fmt(vw.maxMana)}`);
  setBar(ui.xp, vw.xpProgress, 1, `${pct(vw.xpProgress)} · faltam ${fmt(vw.xpNextLevel - p.xp)} XP`);

  ui.status.textContent = vw.status;
  const inLobby = !state.huntId;
  ui.world.classList.toggle('hidden', inLobby);
  ui.lobby.classList.toggle('hidden', !inLobby);
  ui.toLobby.classList.toggle('hidden', inLobby);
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

// Redraws the open tab only when what it shows has changed.
function drawTab(force, vw = view(state)) {
  ui.tabBtns.forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  const dustFull = forgeView(state).dustFull;
  ui.tabBtns.forEach((b) => b.classList.toggle('alert', b.dataset.tab === 'forge' && dustFull));
  let key;
  if (tab === 'hunts') key = `h${state.player.level}|${state.huntId}|${vw.boss && [vw.boss.fighting, vw.boss.kills]}|${vw.room && [vw.room.n, vw.room.cleared]}`;
  else if (tab === 'tuning') key = `t${JSON.stringify(tuning)}|${ui.tuneMsg ?? ''}`;
  else if (tab === 'game') key = `g${Math.floor(Date.now() / 5000)}|${ui.gameMsg ?? ''}`;
  else if (tab === 'skills') key = `s${JSON.stringify(state.player.skills)}`;
  else if (tab === 'spells') key = `m${JSON.stringify(spellsView(state).map((x) => [x.min, x.max, x.problem, x.on, Math.ceil(x.waitMs / 1000)]))}`;
  else if (tab === 'forge') key = `f${JSON.stringify([state.equipment, state.equipmentTier, state.inventory, state.gold, state.forge, ui.forge])}`;
  else if (tab === 'equip' || tab === 'bag' || tab === 'shop') key = `${tab}${JSON.stringify([state.equipment, state.equipmentTier, state.inventory, state.gold, state.forge, state.settings, state.player.level, ui.sel])}`;
  else key = `l${state.log.length}|${state.log.at(-1)?.t}|${state.log.at(-1)?.text}`;
  if (!force && key === ui.lastKey) return;
  ui.lastKey = key;

  if (tab === 'tuning') {
    drawTuningTab();
  } else if (tab === 'game') {
    drawGameTab();
  } else if (tab === 'hunts') {
    const b = vw.boss;
    // M9: the boss comes after the last room of the hunt
    const r = vw.room;
    const bossCard = b ? el('div', { class: 'boss-card' }, spriteCanvas(b.assetKey, 3),
      el('div', {}, el('b', {}, `Chefe: ${b.name}`), el('small', {}, b.fighting ? 'lutando agora' : `aparece depois da sala ${r?.of ?? 10}`, ` · derrotado ${b.kills}x`)),
      r ? el('div', { class: 'room-pill' }, `Sala ${r.n}/${r.of}`) : null) : null;
    const back = state.huntId ? el('button', { type: 'button', class: 'to-lobby', onclick: () => { state = selectHunt(state, null); save(); draw(); } }, 'Voltar ao lobby') : null;
    show(bossCard, back, el('div', { class: 'hunts' }, vw.hunts.map(huntCard)));
    return;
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
  const list = spellsView(state);
  const rule = el('p', { class: 'note' }, `Uso automático pela barra de atalhos: o personagem percorre a barra do primeiro ao último atalho e usa o que estiver pronto. Cura abaixo de ${pct(SPELL_HEAL_BELOW)} de vida; ataque só com criatura na área e guardando ${pct(SPELL_MANA_RESERVE)} da mana para cura. Magia fora da barra não é usada sozinha. Limites na aba Ajustes.`);
  ui.tabBody.replaceChildren(rule, el('div', { class: 'spells' }, list.map((x) => {
    const status = !x.on ? 'desligada em Ajustes' : x.problem ? x.problem : x.waitMs > 0 ? `pronta em ${Math.ceil(x.waitMs / 1000)} s` : 'pronta';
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
  const set = (cond) => act(setHotkeyCond(state, x.i, cond));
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
    el('small', { class: 'note' }, `Agora: ${condText(x)}. Campo de mana vazio = regra de Ajustes${x.group === 'attack' ? ` (depois de soltar, sobra ${Math.round(SPELL_MANA_RESERVE * 100)}% da mana para cura)` : ''}.`));
}


function drawHotbar() {
  const hv = hotbarView(state);
  const editing = ui.hotbarSel !== undefined && ui.hotbarSel !== null;
  const key = JSON.stringify([hv.slots.map((x) => [x.kind, x.id, x.auto, x.cond]), ui.hotbarSel, hv.custom]);
  if (key !== ui.hotbarKey) {
    ui.hotbarKey = key;
    ui.hotbarSlots = hv.slots.map((x) => {
      const b = el('button', { type: 'button', class: `hk${x.empty ? ' empty' : ''}${x.auto ? ' auto' : ''}${ui.hotbarSel === x.i ? ' sel' : ''}`, draggable: editing ? 'true' : 'false' });
      b.onclick = () => { if (editing) { ui.hotbarSel = x.i; drawHotbar(); } else act(useHotkey(state, x.i)); };
      b.oncontextmenu = (e) => { e.preventDefault(); ui.hotbarSel = x.i; drawHotbar(); };
      b.ondragstart = (e) => e.dataTransfer.setData('text/plain', String(x.i));
      b.ondragover = (e) => e.preventDefault();
      b.ondrop = (e) => { e.preventDefault(); const from = Number(e.dataTransfer.getData('text/plain')); if (Number.isInteger(from) && from !== x.i) { ui.hotbarSel = x.i; act(moveHotkey(state, from, x.i)); } };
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
  const pick = (entry) => act(setHotkey(state, i, entry));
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
    return el('button', { type: 'button', class: `hk-pick${on ? ' on' : ''}${potionProblem(state, id) ? ' locked' : ''}`, title: `${it.name} · level ${it.level}`, onclick: () => pick({ kind: 'item', id, auto: x.auto ?? true }) },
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
      el('button', { type: 'button', class: 'mini', disabled: i === 0, title: 'Sobe a prioridade', onclick: () => { ui.hotbarSel = i - 1; act(moveHotkey(state, i, i - 1)); } }, '◀'),
      el('button', { type: 'button', class: 'mini', disabled: i === HOTBAR_KEYS.length - 1, title: 'Desce a prioridade', onclick: () => { ui.hotbarSel = i + 1; act(moveHotkey(state, i, i + 1)); } }, '▶'),
      x.empty ? null : checkbox('automático', x.auto, (on) => act(setHotkeyAuto(state, i, on))),
      x.empty ? null : el('button', { type: 'button', class: 'mini', onclick: () => pick(null) }, 'limpar'),
      el('button', { type: 'button', class: 'mini', title: 'Volta para a barra que o jogo monta sozinho', onclick: () => act(resetHotbar(state)) }, 'restaurar padrão')),
    x.kind === 'spell' ? strategyBox(x) : null,
    el('small', { class: 'note' }, 'Toque num atalho para escolher o que vai nele (magias, poções, comida). No computador dá para arrastar os atalhos. A ordem da barra é a prioridade do uso automático.'),
    el('h4', {}, 'Magias'), el('div', { class: 'hk-picks' }, spells),
    el('h4', {}, 'Poções'), el('div', { class: 'hk-picks' }, potions),
    el('h4', {}, 'Comida'), el('small', { class: 'note' }, 'No automático, come quando a comida anterior acaba.'), el('div', { class: 'hk-picks' }, foods));
}

addEventListener('keydown', (e) => {
  if (!state || !ui.hotbar || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  const i = HOTBAR_KEYS.indexOf(e.key);
  if (i < 0) return;
  e.preventDefault();
  act(useHotkey(state, i));
});

// ---------------------------------------------------------------------------
// Equipment and bag

function act(next) {
  state = next;
  drawTab(true);
  draw();
}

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
  const { w, min, max } = basicAttackRange(state);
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
  const problem = it.kind === 'equipment' ? equipProblem(state, id) : null;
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
  const auto = el('input', { type: 'checkbox', onchange: (e) => act(setSetting(state, 'autoEquip', e.target.checked)) });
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
    id ? details(id, [el('button', { type: 'button', onclick: () => { ui.sel = null; act(unequip(state, sel)); } }, 'Tirar')], { compare: false, tier: state.equipmentTier[sel] }) : null);
}

// The tier effect of one item, in its description: "Tier 1: Onslaught 0,50% de chance".
const TIER_EFFECT_NAMES = { onslaught: 'Onslaught', ruse: 'Ruse', momentum: 'Momentum', transcendence: 'Transcendence' };
function tierEffectText(it, tier) {
  if (it.kind !== 'equipment') return null;
  const fx = itemTierEffect(it.slot, tier);
  if (!fx) return null;
  const pct = (x) => `${(x * 100).toFixed(2).replace('.', ',')}%`;
  if (fx.effect === 'amplification') return el('small', { class: 'tierfx' }, `Tier ${tier}: Amplification +${pct(fx.bonus)}`);
  const name = TIER_EFFECT_NAMES[fx.effect];
  const off = fx.effect === 'transcendence' && !tierEffectsView(state).transcendenceOn ? ' · desligado em Ajustes' : '';
  return el('small', { class: 'tierfx' }, `Tier ${tier}: ${name} ${pct(fx.chance)} de chance${off}`);
}

// "Onslaught 3,30% · Ruse 1,62% · ..." for the tiered items worn (M10.4)
function tierEffectsLine() {
  const t = tierEffectsView(state);
  const pct = (x) => `${(x * 100).toFixed(2).replace('.', ',')}%`;
  const names = { onslaught: 'Onslaught', ruse: 'Ruse', momentum: 'Momentum', transcendence: t.transcendenceOn ? 'Transcendence' : 'Transcendence (desligado em Ajustes)' };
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
    it.kind === 'equipment' ? el('button', { type: 'button', disabled: Boolean(equipProblem(state, id)), onclick: () => { ui.sel = null; act(equip(state, id, tier)); } }, 'Equipar') : null,
    isUsable(id) ? el('button', { type: 'button', title: itemProblem(state, id) ?? '', onclick: () => act(useItem(state, id)) }, it.kind === 'food' ? 'Comer' : 'Usar') : null,
    isUsable(id) ? el('button', { type: 'button', onclick: () => act(onBar ? removeItemFromHotbar(state, id) : addItemToHotbar(state, id)) }, onBar ? 'Tirar da barra' : 'Pôr na barra') : null,
    el('button', { type: 'button', onclick: () => { ui.sel = null; act(discard(state, id, Infinity, tier)); } }, 'Jogar fora'),
  ] : [];
  const fv = forgeView(state);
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

// Runs a forge action and keeps its result for the screen.
function forgeAct(next, { clear = true } = {}) {
  const f = forgeUi();
  const line = next.log.at(-1);
  const last = next.forge.last;
  const fresh = last && last !== state.forge.last && JSON.stringify(last) !== JSON.stringify(state.forge.last);
  const changed = next.log.length !== state.log.length || line?.text !== state.log.at(-1)?.text;
  f.msg = changed && line ? { text: line.text, kind: line.kind === 'forge' ? (fresh && last.success === false ? (last.protected ? 'warn' : 'bad') : 'good') : 'bad' } : null;
  if (clear && line?.kind === 'forge') { f.a = null; f.b = null; }
  act(next);
}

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
  const fv = forgeView(state);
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
  const q = fusionQuote(state, f.a.id, f.a.tier, opts);
  out.push(checkbox(`1 ${FORGE_NAMES.core} para subir a chance`, f.successCore, (v) => { f.successCore = v; }));
  out.push(checkbox(`1 ${FORGE_NAMES.core} de proteção (se falhar)`, f.protectCore, (v) => { f.protectCore = v; }));
  out.push(quoteBox(q, [
    `${itemName(f.a.id, f.a.tier)} → ${itemName(f.a.id, f.a.tier + 1)}`,
    costLine(q),
    `Chance de sucesso: ${pctTxt(q.success)}` + (q.protection ? ` · proteção na falha: ${pctTxt(q.protection)}` : ''),
    `Na falha, um item ${f.a.tier > 0 ? `cai para o tier ${f.a.tier - 1}` : 'é destruído'}.`,
  ], 'Fundir', () => forgeAct(fuse(state, f.a.id, f.a.tier, opts), { clear: false })));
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
  const q = transferQuote(state, f.a.id, f.a.tier, f.b.id);
  out.push(quoteBox(q, [
    `${itemName(f.a.id, f.a.tier)} → ${itemName(f.b.id, q.toTier)}`,
    costLine(q), 'Nunca falha. A origem é destruída.',
  ], 'Transferir', () => forgeAct(transfer(state, f.a.id, f.a.tier, f.b.id))));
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
  const q = convergenceFusionQuote(state, f.a.id, f.b.id, f.a.tier);
  out.push(quoteBox(q, [
    `${itemName(f.a.id, f.a.tier)} → ${itemName(f.a.id, f.a.tier + 1)}; ${itemName(f.b.id, f.b.tier)} é consumido`,
    costLine(q), 'Convergence nunca falha e não tem bônus.',
  ], 'Fundir (Convergence)', () => forgeAct(convergenceFuse(state, f.a.id, f.b.id, f.a.tier))));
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
  const q = convergenceTransferQuote(state, f.a.id, f.a.tier, f.b.id);
  out.push(quoteBox(q, [
    `${itemName(f.a.id, f.a.tier)} → ${itemName(f.b.id, q.toTier)}`,
    costLine(q), 'Sem perda de tier. Nunca falha. A origem é destruída.',
  ], 'Transferir (Convergence)', () => forgeAct(convergenceTransfer(state, f.a.id, f.a.tier, f.b.id))));
  return out;
}

function forgeConvert(fv) {
  const atMax = fv.dustLimit >= DUST_LIMIT_MAX;
  const row = (title, sub, label, can, run) => el('div', { class: 'details' },
    el('b', {}, title), el('small', {}, sub),
    el('div', { class: 'row' }, el('button', { type: 'button', class: 'primary', disabled: !can, onclick: run }, label)));
  return [
    row(`${DUST_TO_SLIVERS.dust} ${FORGE_NAMES.dust} → ${DUST_TO_SLIVERS.slivers} ${FORGE_NAMES.sliver}`, `Você tem ${fmt(fv.dust)} ${FORGE_NAMES.dust}.`,
      'Converter', fv.dust >= DUST_TO_SLIVERS.dust, () => forgeAct(convertDustToSlivers(state))),
    row(`${SLIVERS_TO_CORE.slivers} ${FORGE_NAMES.sliver} → ${SLIVERS_TO_CORE.cores} ${FORGE_NAMES.core}`, `Você tem ${fmt(fv.slivers)} ${FORGE_NAMES.sliver}.`,
      'Converter', fv.slivers >= SLIVERS_TO_CORE.slivers, () => forgeAct(convertSliversToCore(state))),
    row(`Aumentar o limite de ${FORGE_NAMES.dust}`, atMax ? `Limite máximo (${fmt(DUST_LIMIT_MAX)}).` : `${fmt(fv.dustLimit)} → ${fmt(Math.min(DUST_LIMIT_MAX, fv.dustLimit + DUST_LIMIT_STEP))} por ${fmt(fv.raiseCost)} ${FORGE_NAMES.dust}.`,
      'Aumentar', !atMax && fv.dust >= fv.raiseCost, () => forgeAct(raiseDustLimit(state))),
  ];
}

function drawShop() {
  const st = state.settings;
  // items for other vocations are hidden
  const buyRows = SHOP_SELLS.filter(({ id }) => !ITEMS[id].vocations || ITEMS[id].vocations.includes(state.player.vocation)).map(({ id, price }) => {
    const it = ITEMS[id];
    const problem = it.kind === 'potion' ? potionProblem(state, id) : equipProblem(state, id);
    return el('div', { class: 'shop-row' }, spriteCanvas(it.assetKey, 2),
      el('div', {}, el('b', {}, it.name), el('small', {}, [it.kind === 'potion' ? `${it.restores === 'hp' ? 'vida' : 'mana'} +${Math.round(it.healPct * 100)}%` : statText(it), problem ? `(${problem})` : null].filter(Boolean).join(' '))),
      el('span', { class: 'price' }, `${fmt(price)}`),
      el('button', { type: 'button', disabled: state.gold < price, onclick: () => act(buy(state, id, 1)) }, '+1'),
      el('button', { type: 'button', disabled: state.gold < price * 10, onclick: () => act(buy(state, id, 10)) }, '+10'));
  });
  const sellable = state.inventory.filter((e) => ITEMS[e.id].value > 0);
  const lootIds = sellable.filter((e) => ITEMS[e.id].kind === 'loot');
  const sellRows = sellable.map((e) => {
    const it = ITEMS[e.id];
    return el('div', { class: 'shop-row' }, spriteCanvas(it.assetKey, 2),
      el('div', {}, el('b', {}, `${e.count}x ${itemName(e.id, e.tier ?? 0)}`), el('small', {}, `${fmt(it.value)} gold cada`)),
      el('span', { class: 'price' }, fmt(it.value * e.count)),
      el('button', { type: 'button', onclick: () => act(sell(state, e.id, 1, e.tier ?? 0)) }, '1'),
      el('button', { type: 'button', onclick: () => act(sell(state, e.id, Infinity, e.tier ?? 0)) }, 'Tudo'));
  });
  const toggle = (key, text) => {
    const c = el('input', { type: 'checkbox', onchange: (e) => act(setSetting(state, key, e.target.checked)) });
    c.checked = st[key];
    return el('label', { class: 'auto' }, c, ` ${text}`);
  };
  show(
    el('div', { class: 'bag-head' }, spriteCanvas('item.gold_coin', 2), el('b', {}, `${fmt(state.gold)} gold`), el('span', {}, 'A loja funciona a qualquer momento')),
    el('h3', {}, 'Comprar'), el('div', { class: 'shop' }, buyRows),
    el('h3', {}, 'Vender'),
    sellRows.length ? el('div', { class: 'shop' }, sellRows) : el('p', { class: 'note' }, 'Nada para vender. Poções e o que você está usando não entram aqui.'),
    lootIds.length > 1 ? el('button', { type: 'button', onclick: () => { let n = state; for (const e of lootIds) n = sell(n, e.id); act(n); } }, 'Vender todo o loot de criatura') : null,
    el('h3', {}, 'Ajustes'),
    el('div', { class: 'settings' },
      el('label', {}, 'Poção de vida abaixo de (% do HP) ', numberInput(Math.round(st.potionHp * 100), { min: 0, max: 95, stepBy: 5, onchange: (v) => act(setSetting(state, 'potionHp', v / 100)) })),
      el('label', {}, 'Poção de mana abaixo de (% da mana) ', numberInput(Math.round(st.potionMana * 100), { min: 0, max: 95, stepBy: 5, onchange: (v) => act(setSetting(state, 'potionMana', v / 100)) })),
      el('label', {}, 'Reabastecer até (0 desliga) ', numberInput(st.refill, { min: 0, max: 200, stepBy: 5, onchange: (v) => act(setSetting(state, 'refill', v)) })),
      toggle('autoSell', 'Vender loot de criatura e gemas automaticamente'),
      el('label', {}, 'Chance de mini boss por sala (%) ', numberInput(Math.round(st.minibossChance * 100), { min: 0, max: 100, stepBy: 5, onchange: (v) => act(setSetting(state, 'minibossChance', v / 100)) }))));
}

// ---------------------------------------------------------------------------
// Loop: real time -> engine, then draw.

function frame(now) {
  if (state && ui.who) {
    const dt = lastFrame ? now - lastFrame : 0;
    // a long gap (tab in background, phone asleep) is offline time
    if (dt > MAX_FRAME_MS) runOffline(dt);
    else state = step(state, dt * speed);
    draw();
  }
  lastFrame = now;
  requestAnimationFrame(frame);
}

setInterval(() => {
  animFrame++;
  for (const cv of document.querySelectorAll('canvas.sprite[data-key]')) if (cv.dataset.key) paint(cv);
}, 500);

// ---------------------------------------------------------------------------
// Save, offline and the Jogo tab

let lastSave = 0;
function save() {
  if (!state) return;
  lastSave = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, serialize(state, lastSave));
  } catch {
    ui.gameMsg = 'Não foi possível salvar neste navegador.';
  }
}

function runOffline(ms) {
  const r = offline(state, ms);
  state = r.state;
  if (ms >= OFFLINE_SUMMARY_MS) showSummary(r.summary);
  save();
}

function showSummary(sm) {
  const h = (ms) => clock(ms).replace(/s$/, 's');
  const rows = [
    ['Tempo fora', h(sm.elapsedMs) + (sm.capped ? ` (contam só ${h(offlineMaxMs())})` : '')],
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

// Every editable number of the game (src/data/tuning.js), by system.
function drawTuningTab() {
  const area = el('textarea', { class: 'save-text', rows: 4, placeholder: 'Cole aqui ajustes exportados (JSON)' });
  const shown = (f, v) => (f.unit === '%' ? +(v * 100).toFixed(4) : v);
  const stored = (f, v) => (f.unit === '%' ? Number(v) / 100 : Number(v));
  const unit = (f) => (f.unit === '%' ? '%' : f.unit === 'x' ? 'x' : f.unit);
  const groups = tuningGroups().map((g) => el('details', { class: 'tune-group', open: Boolean(tuning[g.id]) || ui.tuneOpen === g.id },
    el('summary', {}, g.title, tuning[g.id] ? el('span', { class: 'tune-changed' }, ` · ${Object.keys(tuning[g.id]).length} alterado(s)`) : null),
    Object.entries(g.fields).map(([k, f]) => {
      const changed = g.values[k] !== g.defaults[k];
      const input = numberInput(shown(f, g.values[k]), { min: f.min !== undefined ? shown(f, f.min) : undefined, max: f.max !== undefined ? shown(f, f.max) : undefined, stepBy: shown(f, f.step ?? 1),
        onchange: (v) => { ui.tuneOpen = g.id; setTuning({ ...tuning, [g.id]: { ...(tuning[g.id] ?? {}), [k]: stored(f, v) } }); drawTab(true); } });
      return el('label', { class: `tune-row${changed ? ' changed' : ''}` },
        el('span', {}, f.label, el('small', {}, ` padrão ${shown(f, g.defaults[k])}${unit(f) ? ' ' + unit(f) : ''}`)),
        el('span', {}, input, unit(f) ? ` ${unit(f)}` : ''));
    })));
  show(
    el('h3', {}, 'Ajustes'),
    el('p', { class: 'note' }, 'Os números do jogo. O padrão segue o Tibia global; o que você mudar fica salvo neste navegador e vale na hora, sem mexer no código.'),
    ui.tuneMsg ? el('p', { class: 'note' }, ui.tuneMsg) : null,
    ...groups,
    el('div', { class: 'row' },
      el('button', { type: 'button', disabled: !Object.keys(tuning).length, onclick: () => { if (confirm('Voltar todos os números ao padrão?')) { setTuning({}); ui.tuneMsg = 'Tudo de volta ao padrão.'; drawTab(true); } } }, 'Restaurar padrão'),
      el('button', { type: 'button', onclick: () => { area.value = JSON.stringify(tuning, null, 1); area.select(); navigator.clipboard?.writeText(area.value).catch(() => {}); ui.tuneMsg = 'Ajustes copiados.'; } }, 'Exportar'),
      el('button', { type: 'button', onclick: () => {
        try {
          const next = cleanTuning(JSON.parse(area.value));
          setTuning(next);
          ui.tuneMsg = `Ajustes importados (${Object.values(next).reduce((a, g) => a + Object.keys(g).length, 0)} valor(es)).`;
        } catch { ui.tuneMsg = 'Não é um JSON de ajustes válido.'; }
        drawTab(true);
      } }, 'Importar')),
    area);
}

function drawGameTab() {
  const ago = lastSave ? Math.round((Date.now() - lastSave) / 1000) : null;
  const area = el('textarea', { class: 'save-text', rows: 4, placeholder: 'Cole aqui um save exportado' });
  show(
    desktop.matches ? el('h3', {}, 'Tela') : null,
    desktop.matches ? el('div', { class: 'row' }, Object.entries(SCALE_MODES).map(([k, label]) =>
      el('button', { type: 'button', class: scaleMode() === k ? 'on' : '', title: k === 'integer' ? 'Pixels sempre inteiros; pode sobrar borda preta' : 'Usa todo o espaço disponível',
        onclick: () => { setPref('scale', k); ui.viewport?.fit(); drawTab(true); } }, label))) : null,
    el('h3', {}, 'Save'),
    el('p', { class: 'note' }, `O jogo salva sozinho neste navegador a cada 10 s e ao fechar. ${ago === null ? '' : `Último save há ${ago} s.`} Ao voltar, o tempo fora conta como offline (até ${clock(offlineMaxMs())}).`),
    el('div', { class: 'row' },
      el('button', { type: 'button', onclick: () => { save(); area.value = serialize(state, lastSave); area.select(); navigator.clipboard?.writeText(area.value).catch(() => {}); ui.gameMsg = 'Save copiado. Guarde o texto para levar para outro aparelho.'; drawTab(true); } }, 'Exportar'),
      el('button', { type: 'button', onclick: () => {
        try {
          const r = deserialize(area.value);
          state = r.state;
          save();
          ui.gameMsg = 'Save importado.';
          showGame();
        } catch (e) {
          ui.gameMsg = `Não deu para importar: ${e.message}.`;
          drawTab(true);
        }
      } }, 'Importar')),
    area,
    ui.gameMsg ? el('p', { class: 'note' }, ui.gameMsg) : null,
    el('h3', {}, 'Recomeçar'),
    el('button', { type: 'button', class: 'danger', onclick: () => {
      if (!confirm('Apagar este personagem e começar outro? Isto não tem volta.')) return;
      localStorage.removeItem(SAVE_KEY);
      state = null;
      ui.who = null;
      showCreate();
    } }, 'Novo personagem'));
}

setInterval(save, 10000);
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

function boot() {
  let text = null;
  try {
    text = localStorage.getItem(SAVE_KEY);
  } catch {
    text = null;
  }
  if (!text) return showCreate();
  try {
    const r = deserialize(text);
    state = r.state;
    showGame();
    const away = r.savedAt ? Date.now() - r.savedAt : 0;
    if (away > 0) runOffline(away);
  } catch (e) {
    showCreate();
    app.prepend(el('p', { class: 'panel note' }, `O save deste navegador não pôde ser lido (${e.message}). Comece um novo personagem.`));
  }
}

boot();
requestAnimationFrame(frame);
