// G2: the runes, from the item's side (use level and magic level, charges, weight,
// NPC price, area, element, damage formula).
//
//   node tools/import-runes.mjs --canary ../canary   reads Canary, writes docs/ref/tibia_runes_canary.json
//   node tools/import-runes.mjs                      writes src/data/runes.js from that JSON
//
// Source order asked by the spec: the TibiaWiki page of each rune first, then
// Canary. tibia.fandom.com could not be reached when this was collected (blocked
// by the network of the session that wrote it), so every field comes from Canary
// main 666a60f6: data/scripts/runes/<rune>.lua (level, magicLevel, charges,
// formula, element, area, group), data/items/items.xml (weight, words) and the
// shops of data-otservbr-global/npc/*.lua (the price most NPCs ask). The rules of
// update 15.25 (docs/ref/tibia/fontes/wiki_txt/Updates_15.25.3a4a52.txt) are laid
// on top in RULES_1525 and recorded in the JSON.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const root = new URL('..', import.meta.url);
const JSON_FILE = 'docs/ref/tibia_runes_canary.json';

// Runes the game has (G2). Left out, with the reason (BACKLOG): fields, walls,
// bombs, Magic Wall, Wild Growth (no field objects on the map), Animate Dead and
// Convince Creature (summons), Chameleon, Disintegrate, Destroy Field, Paralyze
// (support), Lightest Magic Missile (the Canary script has no formula).
export const IN_GAME = ['lightest_missile', 'light_magic_missile', 'heavy_magic_missile', 'stalagmite', 'fireball', 'icicle', 'holy_missile',
  'sudden_death', 'light_stone_shower', 'stone_shower', 'thunderstorm', 'avalanche', 'great_fireball', 'explosion', 'soul_fire',
  'intense_healing_rune', 'ultimate_healing_rune', 'antidote_rune'];

// Update 15.25.3a4a52 [WIKI Updates_15.25.3a4a52.txt]:
//   "Avalanche Rune, Great Fireball Rune, Thunderstorm Rune, and Stone Shower Rune now all have the same base power of 50."
//   "Explosion Rune area has been increased from affecting 5 to 9 squares."
//   "Ultimate Healing Runes and Intense Healing Runes can no longer be used on other characters."
// [RELATORIO SYS-03.05] "Runas travam grupo por 2 s, sem cooldown individual."
export const RULES_1525 = {
  basePower50: ['avalanche', 'great_fireball', 'thunderstorm', 'stone_shower'],
  // [INFERIDO] base power -> damage is not public; the four share the formula of
  // Avalanche and Great Fireball (already the same in Canary), the two that were at 50.
  basePower50Formula: 'avalanche',
  explosionArea: 'SQUARE1X1', // 9 SQM (Canary still has AREA_CIRCLE1X1, 5 SQM)
  selfOnly: ['intense_healing_rune', 'ultimate_healing_rune'],
  attackGroupMs: 2000,
  cooldownMs: 0,
};

const ELEMENT = { COMBAT_PHYSICALDAMAGE: 'physical', COMBAT_FIREDAMAGE: 'fire', COMBAT_ENERGYDAMAGE: 'energy', COMBAT_EARTHDAMAGE: 'earth', COMBAT_ICEDAMAGE: 'ice', COMBAT_HOLYDAMAGE: 'holy', COMBAT_DEATHDAMAGE: 'death', COMBAT_HEALING: 'heal' };
const CONDITION = { CONDITION_FIRE: 'burning', CONDITION_POISON: 'poisoned', CONDITION_ENERGY: 'electrified' };

// "(level / 5) + (maglevel * 4.605) + 28" -> { lv: 0.2, ml: 4.605, c: 28 }
function formula(expr) {
  const f = {};
  const e = expr.replace(/\s+/g, '');
  if (/^-?\d+(\.\d+)?$/.test(e)) return Number(e) ? { c: Number(e) } : {};
  for (const part of e.split('+')) {
    let m;
    if ((m = /^\(level\/(\d+)\)$/.exec(part))) f.lv = 1 / Number(m[1]);
    else if ((m = /^\((?:maglevel|magicLevel)\*([\d.]+)\)$/.exec(part))) f.ml = Number(m[1]);
    else if ((m = /^([\d.]+)$/.exec(part))) f.c = Number(m[1]);
    else throw new Error(`fórmula não entendida: ${expr}`);
  }
  return f;
}

function fromCanary(canary) {
  const rev = execFileSync('git', ['-C', canary, 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).trim();
  const items = readFileSync(`${canary}/data/items/items.xml`, 'utf8');
  const npcDir = `${canary}/data-otservbr-global/npc`;
  const shops = readdirSync(npcDir).filter((f) => f.endsWith('.lua')).map((f) => readFileSync(`${npcDir}/${f}`, 'utf8')).join('\n');
  const out = {};
  for (const file of IN_GAME) {
    const lua = readFileSync(`${canary}/data/scripts/runes/${file}.lua`, 'utf8');
    const call = (k) => (new RegExp(`rune:${k}\\(([^)]*)\\)`).exec(lua)?.[1] ?? null);
    const num = (k) => { const v = call(k); return v == null ? null : Function(`return (${v})`)(); };
    const name = call('name').replace(/"/g, '');
    const tibiaId = num('runeId');
    const item = new RegExp(`<item id="${tibiaId}"[^>]*>([\\s\\S]*?)</item>`).exec(items)?.[1] ?? '';
    const attr = (k) => new RegExp(`key="${k}" value="([^"]*)"`).exec(item)?.[1] ?? null;
    const prices = [...shops.matchAll(new RegExp(`itemName = "${name}", clientId = ${tibiaId}, buy = (\\d+)`, 'g'))].map((m) => Number(m[1]));
    const mode = prices.length ? Number(Object.entries(prices.reduce((a, p) => ((a[p] = (a[p] ?? 0) + 1), a), {})).sort((a, b) => b[1] - a[1])[0][0]) : null;
    const type = /COMBAT_PARAM_TYPE, (\w+)/.exec(lua)?.[1];
    const mm = /local min = ([^\n]+)\n\s*local max = ([^\n]+)/.exec(lua);
    const cond = /Condition\((CONDITION_\w+)\)[\s\S]*?addDamage\((\d+), (\d+), -?(\d+)\)/.exec(lua);
    const vocs = [...lua.matchAll(/"(knight|paladin|sorcerer|druid);true"/g)].map((m) => m[1]);
    const id = file.replace(/_rune$/, '');
    out[id] = {
      name: name.replace(/\b\w/g, (c) => c.toUpperCase()),
      tibiaId,
      words: attr('runespellname'),
      group: call('group').replace(/"/g, ''),
      level: num('level'),
      magicLevel: num('magicLevel'),
      charges: num('charges'),
      weight: attr('weight') == null ? null : Number(attr('weight')) / 100,
      npcPrice: mode,
      element: ELEMENT[type] ?? null,
      blockArmor: /COMBAT_PARAM_BLOCKARMOR, 1/.test(lua),
      area: /AREA_(\w+)/.exec(/setArea\(createCombatArea\((AREA_\w+)\)\)/.exec(lua)?.[1] ?? '')?.[1] ?? null,
      needTarget: num('needTarget') === true || /needTarget\(true\)/.test(lua),
      vocations: vocs.length ? [...new Set(vocs)] : null,
      min: mm ? formula(mm[1]) : null,
      max: mm ? formula(mm[2]) : null,
      condition: cond ? { type: CONDITION[cond[1]], ticks: Number(cond[2]), interval: Number(cond[3]), damage: Number(cond[4]) } : null,
      cures: /antidote/.test(file) ? 'poisoned' : null,
      effect: (/CONST_ME_(\w+)/.exec(lua)?.[1] ?? '').toLowerCase() || null,
      missile: (/CONST_ANI_(\w+)/.exec(lua)?.[1] ?? '').toLowerCase() || null,
      canaryCooldownMs: num('cooldown'),
      canaryGroupMs: num('groupCooldown'),
      source: `Canary ${rev}: data/scripts/runes/${file}.lua; items.xml id ${tibiaId}; npc shops (${prices.length} lojas)`,
    };
  }
  return { source: `Canary (Hokz/canary ${rev}); TibiaWiki inacessível na coleta (ver tools/import-runes.mjs)`, collected: '2026-12-11', rules1525: RULES_1525, runes: out };
}

if (args.includes('--canary')) {
  writeFileSync(new URL(JSON_FILE, root), JSON.stringify(fromCanary(opt('--canary', '../canary')), null, 1) + '\n');
  console.log(`escrito ${JSON_FILE}`);
}

// --- src/data/runes.js from the JSON ---------------------------------------------
const ref = JSON.parse(readFileSync(new URL(JSON_FILE, root), 'utf8'));
const R = ref.rules1525;
const runes = {};
for (const [id, r] of Object.entries(ref.runes)) {
  if (r.npcPrice == null) continue; // not sold by any NPC: the game only buys runes for now
  const f = R.basePower50.includes(id) ? ref.runes[R.basePower50Formula] : r;
  const heal = r.element === 'heal';
  runes[id] = {
    id, name: r.name, tibiaId: r.tibiaId, words: r.words,
    group: r.group, level: r.level, magicLevel: r.magicLevel, charges: r.charges, weight: r.weight, price: r.npcPrice,
    element: r.element ?? (r.cures ? 'heal' : null),
    ...(r.blockArmor ? { blockArmor: true } : {}),
    target: heal || r.cures ? 'self' : r.area ? 'targetArea' : 'target',
    ...(r.area || id === 'explosion' ? { area: id === 'explosion' ? R.explosionArea : r.area } : {}),
    vocations: r.vocations,
    ...(f.min ? { min: f.min, max: f.max } : {}),
    ...(R.basePower50.includes(id) ? { basePower: 50 } : {}),
    ...(r.condition ? { condition: { ...r.condition, delayed: true } } : {}),
    ...(r.cures ? { cures: r.cures } : {}),
    cooldownMs: R.cooldownMs,
    groupMs: r.group === 'attack' ? R.attackGroupMs : r.canaryGroupMs,
    effect: r.effect, missile: r.missile,
  };
}

writeFileSync(new URL('src/data/runes.js', root), `// Generated by tools/import-runes.mjs (G2) from ${JSON_FILE}
// (${ref.source}, ${ref.collected}). Do not edit by hand: change the JSON or the tool.
// Each rune is an item (kind 'rune', items.js) that carries a spell: the same
// shape as SPELLS (min/max formula by level and magic level, element, target,
// area of AREAS, group), so the damage goes through src/engine/spells.js.
// Rules of 15.25 laid on top (tools/import-runes.mjs RULES_1525): no cooldown of
// its own, attack runes block the attack group 2 s; Avalanche, Great Fireball,
// Thunderstorm and Stone Shower base power 50 (one formula, [INFERIDO]);
// Explosion 9 SQM; healing runes only on oneself.
import { defineTuningLeaves, leaves } from './tuning.js';

export const RUNE_SOURCE = ${JSON.stringify(ref.source)};
export const RUNES = ${JSON.stringify(runes, null, 1)};

for (const r of Object.values(RUNES)) Object.assign(r, { mana: 0, premium: false, vocations: r.vocations ?? ['knight', 'paladin', 'sorcerer', 'druid'] });

const FIELD = { level: { label: 'level para usar', unit: '', min: 1, max: 2000, step: 1 }, magicLevel: { label: 'magic level para usar', unit: '', min: 0, max: 200, step: 1 },
  charges: { label: 'cargas', unit: '', min: 1, max: 100, step: 1 }, price: { label: 'preço na loja', unit: 'gold', min: 0, max: 1e6, step: 1 }, groupMs: { label: 'trava do grupo', unit: 'ms', min: 0, max: 60000, step: 100 } };
const COEF = { lv: 'level', ml: 'magic level', c: 'constante' };
defineTuningLeaves({
  id: 'runas',
  title: 'Runas',
  items: Object.values(RUNES).flatMap((r) => [
    ...Object.keys(FIELD).map((k) => ({ key: \`\${r.id}.\${k}\`, field: { ...FIELD[k], label: \`\${r.name}: \${FIELD[k].label}\` }, get: () => r[k], set: (x) => { r[k] = x; } })),
    ...(r.min ? [...leaves(\`\${r.id}.min\`, r.min, ([k]) => ({ label: \`\${r.name}: mínimo, \${COEF[k]}\`, unit: '', min: -1e6, max: 1e6, step: 0.001 })),
      ...leaves(\`\${r.id}.max\`, r.max, ([k]) => ({ label: \`\${r.name}: máximo, \${COEF[k]}\`, unit: '', min: -1e6, max: 1e6, step: 0.001 }))] : []),
  ]),
});
`);
console.log(`${Object.keys(runes).length} runas em src/data/runes.js`);
