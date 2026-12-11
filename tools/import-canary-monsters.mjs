// M23.1: the attacks and the behaviour of each creature, read from its Canary
// script (Hokz/canary main 666a60f6, data-otservbr-global/monster/<src>, src in
// src/data/monsters.js). Writes src/data/monster-attacks.js (generated, do not
// edit by hand) and docs/ref/ataques_divergencias.md (where the Canary range
// differs from the TibiaWiki's, in docs/ref/tibia_creatures.json; the game uses Canary).
// Only "melee" and "combat" with damage become attacks; the rest (fields, speed,
// summons, named spells) is listed in the .md as not imported.
// G1: an attack's damage condition comes along (`condition`, as the script has it),
// and so do the creature's condition immunities (`immunities`, the condition
// types the script marks with condition = true) [CANARY register_monster_type.lua].
// Usage: node tools/import-canary-monsters.mjs --canary ../canary [--rev 666a60f6]
import { writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { MONSTERS } from '../src/data/monsters.js';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const canary = opt('--canary', '../canary');
const rev = opt('--rev', '666a60f6');
const root = new URL('..', import.meta.url);

// --- a small reader for the Lua tables of the monster scripts ---------------------
export function parseLuaTable(src, i = 0) {
  const ws = () => { for (;;) { while (/\s/.test(src[i])) i++; if (src.startsWith('--', i)) { while (i < src.length && src[i] !== '\n') i++; continue; } return; } };
  const value = () => {
    ws();
    if (src[i] === '{') return table();
    if (src[i] === '"' || src[i] === "'") { const q = src[i++]; let s = ''; while (src[i] !== q) s += src[i++]; i++; return s; }
    const m = /^[-+]?[\w.]+(\s*[-+*/]\s*[\w.]+)*/.exec(src.slice(i));
    i += m[0].length;
    const t = m[0].trim();
    if (/^[-+]?\d+(\.\d+)?$/.test(t)) return Number(t);
    if (t === 'true' || t === 'false') return t === 'true';
    if (/^[\d.\s*+/-]+$/.test(t)) return Function(`return (${t})`)(); // e.g. 2 * 1000
    return t; // a constant, as text: COMBAT_FIREDAMAGE
  };
  const table = () => {
    i++; // {
    const out = []; const obj = {}; let isObj = false;
    for (;;) {
      ws();
      if (src[i] === '}') { i++; break; }
      const k = /^(\w+)\s*=(?!=)/.exec(src.slice(i));
      if (k) { i += k[0].length; obj[k[1]] = value(); isObj = true; }
      else if (src[i] === '[') { const e = src.indexOf(']', i); const key = src.slice(i + 1, e).replace(/["']/g, ''); i = src.indexOf('=', e) + 1; obj[key] = value(); isObj = true; }
      else out.push(value());
      ws();
      if (src[i] === ',' || src[i] === ';') i++;
    }
    if (isObj && out.length) obj._list = out;
    return isObj ? obj : out;
  };
  const v = value();
  return { value: v, end: i };
}

const field = (lua, name) => {
  const at = lua.search(new RegExp(`^monster\\.${name}\\s*=`, 'm'));
  if (at < 0) return undefined;
  return parseLuaTable(lua, lua.indexOf('=', at) + 1).value;
};

const ELEMENT = { COMBAT_PHYSICALDAMAGE: 'physical', COMBAT_FIREDAMAGE: 'fire', COMBAT_ENERGYDAMAGE: 'energy', COMBAT_EARTHDAMAGE: 'earth', COMBAT_ICEDAMAGE: 'ice', COMBAT_HOLYDAMAGE: 'holy', COMBAT_DEATHDAMAGE: 'death', COMBAT_LIFEDRAIN: 'lifedrain', COMBAT_MANADRAIN: 'manadrain', COMBAT_DROWNDAMAGE: 'drown', COMBAT_AGONYDAMAGE: 'agony' };
const RACE = { blood: 'blood', venom: 'venom', undead: 'undead', fire: 'fire', energy: 'energy', ink: 'ink', chocolate: 'chocolate', candy: 'candy' };

// [CANARY src/creatures/creatures_definitions.hpp] CONDITION_* -> the game's condition ids
const CONDITION = { CONDITION_FIRE: 'burning', CONDITION_POISON: 'poisoned', CONDITION_ENERGY: 'electrified', CONDITION_BLEEDING: 'bleeding', CONDITION_FREEZING: 'freezing', CONDITION_DAZZLED: 'dazzled', CONDITION_CURSED: 'cursed', CONDITION_DROWN: 'drowning' };
// [CANARY monster_type_functions.cpp luaMonsterTypeConditionImmunities] the script's names
const IMMUNITY = { physical: 'bleeding', bleed: 'bleeding', energy: 'electrified', fire: 'burning', poison: 'poisoned', earth: 'poisoned', drown: 'drowning', ice: 'freezing', holy: 'dazzled', death: 'cursed', paralyze: 'paralysed', drunk: 'drunk' };

// The damage condition an attack carries [CANARY register_monster_type.lua readSpell:
// setConditionDamage(totalDamage, totalDamage, 0), tick interval of the script]
function conditionOf(c) {
  const type = CONDITION[c?.type];
  if (!type) return null;
  const out = { type, totalDamage: Math.abs(c.totalDamage ?? 0), interval: c.interval ?? 2000 }; // [CANARY monsters.cpp: tickInterval = 2000 by default]
  if (c.startDamage) out.startDamage = Math.abs(c.startDamage);
  return out;
}

// [CANARY weapons.cpp Weapons::getMaxMeleeDamage]
const meleeMax = (skill, attack) => Math.ceil(skill * attack * 0.05 + attack * 0.5);

function attackOf(a) {
  const name = String(a.name ?? '').toLowerCase();
  const lo = Math.abs(a.minDamage ?? 0), hi = Math.abs(a.maxDamage ?? 0);
  if (name === 'melee') {
    const [min, max] = a.skill > 0 && a.attack > 0 ? [0, meleeMax(a.skill, a.attack)] : [Math.min(lo, hi), Math.max(lo, hi)];
    return { name: 'melee', interval: a.interval ?? 2000, chance: Math.min(100, a.chance ?? 100), min, max, element: 'physical', range: 1 };
  }
  if (name === 'combat' && ELEMENT[a.type] && (lo || hi)) {
    const at = { name: 'combat', interval: a.interval ?? 2000, chance: Math.min(100, a.chance ?? 100), min: Math.min(lo, hi), max: Math.max(lo, hi), element: ELEMENT[a.type], range: a.range ?? 0 };
    if (a.length) at.area = { kind: 'beam', length: a.length, spread: a.spread ?? 0 };
    else if (a.radius) at.area = { kind: 'ball', radius: a.radius };
    if (a.target) at.target = true;
    return at;
  }
  return null;
}

function script(src) {
  try { return execFileSync('git', ['-C', canary, 'show', `${rev}:data-otservbr-global/monster/${src}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; }
}

const wikiList = JSON.parse(readFileSync(new URL('docs/ref/tibia_creatures.json', root), 'utf8'));
const wikiByName = Object.fromEntries((Array.isArray(wikiList) ? wikiList : Object.values(wikiList.creatures ?? wikiList)).map((c) => [c.name, c]));

const out = {}; const md = [];
for (const m of Object.values(MONSTERS)) {
  if (!m.src) continue;
  const lua = script(m.src);
  if (!lua) { md.push(`| ${m.name} | sem script na main | | |`); continue; }
  const flags = field(lua, 'flags') ?? {};
  const list = field(lua, 'attacks') ?? [];
  const attacks = []; const skipped = [];
  for (const a of Array.isArray(list) ? list : list._list ?? []) {
    const at = attackOf(a);
    if (at) {
      const cond = a.condition && conditionOf(a.condition);
      if (cond) at.condition = cond;
      else if (a.condition) skipped.push(`${a.name}: condição ${a.condition.type ?? ''} (sem equivalente no jogo)`);
      attacks.push(at);
    } else skipped.push(`${a.name}${a.type ? ` ${a.type}` : ''}`);
  }
  const imm = field(lua, 'immunities') ?? [];
  const immunities = [...new Set((Array.isArray(imm) ? imm : imm._list ?? []).filter((x) => x.condition === true && IMMUNITY[x.type]).map((x) => IMMUNITY[x.type]))].sort();
  out[m.id] = {
    race: RACE[field(lua, 'race')] ?? 'blood',
    targetDistance: flags.targetDistance ?? 1,
    runHealth: flags.runHealth ?? 0,
    staticAttackChance: flags.staticAttackChance ?? 95,
    immunities,
    attacks,
  };
  // the wiki's ranges, to compare
  const w = wikiByName[m.name];
  const wiki = (w?.abilities ?? []).filter((x) => x.damage).map((x) => `${x.type === 'Melee' ? 'melee' : x.name} ${x.damage}${x.element ? ` ${x.element}` : ''}`);
  const can = attacks.map((a) => `${a.name === 'melee' ? 'melee' : a.element} ${a.min}-${a.max}`);
  const wm = (w?.abilities ?? []).find((x) => x.type === 'Melee')?.damage;
  const cm = attacks.find((a) => a.name === 'melee');
  const meleeDiff = wm && cm && wm.replace(/\s/g, '') !== `${cm.min}-${cm.max}` ? `melee wiki ${wm}, Canary ${cm.min}-${cm.max}` : '';
  md.push(`| ${m.name} | ${can.join('; ') || '-'} | ${wiki.join('; ') || '-'} | ${[meleeDiff, skipped.length ? `não importado: ${skipped.join(', ')}` : ''].filter(Boolean).join('. ')} |`);
}

const js = `// Generated by tools/import-canary-monsters.mjs (M23.1) from Hokz/canary ${rev}
// data-otservbr-global/monster/<src>. Do not edit by hand.
// attacks: { name: 'melee' | 'combat', interval (ms), chance (%), min, max, element,
//   range (SQM, 0 = any), area?: { kind: 'beam', length, spread } | { kind: 'ball', radius }, target?,
//   condition?: { type, totalDamage, interval (ms), startDamage? } (G1) }
// immunities: condition types the creature never gets (G1) [CANARY monster.immunities, condition = true].
// race: the blood type (colour of physical damage); targetDistance, runHealth,
// staticAttackChance: the script's flags [CANARY monster.cpp].
export const MONSTER_ATTACKS = ${JSON.stringify(out, null, 1)};
`;
writeFileSync(new URL('src/data/monster-attacks.js', root), js);
writeFileSync(new URL('docs/ref/ataques_divergencias.md', root), `# Ataques das criaturas: Canary x TibiaWiki

Gerado por \`tools/import-canary-monsters.mjs\` (M23.1) a partir do Canary main ${rev}. O jogo usa os
ataques do Canary (\`src/data/monster-attacks.js\`); a coluna do wiki vem de \`docs/ref/tibia_creatures.json\`.
Só "melee" e "combat" com dano viram ataques; o resto fica listado como não importado. A condição de
dano de um ataque (\`condition\`) e as imunidades a condição de cada criatura são importadas (G1).

| Criatura | Canary (min-max) | TibiaWiki | Divergências |
|---|---|---|---|
${md.join('\n')}
`);
console.log(`${Object.keys(out).length} criaturas, ${Object.values(out).reduce((a, c) => a + c.attacks.length, 0)} ataques`);
