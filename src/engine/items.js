// Bag, equipment and loot rules. Works on a state that the caller already cloned.
import * as B from '../data/balance.js';
import { VOCATIONS } from '../data/vocations.js';
import { ITEMS, SLOTS, AMMO_STACK } from '../data/items.js';
import { WEAPONS } from '../data/weapons.js';
import { MAX_TIER } from '../data/forge.js';
import { nextFloat } from './rng.js';

// Bag entries: { id, count } and, for equipment, { id, count, tier }. The tier
// belongs to the item instance (M10): equal items of the same tier stack, a
// different tier takes its own entry. The tier of what is worn is in
// s.equipmentTier[slot] (equipment[slot] keeps the id).

export function emptyEquipment() {
  return Object.fromEntries(SLOTS.map((s) => [s, null]));
}

// Unique id of an item instance (M20.2): "<character id>:<n>", from a counter in
// the state, so it stays deterministic. A bag entry is one stack; equal items of
// the same tier still stack and share the entry's uid (the 40-slot bag rule is
// unchanged), and each equipped item has its own.
export function newItemUid(s) {
  s.itemSeq = (s.itemSeq ?? 0) + 1;
  return `${s.player?.id ?? 'local'}:${s.itemSeq}`;
}

export function emptyEquipmentUid() {
  return Object.fromEntries(SLOTS.map((s) => [s, null]));
}

export function emptyEquipmentTier() {
  return Object.fromEntries(SLOTS.map((s) => [s, 0]));
}

// Highest tier an item can reach (0 for anything that is not equipment).
export function maxTier(id) {
  const it = ITEMS[id];
  return it?.kind === 'equipment' ? MAX_TIER[it.forgeClass] ?? 0 : 0; // quivers: no class, tier 0 (Q1)
}

export function validTier(id, tier) {
  return Number.isInteger(tier) && tier >= 0 && tier <= maxTier(id);
}

const tierOf = (e) => e.tier ?? 0;
// Ammunition lives in the quiver (s.quiver, Q1), everything else in the bag.
const isAmmo = (id) => ITEMS[id]?.kind === 'ammo';
const listOf = (s, id) => (isAmmo(id) ? (s.quiver ??= []) : s.inventory);
const findEntry = (s, id, tier = 0) => listOf(s, id).find((x) => x.id === id && tierOf(x) === tier);

// --- Quiver (Q1) ----------------------------------------------------------------
// The quiver worn holds quiverSlots stacks of AMMO_STACK [CANARY items.xml
// containersize]. Its content stays when the quiver changes (moved to the new
// one); with no quiver worn nothing more fits and the bow does not shoot.
export const quiverSlots = (s) => ITEMS[s.equipment?.ammo]?.quiverSlots ?? 0;

// How many more of `id` fit in the quiver worn.
export function quiverRoom(s, id) {
  const used = (s.quiver ?? []).reduce((a, e) => a + Math.ceil(e.count / AMMO_STACK), 0);
  const mine = countOf(s, id);
  const partial = mine % AMMO_STACK ? AMMO_STACK - (mine % AMMO_STACK) : 0;
  return Math.max(0, partial + (quiverSlots(s) - used) * AMMO_STACK);
}

// --- Stack in hand (Q3) -----------------------------------------------------------
// Spears and stars stack in the hand as in Tibia, up to 100 [WIKI: stackable].
// s.weaponCount = how many are in the hand (1 for any other weapon).
export const HAND_STACK = 100;
export const stacksInHand = (id) => Boolean(WEAPONS[id]?.breakChance);
export const handCount = (s) => (s.equipment?.weapon ? s.weaponCount ?? 1 : 0);

// Moves the bag's spares of the spear worn into the hand, up to HAND_STACK.
export function stackHand(s) {
  const id = s.equipment?.weapon;
  if (!stacksInHand(id)) return;
  const tier = s.equipmentTier?.weapon ?? 0;
  const k = Math.min(countOf(s, id, tier), HAND_STACK - handCount(s));
  if (k > 0 && removeItem(s, id, k, tier)) s.weaponCount = handCount(s) + k;
}

// The ammunition the worn weapon needs (arrow | bolt), or null (no bow/crossbow).
export const ammoNeeded = (s) => WEAPONS[s.equipment?.weapon]?.ammo ?? null;

// Can the worn weapon shoot? Bows and crossbows need a quiver with their own
// ammunition [WIKI Ammunition]; every other weapon always can.
export function canShoot(s) {
  const a = ammoNeeded(s);
  return !a || (Boolean(s.equipment?.ammo) && countOf(s, a) > 0);
}

// Sum of what the worn items give.
export function gearStats(s) {
  // skills: +N per skill from the items (sword ring, ML of wands...), M22.3
  const t = { attack: 0, armor: 0, defense: 0, skills: {}, protections: {} };
  for (const id of Object.values(s.equipment)) {
    if (!id) continue;
    const it = ITEMS[id];
    t.attack += it.attack ?? 0;
    // [WIKI] armor: head, amulet, armor, legs, boots, ring (shields give defense)
    if (it.slot !== 'shield' && it.slot !== 'weapon') t.armor += it.armor ?? 0;
    if (it.slot === 'shield') t.defense += it.defense ?? 0;
    // % protection by damage type, one entry per item: { fire: 5 } (M14.2)
    for (const [type, pct] of Object.entries(it.protection ?? {})) (t.protections[type] ??= []).push(pct);
    for (const [k, n] of Object.entries(it.skills ?? {})) t.skills[k] = (t.skills[k] ?? 0) + n;
  }
  return t;
}

export function maxHpOf(s) {
  return B.maxHp(VOCATIONS[s.player.vocation], s.player.level); // no real item gives % HP (M22.3)
}

export function maxManaOf(s) {
  return B.maxMana(VOCATIONS[s.player.vocation], s.player.level);
}

const takesSlot = (id) => ITEMS[id].kind !== 'coin' && ITEMS[id].kind !== 'ammo' && !ITEMS[id].free;

export function bagUsed(s) {
  return s.inventory.filter((e) => takesSlot(e.id)).length;
}

export function countOf(s, id, tier = 0) {
  return findEntry(s, id, tier)?.count ?? 0;
}

// Adds items to the bag. Returns how many fitted (0 when a new kind finds the bag full).
// A tier above the item's class maximum is a bug in the caller: it throws.
export function addItem(s, id, count = 1, tier = 0, uid = null) {
  const it = ITEMS[id];
  if (!validTier(id, tier)) throw new Error(`invalid tier ${tier} for ${id} (max ${maxTier(id)})`);
  if (it.kind === 'coin') {
    s.gold += it.coinValue * count;
    return count;
  }
  if (isAmmo(id)) count = Math.min(count, quiverRoom(s, id)); // only what the quiver takes
  if (count < 1) return 0;
  const e = findEntry(s, id, tier);
  if (e) {
    e.count += count;
    return count;
  }
  if (isAmmo(id)) {
    s.quiver.push({ id, count });
    return count;
  }
  if (takesSlot(id) && bagUsed(s) >= B.BAG_SLOTS) return 0;
  s.inventory.push(it.kind === 'equipment' ? { id, count, tier, uid: uid ?? newItemUid(s) } : it.kind === 'rune' ? { id, count, charges: it.charges, uid: uid ?? newItemUid(s) } : { id, count, uid: uid ?? newItemUid(s) });
  return count;
}

export function removeItem(s, id, count = 1, tier = 0) {
  const e = findEntry(s, id, tier);
  if (!e || e.count < count) return false;
  e.count -= count;
  const list = listOf(s, id);
  if (e.count === 0) list.splice(list.indexOf(e), 1);
  return true;
}

// G2: why the character cannot use this rune now (null = it can), cooldowns apart.
// [CANARY Spell::playerRuneSpellCheck: level, magic level (with the items'), vocation]
export function runeProblem(s, id) {
  const it = ITEMS[id];
  if (!it || it.kind !== 'rune') return 'não é runa';
  if (it.vocations && !it.vocations.includes(s.player.vocation)) return `só para ${it.vocations.map((v) => VOCATIONS[v].name).join(', ')}`;
  if (s.player.level < it.level) return `precisa de level ${it.level}`;
  const ml = (s.player.skills.magic?.value ?? 0) + (gearStats(s).skills.magic ?? 0);
  if (ml < it.magicLevel) return `precisa de magic level ${it.magicLevel}`;
  return null;
}

// Charges left on the rune in use (0 = none in the bag).
export const runeCharges = (s, id) => findEntry(s, id)?.charges ?? 0;

// G2: one use of a rune: a charge off the one in use; at 0 that rune is gone and
// the next one of the stack (full) takes its place; the last one leaves the bag.
export function spendRuneCharge(s, id) {
  const e = findEntry(s, id);
  if (!e) return false;
  e.charges = (e.charges ?? ITEMS[id].charges) - 1;
  if (e.charges > 0) return true;
  removeItem(s, id, 1);
  if (e.count > 0) e.charges = ITEMS[id].charges;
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

// Puts one item (of that tier) from the bag on its slot. Whatever leaves the
// body goes to the bag with its tier. Returns an error text, or null on success.
export function equipItem(s, id, tier = 0) {
  const problem = equipProblem(s, id);
  if (problem) return problem;
  if (countOf(s, id, tier) < 1) return 'não está na mochila';
  const it = ITEMS[id];
  const out = [it.slot];
  if (it.twoHanded) out.push('shield');
  if (it.slot === 'shield' && s.equipment.weapon && ITEMS[s.equipment.weapon].twoHanded) out.push('weapon');
  const leaving = out.filter((slot) => s.equipment[slot]).map((slot) => ({ id: s.equipment[slot], tier: s.equipmentTier[slot] ?? 0, uid: s.equipmentUid?.[slot] ?? null, n: slot === 'weapon' ? handCount(s) : 1 }));
  // space check: the bag after the swap must fit
  const key = (i, t) => `${i}|${t}`;
  const after = new Map(s.inventory.map((e) => [key(e.id, tierOf(e)), { id: e.id, c: e.count }]));
  after.get(key(id, tier)).c--;
  for (const o of leaving) {
    const k = key(o.id, o.tier);
    if (after.has(k)) after.get(k).c += o.n;
    else after.set(k, { id: o.id, c: o.n });
  }
  const used = [...after.values()].filter((x) => x.c > 0 && takesSlot(x.id)).length;
  if (used > B.BAG_SLOTS) return 'mochila cheia';
  const from = findEntry(s, id, tier);
  const uid = from.count === 1 && from.uid ? from.uid : newItemUid(s); // the last one of a stack keeps its id
  removeItem(s, id, 1, tier);
  s.equipmentUid ??= emptyEquipmentUid();
  for (const slot of out) {
    s.equipment[slot] = null;
    s.equipmentTier[slot] = 0;
    s.equipmentUid[slot] = null;
  }
  s.equipment[it.slot] = id;
  s.equipmentTier[it.slot] = tier;
  s.equipmentUid[it.slot] = uid;
  if (out.includes('weapon')) s.weaponCount = it.slot === 'weapon' ? 1 : 0;
  for (const o of leaving) addItem(s, o.id, o.n, o.tier, o.uid);
  stackHand(s); // a spear takes the whole stack into the hand (Q3)
  clampVitals(s);
  return null;
}

// G3: what was worn in `slot` is lost on death (the quiver with what is in it).
export function loseSlot(s, slot) {
  const id = s.equipment[slot];
  if (!id) return null;
  s.equipment[slot] = null;
  s.equipmentTier[slot] = 0;
  if (s.equipmentUid) s.equipmentUid[slot] = null;
  if (slot === 'weapon') s.weaponCount = 0;
  if (slot === 'ammo') s.quiver = [];
  clampVitals(s);
  return id;
}

export function unequipItem(s, slot) {
  const id = s.equipment[slot];
  if (!id) return 'slot vazio';
  const tier = s.equipmentTier[slot] ?? 0;
  if (countOf(s, id, tier) === 0 && takesSlot(id) && bagUsed(s) >= B.BAG_SLOTS) return 'mochila cheia';
  const uid = s.equipmentUid?.[slot] ?? null;
  const n = slot === 'weapon' ? handCount(s) : 1; // the whole stack of spears (Q3)
  s.equipment[slot] = null;
  s.equipmentTier[slot] = 0;
  if (s.equipmentUid) s.equipmentUid[slot] = null;
  if (slot === 'weapon') s.weaponCount = 0;
  addItem(s, id, n, tier, uid);
  clampVitals(s);
  return null;
}

function clampVitals(s) {
  s.player.hp = Math.min(s.player.hp, maxHpOf(s));
  s.player.mana = Math.min(s.player.mana, maxManaOf(s));
}

// Wears the best usable items (by itemScore; between equal items the higher
// tier wins). Weapon and shield are chosen together because a two-handed
// weapon takes the shield slot too. Returns the ids that were equipped.
export function equipBest(s) {
  const voc = VOCATIONS[s.player.vocation];
  // candidates are { id, tier }
  // quivers: the bigger the better (Q1)
  const score = (c) => (c ? B.itemScore(ITEMS[c.id], voc) + (ITEMS[c.id].quiverSlots ?? 0) : 0);
  // same item, higher tier: better too (another item with the same score is not)
  const better = (a, b) => score(a) > score(b) || (score(a) === score(b) && a?.id === b?.id && (a?.tier ?? 0) > (b?.tier ?? 0));
  const worn = (slot) => (s.equipment[slot] ? { id: s.equipment[slot], tier: s.equipmentTier[slot] ?? 0 } : null);
  const same = (a, b) => (a?.id ?? null) === (b?.id ?? null) && (a?.tier ?? 0) === (b?.tier ?? 0);
  const usable = (slot) => s.inventory.filter((e) => ITEMS[e.id].slot === slot && !equipProblem(s, e.id)).map((e) => ({ id: e.id, tier: tierOf(e) }));
  const changed = [];
  const wear = (c) => {
    if (!equipItem(s, c.id, c.tier)) changed.push(c.id);
  };
  for (const slot of ['head', 'amulet', 'armor', 'legs', 'boots', 'ring', 'ammo']) {
    const best = usable(slot).sort((a, b) => score(b) - score(a) || b.tier - a.tier)[0];
    if (best && better(best, worn(slot))) wear(best);
  }
  // a bow or crossbow only with its ammunition in a worn quiver (Q1)
  const shoots = (c) => !WEAPONS[c.id]?.ammo || (Boolean(s.equipment.ammo) && countOf(s, WEAPONS[c.id].ammo) > 0);
  const weapons = [worn('weapon'), ...usable('weapon').filter(shoots)];
  const shields = [worn('shield'), ...usable('shield')];
  let pick = null;
  let bestScore = score(worn('weapon')) + score(worn('shield'));
  let bestTiers = (worn('weapon')?.tier ?? 0) + (worn('shield')?.tier ?? 0);
  for (const w of weapons) {
    for (const sh of shields) {
      if (w && sh && ITEMS[w.id].twoHanded) continue;
      const total = score(w) + score(sh);
      const tiers = (w?.tier ?? 0) + (sh?.tier ?? 0);
      if (total > bestScore || (total === bestScore && tiers > bestTiers && (w?.id ?? null) === s.equipment.weapon && (sh?.id ?? null) === s.equipment.shield)) {
        bestScore = total;
        bestTiers = tiers;
        pick = [w, sh];
      }
    }
  }
  if (pick) {
    const [w, sh] = pick;
    if (w && ITEMS[w.id].twoHanded) {
      if (!same(w, worn('weapon'))) wear(w);
    } else {
      if (w && !same(w, worn('weapon'))) wear(w);
      if (sh && !same(sh, worn('shield'))) wear(sh);
    }
  }
  return changed;
}

// Rolls a monster's loot table: [{ id, count }]. equipmentOnly: only the
// equipment entries are rolled (extra boss rolls of the Bosstiary, C8).
export function rollLoot(s, monster, { equipmentOnly = false } = {}) {
  const got = [];
  for (const l of monster.loot ?? []) {
    if (equipmentOnly && ITEMS[l.oneOf?.[0] ?? l.id]?.kind !== 'equipment') continue;
    if (nextFloat(s) >= (B.LOOT_RATE === 1 ? l.chance : Math.min(1, l.chance * B.LOOT_RATE))) continue;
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
    .sort((a, b) => ITEMS[b].min + ITEMS[b].max - ITEMS[a].min - ITEMS[a].max)[0] ?? null;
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
  // a whole number from min to max, as Canary's doTargetCombatHealth/Mana
  const roll = it.min + Math.floor(nextFloat(s) * (it.max - it.min + 1));
  if (it.restores === 'hp') {
    const gain = Math.min(maxHpOf(s) - p.hp, roll);
    p.hp += gain;
    return gain;
  }
  const gain = Math.min(maxManaOf(s) - p.mana, roll);
  p.mana += gain;
  return gain;
}
