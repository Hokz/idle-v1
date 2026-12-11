// Grey silhouettes of the empty equipment slots (M21.4): simple monochrome SVG
// drawn for this game (no client art), 32x32, one per slot type.
import { skinUrl } from './local-skin.js';
const FILL = '#5c5c5c';
const SHAPES = {
  head: '<path d="M6 20c0-8 4.5-13 10-13s10 5 10 13v3h-4v-4c0-1-1-2-2-2h-8c-1 0-2 1-2 2v4H6z"/><rect x="9" y="23" width="3" height="3"/><rect x="20" y="23" width="3" height="3"/>',
  amulet: '<path d="M9 5c0 7 3 11 7 13 4-2 7-6 7-13h-2c0 5-2 8-5 10-3-2-5-5-5-10z"/><circle cx="16" cy="22" r="5"/>',
  armor: '<path d="M10 5l6 3 6-3 6 4-3 6-2-1v13H9V14l-2 1-3-6z"/>',
  weapon: '<path d="M24 4h4v4L14 22l-4-4z"/><path d="M7 17l8 8-2 2-2-2-3 3-3-3 3-3-2-2z"/>',
  shield: '<path d="M16 4l11 4v7c0 7-5 11-11 14C10 26 5 22 5 15V8z"/>',
  legs: '<path d="M9 5h14l1 22h-6l-2-14-2 14H8z"/>',
  boots: '<path d="M7 9h7v11l5 1c3 1 6 2 6 5v2H7z"/>',
  ring: '<path fill-rule="evenodd" d="M16 10a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm0 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/><path d="M13 5h6l-1 4h-4z"/>',
  backpack: '<path d="M11 8a5 5 0 0 1 10 0v1h2c2 0 3 1 3 3v15H6V12c0-2 1-3 3-3h2zm2 0v1h6V8a3 3 0 0 0-6 0z"/><rect x="10" y="17" width="12" height="6" fill="#3a3a3a"/>',
  extra: '<path d="M16 5l3 7h7l-6 5 2 8-6-5-6 5 2-8-6-5h7z"/>',
  ammo: '<path d="M25 4h3v3L12 23l-3-3z"/><path d="M5 20l4 3 0 5-2-2-3 1 1-3-2-2z"/>',
};
export const SILHOUETTE_SLOTS = Object.keys(SHAPES);
export function silhouetteUrl(slot) {
  const skin = skinUrl(`--slot-${slot}-img`); // H4: the skin's picture first
  if (skin) return skin;
  const body = SHAPES[slot];
  if (!body) return '';
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="${FILL}">${body}</svg>`)}`;
}
