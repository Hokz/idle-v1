import { readFileSync } from 'node:fs';
import { loadGameAssets, imageUrl } from '../src/assets/catalog.mjs';
import { decodePng } from '../tools/png.mjs';

export const GAME_ASSETS = new URL('../assets/catalog/game-assets.json', import.meta.url);
export const readJson = async (url) => JSON.parse(readFileSync(url, 'utf8'));
export const loadCatalog = (url = GAME_ASSETS) => loadGameAssets(url, readJson);
export const loadImage = (cat, r) => decodePng(readFileSync(imageUrl(cat, r)));
