// One boss per hunt. Stats come from the hunt's monsters (weighted average)
// times the factors below, so a new hunt gets a boss by adding one line here.
// A boss can show up on its own (SPAWN_CHANCE per spawn) or be challenged
// from the hunt screen once every CHALLENGE_COOLDOWN_MS of game time.
import { MONSTERS } from './monsters.js';
import { HUNTS } from './hunts.js';
import { tierGear } from './items.js';

export const BOSS_SPAWN_CHANCE = 0.004;
export const CHALLENGE_COOLDOWN_MS = 20 * 60 * 1000;
const F = { hp: 8, maxHit: 1.1, xp: 15, armor: 1.2 };

function boss(id, name, huntId, extra = {}) {
  const h = HUNTS.find((x) => x.id === huntId);
  const tier = HUNTS.indexOf(h);
  const tot = h.monsters.reduce((a, m) => a + m.weight, 0);
  const avg = (k) => h.monsters.reduce((a, m) => a + MONSTERS[m.id][k] * m.weight, 0) / tot;
  return {
    id, name, assetKey: `boss.${id}`, boss: true, hunt: huntId,
    hp: Math.round(avg('hp') * F.hp), maxHit: Math.round(avg('maxHit') * F.maxHit),
    xp: Math.round(avg('xp') * F.xp), armor: Math.round(avg('armor') * F.armor),
    // a pile of gold, one item of the hunt tier for sure and a chance at the next tier
    // ({ oneOf } picks one id of the list)
    loot: [
      { id: 'gold_coin', chance: 1, min: Math.round(avg('xp') * 2), max: Math.round(avg('xp') * 6) },
      { oneOf: tierGear(tier), chance: 1, min: 1, max: 1 },
      ...(tier + 1 < HUNTS.length ? [{ oneOf: tierGear(tier + 1), chance: 0.15, min: 1, max: 1 }] : []),
    ],
    ...extra,
  };
}

const LIST = [
  boss('rat_king', 'Rat King', 'rats'),
  boss('worm_mother', 'Worm Mother', 'rotworms'),
  boss('cyclops_chief', 'Cyclops Chief', 'cyclops'),
  boss('elder_wyrm', 'Elder Wyrm', 'dragons'),
  boss('spider_queen', 'Spider Queen', 'spiders'),
  boss('archdemon', 'Archdemon', 'demons'),
];

export const BOSSES = Object.fromEntries(LIST.map((b) => [b.id, b]));

export function bossOfHunt(huntId) {
  return LIST.find((b) => b.hunt === huntId) ?? null;
}
