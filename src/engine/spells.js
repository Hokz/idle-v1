// Spells in combat (M12). No DOM and no clock: time is state.timeMs, randomness
// comes from the state's RNG. The numbers are in src/data/spells.js.
//
// state.spells = { cd: { spellId: readyAtMs }, groups: { group: readyAtMs } }
//
// The engine calls, on every combat tick:
//   pickHeal(s)            healing spell to cast now, or null
//   pickAttack(s, foes)    { spell, hits, cells, facing } attack spell to cast now, or null
//   aim(s, sp, foes)       best of the 4 facings for a 'direction' spell (M21.5)
//   startCooldowns(s, sp)  after a cast
//   momentum(s, ms)        Momentum (forge): ms off every spell and secondary group
import * as D from '../data/spells.js';
import * as W from '../data/weapons.js';
import { VOCATIONS } from '../data/vocations.js';
import * as Items from './items.js';

// The numbers in use: read live from src/data/spells.js. Tests lay values over
// them with configure(); the game never does.
let over = {};
const C = new Proxy({}, { get: (_, k) => (k in over ? over[k] : D[k]) });
export function configure(overrides) {
  const before = over;
  over = { ...over, ...overrides };
  return () => { over = before; };
}

export function newSpellState() {
  return { cd: {}, groups: {} };
}

export function spellsOn() {
  return Boolean(C.SPELLS_ACTIVE);
}

// Why the character cannot cast a spell now (null = it can, cooldowns apart).
export function spellProblem(s, sp) {
  const p = s.player;
  if (!sp.vocations.includes(p.vocation)) return 'outra vocação';
  if (p.level < sp.level) return `precisa de level ${sp.level}`;
  if (sp.premium && !s.premium && !C.SPELL_PREMIUM_TEST) return 'precisa de Premium';
  if (sp.needsWeapon && !s.equipment?.weapon) return 'precisa de arma';
  if (p.mana < sp.mana) return 'sem mana';
  return null;
}

export function readyAt(s, sp) {
  const st = s.spells ?? newSpellState();
  return Math.max(st.cd[sp.id] ?? 0, st.groups[sp.group] ?? 0, sp.secondary ? st.groups[sp.secondary] ?? 0 : 0);
}

// Limits of the automatic use (Ajustes), for the hotkey bar (M15).
export const healBelow = () => C.SPELL_HEAL_BELOW;
export const manaReserve = (s) => C.SPELL_MANA_RESERVE * Items.maxManaOf(s);
export const spellOff = (sp) => C.SPELL_ON[sp.id] === 0;

function usable(s, sp) {
  return C.SPELL_ON[sp.id] !== 0 && !spellProblem(s, sp) && readyAt(s, sp) <= s.timeMs;
}

// Numbers the formulas read: level, magic level, weapon skill (with gear) and
// the attack of the equipped weapon.
export function formulaInputs(s) {
  const p = s.player;
  const voc = VOCATIONS[p.vocation];
  const g = Items.gearStats(s);
  return {
    level: p.level,
    ml: (p.skills.magic?.value ?? 0) + (g.skills.magic ?? 0), // + magic level of the items (M22.3)
    skill: voc.skill === 'magic' ? (p.skills.magic?.value ?? 0) + (g.skills.magic ?? 0) : (p.skills[W.weaponSkill(W.weaponOf(s.equipment?.weapon))]?.value ?? 0) + (g.skills[W.weaponSkill(W.weaponOf(s.equipment?.weapon))] ?? 0), // getWeaponSkill (M14.4)
    attack: g.attack ?? 0,
  };
}

function term(f, x) {
  if (!f) return 0; // G2: a rune with no damage formula (Soulfire: only its condition)
  // the Canary script's onGetFormulaValues (M23.1): level/5 is lv 0.2 x level
  const lvl = (f.lv ?? 0) * x.level;
  return (lvl + (f.ml ?? 0) * x.ml + (f.sk ?? 0) * x.skill + (f.at ?? 0) * x.attack + (f.ska ?? 0) * x.skill * x.attack + (f.c ?? 0)) * (f.x ?? 1);
}

// [min, max] of a spell with the multiplier of Ajustes.
export function spellRange(s, sp, x = formulaInputs(s)) {
  const k = sp.group === 'healing' ? C.SPELL_HEAL_FACTOR : C.SPELL_DAMAGE_FACTOR;
  // the script's numbers become int32 [CANARY combat.cpp ValueCallback getNumber<int32_t>]
  const a = Math.max(0, Math.trunc(term(sp.min, x) * k));
  const b = Math.max(0, Math.trunc(term(sp.max, x) * k));
  return [Math.min(a, b), Math.max(a, b)];
}

export function blockedByArmor(sp) {
  return Boolean(sp.blockArmor);
}

// --- Areas on the grid of SQM -------------------------------------------------

// Offsets {dx, dy} of an area, relative to its centre, turned to `facing`
// (areas are written looking north).
export function areaOffsets(name, facing = 'north') {
  const rows = D.AREAS[name];
  let cr = 0, cc = 0;
  rows.forEach((r, i) => { const j = r.indexOf('3'); if (j >= 0) { cr = i; cc = j; } });
  const out = [];
  rows.forEach((r, i) => [...r].forEach((ch, j) => {
    if (ch !== '1' && ch !== '3') return;
    const x = j - cc, y = i - cr;
    const [dx, dy] = facing === 'east' ? [-y, x] : facing === 'south' ? [-x, -y] : facing === 'west' ? [y, -x] : [x, y];
    out.push({ dx, dy, centre: ch === '3' });
  }));
  return out;
}

const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export const FACINGS = ['north', 'east', 'south', 'west'];
// The facing that points at (dx, dy) (same rule as the engine's facingOf).
export function facingTowards(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) return dx > 0 ? 'east' : 'west';
  return dy > 0 ? 'south' : 'north';
}

// SQM the spell reaches and the foes on them. `foes` = [{ x, y, ... }], the
// target first. `facing`: for 'direction' spells (default: where the character
// looks). Returns { cells: [{x,y}], hits: [foe] }.
export function spellTargets(s, sp, foes, facingOverride = null) {
  const target = foes[0];
  if (sp.target === 'target') return target ? { cells: [{ x: target.x, y: target.y }], hits: [target] } : { cells: [], hits: [] };
  if (sp.target === 'chain') {
    if (!target) return { cells: [], hits: [] };
    const hits = [target];
    while (hits.length < sp.chainTargets) {
      const last = hits[hits.length - 1];
      const next = foes.filter((f) => !hits.includes(f) && cheb(f, last) <= sp.chainSqm).sort((a, b) => cheb(a, last) - cheb(b, last))[0];
      if (!next) break;
      hits.push(next);
    }
    return { cells: hits.map((f) => ({ x: f.x, y: f.y })), hits };
  }
  let centre, facing = 'north', skipCentre = true;
  if (sp.target === 'targetArea') {
    if (!target) return { cells: [], hits: [] };
    centre = target;
    skipCentre = false;
  } else {
    centre = s.pos;
    if (sp.target === 'direction') facing = facingOverride ?? s.facing ?? 'east';
  }
  const cells = areaOffsets(sp.area, facing).filter((o) => !(o.centre && skipCentre)).map((o) => ({ x: centre.x + o.dx, y: centre.y + o.dy }));
  const hits = foes.filter((f) => cells.some((c) => c.x === f.x && c.y === f.y));
  return { cells, hits };
}

// Expected damage of a spell on the foes it hits (beyond a creature's HP is wasted).
function expectedTotal(sp, hits, avg, expected) {
  let total = 0;
  for (const f of hits) total += Math.min(expected(f, avg, sp) + (sp.echo ? expected(f, avg * sp.echo, sp) : 0), f.hp);
  return total;
}

// A 'direction' spell (waves, beams, Front Sweep): the character only looks to
// 4 sides, so the 4 facings are tried and the one with the most expected damage
// wins; a tie goes to the facing that points at the target (foes[0]). Other
// spells: their targets as they are. Returns { facing, cells, hits, total }.
export function aim(s, sp, foes, expected = (f, dmg) => dmg) {
  const [a, b] = spellRange(s, sp);
  const avg = (a + b) / 2;
  if (sp.target !== 'direction') {
    const pick = spellTargets(s, sp, foes);
    return { facing: s.facing ?? null, ...pick, total: expectedTotal(sp, pick.hits, avg, expected) };
  }
  const t = foes[0];
  const towards = t ? facingTowards(t.x - s.pos.x, t.y - s.pos.y) : s.facing ?? 'east';
  let best = null;
  for (const facing of [towards, ...FACINGS.filter((f) => f !== towards)]) {
    const pick = spellTargets(s, sp, foes, facing);
    const total = expectedTotal(sp, pick.hits, avg, expected);
    if (!best || total > best.total || (total === best.total && pick.hits.length > best.hits.length)) best = { facing, ...pick, total };
  }
  return best;
}

// --- Choosing what to cast ----------------------------------------------------

// Below SPELL_HEAL_BELOW of max HP: the ready healing spell with the biggest
// average heal (ties: less mana).
export function pickHeal(s) {
  if (!spellsOn()) return null;
  if (s.player.hp >= C.SPELL_HEAL_BELOW * Items.maxHpOf(s)) return null;
  const x = formulaInputs(s);
  let best = null, bestHeal = 0;
  for (const sp of D.spellsOf(s.player.vocation)) {
    if (sp.group !== 'healing' || !usable(s, sp)) continue;
    const [a, b] = spellRange(s, sp, x);
    const avg = (a + b) / 2;
    if (avg > bestHeal || (avg === bestHeal && best && sp.mana < best.mana)) { best = sp; bestHeal = avg; }
  }
  return best;
}

// The ready attack spell with the most expected damage over every foe its area
// hits; only while the mana left stays at or above SPELL_MANA_RESERVE.
// `expected(foe, dmg, spell)` gives the damage left after armor, mitigation and element.
export function pickAttack(s, foes, expected = (f, dmg) => dmg) {
  if (!spellsOn() || !foes.length) return null;
  const x = formulaInputs(s);
  const keep = C.SPELL_MANA_RESERVE * Items.maxManaOf(s);
  let best = null, bestDmg = 0;
  for (const sp of D.spellsOf(s.player.vocation)) {
    if (sp.group !== 'attack' || !usable(s, sp)) continue;
    if (s.player.mana - sp.mana < keep) continue;
    // expected(f, dmg, sp): what is left after armor, mitigation and element (M14.2);
    // 'direction' spells turn to their best side first (aim)
    const { hits, cells, facing, total } = aim(s, sp, foes, expected);
    if (!hits.length) continue;
    if (total > bestDmg || (total === bestDmg && best && sp.mana < best.spell.mana)) { best = { spell: sp, hits, cells, facing }; bestDmg = total; }
  }
  return best;
}

// After a cast (Tibia, TibiaWiki "Cooldown"): the spell's own cooldown, its
// primary group for the spell's group time and its secondary group (if any)
// for the spell's secondary time. `span` keeps how long each group was blocked
// for, for the cooldown bar of the screen. A cooldownMs of 0 (runes) only
// blocks the groups.
export function startCooldowns(s, sp) {
  s.spells ??= newSpellState();
  s.spells.span ??= {};
  const t = s.timeMs;
  if (sp.cooldownMs > 0) s.spells.cd[sp.id] = t + sp.cooldownMs;
  const block = (g, ms) => {
    if (!(ms > 0)) return;
    if (t + ms >= (s.spells.groups[g] ?? 0)) { s.spells.groups[g] = t + ms; s.spells.span[g] = ms; }
  };
  block(sp.group, sp.groupMs);
  if (sp.secondary) block(sp.secondary, sp.secondaryMs);
}

// For the cooldown bar (M21.5): every group blocked now, primary first.
// [{ group, leftMs, totalMs, primary }]
export function groupCooldowns(s) {
  const st = s.spells ?? newSpellState();
  const out = [];
  for (const g of [...D.PRIMARY_GROUPS, ...D.SECONDARY_GROUPS]) {
    const left = Math.max(0, (st.groups[g] ?? 0) - s.timeMs);
    const primary = D.PRIMARY_GROUPS.includes(g);
    if (!primary && !left) continue;
    out.push({ group: g, leftMs: left, totalMs: left ? Math.max(left, st.span?.[g] ?? left) : 0, primary });
  }
  return out;
}

// Momentum: `ms` off the cooldown of every spell and of the secondary groups;
// the primary groups (attack, healing) are not touched. Returns true if any
// cooldown was running.
export function momentum(s, ms) {
  if (!s.spells) return false;
  let any = false;
  const cut = (obj, k) => {
    if ((obj[k] ?? 0) <= s.timeMs) return;
    any = true;
    obj[k] = Math.max(s.timeMs, obj[k] - ms);
  };
  for (const id of Object.keys(s.spells.cd)) cut(s.spells.cd, id);
  for (const g of Object.keys(s.spells.groups)) if (!D.PRIMARY_GROUPS.includes(g)) cut(s.spells.groups, g);
  return any;
}

// For the UI: the vocation's spells with what blocks each one and when it is ready.
export function spellsView(s) {
  const x = formulaInputs(s);
  return D.spellsOf(s.player.vocation).map((sp) => {
    const [min, max] = spellRange(s, sp, x);
    const problem = spellProblem(s, sp);
    return {
      id: sp.id, name: sp.name, words: sp.words, level: sp.level, mana: sp.mana, group: sp.group, secondary: sp.secondary ?? null,
      element: sp.element, min: Math.round(min), max: Math.round(max), cooldownMs: sp.cooldownMs, on: C.SPELL_ON[sp.id] !== 0,
      problem: problem === 'sem mana' ? null : problem, waitMs: Math.max(0, readyAt(s, sp) - s.timeMs),
    };
  });
}
