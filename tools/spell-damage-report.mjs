// Damage vs. base power (M21.5, section D). Since the Vocation Adjustments
// (15.25, June 2026) Tibia states the strength of each spell as a "base power";
// the formula base power -> damage is not public, so the game keeps Canary's
// formulas. This report shows how far each formula is from its base power, for
// a decision later. It changes nothing.
//
// Reference character per vocation: level 100, magic level 80 (mages), 20
// (paladin), 10 (knight), weapon skill 90, weapon attack 45. The ratio is
// average / basePower; a spell whose ratio is more than 20% above or below the
// median of its vocation (and group: attack or healing) is marked.
import { SPELLS, SPELL_SOURCE } from '../src/data/spells.js';
import { spellRange } from '../src/engine/spells.js';

export const REF_CHAR = {
  knight: { level: 100, ml: 10, skill: 90, attack: 45 },
  paladin: { level: 100, ml: 20, skill: 90, attack: 45 },
  sorcerer: { level: 100, ml: 80, skill: 90, attack: 45 },
  druid: { level: 100, ml: 80, skill: 90, attack: 45 },
};
export const TOLERANCE = 0.2;

const median = (xs) => { const a = [...xs].sort((x, y) => x - y); const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };

// rows: [{ voc, group, id, name, basePower, min, max, avg, ratio, median, off }]
export function damageRows() {
  const rows = [];
  for (const voc of Object.keys(REF_CHAR)) {
    for (const sp of Object.values(SPELLS).filter((x) => x.vocations.includes(voc))) {
      const [min, max] = spellRange({}, sp, REF_CHAR[voc]);
      const avg = (min + max) / 2;
      rows.push({ voc, group: sp.group, id: sp.id, name: sp.name, basePower: sp.basePower ?? null, min, max, avg, ratio: sp.basePower ? avg / sp.basePower : null });
    }
  }
  for (const r of rows) {
    const peers = rows.filter((x) => x.voc === r.voc && x.group === r.group && x.ratio !== null).map((x) => x.ratio);
    r.median = peers.length ? median(peers) : null;
    r.off = r.ratio !== null && r.median ? r.ratio / r.median - 1 : null;
  }
  return rows;
}

const n = (x, d = 1) => (x === null || x === undefined ? '—' : x.toFixed(d).replace('.', ','));

export function damageReport() {
  const rows = damageRows();
  const out = [
    '# Dano médio das magias vs. base power (M21.5)',
    '',
    'Gerado por `node tools/audit-spells.mjs --report`. Não corrige nada: serve para decidir depois se as fórmulas do Canary devem mudar.',
    '',
    `Fórmulas: ${SPELL_SOURCE}. Base power: TibiaWiki (docs/ref/tibia_spells_wiki.json).`,
    '',
    'Personagem de referência: level 100; magic level 80 (sorcerer, druid), 20 (paladin), 10 (knight); skill da arma 90; ataque da arma 45. Multiplicadores de dano/cura de Ferramentas de Dev = 1.',
    '',
    `Razão = dano (ou cura) médio / base power. ⚠ = mais de ${TOLERANCE * 100}% acima ou abaixo da mediana da vocação no mesmo grupo (ataque ou cura).`,
    '',
  ];
  for (const voc of Object.keys(REF_CHAR)) {
    out.push(`## ${voc[0].toUpperCase()}${voc.slice(1)}`, '', '| Magia | Grupo | Base power | Mín | Máx | Médio | Razão | vs. mediana |', '|---|---|---|---|---|---|---|---|');
    for (const r of rows.filter((x) => x.voc === voc)) {
      const flag = r.off !== null && Math.abs(r.off) > TOLERANCE ? ' ⚠' : '';
      out.push(`| ${r.name} | ${r.group === 'healing' ? 'cura' : 'ataque'} | ${r.basePower ?? '—'} | ${n(r.min, 0)} | ${n(r.max, 0)} | ${n(r.avg, 0)} | ${n(r.ratio, 2)} | ${r.off === null ? 'sem base power' : `${r.off > 0 ? '+' : ''}${n(r.off * 100, 0)}%${flag}`} |`);
    }
    out.push('');
  }
  const flagged = rows.filter((r) => r.off !== null && Math.abs(r.off) > TOLERANCE);
  out.push('## Marcadas', '', flagged.length ? flagged.map((r) => `- ${r.name} (${r.voc}, ${r.group === 'healing' ? 'cura' : 'ataque'}): razão ${n(r.ratio, 2)}, ${r.off > 0 ? '+' : ''}${n(r.off * 100, 0)}% da mediana ${n(r.median, 2)}`).join('\n') : 'Nenhuma.', '');
  return out.join('\n');
}
