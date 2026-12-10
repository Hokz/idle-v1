// Corpses: a dead creature leaves its body on the floor, as in Tibia. The user's
// times (2026-12-10): it decays to the next stage after 30 s and is gone after
// 1 minute. The engine keeps state.corpses; the map draws one assetKey per stage.
import { MONSTERS } from './monsters.js';
import { BOSSES } from './bosses.js';
import { HUNTS } from './hunts.js';
import { defineTuning } from './tuning.js';

export let CORPSE_DECAY_MS = 30 * 1000;
export let CORPSE_GONE_MS = 60 * 1000;

// The Canary corpse of each creature and its decay chain (Hokz/canary 666a60f,
// data-otservbr-global/monster/<src> monster.corpse, then data/items/items.xml
// decayTo). Reference for the local sprites: the client item ids of each stage.
// Stage 1 of the game = the first id (fresh), stage 2 = the one before the last
// (rotting). Bosses are the game's own: they use their hunt's first creature.
export const CANARY_CORPSE = {
  rat: [5964, 3994, 3995, 3996], cave_rat: [5964, 3994, 3995, 3996], snake: [3998, 3999, 4000],
  wolf: [5968, 4007, 4008, 4009], winter_wolf: [5997, 4105, 4106, 4107], wasp: [5989, 4080, 4081, 4082],
  bug: [5990, 4083, 4084, 4085], troll: [5960, 3987, 3991, 3992], swamp_troll: [6018, 4176, 4177, 4178],
  spider: [5961, 4250, 4003, 4004], tarantula: [6060, 4385, 4386, 4387], skeleton: [5972, 4024, 4156, 4157],
  ghoul: [5976, 4034, 4035, 4036], orc: [5966, 4001, 4002, 4317], orc_spearman: [5996, 4101, 4102, 4147],
  orc_warrior: [5979, 4043, 4044, 4147], minotaur: [5969, 4011, 4012, 4013], minotaur_archer: [5982, 4052, 4053, 4013],
  minotaur_guard: [5983, 4057, 4058, 4013], rotworm: [5967, 4266, 4267, 4145], carrion_worm: [6069, 5539, 5540, 5541],
  cyclops: [5962, 3989, 4299, 4300], cyclops_drone: [771, 772, 773, 659], dragon_hatchling: [269, 271, 274, 275],
  dragon: [5973, 4025, 4026, 4027], dragon_lord: [5984, 4062, 4063, 4064], poison_spider: [5974, 4029, 4066, 4125],
  giant_spider: [5977, 4038, 4039, 4040], diabolic_imp: [6363, 6364, 6365, 6366], demon: [5995, 4097, 4098, 4099],
};
for (const b of Object.values(BOSSES)) CANARY_CORPSE[b.id] ??= CANARY_CORPSE[HUNTS.find((h) => h.id === b.hunt).monsters[0].id];

// object.corpse_rat_1 (fresh), object.corpse_rat_2 (decayed)
export const corpseKey = (id, stage) => `object.corpse_${id}_${stage}`;
export const corpseStage = (ageMs) => (ageMs < CORPSE_DECAY_MS ? 1 : 2);
export const CORPSE_IDS = [...Object.keys(MONSTERS), ...Object.keys(BOSSES)];

defineTuning({
  id: 'corpos',
  title: 'Corpos das criaturas',
  fields: {
    CORPSE_DECAY_MS: { label: 'Tempo até o corpo se decompor', unit: 'ms', min: 0, max: 600000, step: 1000 },
    CORPSE_GONE_MS: { label: 'Tempo até o corpo sumir', unit: 'ms', min: 0, max: 600000, step: 1000 },
  },
  get: () => ({ CORPSE_DECAY_MS, CORPSE_GONE_MS }),
  set: (v) => { ({ CORPSE_DECAY_MS, CORPSE_GONE_MS } = v); },
});
