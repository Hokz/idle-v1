// Spell icons (M15): drawn here as small SVGs, original art (not the Tibia
// icons). Each icon says what the spell does, the role the Tibia icon has:
//   colour  = element (fire, energy, earth, ice, holy, death, physical, healing)
//   shape   = how it reaches: one target (a bolt), area around the character
//             (rings), wave or beam in front (a fan or a line), area on the
//             target (a burst), chain (linked dots), healing (a cross)
//   rays    = stronger spells of the same kind get more rays around the shape
// Same spell, same icon: everything comes from the spell data.
import { SPELLS } from '../data/spells.js';
import { resolve, imageUrl, LOCAL_PACK } from '../assets/catalog.mjs';

export const ELEMENT_COLORS = {
  fire: ['#ff9a3c', '#7a1d08'], energy: ['#d58cff', '#3b0f63'], earth: ['#7fd45a', '#1f4a12'],
  ice: ['#8fe6ff', '#0f3c5e'], holy: ['#ffe36b', '#6b4a08'], death: ['#c9b3c9', '#1a0d1a'],
  physical: ['#e3e3e3', '#3a3f48'], heal: ['#9cff9c', '#0d4a3a'],
};

function power(sp) {
  // 0..3 from the level the spell needs
  return sp.level >= 90 ? 3 : sp.level >= 45 ? 2 : sp.level >= 18 ? 1 : 0;
}

function rays(n, color) {
  let out = '';
  const k = 4 + n * 2;
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2 + 0.3;
    const x1 = 16 + Math.cos(a) * 11, y1 = 16 + Math.sin(a) * 11;
    const x2 = 16 + Math.cos(a) * 14.5, y2 = 16 + Math.sin(a) * 14.5;
    out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>`;
  }
  return out;
}

function shape(sp, c, d) {
  const g = sp.group === 'healing';
  if (g) {
    const w = 4 + power(sp) * 1.2;
    return `<rect x="${16 - w / 2}" y="7" width="${w}" height="18" rx="1.5" fill="${c}"/><rect x="7" y="${16 - w / 2}" width="18" height="${w}" rx="1.5" fill="${c}"/>`
      + (sp.mana >= 100 ? `<circle cx="16" cy="16" r="12" fill="none" stroke="${c}" stroke-width="1.4" opacity=".7"/>` : '');
  }
  switch (sp.target) {
    case 'target': { // a bolt flying to one creature
      const r = 3 + power(sp);
      return `<line x1="6" y1="26" x2="${16 + r * 0.3}" y2="${16 - r * 0.3}" stroke="${c}" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>`
        + `<circle cx="20" cy="12" r="${r}" fill="${c}" stroke="${d}" stroke-width="1"/>`;
    }
    case 'self': { // rings around the character
      const big = { SQUARE1X1: 1, CIRCLE2X2: 2, CIRCLE3X3: 2, CIRCLE5X5: 3, CIRCLE6X6: 3 }[sp.area] ?? 2;
      if (sp.area === 'SQUARE1X1') return [[8, 8], [16, 6], [24, 8], [26, 16], [24, 24], [16, 26], [8, 24], [6, 16]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${c}"/>`).join('') + `<circle cx="16" cy="16" r="3" fill="${d}" stroke="${c}"/>`;
      let o = `<circle cx="16" cy="16" r="3" fill="${c}"/>`;
      for (let i = 1; i <= big; i++) o += `<circle cx="16" cy="16" r="${3 + i * 3.8}" fill="none" stroke="${c}" stroke-width="${2 - i * 0.3}" opacity="${1 - i * 0.18}"/>`;
      return o;
    }
    case 'direction': {
      if (/^BEAM/.test(sp.area)) { // a straight beam
        const w = sp.area === 'BEAM8' ? 6 : sp.area === 'BEAM6' ? 5 : 3.5;
        return `<rect x="${16 - w / 2}" y="4" width="${w}" height="22" rx="${w / 2}" fill="${c}"/><circle cx="16" cy="27" r="3" fill="${d}" stroke="${c}"/>`;
      }
      // a wave opening forward
      const wide = { WAVE6: 0.45, SHORTWAVE3: 0.6, WAVE4: 0.75, SQUAREWAVE5: 0.85, WAVE7: 1 }[sp.area] ?? 0.75;
      let o = '';
      for (let i = 0; i < 3; i++) {
        const r = 8 + i * 6, a = wide * (Math.PI / 2.4);
        const x1 = 16 - Math.sin(a) * r, x2 = 16 + Math.sin(a) * r, y = 27 - Math.cos(a) * r;
        o += `<path d="M${x1.toFixed(1)} ${y.toFixed(1)} A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="${c}" stroke-width="${2.6 - i * 0.5}" stroke-linecap="round" opacity="${1 - i * 0.2}"/>`;
      }
      return o + `<circle cx="16" cy="27" r="3" fill="${d}" stroke="${c}"/>`;
    }
    case 'targetArea': // a burst on the target
      return `<polygon points="16,4 19,13 28,16 19,19 16,28 13,19 4,16 13,13" fill="${c}" stroke="${d}" stroke-width="1"/><circle cx="16" cy="16" r="3" fill="${d}"/>`;
    case 'chain': // linked creatures
      return `<polyline points="6,24 14,10 20,22 27,8" fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/>`
        + [[6, 24], [14, 10], [20, 22], [27, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.8" fill="${c}" stroke="${d}"/>`).join('');
    default:
      return `<circle cx="16" cy="16" r="7" fill="${c}"/>`;
  }
}

const cache = new Map();

// SVG text of the icon of a spell (32 x 32).
export function spellIconSvg(id) {
  if (cache.has(id)) return cache.get(id);
  const sp = SPELLS[id];
  const [c, d] = ELEMENT_COLORS[sp.element] ?? ELEMENT_COLORS.physical;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">`
    + `<defs><radialGradient id="g" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="${d}" stop-opacity=".55"/><stop offset="1" stop-color="${d}"/></radialGradient></defs>`
    + `<rect x="0.5" y="0.5" width="31" height="31" rx="3" fill="url(#g)" stroke="${c}" stroke-opacity=".45"/>`
    + (sp.group === 'healing' ? '' : rays(power(sp), c))
    + shape(sp, c, d) + `</svg>`;
  cache.set(id, svg);
  return svg;
}

let cat = null;
// D1: the asset catalog (with the player's local pack, if any). Called once by the game.
export function useSpellCatalog(c) { cat = c; }

// The client icon from local-sprites/ when the player has it (key spell.<id>);
// otherwise the SVG above, which is also the provisional art of that key.
export function spellIconUrl(id) {
  const r = cat ? resolve(cat, `spell.${id}`) : null;
  if (r?.status === 'ok' && r.visual.pack === LOCAL_PACK) return imageUrl(cat, r).href;
  return `data:image/svg+xml;utf8,${encodeURIComponent(spellIconSvg(id))}`;
}
