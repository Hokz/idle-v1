// M1 game screen. Only draws the state and forwards clicks to the engine:
// every game rule lives in src/engine/ and src/data/.
import { createCharacter, selectHunt, resetSession, step, view, MAX_FRAME_MS, equip, unequip, discard, setAutoEquip, equipProblem, buy, sell, usePotion, setSetting, potionProblem } from '../engine/engine.js';
import { SHOP_SELLS } from '../data/shop.js';
import { challengeBoss, offline, OFFLINE_SUMMARY_MS, OFFLINE_MAX_MS } from '../engine/engine.js';
import { serialize, deserialize, SAVE_KEY } from '../save/save.js';
import { ITEMS, SLOTS, SLOT_NAMES } from '../data/items.js';
import { VOCATIONS, SKILL_NAMES } from '../data/vocations.js';
import { MONSTERS } from '../data/monsters.js';
import { HUNTS } from '../data/hunts.js';
import { loadCatalog, drawRef } from './asset-renderer.js';
import { resolve } from '../assets/catalog.mjs';

const app = document.getElementById('app');
const cat = await loadCatalog();
let state = null;
let speed = 1;
let lastFrame = 0;
let tab = 'hunts';
let animFrame = 0;

// Horizontal map (M5): one map tile on screen, and where the character stands.
const TILE_PX = 64;
const PLAYER_PX = 72; // centre of the character, from the left edge of the map
const PROP_EVERY = 3; // roughly one decoration every few tiles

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
const TABS = ['hunts', 'equip', 'bag', 'shop', 'skills', 'log', 'game'];
const TAB_NAMES = { hunts: 'Hunts', equip: 'Equip.', bag: 'Mochila', shop: 'Loja', skills: 'Skills', log: 'Log', game: 'Jogo' };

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
    el('div', { class: 'bars' }, ui.hp.root, ui.mana.root, ui.xp.root),
    ui.potions = el('div', { class: 'potions' }));

  ui.status = el('div', { class: 'status' });
  ui.player = el('div', { class: 'fighter' }, spriteCanvas(v.assetKey, TILE_PX / 16, 'east'), el('div', { class: 'mname' }, state.player.name));
  ui.player.style.left = `${PLAYER_PX}px`;
  ui.creatureEls = new Map(); // uid -> { root, canvas, name, fill }
  ui.monLeft = '0px';
  ui.death = el('div', { class: 'death hidden' });
  ui.ground = el('div', { class: 'ground' });
  ui.props = el('div', { class: 'props' });
  ui.propEls = new Map();
  ui.world = el('div', { class: 'world' }, ui.ground, ui.props, ui.player);
  paintGround();
  const arena = el('section', { class: 'panel arena' }, ui.status, ui.world, ui.death);

  ui.session = el('div', { class: 'session' });
  ui.speedBtns = [1, 5, 20].map((x) => el('button', { type: 'button', onclick: () => { speed = x; drawSpeed(); } }, `${x}x`));
  const sess = el('section', { class: 'panel' }, ui.session,
    el('div', { class: 'speed' }, 'velocidade (teste):', ui.speedBtns,
      el('button', { type: 'button', title: 'Zera o painel de sessão', onclick: () => { state = resetSession(state); } }, 'zerar')));

  ui.tabBtns = TABS.map((t) => el('button', { type: 'button', onclick: () => { tab = t; ui.sel = null; drawTab(true); } }, TAB_NAMES[t]));
  ui.tabBtns.forEach((b, i) => (b.dataset.tab = TABS[i]));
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
  drawPotions(vw);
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
  drawMap(vw.map);

  for (const f of state.fx) {
    if (f.id <= ui.lastFx) continue;
    if (f.on === 'loot') {
      const n = el('div', { class: 'float loot' }, f.amount ? `+${f.amount} gold` : '',
        (f.items ?? []).map(({ id }) => spriteCanvas(ITEMS[id].assetKey, 2)));
      n.addEventListener('animationend', () => n.remove());
      n.style.left = ui.monLeft;
      n.style.marginLeft = `${((f.id * 53) % 60) - 30}px`;
      ui.world.append(n);
      continue;
    }
    let target = ui.player;
    if (f.on === 'monster') {
      // on the map itself, so the number stays when the creature dies
      target = el('div', { class: 'float-anchor' });
      target.style.left = ui.monLeft;
      ui.world.append(target);
      setTimeout(() => target.remove(), 1200);
    }
    const heal = f.on === 'heal' || f.on === 'mana';
    const n = el('div', { class: `float on-${f.on}${f.amount ? '' : ' zero'}` }, heal ? `+${f.amount}` : f.amount ? `-${f.amount}` : '0');
    n.style.marginLeft = `${((f.id * 37) % 40) - 20}px`;
    n.addEventListener('animationend', () => n.remove());
    target.append(n);
  }
  ui.lastFx = state.fxSeq;

  const s = vw.session;
  ui.session.replaceChildren(
    ...[[fmt(s.xpPerHour), 'XP/h'], [fmt(s.profitPerHour), 'lucro/h'], [fmt(s.kills), 'kills'], [fmt(s.deaths), 'mortes'], [clock(s.timeMs), 'tempo']]
      .map(([b, sm]) => el('div', {}, el('b', {}, b), el('small', {}, sm))));
  drawTab(false, vw);
}

// The floor tile of the catalog, repeated along the map.
async function paintGround() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = TILE_PX;
  await drawRef(cv.getContext('2d'), cat, { key: 'tile.floor' }, { scale: TILE_PX / 16 });
  ui.ground.style.backgroundImage = `url(${cv.toDataURL()})`;
  ui.ground.style.backgroundSize = `${TILE_PX}px ${TILE_PX}px`;
}

// A 2x2-tile decoration (bundled art is anchored at its bottom-right tile; a local
// "fit" pack is scaled into the box).
function propCanvas(key) {
  const cv = el('canvas', { class: 'prop', width: TILE_PX, height: TILE_PX });
  const fit = resolve(cat, key).fit;
  drawRef(cv.getContext('2d'), cat, { key }, fit ? { tile: TILE_PX / 2, scale: 2 } : { tx: 1, ty: 1, scale: TILE_PX / 32 });
  return cv;
}

// Scrolls the map so the character stays at PLAYER_PX. Positions come from the engine (mapView).
function drawMap(m) {
  const left = (tx) => PLAYER_PX + (tx - m.x) * TILE_PX;
  ui.ground.style.backgroundPositionX = `${Math.round(-m.x * TILE_PX)}px`;
  ui.player.classList.toggle('walking', m.walking && state.phase !== 'dead');
  // every creature on the map, walking on its own (positions from the engine)
  const alive = new Set();
  let rank = 0; // creatures attacking together stand side by side, a bit behind the target
  for (const c of m.creatures) {
    alive.add(c.uid);
    let e = ui.creatureEls.get(c.uid);
    if (!e) {
      const canvas = spriteCanvas(c.assetKey, TILE_PX / 16, 'west');
      const name = el('div', { class: 'mname' }, c.boss ? `Chefe ${c.name}` : c.name);
      const fill = el('div', { class: 'fill' });
      e = { root: el('div', { class: `fighter creature${c.boss ? ' boss' : ''}` }, canvas, name, el('div', { class: 'track' }, fill)), canvas, fill };
      ui.world.append(e.root);
      ui.creatureEls.set(c.uid, e);
    }
    const facing = c.dir > 0 ? 'east' : 'west';
    if (e.canvas.dataset.facing !== facing) { e.canvas.dataset.facing = facing; paint(e.canvas); }
    const behind = c.attacking && !c.fighting ? ++rank : 0;
    e.root.style.left = `${Math.round(left(c.x) + behind * 26)}px`;
    e.root.style.bottom = `${14 + behind * 12}px`;
    e.root.style.zIndex = String(c.fighting ? 3 : 2 - behind);
    e.root.classList.toggle('fighting', c.fighting);
    e.root.classList.toggle('attacking', c.attacking && !c.fighting);
    e.root.classList.toggle('walking', c.dir !== 0 && !c.fighting);
    e.fill.style.width = pct(c.hp / c.maxHp);
    if (c.fighting) ui.monLeft = e.root.style.left;
  }
  for (const [uid, e] of ui.creatureEls) if (!alive.has(uid)) { e.root.remove(); ui.creatureEls.delete(uid); }
  // decorations: a fixed pseudo-random pick per tile, so they scroll with the floor
  const first = Math.floor(m.x - PLAYER_PX / TILE_PX) - 1;
  const last = first + Math.ceil(ui.world.clientWidth / TILE_PX) + 2;
  for (const [i, e] of ui.propEls) if (i < first || i > last) { e.remove(); ui.propEls.delete(i); }
  for (let i = first; i <= last; i++) {
    if (i < 2 || ((i * 2654435761) >>> 0) % PROP_EVERY !== 0) continue;
    if (!ui.propEls.has(i)) {
      const e = propCanvas('object.boulder');
      ui.props.append(e);
      ui.propEls.set(i, e);
    }
    ui.propEls.get(i).style.left = `${Math.round(left(i + 0.5))}px`;
  }
}

// Redraws the open tab only when what it shows has changed.
function drawTab(force, vw = view(state)) {
  ui.tabBtns.forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  let key;
  if (tab === 'hunts') key = `h${state.player.level}|${state.huntId}|${vw.boss && [Math.ceil(vw.boss.readyInMs / 60000), vw.boss.fighting, vw.boss.kills, state.phase === 'dead']}`;
  else if (tab === 'game') key = `g${Math.floor(Date.now() / 5000)}|${ui.gameMsg ?? ''}`;
  else if (tab === 'skills') key = `s${JSON.stringify(state.player.skills)}`;
  else if (tab === 'equip' || tab === 'bag' || tab === 'shop') key = `${tab}${JSON.stringify([state.equipment, state.inventory, state.gold, state.settings, state.player.level, ui.sel])}`;
  else key = `l${state.log.length}|${state.log.at(-1)?.t}|${state.log.at(-1)?.text}`;
  if (!force && key === ui.lastKey) return;
  ui.lastKey = key;

  if (tab === 'game') {
    drawGameTab();
  } else if (tab === 'hunts') {
    const b = vw.boss;
    const bossCard = b ? el('div', { class: 'boss-card' }, spriteCanvas(b.assetKey, 3),
      el('div', {}, el('b', {}, `Chefe: ${b.name}`), el('small', {}, b.fighting ? 'lutando agora' : b.readyInMs > 0 ? `desafio disponível em ${Math.ceil(b.readyInMs / 60000)} min` : 'pode ser desafiado', ` · derrotado ${b.kills}x`)),
      el('button', { type: 'button', disabled: b.fighting || b.readyInMs > 0 || state.phase === 'dead', onclick: () => act(challengeBoss(state)) }, 'Desafiar')) : null;
    show(bossCard, el('div', { class: 'hunts' }, vw.hunts.map((h) => {
      const def = HUNTS.find((x) => x.id === h.id);
      const icons = el('div', { class: 'icons' }, def.monsters.map((m) => spriteCanvas(MONSTERS[m.id].assetKey, 2)));
      return el('button', {
        type: 'button', class: `hunt${h.current ? ' on' : ''}${h.unlocked ? '' : ' locked'}`, disabled: !h.unlocked,
        onclick: () => { state = selectHunt(state, h.id); draw(); },
      }, el('div', {}, el('b', {}, h.name), el('small', {}, h.unlocked ? `level ${h.minLevel}+` : `bloqueada: precisa de level ${h.minLevel}`)), icons);
    })));
    return;
  } else if (tab === 'skills') {
    ui.tabBody.replaceChildren(el('div', { class: 'skills' }, vw.skills.map((sk) =>
      el('div', { class: 'skill' },
        el('b', {}, SKILL_NAMES[sk.id]), el('b', {}, String(sk.value)),
        el('div', { class: 'track' }, el('div', { class: 'fill', style: `width:${pct(sk.progress)}` })),
        el('small', {}, `${pct(sk.progress)} para o próximo (${fmt(sk.tries)} / ${fmt(sk.need)}${sk.id === 'magic' ? ' de mana gasta' : ''})`)))));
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
// Equipment and bag

function act(next) {
  state = next;
  drawTab(true);
  draw();
}

// A slot frame with an item drawn on top (or empty).
function slotCell(itemId, { count, label, selected, onclick } = {}) {
  const frame = spriteCanvas('ui.slot_frame', 3);
  const cell = el('button', { type: 'button', class: `slot${selected ? ' on' : ''}`, title: itemId ? ITEMS[itemId].name : label ?? '', onclick }, frame);
  if (itemId) cell.append(Object.assign(spriteCanvas(ITEMS[itemId].assetKey, 3), { className: 'sprite item' }));
  if (count > 1) cell.append(el('span', { class: 'count' }, String(count)));
  return cell;
}

function statText(it) {
  const b = it.bonus ?? {};
  return [
    it.attack ? `+${it.attack}% dano` : null,
    it.armor ? `armadura ${it.armor}` : null,
    it.defense ? `defesa ${it.defense}` : null,
    b.skill ? `+${b.skill} skill` : null,
    b.hpPct ? `+${b.hpPct}% HP` : null,
    b.manaPct ? `+${b.manaPct}% mana` : null,
    it.twoHanded ? 'duas mãos' : null,
  ].filter(Boolean).join(' · ');
}

// "+12 ataque, -2 armadura" against what is worn on the same slot.
function compareText(it) {
  const cur = state.equipment[it.slot] ? ITEMS[state.equipment[it.slot]] : {};
  const val = (x, k) => (k === 'def' ? (x.armor ?? 0) + (x.defense ?? 0) : k in (x.bonus ?? {}) ? x.bonus[k] : (x[k] ?? 0));
  const names = { attack: '% dano', def: ' armadura', skill: ' skill', hpPct: '% HP', manaPct: '% mana' };
  const parts = Object.entries(names).map(([k, n]) => [val(it, k) - val(cur, k), n]).filter(([d]) => d)
    .map(([d, n]) => `${d > 0 ? '+' : ''}${d}${n}`);
  const extra = it.twoHanded && state.equipment.shield ? ' (tira o escudo)' : '';
  return (parts.length ? parts.join(', ') : 'igual ao que você usa') + extra;
}

function details(id, buttons, { compare = true } = {}) {
  const it = ITEMS[id];
  const problem = it.kind === 'equipment' ? equipProblem(state, id) : null;
  return el('div', { class: 'details' },
    el('b', {}, it.name),
    el('small', {}, [statText(it), it.kind === 'equipment' ? `level ${it.level}` : null, `vale ${fmt(it.value)} gold`].filter(Boolean).join(' · ')),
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
    slotCell(state.equipment[slot], { selected: sel === slot, onclick: () => { ui.sel = state.equipment[slot] ? { from: 'slot', slot } : null; drawTab(true); } }),
    el('small', {}, SLOT_NAMES[slot]))));
  const id = sel && state.equipment[sel];
  show(
    el('label', { class: 'auto' }, auto, ' Equipar automaticamente o que for melhor'),
    grid,
    el('p', { class: 'note' }, `Dano +${c.attack}% · armadura ${c.armor} · dano recebido -${(c.reduction * 100).toFixed(1)}% (com shielding)` +
      (c.skill ? ` · +${c.skill} skill` : '') + (c.hpPct ? ` · +${c.hpPct}% HP` : '') + (c.manaPct ? ` · +${c.manaPct}% mana` : '')),
    id ? details(id, [el('button', { type: 'button', onclick: () => { ui.sel = null; act(unequip(state, sel)); } }, 'Tirar')], { compare: false }) : null);
}

function drawBag(vw) {
  const sel = ui.sel?.from === 'bag' ? ui.sel.id : null;
  const grid = el('div', { class: 'bag' }, state.inventory.map((e) =>
    slotCell(e.id, { count: e.count, selected: sel === e.id, onclick: () => { ui.sel = { from: 'bag', id: e.id }; drawTab(true); } })));
  const id = sel && state.inventory.some((e) => e.id === sel) ? sel : null;
  const it = id && ITEMS[id];
  const buttons = it ? [
    it.kind === 'equipment' ? el('button', { type: 'button', disabled: Boolean(equipProblem(state, id)), onclick: () => { ui.sel = null; act(equip(state, id)); } }, 'Equipar') : null,
    el('button', { type: 'button', onclick: () => { ui.sel = null; act(discard(state, id)); } }, 'Jogar fora'),
  ] : [];
  show(
    el('div', { class: 'bag-head' }, spriteCanvas('item.gold_coin', 2), el('b', {}, `${fmt(state.gold)} gold`),
      el('span', {}, `Mochila ${vw.bag.used}/${vw.bag.size}`)),
    state.inventory.length ? grid : el('p', { class: 'note' }, 'A mochila está vazia. O loot aparece aqui.'),
    it ? details(id, buttons) : el('p', { class: 'note' }, 'Gold, platinum e gemas não ocupam espaço. A venda chega no M3.'));
}

// ---------------------------------------------------------------------------
// Potions bar and shop

function drawPotions(vw) {
  const key = JSON.stringify([vw.potions, vw.potionReady]);
  if (ui.potions.dataset.key === key) return;
  ui.potions.dataset.key = key;
  ui.potions.replaceChildren(...vw.potions.filter((p) => p.kind === 'hp' || vw.vocation.usesMana).map((p) => {
    const label = p.kind === 'hp' ? 'vida' : 'mana';
    if (!p.id) return el('span', { class: 'potion empty' }, `sem poção de ${label}`);
    return el('button', { type: 'button', class: 'potion', disabled: !vw.potionReady, title: `Usar ${ITEMS[p.id].name}`, onclick: () => act(usePotion(state, p.id)) },
      spriteCanvas(ITEMS[p.id].assetKey, 2), `${p.count}`);
  }));
}

function numberInput(value, { min, max, stepBy, onchange }) {
  const i = el('input', { type: 'number', min, max, step: stepBy, class: 'num', onchange: (e) => onchange(e.target.value) });
  i.value = value;
  return i;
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
      el('div', {}, el('b', {}, `${e.count}x ${it.name}`), el('small', {}, `${fmt(it.value)} gold cada`)),
      el('span', { class: 'price' }, fmt(it.value * e.count)),
      el('button', { type: 'button', onclick: () => act(sell(state, e.id, 1)) }, '1'),
      el('button', { type: 'button', onclick: () => act(sell(state, e.id)) }, 'Tudo'));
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
      toggle('autoSell', 'Vender loot de criatura e gemas automaticamente')));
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
    ['Tempo fora', h(sm.elapsedMs) + (sm.capped ? ` (contam só ${h(OFFLINE_MAX_MS)})` : '')],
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

function drawGameTab() {
  const ago = lastSave ? Math.round((Date.now() - lastSave) / 1000) : null;
  const area = el('textarea', { class: 'save-text', rows: 4, placeholder: 'Cole aqui um save exportado' });
  show(
    el('h3', {}, 'Save'),
    el('p', { class: 'note' }, `O jogo salva sozinho neste navegador a cada 10 s e ao fechar. ${ago === null ? '' : `Último save há ${ago} s.`} Ao voltar, o tempo fora conta como offline (até ${clock(OFFLINE_MAX_MS)}).`),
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
