// Food (M17). Like Tibia global: eating gives a time of regeneration, each food
// adds its own time, and there is a ceiling on the time stored. Eating when the
// stored time plus the food's time reaches the ceiling fails with "You are full."
// [CANARY data/scripts/actions/items/foods.lua: ticks/1000 + food >= 1200 -> "You are full."]
//
// This server's own rules (user, 2026-12-10), different from global:
//   - every food regenerates HP and mana every FOOD_TICK_MS (2 s);
//   - what changes from one food to another is how much HP and mana it gives
//     per tick and for how long (global: the amount comes from the vocation);
//   - the ceiling is FOOD_MAX_MS (60 min for now; global is 20 min);
//   - foods may later give buffs (skills, defense...): `buffs` below, empty for now.
//
// Foods eaten while still fed wait in line: the first one regenerates until its
// time ends, then the next one starts. The ceiling counts the whole line.
import { defineTuningLeaves } from './tuning.js';

export let FOOD_TICK_MS = 2000;
export let FOOD_MAX_MS = 60 * 60 * 1000;
// 1 = the rest regeneration that came before food (vocations.js regen, out of
// combat) stays on; 0 = only food regenerates, as in Tibia global.
export let NATURAL_REGEN_ON = 1;

// id -> { hp, mana: per tick; durationMs; buffs: { skill, defense, ... } (future) }
// C3.1: the foods the creatures of the game drop (TibiaWiki loot, creatures-tibia.js).
// Every food gives what cheese gives per tick (in Tibia global the amount does
// not depend on the food); the time is the global one: [CANARY data/scripts/
// actions/items/foods.lua] value x 12 s. Cheese keeps the 5 minutes the user chose
// (global: 9 x 12 s = 1:48).
const SEC = 1000;
const food = (canary) => ({ hp: 5, mana: 5, durationMs: canary * 12 * SEC, buffs: {} });
export const FOODS = {
  // drops from Rats and Cave Rats (monsters.js), for low levels (user, 2026-12-10)
  cheese: { hp: 5, mana: 5, durationMs: 5 * 60 * SEC, buffs: {} },
  cherry: food(1), // Bug
  cookie: food(2), // Cave Rat
  green_mushroom: food(5), // Dragon Lord
  fish: food(12), // Swamp Troll
  meat: food(15), // Wolves, Trolls, Orcs, Minotaurs, Rotworms, Cyclops
  ham: food(30), // Rotworm
  fire_mushroom: food(36), // Demon
  dragon_ham: food(60), // Dragons
};

export const isFood = (id) => Boolean(FOODS[id]);

const cap = (id) => id[0].toUpperCase() + id.slice(1);

// --- Editable numbers (Ajustes) -------------------------------------------------
defineTuningLeaves({
  id: 'alimentacao',
  title: 'Alimentação',
  items: [
    { key: 'FOOD_TICK_MS', field: { label: 'Regeneração da comida a cada', unit: 'ms', min: 100, max: 60000, step: 100 }, get: () => FOOD_TICK_MS, set: (x) => { FOOD_TICK_MS = x; } },
    { key: 'FOOD_MAX_MS', field: { label: 'Tempo máximo alimentado', unit: 'ms', min: 60000, max: 86400000, step: 60000 }, get: () => FOOD_MAX_MS, set: (x) => { FOOD_MAX_MS = x; } },
    { key: 'NATURAL_REGEN_ON', field: { label: 'Regeneração do descanso, sem comida (1 = ligada, 0 = só comida, como no global)', unit: '', min: 0, max: 1, step: 1 }, get: () => NATURAL_REGEN_ON, set: (x) => { NATURAL_REGEN_ON = x; } },
    ...Object.entries(FOODS).flatMap(([id, f]) => [
      { key: `${id}.hp`, field: { label: `${cap(id)}: vida por regeneração`, unit: '', min: 0, max: 10000, step: 1 }, get: () => f.hp, set: (x) => { f.hp = x; } },
      { key: `${id}.mana`, field: { label: `${cap(id)}: mana por regeneração`, unit: '', min: 0, max: 10000, step: 1 }, get: () => f.mana, set: (x) => { f.mana = x; } },
      { key: `${id}.durationMs`, field: { label: `${cap(id)}: tempo que dá`, unit: 'ms', min: 1000, max: 86400000, step: 1000 }, get: () => f.durationMs, set: (x) => { f.durationMs = x; } },
    ]),
  ],
});
