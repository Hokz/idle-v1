// Conditions (G1, SYS-03.04): burning, poisoned, bleeding, electrified, freezing,
// dazzled, cursed (damage over time) and drunk, paralysed, rooted, feared.
// Pure: time comes in as dtMs, randomness only through the seeded rng of `s`.
//
// A target (s.player or a creature on the map) keeps `conditions`:
//   damage: { type, element, list: [damage of each turn still to come], interval, left (ms to the
//             next turn), source }
//   other:  { type, leftMs, source, speedChange? }
// and `condImmune`: { [type]: timeMs until which it cannot get it again } (Cleanse).
// source = who applied it: { kind: 'creature', id, name, uid? } | { kind: 'player', name }.
// The damage of a condition belongs to its source (the death log, XP and loot).
//
// Rules [CANARY src/creatures/combat/condition.cpp, Hokz/canary 666a60f6]:
// - damage list: ConditionDamage::init / generateDamageList (from the top down to 1)
//   when the script gives a total; the default table (src/data/conditions.js) otherwise.
// - delayed (every creature condition, Monsters::getDamageCondition DELAYED = 1): the
//   first turn comes one interval after it was applied.
// - one damage per turn: when a turn goes off, the next one waits a whole interval
//   (ConditionDamage::executeCondition pops the turn; the next has timeLeft = interval).
// - stacking (Creature::addCondition -> ConditionDamage::updateCondition/addCondition):
//   a new one of the same type replaces the one there only when its total damage is
//   bigger, keeping the time left to the next turn; otherwise nothing changes (it does
//   not even renew). Other conditions (Condition::updateCondition): renewed when the
//   new one ends later.
import { CONDITIONS, CLEANSE } from '../data/conditions.js';
import { MONSTER_ATTACKS } from '../data/monster-attacks.js';
import { MONSTERS } from '../data/monsters.js';
import { nextFloat } from './rng.js';

const uniform = (s, a, b) => a + Math.floor(nextFloat(s) * (b - a + 1));

// [CANARY ConditionDamage::generateDamageList] amount split from `start` down to 1.
export function damageList(amount, start) {
  amount = Math.abs(amount);
  const list = [];
  let sum = 0;
  for (let i = start; i > 0; --i) {
    const n = start + 1 - i;
    const med = Math.trunc((n * amount) / start);
    let x1, x2;
    do {
      sum += i;
      list.push(i);
      x1 = Math.abs(1 - (sum + i) / med);
      x2 = Math.abs(1 - sum / med);
    } while (x1 < x2);
  }
  return list;
}

// Cursed [WIKI Cursed.txt]: starts at 1 and grows each turn by a fixed percentage
// (`growth`, from the script), rounded; the last turn x `peak`% when the script has it.
export function curseList(count, growth, peak = null) {
  const list = [];
  for (let i = 0; i < count; i++) list.push(Math.max(1, Math.round((1 + growth / 100) ** i)));
  if (peak != null && list.length) list[list.length - 1] = Math.max(1, Math.round(list[list.length - 1] * (peak / 100)));
  return list;
}

// The turns of a damage condition. cond (from the script): { type, totalDamage? | min?, max?,
// startDamage?, damage?, ticks? (number of turns), interval?, growth?, peak? }
export function buildList(cond, s = null) {
  const def = CONDITIONS[cond.type];
  if (def.curve === 'increasing') {
    if (!cond.ticks || cond.growth == null) throw new Error(`${cond.type}: o script precisa dar ticks e growth`);
    return curseList(cond.ticks, cond.growth, cond.peak ?? null);
  }
  const min = cond.totalDamage ?? cond.min, max = cond.totalDamage ?? cond.max;
  if (min != null) { // [CANARY ConditionDamage::init]
    const amount = min === max ? min : uniform(s, Math.min(min, max), Math.max(min, max));
    if (!amount) return [];
    let start = Math.abs(cond.startDamage ?? 0);
    if (start > max) start = max;
    else if (start === 0) start = Math.max(1, Math.ceil(amount / 20));
    return damageList(amount, start);
  }
  const dmg = cond.damage ?? def.damage;
  if (dmg == null || !cond.ticks) throw new Error(`${cond.type}: sem dano total nem dano por turno e número de turnos`);
  return Array(cond.ticks).fill(dmg);
}

const total = (c) => c.list.reduce((a, b) => a + b, 0);
const isDamage = (type) => Boolean(CONDITIONS[type]?.element);

// Immune creature [CANARY Monster::isImmune(ConditionType_t)]: the script's condition
// immunities. [REGRA DO MOTOR] a creature that takes no damage of the element (100%)
// does not get it either: on the server every turn would be blocked (combatBlockHit).
export function immuneTo(creature, type) {
  if (!creature) return false;
  const id = typeof creature === 'string' ? creature : creature.id;
  if (MONSTER_ATTACKS[id]?.immunities?.includes(type)) return true;
  const el = CONDITIONS[type]?.element;
  return Boolean(el && (MONSTERS[id]?.elements?.[el] ?? 0) >= 100);
}

// Applies `cond` on `target`. `s` gives the time (Cleanse immunity) and the rng
// (a total drawn between min and max). Returns 'applied' | 'replaced' | 'renewed' |
// 'kept' (an equal or stronger one was there) | 'immune'.
export function applyCondition(target, cond, source, s = null) {
  const def = CONDITIONS[cond.type];
  if (!def) throw new Error(`condição desconhecida: ${cond.type}`);
  if (target.id && target.uid != null && immuneTo(target, cond.type)) return 'immune';
  if ((target.condImmune?.[cond.type] ?? -1) > (s?.timeMs ?? 0)) return 'immune';
  const list = (target.conditions ??= []);
  const had = list.find((c) => c.type === cond.type);
  if (isDamage(cond.type)) {
    const turns = buildList(cond, s);
    if (!turns.length) return 'kept';
    const interval = cond.interval ?? def.interval;
    if (!interval) throw new Error(`${cond.type}: sem intervalo`);
    const delayed = cond.delayed ?? true;
    const next = { type: cond.type, element: def.element, list: turns, interval, left: delayed ? interval : 0, source };
    if (!had) { list.push(next); return 'applied'; }
    if (turns.reduce((a, b) => a + b, 0) <= total(had)) return 'kept';
    Object.assign(had, { ...next, left: delayed ? had.left : 0 }); // keeps the time left to the next turn
    return 'replaced';
  }
  const ms = cond.duration ?? def.duration;
  if (!ms) throw new Error(`${cond.type}: sem duração`);
  const next = { type: cond.type, leftMs: ms, source, ...(cond.speedChange != null ? { speedChange: cond.speedChange } : {}) };
  if (!had) { list.push(next); return 'applied'; }
  if (had.leftMs >= ms) return 'kept';
  Object.assign(had, next);
  return 'renewed';
}

// One step of `dtMs` on the target's conditions. Returns the damage of this step,
// one entry per condition that went off: [{ type, element, amount, source }].
// A condition goes off at most once per call. Finished ones leave the list
// (rooted then leaves its immunity, when it has one).
export function conditionsTick(s, target, dtMs) {
  const list = target.conditions;
  if (!list?.length) return [];
  const out = [];
  for (const c of list) {
    if (c.list) {
      c.left -= dtMs;
      if (c.left > 0 || !c.list.length) continue;
      out.push({ type: c.type, element: c.element, amount: c.list.shift(), source: c.source });
      c.left = c.interval;
    } else c.leftMs -= dtMs;
  }
  const done = list.filter((c) => (c.list ? !c.list.length : c.leftMs <= 0));
  for (const c of done) {
    const imm = CONDITIONS[c.type].immunityMs;
    if (imm) (target.condImmune ??= {})[c.type] = (s?.timeMs ?? 0) + imm;
  }
  if (done.length) target.conditions = list.filter((c) => !done.includes(c));
  return out;
}

export const has = (target, type) => Boolean(target?.conditions?.some((c) => c.type === type));
export const get = (target, type) => target?.conditions?.find((c) => c.type === type) ?? null;

export function cure(target, type) {
  if (!target?.conditions) return false;
  const n = target.conditions.length;
  target.conditions = target.conditions.filter((c) => c.type !== type);
  return target.conditions.length < n;
}

export function cureAll(target) {
  if (target) target.conditions = [];
}

// Charm Cleanse took one condition away [CANARY combat.cpp CombatConditionFunc]: a
// random one among the cleansable, and the character cannot get it for 11 s.
// Returns the type removed, or null when there was none.
export function cleanse(s, target) {
  const can = (target.conditions ?? []).filter((c) => CLEANSE.cleansable.includes(c.type));
  if (!can.length) return null;
  const type = can[uniform(s, 0, can.length - 1)].type;
  cure(target, type);
  (target.condImmune ??= {})[type] = s.timeMs + CLEANSE.immunityMs;
  return type;
}

// Drunk [CANARY Creature::onWalk]: r = uniform(0, 60); r < 4 turns the step to that
// direction (north, east, south, west). Returns [dx, dy] of the step taken.
const CARDINAL = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export function drunkStep(s, target, step) {
  if (!has(target, 'drunk')) return step;
  const r = uniform(s, 0, CONDITIONS.drunk.wrongStepIn - 1);
  return r < CARDINAL.length ? CARDINAL[r] : step;
}

// Paralysed: the time of a step / the speed multiplier [CANARY monsters.cpp 'speed':
// multiplier = 1 + speedChange/1000]. [INFERIDO] the server draws the new speed
// between multiplier/2 and multiplier of the base; here the multiplier itself.
export function stepFactor(target) {
  const p = get(target, 'paralysed');
  if (!p) return 1;
  return 1 / Math.max(0.1, 1 + (p.speedChange ?? 0) / 1000);
}

export const canWalk = (target) => !has(target, 'rooted');
export const canUseItems = (target) => !has(target, 'feared'); // spells and items [WIKI Special_Conditions: Feared]

// For the status bar: one icon per active condition, in the order they came.
export function iconsOf(target) {
  return (target?.conditions ?? []).map((c) => ({ type: c.type, element: CONDITIONS[c.type].element }));
}
