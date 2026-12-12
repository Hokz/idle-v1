// Personal preferences (M20.2): how the game looks for this player. Never a
// game value. Kept in the save (state.prefs) and changed only through the
// setPreference command (capability "options", every account).
import { DEFAULT_LAYOUT } from './layout.js';

// M22.6: zoom of the scene, always a whole scale (src/ui/viewport.js); 'auto' =
// the largest that still shows 15 x 11 SQM. Replaces the old scale modes.
export const ZOOM_MODES = { auto: 'Automático', 1: '1×', 2: '2×', 3: '3×' };
// K2: where the 12 hotkey slots show on the desktop (Opções > Tela): the bottom
// bar, the two side action bars of the client (slots 1-6 left, 7-12 right), or
// both. Only a view: the same state.hotbar, the same automatic use.
export const ACTIONBAR_MODES = { baixo: 'Embaixo', lados: 'Nas laterais', ambos: 'Embaixo e nas laterais' };
export const LANGUAGES = { 'pt-BR': 'Português (Brasil)' };
// layout: windows and side bars per scene (src/data/layout.js, M20.3)
export const DEFAULT_PREFS = { zoom: 'auto', actionbar: 'baixo', sound: false, language: 'pt-BR', layout: DEFAULT_LAYOUT };
// the preferences that are one of a list: setPreference refuses any other value
export const PREF_CHOICES = { zoom: ZOOM_MODES, actionbar: ACTIONBAR_MODES };
export const defaultPrefs = () => structuredClone(DEFAULT_PREFS);
