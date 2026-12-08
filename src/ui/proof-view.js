// Etapa B: one entry traced end to end, drawn by the same loader as the rest
// of the page (src/ui/sprites.js), at 1x and 4x, with what the browser loaded.
import { spriteEl, spriteInfo, spriteLoadInfo, spriteIdForKey, artInfo } from './sprites.js';

export const PROOF_KEY = 'creature.carrion_worm';

export function proofData(assetKey = PROOF_KEY) {
  const id = spriteIdForKey(assetKey);
  const s = id ? spriteInfo(id) : null;
  const load = id ? spriteLoadInfo(id) : spriteLoadInfo('__none__');
  const art = artInfo();
  return {
    assetKey, shortId: id, name: s?.name ?? null,
    reference: s?.reference ?? null,
    visual: s?.visual ?? null,
    art,
    load,
    states: {
      associationVerified: s?.reference?.association === 'verified',
      imageLoaded: !load.fallback && load.naturalWidth === (s?.width ?? 0) * (s?.frames ?? 1) && load.naturalHeight === (s?.height ?? 0),
      visualApprovedByUser: s?.visual?.approvedByUser === true,
    },
  };
}

function row(dl, k, v) {
  const dt = document.createElement('dt');
  dt.textContent = k;
  const dd = document.createElement('dd');
  dd.textContent = v;
  dl.append(dt, dd);
}

export function renderProof(root, assetKey = PROOF_KEY) {
  const d = proofData(assetKey);
  const sec = document.createElement('section');
  sec.id = 'proof';
  const h = document.createElement('h2');
  h.textContent = `Prova de ponta a ponta: ${assetKey}`;
  const warn = document.createElement('p');
  warn.className = 'old-visual';
  warn.textContent = d.visual && !d.states.visualApprovedByUser
    ? 'PRÉVIA COM VISUAL ANTIGO (DawnLike, reprovado para o M0 final). Visual pendente de aprovação.'
    : 'Visual aprovado.';
  const pics = document.createElement('div');
  pics.className = 'proof-pics';
  for (const scale of [1, 4]) {
    const fig = document.createElement('figure');
    const el = d.shortId ? spriteEl(d.shortId, scale) : spriteEl(assetKey, scale);
    el.dataset.scale = String(scale);
    const cap = document.createElement('figcaption');
    cap.textContent = `${scale}×`;
    fig.append(el, cap);
    pics.append(fig);
  }
  const dl = document.createElement('dl');
  dl.className = 'proof-data';
  row(dl, 'assetKey', d.assetKey);
  row(dl, 'ID curto', d.shortId ?? '-');
  row(dl, 'nome', d.name ?? '-');
  row(dl, 'registro (fonte)', d.reference?.record ?? '-');
  row(dl, 'aparência (fonte)', d.reference?.appearance ?? '-');
  row(dl, 'associação', d.reference ? `${d.reference.association} (catálogo ${d.reference.catalogVersion})` : 'sem vínculo');
  row(dl, 'origem da arte', d.visual ? `${d.art?.origin ?? d.visual.pack} — ${d.visual.sourceFiles.join(' + ')}, célula (${d.visual.sourceCell.col},${d.visual.sourceCell.row}); ${d.art?.license ?? ''}` : '-');
  row(dl, 'arquivo no manifesto', d.visual?.file ?? '-');
  row(dl, 'frames', d.visual ? d.visual.frames.map((f) => `[${f.x},${f.y} ${f.w}×${f.h}]`).join(' ') : '-');
  row(dl, 'nativo', d.visual ? `${d.visual.native.width}×${d.visual.native.height} por frame` : '-');
  row(dl, 'arquivo carregado', d.load.loaded ?? '(nenhum: fallback)');
  row(dl, 'tamanho carregado', `${d.load.naturalWidth}×${d.load.naturalHeight}`);
  row(dl, 'fallback', d.load.fallback ? 'sim (placeholder)' : 'não');
  row(dl, 'associação verificada', d.states.associationVerified ? 'sim' : 'não');
  row(dl, 'imagem carregada', d.states.imageLoaded ? 'sim' : 'não');
  row(dl, 'visual aprovado por você', d.states.visualApprovedByUser ? 'sim' : 'não');
  sec.append(h, warn, pics, dl);
  root.prepend(sec);
  return d;
}
