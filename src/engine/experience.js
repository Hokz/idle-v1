// Experience of a kill (M24.1), the only rule used by the engine, the offline
// summary and the Hunt Analyser. Tibia global:
// [CANARY data/events/scripts/player.lua Player:onGainExperience]
//   return (exp * (1 + xpBoostPercent/100 + lowLevelBonusExp/100)) * staminaBonusXp * baseRateExp
// [CANARY data/libs/functions/player.lua Player.getFinalLowLevelBonus]
//   level 1..50 -> lowLevelBonusExp (config.lua.dist: 50), else 0
//
//   base     = creature XP (TibiaWiki, M22.4)
//   animus   = Animus Mastery of the species (C9), on the raw XP, first [WIKI Animus_Mastery]
//              [RELATORIO SYS-01.03: XP bruta x animus -> forja -> boosted -> bônus] [CANARY player.cpp]
//   forge    = Influence.xpFactor (+10% per stack, fiendish x2.5)            [forge, M10]
//   miniBoss = MINIBOSS_FACTOR (10)                                          [REGRA DO JOGO]
//   boosted  = 2 for the boosted creature of the day, after forge, before the bonuses (C3)
//              [CANARY player.lua onGainExperience: exp = exp * 2] [WIKI Boosted_Creature]
//   bonus    = lowLevelBonus + xpBoost (0: no XP boost in the game yet) + prey (C6)
//              [RELATORIO SYS-01.03: (1 + xpBoost% + lowLevelBonus% + prey%)]
//   stamina  = 0 / 0.5 / 1 / 1.5 by the minutes left and premium (G3, death.js staminaMult)
//   rate     = XP_RATE (1 = global)
//   final    = round(base * (1 + animus) * forge * miniBoss * boosted * (1 + bonus) * stamina * rate)
// The room no longer changes the XP (the per-room bonus left in M24.1).
import * as B from '../data/balance.js';
import * as Influence from './influence.js';
import { isBoosted, BOOSTED_XP } from './boosted.js';
import { xpPart } from './prey.js';
import { animusFor } from './soulpit.js';
import { staminaMult } from './death.js';
import { STAMINA } from '../data/death.js';

export const LOW_LEVEL_BONUS = 0.5; // [CANARY config.lua.dist lowLevelBonusExp = 50]
export const LOW_LEVEL_MAX = 50; // [CANARY Player.getFinalLowLevelBonus: level > 0 and level <= 50]
export const XP_BOOST = 0; // store XP boost: does not exist in the game

export const lowLevelBonus = (level) => (level > 0 && level <= LOW_LEVEL_MAX ? LOW_LEVEL_BONUS : 0);

// monster: MONSTERS/BOSSES entry; dead: the creature that died (elite, influence), may be null.
export function experienceFor(s, monster, dead = null) {
  const parts = {
    animus: monster.boss ? 0 : animusFor(s, monster.id),
    forge: dead ? Influence.xpFactor(dead) : 1,
    miniBoss: dead?.elite ? B.MINIBOSS_FACTOR : 1,
    boosted: !monster.boss && isBoosted(s, monster.id) ? BOOSTED_XP : 1,
    lowLevel: lowLevelBonus(s.player.level),
    boost: XP_BOOST,
    prey: monster.boss ? 0 : xpPart(s, monster.id),
    stamina: staminaMult(s.player.staminaMin ?? STAMINA.maxMin, Boolean(s.premium)),
    rate: B.XP_RATE,
  };
  const raw = monster.xp;
  const final = Math.round(raw * (1 + parts.animus) * parts.forge * parts.miniBoss * parts.boosted * (1 + parts.lowLevel + parts.boost + parts.prey) * parts.stamina * parts.rate);
  return { raw, final, parts };
}
