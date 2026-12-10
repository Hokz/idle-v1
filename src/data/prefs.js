// Personal preferences (M20.2): how the game looks for this player. Never a
// game value. Kept in the save (state.prefs) and changed only through the
// setPreference command (capability "options", every account).
import { DEFAULT_LAYOUT } from './layout.js';

export const SCALE_MODES = { fill: 'Preencher', integer: 'Escala inteira' };
export const LANGUAGES = { 'pt-BR': 'Português (Brasil)' };
// layout: windows and side bars per scene (src/data/layout.js, M20.3)
export const DEFAULT_PREFS = { scale: 'fill', sound: false, language: 'pt-BR', layout: DEFAULT_LAYOUT };
export const defaultPrefs = () => structuredClone(DEFAULT_PREFS);
