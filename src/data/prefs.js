// Personal preferences (M20.2): how the game looks for this player. Never a
// game value. Kept in the save (state.prefs) and changed only through the
// setPreference command (capability "options", every account).
import { DEFAULT_LAYOUT } from './layout.js';

// M22.6: zoom of the scene, always a whole scale (src/ui/viewport.js); 'auto' =
// the largest that still shows 15 x 11 SQM. Replaces the old scale modes.
export const ZOOM_MODES = { auto: 'Automático', 1: '1×', 2: '2×', 3: '3×' };
export const LANGUAGES = { 'pt-BR': 'Português (Brasil)' };
// layout: windows and side bars per scene (src/data/layout.js, M20.3)
export const DEFAULT_PREFS = { zoom: 'auto', sound: false, language: 'pt-BR', layout: DEFAULT_LAYOUT };
export const defaultPrefs = () => structuredClone(DEFAULT_PREFS);
