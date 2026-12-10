// Charms (C4): reads docs/ref/tibia/dados/charms_canary.json (extracted from
// [CANARY data/scripts/systems/bestiary_charms.lua @666a60f6]) and writes
// src/data/charms.js (generated).
//
// Major x minor by the cost [WIKI Minor_Charms]: every minor costs 100/150/225
// Minor Charm Echoes; any other cost = major (charm points).
//
// Known bug of the JSON: Vampiric Embrace and Void's Call came with the decimal
// chances split on the comma ([1,6,2,4,3,2]). The Lua has { 1.6, 2.4, 3.2 } and
// { 0.8, 1.2, 1.6 } (bestiary_charms.lua lines 208 and 217, read 2026-12-10);
// the wiki agrees [WIKI Minor_Charms]. With CANARY_DIR set, the Lua is read and
// must agree with this table.
//
// Usage: node tools/import-charms.mjs   (CANARY_DIR=/path/to/canary optional)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT_FILE = join(root, 'src/data/charms.js');
export const MINOR_COST = [100, 150, 225]; // [WIKI Minor_Charms]
// [CANARY data/scripts/systems/bestiary_charms.lua] chance = { 1.6, 2.4, 3.2 } / { 0.8, 1.2, 1.6 }
export const CHANCE_FIX = { 'Vampiric Embrace': [1.6, 2.4, 3.2], "Void's Call": [0.8, 1.2, 1.6] };

const KIND = { CHARM_OFFENSIVE: 'offensive', CHARM_DEFENSIVE: 'defensive', CHARM_PASSIVE: 'passive' };
const ELEMENT = {
  COMBAT_PHYSICALDAMAGE: 'physical', COMBAT_FIREDAMAGE: 'fire', COMBAT_EARTHDAMAGE: 'earth', COMBAT_ICEDAMAGE: 'ice',
  COMBAT_ENERGYDAMAGE: 'energy', COMBAT_DEATHDAMAGE: 'death', COMBAT_HOLYDAMAGE: 'holy', COMBAT_NEUTRALDAMAGE: 'neutral',
};
const slug = (name) => name.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '_');

function luaChances(dir) {
  const f = dir && join(dir, 'data/scripts/systems/bestiary_charms.lua');
  if (!f || !existsSync(f)) return null;
  const text = readFileSync(f, 'utf8');
  const out = {};
  for (const name of Object.keys(CHANCE_FIX)) {
    const block = text.slice(text.indexOf(`name = "${name}"`));
    out[name] = block.match(/chance\s*=\s*\{([^}]*)\}/)[1].split(',').map(Number);
  }
  return out;
}

// Returns { text, charms }.
export function buildCharms() {
  const src = JSON.parse(readFileSync(join(root, 'docs/ref/tibia/dados/charms_canary.json'), 'utf8'));
  const lua = luaChances(process.env.CANARY_DIR);
  if (lua) for (const [n, v] of Object.entries(lua)) if (JSON.stringify(v) !== JSON.stringify(CHANCE_FIX[n])) throw new Error(`${n}: o Lua do Canary diz ${v}`);
  const charms = src.charms.map((c) => {
    const chance = CHANCE_FIX[c.nome] ?? c.chance_por_estagio;
    const cost = c.custo_pontos;
    if (!Array.isArray(chance) || chance.length !== 3 || !chance.every(Number.isFinite)) throw new Error(`${c.nome}: sem chance por estágio`);
    if (!Array.isArray(cost) || cost.length !== 3 || !cost.every(Number.isFinite)) throw new Error(`${c.nome}: sem custo por estágio`);
    if (!KIND[c.tipo]) throw new Error(`${c.nome}: tipo desconhecido ${c.tipo}`);
    return {
      id: slug(c.nome), canaryId: c.id, name: c.nome, kind: KIND[c.tipo],
      tier: JSON.stringify(cost) === JSON.stringify(MINOR_COST) ? 'minor' : 'major',
      element: c.elemento ? ELEMENT[c.elemento] : null, percent: c.percent == null ? null : Number(c.percent),
      chance, cost, description: c.descricao,
    };
  });
  const text = `// GERADO por tools/import-charms.mjs — não editar
// Fonte: [CANARY data/scripts/systems/bestiary_charms.lua @666a60f6] via
// docs/ref/tibia/dados/charms_canary.json. tier 'minor' = custo 100/150/225 [WIKI Minor_Charms].
// chance: % por estágio (1..3); cost: charm points (major) ou Minor Charm Echoes (minor).
export const CHARMS = {
${charms.map((c) => ` ${c.id}: ${JSON.stringify(c)},`).join('\n')}
};
`;
  return { text, charms };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(OUT_FILE, buildCharms().text);
  console.log('src/data/charms.js escrito');
}
