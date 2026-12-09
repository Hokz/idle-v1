// How a hit is blocked (M14): Tibia global, from Canary (Hokz/canary f6b81a8)
//   src/creatures/creature.cpp        Creature::blockHit, mitigateDamage
//   src/creatures/monsters/monster.cpp Monster::getMitigation, blockHit (elements),
//                                      getDefenseMultiplier (forge stacks)
//   src/creatures/players/player.cpp  Player::getDefense, getArmor
//   src/utils/tools.cpp               normal_random
//   config.lua                        monsterMitigationMultiplier / Cap
//
// A hit goes through, in order:
//   1. defense (melee only): only with a block in stock (1 per second, up to 2);
//      damage -= random(defense/2 .. defense). Down to 0: BLOCKED (puff).
//   2. armor (melee and distance): armor > 3: damage -= random(armor/2 .. armor - (armor%2 + 1));
//      armor 1-3: damage - 1. Down to 0: hits the ARMOR (spark).
//   3. mitigation (% of what is left) and the element resistance/weakness.
// Wands and elemental spells skip 1 and 2.
//
// Player defense: (skill/4 + 2.23) * defenseValue * scale, where defenseValue is
// the shield's defense x1.3 (15.25 compensation) with skill shielding and scale 0.16,
// else the weapon's defense with its skill and scale 0.146 (0.15 with no weapon
// defense; fists: defense 7). Player armor: sum of the armor of the worn items.
import { defineTuningLeaves } from './tuning.js';

export let BLOCK_EVERY_MS = 1000;
export let BLOCK_MAX = 2;
export let MONSTER_MITIGATION_MULTIPLIER = 1.5; // config.lua, "accepted" 15.25 value
export let MONSTER_MITIGATION_CAP = 45; // %
export let FORGE_STACK_DEFENSE = 0.1; // each forge stack: +10% defense, armor and mitigation
export let DEFENSE_SKILL_DIV = 4;
export let DEFENSE_SKILL_ADD = 2.23;
export let SHIELD_DEFENSE_PERCENT = 1.3;
export let DEFENSE_SCALE_SHIELD = 0.16;
export let DEFENSE_SCALE_WEAPON = 0.146;
export let DEFENSE_SCALE_NONE = 0.15;
export let FIST_DEFENSE = 7;

const N = (label, min, max, step, unit = '') => ({ label, unit, min, max, step });
const leaf = (key, field, get, set) => ({ key, field, get, set });
defineTuningLeaves({
  id: 'defesa',
  title: 'Defesa, armadura e bloqueio (fórmulas do global)',
  items: [
    leaf('BLOCK_EVERY_MS', N('Um bloqueio de defesa a cada (ms)', 100, 10000, 100), () => BLOCK_EVERY_MS, (x) => { BLOCK_EVERY_MS = x; }),
    leaf('BLOCK_MAX', N('Bloqueios guardados no máximo', 0, 10, 1), () => BLOCK_MAX, (x) => { BLOCK_MAX = x; }),
    leaf('MONSTER_MITIGATION_MULTIPLIER', N('Mitigação das criaturas: multiplicador', 0, 10, 0.05), () => MONSTER_MITIGATION_MULTIPLIER, (x) => { MONSTER_MITIGATION_MULTIPLIER = x; }),
    leaf('MONSTER_MITIGATION_CAP', N('Mitigação das criaturas: máximo (%)', 0, 100, 1), () => MONSTER_MITIGATION_CAP, (x) => { MONSTER_MITIGATION_CAP = x; }),
    leaf('FORGE_STACK_DEFENSE', N('Forge: defesa/armor a mais por stack', 0, 2, 0.01, '%'), () => FORGE_STACK_DEFENSE, (x) => { FORGE_STACK_DEFENSE = x; }),
    leaf('DEFENSE_SKILL_DIV', N('Defesa do personagem: skill dividido por', 0.1, 100, 0.1), () => DEFENSE_SKILL_DIV, (x) => { DEFENSE_SKILL_DIV = x; }),
    leaf('DEFENSE_SKILL_ADD', N('Defesa do personagem: soma ao skill', 0, 100, 0.01), () => DEFENSE_SKILL_ADD, (x) => { DEFENSE_SKILL_ADD = x; }),
    leaf('SHIELD_DEFENSE_PERCENT', N('Escudo: defesa conta (multiplicador, 15.25: 1,3)', 0, 10, 0.05), () => SHIELD_DEFENSE_PERCENT, (x) => { SHIELD_DEFENSE_PERCENT = x; }),
    leaf('DEFENSE_SCALE_SHIELD', N('Fator com escudo', 0, 10, 0.001), () => DEFENSE_SCALE_SHIELD, (x) => { DEFENSE_SCALE_SHIELD = x; }),
    leaf('DEFENSE_SCALE_WEAPON', N('Fator com arma de defesa', 0, 10, 0.001), () => DEFENSE_SCALE_WEAPON, (x) => { DEFENSE_SCALE_WEAPON = x; }),
    leaf('DEFENSE_SCALE_NONE', N('Fator sem arma de defesa', 0, 10, 0.001), () => DEFENSE_SCALE_NONE, (x) => { DEFENSE_SCALE_NONE = x; }),
    leaf('FIST_DEFENSE', N('Punho: defesa', 0, 100, 1), () => FIST_DEFENSE, (x) => { FIST_DEFENSE = x; }),
  ],
});
