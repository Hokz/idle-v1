// Personal preferences (M20.2): how the game looks for this player. Never a
// game value. Kept in the save (state.prefs) and changed only through the
// setPreference command (capability "options", every account).
export const SCALE_MODES = { fill: 'Preencher', integer: 'Escala inteira' };
export const LANGUAGES = { 'pt-BR': 'Português (Brasil)' };
export const DEFAULT_PREFS = { scale: 'fill', sound: false, language: 'pt-BR', layout: null };
