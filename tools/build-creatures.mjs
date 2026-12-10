// Builds the creatures and their loot from Tibia global (M22.4):
//   docs/ref/tibia_creatures.json (TibiaWiki: hp, exp, armor, mitigation, speed,
//     damage modifiers, abilities, loot statistics)
//   docs/ref/precos_loot.json (TibiaWiki npcvalue: what an NPC pays for each item)
//   docs/ref/tibiawiki_weapons_*.json + docs/ref/canary_items_equipment.json
//     (equipment that only the loot brings, with the rules of M22.3)
// Writes src/data/creatures-tibia.js and src/data/loot-items.js (generated: do
// not edit them by hand). Run again whenever a reference or monsters.js changes.
//
// Usage: node tools/build-creatures.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRefs, tibiaOf } from './audit-items.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => JSON.parse(readFileSync(join(root, f), 'utf8'));
const { MONSTERS, WIKI_NAME } = await import('../src/data/monsters.js');
const { ITEMS } = await import('../src/data/items.js');
const { HUNTS } = await import('../src/data/hunts.js');

export const CREATURES_FILE = 'docs/ref/tibia_creatures.json';
export const PRICES_FILE = 'docs/ref/precos_loot.json';
// loot_table rarity -> chance (middle of the wiki's range) when a creature has no
// loot statistics [ESTIMADO]
export const RARITY_CHANCE = { always: 1, common: 0.6, uncommon: 0.15, 'semi-rare': 0.03, rare: 0.0075, 'very rare': 0.0025 };
// drops of a yearly event, not the creature's normal loot
export const EVENT_ONLY = /\(Anniversary Calendar Bonus\)/;
export const ELEMENTS = ['physical', 'earth', 'fire', 'energy', 'ice', 'holy', 'death', 'lifedrain', 'drown'];

const creatures = Object.fromEntries(read(CREATURES_FILE).creatures.map((c) => [c.name, c]));
const prices = Object.fromEntries(read(PRICES_FILE).items.map((p) => [p.item.toLowerCase(), p]));
const refs = loadRefs();

export const wikiNameOf = (m) => WIKI_NAME[m.id] ?? m.name;
export const slug = (name) => name.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
export function amountRange(text) {
  const m = String(text ?? '').match(/(\d+)\s*-\s*(\d+)/);
  if (m) return [Number(m[1]), Number(m[2])];
  const n = Number(String(text ?? '').match(/\d+/)?.[0]);
  return n ? [n, n] : [1, 1];
}
const melee = (c) => {
  const a = (c.abilities ?? []).find((x) => x.type === 'Melee');
  const m = String(a?.damage ?? '').match(/(\d+)\s*-\s*(\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : [0, 0];
};

// the hand-made items by name (the generated ones are made again here)
const handByName = Object.fromEntries(Object.values(ITEMS).filter((i) => !i.generated).map((i) => [i.name.toLowerCase(), i.id]));

// --- equipment of the loot: slot, art and weapon kind by the wiki type --------
const EQUIP = {
  'sword weapons': { slot: 'weapon', weapon: 'sword', art: 'sword' },
  'axe weapons': { slot: 'weapon', weapon: 'axe', art: 'axe' },
  'club weapons': { slot: 'weapon', weapon: 'club', art: 'mace' },
  'distance weapons': { slot: 'weapon', weapon: 'distance', art: 'spear' },
  wands: { slot: 'weapon', weapon: 'wand', art: 'wand_spark' },
  rods: { slot: 'weapon', weapon: 'rod', art: 'rod_moss' },
  shields: { slot: 'shield', art: 'wooden_shield' },
  spellbooks: { slot: 'shield', art: 'leaf_shield' },
  helmets: { slot: 'head', art: 'iron_helmet' },
  armors: { slot: 'armor', art: 'chain_armor' },
  legs: { slot: 'legs', art: 'chain_legs' },
  boots: { slot: 'boots', art: 'leather_boots' },
  rings: { slot: 'ring', art: 'copper_ring' },
  'amulets and necklaces': { slot: 'amulet', art: 'bone_amulet' },
};
const CLASS_VOC = { sword: ['knight'], axe: ['knight'], club: ['knight'], distance: ['paladin'], wand: ['sorcerer'], rod: ['druid'] };
const LOOT_ART = { food: 'meat', valuables: 'small_diamond', 'creature products': 'spider_silk', liquids: 'health_potion', ammunition: 'arrow' };

function lootTier(itemName) {
  // the lowest tier of the hunts whose creatures drop it (forge class, M10)
  let best = null;
  for (const h of HUNTS) for (const { id } of h.monsters) {
    const c = creatures[wikiNameOf(MONSTERS[id])];
    const names = (c?.loot_stats?.items ?? c?.loot_table ?? []).map((x) => x.item.toLowerCase());
    if (names.includes(itemName.toLowerCase())) best = best === null ? h.tier : Math.min(best, h.tier);
  }
  return best ?? 0;
}

const newItems = new Map(), newWeapons = {}, pending = new Map();
function itemFor(name, by) {
  const key = name.toLowerCase();
  if (handByName[key]) return handByName[key];
  const id = slug(name);
  if (newItems.has(id)) return id;
  const p = prices[key];
  const type = (p?.type ?? '').toLowerCase();
  const value = p?.npc_sell_price ?? 0;
  const priceFields = p ? (value > 0 ? { value } : { value: 0, sellable: false }) : { value: 0, valuePending: true };
  if (!p) pending.set(name, [...(pending.get(name) ?? []), by]);
  const eq = EQUIP[type];
  const t = eq && tibiaOf(name, refs);
  if (eq && t) {
    const it = { id, name, assetKey: `item.${eq.art}`, kind: 'equipment', slot: eq.slot, tier: lootTier(name), tibiaId: Number(t.tibiaId ?? 0) || null, level: t.level, vocations: null, ...priceFields };
    if (eq.weapon) it.vocations = CLASS_VOC[eq.weapon];
    else if (t.vocations) it.vocations = t.vocations.split(',');
    if (it.vocations?.every((v) => v === 'monk')) { // the game has no Monk yet: loot only (BACKLOG)
      const l = { id, name, assetKey: `item.${eq.art}`, kind: 'loot', monkOnly: true, ...priceFields };
      newItems.set(id, l);
      return id;
    }
    if (eq.slot !== 'weapon' && eq.slot !== 'shield' && t.armor) it.armor = t.armor;
    if (eq.slot === 'shield') it.defense = t.defense;
    if (Object.keys(t.skills).length) it.skills = t.skills;
    if (Object.keys(t.protection).length) it.protection = t.protection;
    if (t.twoHanded) it.twoHanded = true;
    if (eq.weapon) {
      if (eq.weapon === 'wand' || eq.weapon === 'rod') newWeapons[id] = { type: 'wand', level: t.level, min: t.min, max: t.max, mana: t.mana, range: t.range, element: t.element };
      else if (eq.weapon === 'distance') newWeapons[id] = { type: 'distance', level: t.level, attack: t.attack, range: t.range, ...(t.hitBonus ? { hitBonus: t.hitBonus } : {}) };
      else newWeapons[id] = { type: 'melee', skill: eq.weapon, level: t.level, attack: t.attack, defense: t.defense, ...(t.extraDefense ? { extraDefense: t.extraDefense } : {}), ...(t.elementAttack ? { element: t.element, elementAttack: t.elementAttack } : {}) };
    }
    newItems.set(id, it);
    return id;
  }
  const it = { id, name, assetKey: `item.${LOOT_ART[type] ?? 'demon_horn'}`, kind: 'loot', ...priceFields };
  if (type === 'valuables') it.free = true; // gems take no bag space, like the ones the game had
  newItems.set(id, it);
  return id;
}

// --- the creatures -------------------------------------------------------------
const out = {};
const missing = [];
for (const m of Object.values(MONSTERS)) {
  if (m.boss) continue;
  const name = wikiNameOf(m);
  const c = creatures[name];
  if (!c) { missing.push(name); continue; }
  const [minHit, maxHit] = melee(c);
  const elements = Object.fromEntries(ELEMENTS.map((e) => [e, 100 - (c.mods?.[e] ?? 100)]));
  let loot, estimated = false;
  if (c.loot_stats?.items?.length) {
    loot = c.loot_stats.items.filter((x) => !EVENT_ONLY.test(x.item)).map((x) => { const [min, max] = amountRange(x.amount); return { id: itemFor(x.item, name), chance: Number((x.chance_pct / 100).toPrecision(6)), min, max }; });
  } else {
    estimated = (c.loot_table ?? []).length > 0;
    loot = (c.loot_table ?? []).map((x) => { const [min, max] = amountRange(x.amount); return { id: itemFor(x.item, name), chance: RARITY_CHANCE[(x.rarity || 'common').toLowerCase()] ?? RARITY_CHANCE.common, min: Math.max(1, min), max, estimated: true }; });
  }
  out[m.id] = {
    hp: c.hp, xp: c.exp, armor: c.armor, mitigation: c.mitigation, speed: c.speed, elements, minHit, maxHit,
    maxDamage: c.maxdmg?.total ?? null, abilities: c.abilities ?? [], loot, ...(estimated ? { lootEstimated: true } : {}),
    ...(c.mods_uncertain?.length ? { elementsUncertain: c.mods_uncertain } : {}),
  };
}
if (missing.length) throw new Error(`not in ${CREATURES_FILE}: ${missing.join(', ')}`);

const header = '// Generated by tools/build-creatures.mjs (M22.4) from docs/ref. Do not edit by hand.\n';
writeFileSync(join(root, 'src/data/creatures-tibia.js'), `${header}export const TIBIA_CREATURES = ${JSON.stringify(out, null, 1)};\n`);
const items = [...newItems.values()].sort((a, b) => a.id.localeCompare(b.id));
writeFileSync(join(root, 'src/data/loot-items.js'), `${header}export const LOOT_ITEMS = ${JSON.stringify(items, null, 1)};\nexport const LOOT_WEAPONS = ${JSON.stringify(newWeapons, null, 1)};\n`);
console.log(`${Object.keys(out).length} creatures, ${items.length} new items (${items.filter((i) => i.kind === 'equipment').length} equipment), ${pending.size} without price`);
if (pending.size) {
  const md = ['# Preços pendentes (gerado)', '', 'Itens do loot sem preço em docs/ref/precos_loot.json: ficam com `value: 0, valuePending: true`.', '', ...[...pending].map(([n, by]) => `- ${n} — ${[...new Set(by)].join(', ')}`)].join('\n');
  writeFileSync(join(root, 'docs/ref/precos_pendentes_jogo.md'), md + '\n');
}
