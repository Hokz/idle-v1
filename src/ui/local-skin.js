// H4: the local skin. On the player's own PC, tools/import-rcc-ui.mjs writes
// local-sprites/ui/skin.css (gitignored): the CSS variables of
// src/ui/otc-skin.css pointed at the client's interface art. When that file
// exists it is loaded after otc-skin.css and <html> gets the class
// `skin-local`, which game.css uses for the few things that are not a picture
// swap (hide the game's bar icon, use the cooldown strip...). Without the
// file (the public link) nothing changes.
export const LOCAL_SKIN_URL = new URL('../../local-sprites/ui/skin.css', import.meta.url);

export async function loadLocalSkin(doc = document, url = LOCAL_SKIN_URL) {
  let css;
  try { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) return false; css = await r.text(); } catch { return false; }
  const style = doc.createElement('style');
  style.id = 'local-skin';
  style.textContent = absoluteUrls(css, url);
  doc.head.append(style);
  doc.documentElement.classList.add('skin-local');
  console.info('pele do cliente: local-sprites/ui/skin.css');
  return true;
}

// url(files/x.png) -> url(http://.../local-sprites/ui/files/x.png): Chrome resolves a
// relative url kept in a custom property against the sheet that uses var(), not
// the one that declares it, so the skin's pictures must carry their own address.
export const absoluteUrls = (css, base) => css.replace(/url\((["']?)(?!data:|https?:|\/)([^)"']+)\1\)/g, (_, q, u) => `url(${q}${new URL(u, base).href}${q})`);

// The value of a skin variable ('' when the skin has none / 'none').
export function skinVar(name, doc = globalThis.document) {
  if (!doc?.documentElement || typeof getComputedStyle !== 'function') return '';
  const v = getComputedStyle(doc.documentElement).getPropertyValue(name).trim();
  return v === 'none' || v === 'auto' ? '' : v;
}

// The URL inside a `url(...)` value, else ''.
export const urlOf = (v) => /^url\(\s*["']?(.*?)["']?\s*\)/.exec(v)?.[1] ?? '';

// A picture of the skin as an absolute URL for an <img>, '' when the skin has none.
// shortcut: a custom property keeps its relative url as written, so it is resolved
// against the local skin's sheet, the only sheet that gives pictures to JS; move
// the base to the declaring sheet if otc-skin.css ever sets one of these.
export const skinUrl = (name, doc) => { const u = urlOf(skinVar(name, doc)); return u ? new URL(u, LOCAL_SKIN_URL).href : ''; };
