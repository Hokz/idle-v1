// M0 sprite gallery: every exported sprite by group, plus placeholder samples.
import { loadSprites, spriteEl, spriteInfo, spriteIds, startAnimation } from './sprites.js';
import { renderCatalogSections, selfCheck } from './catalog-view.js';
import { renderProof, proofData } from './proof-view.js';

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
  const out = await renderCatalogSections(root, scale);
  renderProof(root);
  return out;
}

await loadSprites();
const { cat, map } = await render();
scaleSel.addEventListener('change', render);
startAnimation();

if (new URLSearchParams(location.search).has('selfcheck')) {
  const out = document.createElement('pre');
  out.id = 'selfcheck';
  try {
    const result = await selfCheck(cat, map);
    const proof = proofData();
    const els = [...document.querySelectorAll('#proof [data-scale]')].map((e) => ({
      scale: Number(e.dataset.scale), tag: e.tagName.toLowerCase(), fallback: e.dataset.fallback === 'true',
      cssWidth: e.style.width, cssHeight: e.style.height, canvas: e.tagName === 'CANVAS' ? `${e.width}x${e.height}` : null,
      rendering: getComputedStyle(e).imageRendering,
    }));
    result.proof = { ...proof, elements: els };
    result.ok = result.ok && proof.states.imageLoaded && els.length === 2 && els.every((e) => !e.fallback);
    out.textContent = JSON.stringify(result);
  } catch (e) {
    out.textContent = JSON.stringify({ ok: false, error: String(e?.stack ?? e) });
  }
  document.body.append(out);
  document.body.dataset.selfcheck = 'done';
}
