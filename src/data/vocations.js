import { defineTuningLeaves } from './tuning.js';
import { SKILL_BASE } from './balance.js';

// E4: the colours of a new character's outfit in Tibia (head, body, legs, feet:
// indexes of the client's outfit palette, 0..132) and no addons.
export const DEFAULT_OUTFIT_COLORS = { head: 78, body: 69, legs: 58, feet: 76, addons: 0 };

// The four vocations. `assetKey` is the outfit drawn for the character.
// skill: the attack skill that trains with use and adds damage.
// Magic level (M12): every vocation has it now, trained by mana spent on spells.
// Skill multipliers b are Tibia global [WIKI Formulae, Skills] (M14.4): every
// vocation has every skill (magic, fist, sword, axe, club, distance, shielding). typicalSkillPerLevel is only an estimate for characters created
// directly at a high level (tests and tools/simulate.mjs), never for players.
export const VOCATIONS = {
  knight: {
    id: 'knight', name: 'Knight', assetKey: 'outfit.knight',
    outfit: { id: 'knight', ...DEFAULT_OUTFIT_COLORS }, // E4: one combination per vocation; choosing colours is BACKLOG
    description: 'Extremamente difícil no early game e muito dependente dos seus equipamentos. Tempo de progressão geral muito lento, mas no late game fica extremamente poderoso. Ótimo para tankar e aguentar hordas e grupos de criaturas.', // shown on character creation; qualitative on purpose (balance still moving)
    mitigation: { skillFactor: 1.3, primaryShield: 2.05, secondaryShield: 1.25 }, // [CANARY data/XML/vocations.xml <mitigation>]
    hpPerLevel: 15, manaPerLevel: 5,
    skill: 'sword', usesMana: false, // the skill of the weapon worn (sword/axe/club)
    regen: { hp: 0.025, mana: 0.01 },
    skillMultiplier: { magic: 3.0, fist: 1.1, sword: 1.1, axe: 1.1, club: 1.1, distance: 1.4, shielding: 1.1 },
    typicalSkillPerLevel: { sword: 0.5, axe: 0.5, club: 0.5, shielding: 0.5, magic: 0.1 },
    verb: 'golpeia',
  },
  paladin: {
    id: 'paladin', name: 'Paladin', assetKey: 'outfit.paladin',
    outfit: { id: 'paladin', ...DEFAULT_OUTFIT_COLORS }, // E4: one combination per vocation; choosing colours is BACKLOG
    description: 'Começo lento: o dano à distância cresce junto com o skill de distance, que sobe devagar. Meio-termo entre vida e mana, depende de boas armas à distância. Ganha força no mid game e vira um dos mais fortes no late game. Bom para quem tem paciência e quer um personagem equilibrado.', // shown on character creation; qualitative on purpose (balance still moving)
    mitigation: { skillFactor: 1.28, primaryShield: 2.08, secondaryShield: 1.2 }, // [CANARY data/XML/vocations.xml <mitigation>]
    hpPerLevel: 10, manaPerLevel: 15,
    skill: 'distance', usesMana: false,
    regen: { hp: 0.02, mana: 0.02 },
    skillMultiplier: { magic: 1.4, fist: 1.2, sword: 1.2, axe: 1.2, club: 1.2, distance: 1.1, shielding: 1.1 },
    typicalSkillPerLevel: { distance: 0.6, shielding: 0.4, magic: 0.25 },
    verb: 'atira em',
  },
  sorcerer: {
    id: 'sorcerer', name: 'Sorcerer', assetKey: 'outfit.sorcerer',
    outfit: { id: 'sorcerer', ...DEFAULT_OUTFIT_COLORS }, // E4: one combination per vocation; choosing colours is BACKLOG
    description: 'O mais rápido no early game: mata em poucos golpes e sobe de level depressa. Muito frágil, com pouca vida, depende de mana e de poções. O dano é de fogo e energia, então sofre muito contra criaturas resistentes ou imunes a esses elementos no late game. Ótimo para quem quer evoluir rápido no começo.', // shown on character creation; qualitative on purpose (balance still moving)
    mitigation: { skillFactor: 1.26, primaryShield: 2.0, secondaryShield: 1.2 }, // [CANARY data/XML/vocations.xml <mitigation>]
    hpPerLevel: 5, manaPerLevel: 30,
    skill: 'magic', usesMana: true,
    regen: { hp: 0.018, mana: 0.05 },
    skillMultiplier: { magic: 1.1, fist: 1.5, sword: 2.0, axe: 2.0, club: 2.0, distance: 2.0, shielding: 1.5 },
    typicalSkillPerLevel: { magic: 0.4, shielding: 0.1 },
    verb: 'lança magia em',
  },
  druid: {
    id: 'druid', name: 'Druid', assetKey: 'outfit.druid',
    outfit: { id: 'druid', ...DEFAULT_OUTFIT_COLORS }, // E4: one combination per vocation; choosing colours is BACKLOG
    description: 'Rápido e seguro no early game, quase tanto quanto o sorcerer. Frágil e dependente de mana, mas tem as melhores magias de cura. O dano é de gelo e terra: criaturas imunes a terra travam o progresso com a rod errada. Mantém um bom ritmo até o late game. Ótimo para quem quer uma progressão estável.', // shown on character creation; qualitative on purpose (balance still moving)
    mitigation: { skillFactor: 1.26, primaryShield: 2.0, secondaryShield: 1.2 }, // [CANARY data/XML/vocations.xml <mitigation>]
    hpPerLevel: 5, manaPerLevel: 30,
    skill: 'magic', usesMana: true,
    regen: { hp: 0.02, mana: 0.05 },
    skillMultiplier: { magic: 1.1, fist: 1.5, sword: 1.8, axe: 1.8, club: 1.8, distance: 1.8, shielding: 1.5 },
    typicalSkillPerLevel: { magic: 0.4, shielding: 0.1 },
    verb: 'lança magia em',
  },
};

export const SKILL_NAMES = { magic: 'Magic level', fist: 'Fist fighting', club: 'Club fighting', sword: 'Sword fighting', axe: 'Axe fighting', distance: 'Distance fighting', shielding: 'Shielding' };
export const SKILL_ORDER = ['magic', 'fist', 'club', 'sword', 'axe', 'distance', 'shielding']; // Tibia's skills window

// --- Editable numbers (Ajustes): skill advance [WIKI Formulae, Skills] -----------
const SK_FIELD = { unit: '', min: 1, max: 100000, step: 1 };
const MULT_FIELD = { unit: 'x', min: 1, max: 10, step: 0.05 };
defineTuningLeaves({
  id: 'skills',
  title: 'Skills: avanço (Tibia global)',
  items: [
    ...SKILL_ORDER.map((k) => ({ key: `A.${k}`, field: { ...SK_FIELD, label: `${SKILL_NAMES[k]}: constante A (tentativas base)` }, get: () => SKILL_BASE[k], set: (x) => { SKILL_BASE[k] = x; } })),
    ...Object.values(VOCATIONS).flatMap((v) => SKILL_ORDER.map((k) => ({
      key: `${v.id}.${k}`, field: { ...MULT_FIELD, label: `${v.name}: multiplicador de ${SKILL_NAMES[k]}` },
      get: () => v.skillMultiplier[k], set: (x) => { v.skillMultiplier[k] = x; },
    }))),
  ],
});
