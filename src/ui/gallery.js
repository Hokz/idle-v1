// M0 sprite gallery: every exported sprite by group, plus placeholder samples.
import { loadSprites, spriteEl, spriteInfo, spriteIds, startAnimation } from './sprites.js';
import { renderCatalogSections, selfCheck } from './catalog-view.js';

const GROUP_NAMES = { outfits: 'Outfits', monsters: 'Monstros e bosses', items: 'Itens', ui: 'Ícones de UI', tiles: 'Pisos' };
const PLACEHOLDER_SAMPLES = ['missing_example', 'boss_sem_sprite'];

const root = document.getElementById('gallery');
const scaleSel = document.getElementById('scale');

async function render() {
  const scale = Number(scaleSel.value);
  root.replaceChildren();
  const groups = {};
  for (const id of spriteIds()) (groups[spriteInfo(id).group] ??= []).push(id);
  groups.placeholder = PLACEHOLDER_SAMPLES;
  for (const [g, ids] of Object.entries(groups)) {
    const sec = document.createElement('section');
    const h = document.createElement('h2');
    h.textContent = `${GROUP_NAMES[g] ?? 'Placeholders (sprite faltando)'} (${ids.length})`;
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const id of ids) {
      const cell = document.createElement('figure');
      const cap = document.createElement('figcaption');
      cap.textContent = id;
      cell.append(spriteEl(id, scale), cap);
      grid.append(cell);
    }
    sec.append(h, grid);
    root.append(sec);
  }
  return renderCatalogSections(root, scale);
}

await loadSprites();
const { cat, map } = await render();
scaleSel.addEventListener('change', render);
startAnimation();

if (new URLSearchParams(location.search).has('selfcheck')) {
  const out = document.createElement('pre');
  out.id = 'selfcheck';
  try {
    out.textContent = JSON.stringify(await selfCheck(cat, map));
  } catch (e) {
    out.textContent = JSON.stringify({ ok: false, error: String(e?.stack ?? e) });
  }
  document.body.append(out);
  document.body.dataset.selfcheck = 'done';
}
