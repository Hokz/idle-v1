// Bag, equipment and loot rules. Works on a state that the caller already cloned.
import * as B from '../data/balance.js';
import { VOCATIONS } from '../data/vocations.js';
import { ITEMS, SLOTS } from '../data/items.js';
import { nextFloat } from './rng.js';

export function emptyEquipment() {
  return Object.fromEntries(SLOTS.map((s) => [s, null]));
}

// Sum of what the worn items give.
export function gearStats(s) {
  const t = { attack: 0, armor: 0, skill: 0, hpPct: 0, manaPct: 0 };
  for (const id of Object.values(s.equipment)) {
    if (!id) continue;
    const it = ITEMS[id];
    t.attack += it.attack ?? 0;
    t.armor += (it.armor ?? 0) + (it.defense ?? 0);
    for (const k of ['skill', 'hpPct', 'manaPct']) t[k] += it.bonus?.[k] ?? 0;
  }
  return t;
}

export function maxHpOf(s) {
  return B.maxHpWithGear(VOCATIONS[s.player.vocation], s.player.level, gearStats(s).hpPct);
}

export function maxManaOf(s) {
  return B.maxManaWithGear(VOCATIONS[s.player.vocation], s.player.level, gearStats(s).manaPct);
}

const takesSlot = (id) => ITEMS[id].kind !== 'coin' && !ITEMS[id].free;

export function bagUsed(s) {
  return s.inventory.filter((e) => takesSlot(e.id)).length;
}

export function countOf(s, id) {
  return s.inventory.find((e) => e.id === id)?.count ?? 0;
}

// Adds items to the bag. Returns how many fitted (0 when a new kind finds the bag full).
export function addItem(s, id, count = 1) {
  const it = ITEMS[id];
  if (it.kind === 'coin') {
    s.gold += it.coinValue * count;
    return count;
  }
  const e = s.inventory.find((x) => x.id === id);
  if (e) {
    e.count += count;
    return count;
  }
  if (takesSlot(id) && bagUsed(s) >= B.BAG_SLOTS) return 0;
  s.inventory.push({ id, count });
  return count;
}

export function removeItem(s, id, count = 1) {
  const e = s.inventory.find((x) => x.id === id);
  if (!e || e.count < count) return false;
  e.count -= count;
  if (e.count === 0) s.inventory.splice(s.inventory.indexOf(e), 1);
  return true;
}

// Why the item cannot be worn now, or null.
export function equipProblem(s, id) {
  const it = ITEMS[id];
  if (!it || it.kind !== 'equipment') return 'não é equipamento';
  if (it.vocations && !it.vocations.includes(s.player.vocation)) return `só para ${it.vocations.map((v) => VOCATIONS[v].name).join(', ')}`;
  if (s.player.level < it.level) return `precisa de level ${it.level}`;
  return null;
}

// Puts one item from the bag on its slot. Whatever leaves the body goes to the bag.
// Returns an error text, or null on success.
export function equipItem(s, id) {
  const problem = equipProblem(s, id);
  if (problem) return problem;
  if (countOf(s, id) < 1) return 'não está na mochila';
  const it = ITEMS[id];
  const out = [s.equipment[it.slot]];
  if (it.twoHanded) out.push(s.equipment.shield);
  if (it.slot === 'shield' && s.equipment.weapon && ITEMS[s.equipment.weapon].twoHanded) out.push(s.equipment.weapon);
  const leaving = out.filter(Boolean);
  // space check: the bag after the swap must fit
  const after = new Map(s.inventory.map((e) => [e.id, e.count]));
  after.set(id, after.get(id) - 1);
  for (const o of leaving) after.set(o, (after.get(o) ?? 0) + 1);
  const used = [...after].filter(([k, c]) => c > 0 && takesSlot(k)).length;
  if (used > B.BAG_SLOTS) return 'mochila cheia';
  removeItem(s, id);
  if (it.twoHanded) s.equipment.shield = null;
  if (it.slot === 'shield' && s.equipment.weapon && ITEMS[s.equipment.weapon].twoHanded) s.equipment.weapon = null;
  s.equipment[it.slot] = id;
  for (const o of leaving) addItem(s, o);
  clampVitals(s);
  return null;
}

export function unequipItem(s, slot) {
  const id = s.equipment[slot];
  if (!id) return 'slot vazio';
  if (countOf(s, id) === 0 && takesSlot(id) && bagUsed(s) >= B.BAG_SLOTS) return 'mochila cheia';
  s.equipment[slot] = null;
  addItem(s, id);
  clampVitals(s);
  return null;
}

function clampVitals(s) {
  s.player.hp = Math.min(s.player.hp, maxHpOf(s));
  s.player.mana = Math.min(s.player.mana, maxManaOf(s));
}

// Wears the best usable items (by itemScore). Weapon and shield are chosen
// together because a two-handed weapon takes the shield slot too.
// Returns the ids that were equipped.
export function equipBest(s) {
  const voc = VOCATIONS[s.player.vocation];
  const score = (id) => (id ? B.itemScore(ITEMS[id], voc) : 0);
  const usable = (slot) => s.inventory.map((e) => e.id).filter((id) => ITEMS[id].slot === slot && !equipProblem(s, id));
  const changed = [];
  const wear = (id) => {
    if (!equipItem(s, id)) changed.push(id);
  };
  for (const slot of ['head', 'amulet', 'armor', 'legs', 'boots', 'ring']) {
    const best = usable(slot).sort((a, b) => score(b) - score(a))[0];
    if (best && score(best) > score(s.equipment[slot])) wear(best);
  }
  const weapons = [s.equipment.weapon, ...usable('weapon')];
  const shields = [s.equipment.shield, ...usable('shield')];
  let pick = null;
  let bestScore = score(s.equipment.weapon) + score(s.equipment.shield);
  for (const w of weapons) {
    for (const sh of shields) {
      if (w && sh && ITEMS[w].twoHanded) continue;
      const total = score(w) + score(sh);
      if (total > bestScore) {
        bestScore = total;
        pick = [w, sh];
      }
    }
  }
  if (pick) {
    const [w, sh] = pick;
    if (w && ITEMS[w].twoHanded) {
      if (w !== s.equipment.weapon) wear(w);
    } else {
      if (w !== s.equipment.weapon && w) wear(w);
      if (sh !== s.equipment.shield && sh) wear(sh);
    }
  }
  return changed;
}

// Rolls a monster's loot table: [{ id, count }].
export function rollLoot(s, monster) {
  const got = [];
  for (const l of monster.loot ?? []) {
    if (nextFloat(s) >= l.chance) continue;
    const min = l.min ?? 1, max = l.max ?? 1;
    const count = min + Math.floor(nextFloat(s) * (max - min + 1));
    const id = l.oneOf ? l.oneOf[Math.floor(nextFloat(s) * l.oneOf.length)] : l.id;
    if (count > 0) got.push({ id, count });
  }
  return got;
}

// --- Potions (M3) ------------------------------------------------------------

export function potionProblem(s, id) {
  const it = ITEMS[id];
  if (!it || it.kind !== 'potion') return 'não é poção';
  if (it.vocations && !it.vocations.includes(s.player.vocation)) return `só para ${it.vocations.map((v) => VOCATIONS[v].name).join(', ')}`;
  if (s.player.level < it.level) return `precisa de level ${it.level}`;
  return null;
}

// Best potion of a kind (hp | mana) this character can drink, among `ids`.
export function bestPotion(s, restores, ids) {
  return ids
    .filter((id) => ITEMS[id]?.kind === 'potion' && ITEMS[id].restores === restores && !potionProblem(s, id))
    .sort((a, b) => ITEMS[b].healPct - ITEMS[a].healPct)[0] ?? null;
}

// Drinks one potion from the bag. Returns the amount restored, or an error text.
export function drink(s, id) {
  const problem = potionProblem(s, id);
  if (problem) return problem;
  if (countOf(s, id) < 1) return 'não está na mochila';
  if (s.potionMs > 0) return 'espere a poção anterior';
  const it = ITEMS[id];
  removeItem(s, id);
  s.potionMs = B.POTION_COOLDOWN_MS;
  const p = s.player;
  if (it.restores === 'hp') {
    const max = maxHpOf(s);
    const gain = Math.min(max - p.hp, Math.round(max * it.healPct));
    p.hp += gain;
    return gain;
  }
  const max = maxManaOf(s);
  const gain = Math.min(max - p.mana, Math.round(max * it.healPct));
  p.mana += gain;
  return gain;
}
