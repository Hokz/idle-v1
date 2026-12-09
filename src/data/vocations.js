// The four vocations. `assetKey` is the outfit drawn for the character.
// skill: the attack skill that trains with use and adds damage.
// Magic level (M12): every vocation has it now, trained by mana spent on spells.
// Multipliers are Tibia global (TibiaWiki "Magic Level": knight 3.0, paladin 1.4,
// mages 1.1). typicalSkillPerLevel is only an estimate for characters created
// directly at a high level (tests and tools/simulate.mjs), never for players.
export const VOCATIONS = {
  knight: {
    id: 'knight', name: 'Knight', assetKey: 'outfit.knight',
    mitigation: { skillFactor: 1.3, primaryShield: 2.05, secondaryShield: 1.25 }, // [CANARY data/XML/vocations.xml <mitigation>]
    hpPerLevel: 15, manaPerLevel: 5,
    skill: 'melee', usesMana: false,
    regen: { hp: 0.025, mana: 0.01 },
    skillMultiplier: { melee: 1.1, shielding: 1.1, magic: 3 },
    typicalSkillPerLevel: { melee: 0.5, shielding: 0.5, magic: 0.1 },
    verb: 'golpeia',
  },
  paladin: {
    id: 'paladin', name: 'Paladin', assetKey: 'outfit.paladin',
    mitigation: { skillFactor: 1.28, primaryShield: 2.08, secondaryShield: 1.2 }, // [CANARY data/XML/vocations.xml <mitigation>]
    hpPerLevel: 10, manaPerLevel: 15,
    skill: 'distance', usesMana: false,
    regen: { hp: 0.02, mana: 0.02 },
    skillMultiplier: { distance: 1.1, shielding: 1.1, magic: 1.4 },
    typicalSkillPerLevel: { distance: 0.6, shielding: 0.4, magic: 0.25 },
    verb: 'atira em',
  },
  sorcerer: {
    id: 'sorcerer', name: 'Sorcerer', assetKey: 'outfit.sorcerer',
    mitigation: { skillFactor: 1.26, primaryShield: 2.0, secondaryShield: 1.2 }, // [CANARY data/XML/vocations.xml <mitigation>]
    hpPerLevel: 5, manaPerLevel: 30,
    skill: 'magic', usesMana: true,
    regen: { hp: 0.018, mana: 0.05 },
    skillMultiplier: { magic: 1.1, shielding: 1.5 },
    typicalSkillPerLevel: { magic: 0.4, shielding: 0.1 },
    verb: 'lança magia em',
  },
  druid: {
    id: 'druid', name: 'Druid', assetKey: 'outfit.druid',
    mitigation: { skillFactor: 1.26, primaryShield: 2.0, secondaryShield: 1.2 }, // [CANARY data/XML/vocations.xml <mitigation>]
    hpPerLevel: 5, manaPerLevel: 30,
    skill: 'magic', usesMana: true,
    regen: { hp: 0.02, mana: 0.05 },
    skillMultiplier: { magic: 1.1, shielding: 1.5 },
    typicalSkillPerLevel: { magic: 0.4, shielding: 0.1 },
    verb: 'lança magia em',
  },
};

export const SKILL_NAMES = { melee: 'Melee', distance: 'Distance', magic: 'Magic level', shielding: 'Shielding' };
