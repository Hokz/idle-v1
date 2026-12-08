// M1 game screen. Only draws the state and forwards clicks to the engine:
// every game rule lives in src/engine/ and src/data/.
import { createCharacter, selectHunt, resetSession, step, view, MAX_FRAME_MS } from '../engine/engine.js';
import { VOCATIONS, SKILL_NAMES } from '../data/vocations.js';
import { MONSTERS } from '../data/monsters.js';
import { HUNTS } from '../data/hunts.js';
import { loadCatalog, drawRef } from './asset-renderer.js';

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
  const top = el('section', { class: 'panel top' },
    spriteCanvas(v.assetKey, 3), ui.who,
    el('div', { class: 'bars' }, ui.hp.root, ui.mana.root, ui.xp.root));

  ui.status = el('div', { class: 'status' });
  ui.player = el('div', { class: 'fighter' }, spriteCanvas(v.assetKey, 5, 'east'), el('div', { class: 'mname' }, state.player.name));
  ui.monCanvas = spriteCanvas(null, 5, 'west');
  ui.monName = el('div', { class: 'mname' });
  ui.monFill = el('div', { class: 'fill' });
  ui.monster = el('div', { class: 'fighter empty' }, ui.monCanvas, ui.monName, el('div', { class: 'track' }, ui.monFill));
  const arena = el('section', { class: 'panel arena' }, ui.status, ui.player, ui.monster);

  ui.session = el('div', { class: 'session' });
  ui.speedBtns = [1, 5, 20].map((x) => el('button', { type: 'button', onclick: () => { speed = x; drawSpeed(); } }, `${x}x`));
  const sess = el('section', { class: 'panel' }, ui.session,
    el('div', { class: 'speed' }, 'velocidade (teste):', ui.speedBtns,
      el('button', { type: 'button', title: 'Zera o painel de sessão', onclick: () => { state = resetSession(state); } }, 'zerar')));

  ui.tabBtns = ['hunts', 'skills', 'log'].map((t) => el('button', { type: 'button', onclick: () => { tab = t; drawTab(true); } },
    { hunts: 'Hunts', skills: 'Skills', log: 'Log' }[t]));
  ui.tabBtns.forEach((b, i) => (b.dataset.tab = ['hunts', 'skills', 'log'][i]));
  ui.tabBody = el('div');
  const side = el('section', { class: 'panel side' }, el('div', { class: 'tabs' }, ui.tabBtns), ui.tabBody);

  app.replaceChildren(top, arena, sess, side);
  ui.lastFx = state.fxSeq;
  ui.lastKey = '';
  drawSpeed();
  drawTab(true);
  draw();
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
  const mon = vw.monster;
  const key = mon?.assetKey ?? '';
  if (ui.monCanvas.dataset.key !== key) {
    ui.monCanvas.dataset.key = key;
    paint(ui.monCanvas);
  }
  ui.monster.classList.toggle('empty', !mon);
  ui.monName.textContent = mon ? mon.name : '';
  ui.monFill.style.width = mon ? pct(mon.hp / mon.maxHp) : '0%';

  for (const f of state.fx) {
    if (f.id <= ui.lastFx) continue;
    const target = f.on === 'monster' ? ui.monster : ui.player;
    const n = el('div', { class: `float on-${f.on}${f.amount ? '' : ' zero'}` }, f.amount ? `-${f.amount}` : '0');
    n.style.marginLeft = `${((f.id * 37) % 40) - 20}px`;
    n.addEventListener('animationend', () => n.remove());
    target.append(n);
  }
  ui.lastFx = state.fxSeq;

  const s = vw.session;
  ui.session.replaceChildren(
    ...[[fmt(s.xpPerHour), 'XP/h'], [fmt(s.kills), 'kills'], [fmt(s.deaths), 'mortes'], [clock(s.timeMs), 'tempo']]
      .map(([b, sm]) => el('div', {}, el('b', {}, b), el('small', {}, sm))));
  drawTab(false, vw);
}

// Redraws the open tab only when what it shows has changed.
function drawTab(force, vw = view(state)) {
  ui.tabBtns.forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  let key;
  if (tab === 'hunts') key = `h${state.player.level}|${state.huntId}`;
  else if (tab === 'skills') key = `s${JSON.stringify(state.player.skills)}`;
  else key = `l${state.log.length}|${state.log.at(-1)?.t}|${state.log.at(-1)?.text}`;
  if (!force && key === ui.lastKey) return;
  ui.lastKey = key;

  if (tab === 'hunts') {
    ui.tabBody.replaceChildren(el('div', { class: 'hunts' }, vw.hunts.map((h) => {
      const def = HUNTS.find((x) => x.id === h.id);
      const icons = el('div', { class: 'icons' }, def.monsters.map((m) => spriteCanvas(MONSTERS[m.id].assetKey, 2)));
      return el('button', {
        type: 'button', class: `hunt${h.current ? ' on' : ''}${h.unlocked ? '' : ' locked'}`, disabled: !h.unlocked,
        onclick: () => { state = selectHunt(state, h.id); draw(); },
      }, el('div', {}, el('b', {}, h.name), el('small', {}, h.unlocked ? `level ${h.minLevel}+` : `bloqueada: precisa de level ${h.minLevel}`)), icons);
    })));
  } else if (tab === 'skills') {
    ui.tabBody.replaceChildren(el('div', { class: 'skills' }, vw.skills.map((sk) =>
      el('div', { class: 'skill' },
        el('b', {}, SKILL_NAMES[sk.id]), el('b', {}, String(sk.value)),
        el('div', { class: 'track' }, el('div', { class: 'fill', style: `width:${pct(sk.progress)}` })),
        el('small', {}, `${pct(sk.progress)} para o próximo (${fmt(sk.tries)} / ${fmt(sk.need)}${sk.id === 'magic' ? ' de mana gasta' : ''})`)))));
  } else {
    ui.tabBody.replaceChildren(el('ul', { class: 'log' }, [...state.log].reverse().map((l) =>
      el('li', { class: l.kind }, el('span', { class: 't' }, clock(l.t)), l.text))));
  }
}

// ---------------------------------------------------------------------------
// Loop: real time -> engine, then draw.

function frame(now) {
  if (state && ui.who) {
    const dt = lastFrame ? Math.min(now - lastFrame, MAX_FRAME_MS) : 0;
    state = step(state, dt * speed);
    draw();
  }
  lastFrame = now;
  requestAnimationFrame(frame);
}

setInterval(() => {
  animFrame++;
  for (const cv of document.querySelectorAll('canvas.sprite[data-key]')) if (cv.dataset.key) paint(cv);
}, 500);

showCreate();
requestAnimationFrame(frame);
