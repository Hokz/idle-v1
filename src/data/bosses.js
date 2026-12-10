// One boss per hunt. Stats come from the hunt's monsters (weighted average)
// times the factors below, so a new hunt gets a boss by adding one line here.
// The boss appears after the last room of its hunt (M9). challengeBoss() still
// calls it on demand (tests and tools/simulate.mjs), once every CHALLENGE_COOLDOWN_MS.
import { MONSTERS } from './monsters.js';
import { HUNTS } from './hunts.js';
import { tierGear } from './items.js';
import { defineTuning } from './tuning.js';
import * as B from './balance.js';

export let CHALLENGE_COOLDOWN_MS = 20 * 60 * 1000;
const F = { hp: 8, maxHit: 1.1, xp: 15, armor: 1.2 }; // times the hunt's average monster

function boss(id, name, huntId, extra = {}) {
  const h = HUNTS.find((x) => x.id === huntId);
  const tier = h.tier ?? HUNTS.indexOf(h);
  const tot = h.monsters.reduce((a, m) => a + m.weight, 0);
  // the creatures' balance factors (M16) count: hp x hpFactor, maxHit x dmgFactor, armor/defense x defFactor
  const FACTOR = { hp: 'hpFactor', maxHit: 'dmgFactor', armor: 'defFactor', defense: 'defFactor' };
  const avg = (k) => h.monsters.reduce((a, m) => a + MONSTERS[m.id][k] * (MONSTERS[m.id][FACTOR[k]] ?? 1) * m.weight, 0) / tot;
  return {
    id, name, assetKey: `boss.${id}`, boss: true, hunt: huntId, tier,
    hp: Math.round(avg('hp') * F.hp), maxHit: Math.round(avg('maxHit') * F.maxHit),
    xp: Math.round(avg('xp') * F.xp), armor: Math.round(avg('armor') * F.armor),
    defense: Math.round(avg('defense') * F.armor), mitigation: Math.round(avg('mitigation') * 100) / 100, elements: {},
    // a pile of gold, one item of the hunt tier for sure and a chance at the next tier
    // ({ oneOf } picks one id of the list)
    loot: [
      { id: 'gold_coin', chance: 1, min: Math.round(avg('xp') * 2), max: Math.round(avg('xp') * 6) },
      { oneOf: tierGear(tier), chance: 1, min: 1, max: 1 },
      ...(tierGear(tier + 1).length ? [{ oneOf: tierGear(tier + 1), chance: 0.15, min: 1, max: 1 }] : []),
    ],
    ...extra,
  };
}

const LIST = [
  boss('rat_king', 'Rat King', 'rats'),
  // M19 low level hunts (names of our own; Tibia has no boss for these hunts)
  boss('snake_king', 'Snake King', 'snakes'),
  boss('alpha_wolf', 'Alpha Wolf', 'wolves'),
  boss('wasp_queen', 'Wasp Queen', 'wasps'),
  boss('troll_chieftain', 'Troll Chieftain', 'trolls'),
  boss('brood_mother', 'Brood Mother', 'spider_cave'),
  boss('bone_lord', 'Bone Lord', 'skeletons'),
  boss('orc_warchief', 'Orc Warchief', 'orcs'),
  boss('minotaur_king', 'Minotaur King', 'minotaurs'),
  boss('worm_mother', 'Worm Mother', 'rotworms'),
  boss('cyclops_chief', 'Cyclops Chief', 'cyclops'),
  boss('elder_wyrm', 'Elder Wyrm', 'dragons'),
  boss('spider_queen', 'Spider Queen', 'spiders'),
  boss('archdemon', 'Archdemon', 'demons'),
];

export const BOSSES = Object.fromEntries(LIST.map((b) => [b.id, b]));

// Editable on the "Ajustes" screen (src/data/tuning.js): changing a factor
// rebuilds every boss in place.
defineTuning({
  id: 'chefes',
  title: 'Chefes',
  fields: {
    BOSS_HP: { label: 'Vida (x média da hunt)', unit: 'x', min: 0.1, max: 1000, step: 0.5 },
    BOSS_HIT: { label: 'Dano (x média da hunt)', unit: 'x', min: 0.1, max: 100, step: 0.1 },
    BOSS_XP: { label: 'XP (x média da hunt)', unit: 'x', min: 0, max: 1000, step: 1 },
    BOSS_ARMOR: { label: 'Armadura e defesa (x média da hunt)', unit: 'x', min: 0, max: 100, step: 0.1 },
  },
  get: () => ({ BOSS_HP: F.hp, BOSS_HIT: F.maxHit, BOSS_XP: F.xp, BOSS_ARMOR: F.armor }),
  set: (v) => {
    Object.assign(F, { hp: v.BOSS_HP, maxHit: v.BOSS_HIT, xp: v.BOSS_XP, armor: v.BOSS_ARMOR });
    for (const x of LIST) Object.assign(x, boss(x.id, x.name, x.hunt));
  },
});

export function bossOfHunt(huntId) {
  return LIST.find((b) => b.hunt === huntId) ?? null;
}

// Bosstiary category (C8) [PROPOSTA]: by the tier of the boss's hunt (balance.js,
// editable in Ajustes); the global uses the boss cooldown [WIKI Bosstiary_Categories].
export function bossCategory(id) {
  const tier = BOSSES[id]?.tier ?? 0;
  return tier >= B.BOSSTIARY_NEMESIS_TIER ? 'nemesis' : tier >= B.BOSSTIARY_ARCHFOE_TIER ? 'archfoe' : 'bane';
}
