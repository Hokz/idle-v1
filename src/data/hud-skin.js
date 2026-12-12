// UI skin registry (H4): every piece of interface art the game draws, by a
// semantic key (hud.frame.window, hud.bar.health, ui.button...). One key says
//   - which CSS custom properties of src/ui/otc-skin.css it feeds (game.css only
//     reads the variables, never a file name or a measure),
//   - where the PUBLIC art comes from: OTClient (MIT, assets/ui-otc/) or the
//     game's own drawing (CSS colours, src/ui/slot-silhouettes.js...),
//   - which file of the CipSoft/RubinOT client takes its place in the LOCAL
//     skin: tools/import-rcc-ui.mjs reads graphics_resources.rcc on the
//     player's PC and writes local-sprites/ui/skin.css from this table.
// Names only: no client file is in the repository (local-sprites/ is gitignored).
//
// `rubinot` kinds (all paths under the extracted tree local-sprites/ui/files/):
//   frame  { file, border, img, border?, borderPx? }   9-slice: url + slice numbers
//   image  { file, img }                                 one picture
//   images { vars: { '--var': file } }                   several pictures
//   sheet  { w, h, cells: [{ file, x, y }], img }        pictures composed into one sheet (SVG)
//   cursor { file, hotspot: [x, y], img }                a CSS cursor
// Every kind may add `set: { '--var': 'value' }` (plain values).

import { CONDITION_HUD } from './condition-hud.js';

export const HUD_SKIN = {
  // --- windows, bars and backgrounds (H1 vars) ---------------------------------
  'hud.frame.window': {
    name: 'Corpo da janela', where: '#app.frame .win', vars: ['--win-body-img', '--win-border', '--win-border-px'],
    public: 'OTClient miniwindow_body.png',
    rubinot: { kind: 'frame', file: 'images/2pixel-up-frame-borderimage.png', border: 4, img: '--win-body-img', borderVar: '--win-border', borderPx: '--win-border-px' },
  },
  'hud.frame.window.header': {
    name: 'Título da janela', where: '#app.frame .win-head', vars: ['--win-head-img', '--win-head-border', '--win-header-h', '--win-min-h', '--win-bevel-h', '--win-bevel-hi-h', '--win-head-line-h'],
    public: 'OTClient miniwindow_header.png',
    rubinot: { kind: 'frame', file: 'images/2pixel-up-header-smoother.png', border: 4, img: '--win-head-img', borderVar: '--win-head-border',
      // the client's header already carries its bevel: the drawn bevel and line are 0
      set: { '--win-header-h': '17px', '--win-min-h': '20px', '--win-bevel-h': '0px', '--win-bevel-hi-h': '0px', '--win-head-line-h': '0px' } },
  },
  'hud.window.buttons': {
    name: 'Botões da janela (minimizar, soltar, fechar)', where: '#app.frame .win-head .win-btn', vars: ['--win-btn-img', '--win-btn-sheet', '--win-btn-size', '--win-btn-x-close', '--win-btn-x-min', '--win-btn-x-min-on', '--win-btn-x-pop', '--win-btn-y-hover', '--win-btn-y-pressed'],
    public: 'OTClient miniwindow_buttons.png',
    // one sheet in the layout game.css expects: columns min | min-on | close | pop, rows normal | hover | pressed
    rubinot: { kind: 'sheet', w: 48, h: 36, img: '--win-btn-img', cells: [
      { file: 'images/skin/classic/min-button-small-up.png', x: 0, y: 0 }, { file: 'images/skin/classic/max-button-small-up.png', x: 12, y: 0 },
      { file: 'images/skin/classic/exit-button-small-up.png', x: 24, y: 0 }, { file: 'images/skin/classic/max-button-small-up.png', x: 36, y: 0 },
      { file: 'images/skin/classic/min-button-small-up.png', x: 0, y: 12 }, { file: 'images/skin/classic/max-button-small-highlight-up.png', x: 12, y: 12 },
      { file: 'images/skin/classic/exit-button-small-up.png', x: 24, y: 12 }, { file: 'images/skin/classic/max-button-small-highlight-up.png', x: 36, y: 12 },
      { file: 'images/skin/classic/min-button-small-down.png', x: 0, y: 24 }, { file: 'images/skin/classic/max-button-small-down.png', x: 12, y: 24 },
      { file: 'images/skin/classic/exit-button-small-down.png', x: 24, y: 24 }, { file: 'images/skin/classic/max-button-small-down.png', x: 36, y: 24 },
    ], set: { '--win-btn-sheet': '48px 36px', '--win-btn-size': '12px', '--win-btn-x-min': '0px', '--win-btn-x-min-on': '-12px', '--win-btn-x-close': '-24px', '--win-btn-x-pop': '-36px', '--win-btn-y-hover': '-12px', '--win-btn-y-pressed': '-24px' } },
  },
  'hud.frame.sidebar': {
    name: 'Barra lateral', where: '#app.frame .sbar', vars: ['--bar-img', '--bar-border', '--bar-border-px'],
    public: 'OTClient 2pixel_up_frame_borderimage.png',
    rubinot: { kind: 'frame', file: 'images/2pixel-up-frame-borderimage-dark.png', border: 4, img: '--bar-img', borderVar: '--bar-border', borderPx: '--bar-border-px' },
  },
  'hud.frame.map': {
    name: 'Moldura do mapa', where: '#app.frame .viewport-area', vars: ['--map-img', '--map-border', '--map-border-px', '--map-pad'],
    public: 'OTClient panel_map.png',
    rubinot: { kind: 'frame', file: 'images/3pixel-frame-borderimage.png', border: 3, img: '--map-img', borderVar: '--map-border', borderPx: '--map-border-px', set: { '--map-pad': '3px' } },
  },
  'hud.background.bottom': {
    name: 'Fundo da barra de atalhos e do console', where: '#app.frame .shortcuts, .console', vars: ['--bottom-img'],
    public: 'OTClient background_dark.png',
    rubinot: { kind: 'image', file: 'images/background-dark.png', img: '--bottom-img' },
  },
  'ui.button': {
    name: 'Botão (normal e pressionado)', where: '#app.frame button', vars: ['--btn-img', '--btn-img-pressed', '--btn-border', '--btn-border-px'],
    public: 'OTClient buttons.png',
    rubinot: { kind: 'frame', file: 'images/skin/classic/button-9grid-idle.png', border: 2, img: '--btn-img', borderVar: '--btn-border', borderPx: '--btn-border-px',
      images: { '--btn-img-pressed': 'images/skin/classic/button-9grid-pressed.png' } },
  },
  'ui.scrollbar': {
    name: 'Barra de rolagem', where: '#app.frame .win-body::-webkit-scrollbar', vars: ['--scroll-img', '--scroll-track-img', '--scroll-thumb-img', '--scroll-w', '--scroll-up', '--scroll-up-pressed', '--scroll-down', '--scroll-down-pressed', '--scroll-track-border', '--scroll-track-border-px', '--scroll-thumb-border', '--scroll-thumb-border-px', '--scroll-thumb-min'],
    public: 'OTClient scrollbar.png',
    rubinot: { kind: 'sheet', w: 24, h: 24, img: '--scroll-img', cells: [
      { file: 'images/skin/classic/scrollbar-buttonup-up.png', x: 0, y: 0 }, { file: 'images/skin/classic/scrollbar-buttonup-down.png', x: 12, y: 0 },
      { file: 'images/skin/classic/scrollbar-buttondown-up.png', x: 0, y: 12 }, { file: 'images/skin/classic/scrollbar-buttondown-down.png', x: 12, y: 12 },
    ], images: { '--scroll-track-img': 'images/skin/classic/scrollbar-texture-vertical.png', '--scroll-thumb-img': 'images/skin/classic/scrollbar-handle-vertical.png' },
      set: { '--scroll-w': '12px', '--scroll-up': '0px 0px', '--scroll-up-pressed': '-12px 0px', '--scroll-down': '0px -12px', '--scroll-down-pressed': '-12px -12px', '--scroll-track-border': '1', '--scroll-track-border-px': '1px', '--scroll-thumb-border': '6', '--scroll-thumb-border-px': '6px', '--scroll-thumb-min': '12px' } },
  },
  'hud.frame.panel': {
    name: 'Painel com título (MiniPanel)', where: '#app.frame .otc-panel', vars: ['--panel-img', '--panel-border', '--panel-border-px', '--panel-pad', '--panel-title-y'],
    public: 'OTClient outfits/minipanel.png',
    rubinot: { kind: 'frame', file: 'images/skin/classic/widget-borderimage.png', border: '16 4 4', img: '--panel-img', borderVar: '--panel-border', borderPx: '--panel-border-px', set: { '--panel-pad': '19px 7px 7px 7px', '--panel-title-y': '4px' } },
  },
  // --- H2: panels that were missing (bars, slots, conditions, cooldown) --------
  'hud.frame.dialog': {
    name: 'Diálogo (morte, resumo offline, novo personagem)', where: '#app.frame .death-panel, .create', vars: ['--dialog-img', '--dialog-border', '--dialog-border-px', '--dialog-pad'],
    public: 'OTClient miniwindow_body.png',
    rubinot: { kind: 'frame', file: 'images/skin/classic/dialog-frame-borderimage.png', border: '18 4 4', img: '--dialog-img', borderVar: '--dialog-border', borderPx: '--dialog-border-px', set: { '--dialog-pad': '22px 10px 10px 10px' } },
  },
  'hud.bar.health': {
    name: 'Barra de vida', where: '.bar.hp', vars: ['--hp-frame-img', '--hp-fill-img', '--hp-icon-img', '--bar-h', '--bar-border', '--bar-border-px', '--bar-icon-w', '--bar-icon-h'],
    public: 'cor do jogo (sem imagem), ícone próprio ui.icon_hp',
    rubinot: { kind: 'images', vars: { '--hp-frame-img': 'images/hitpoints-manapoints-bar-border.png', '--hp-fill-img': 'images/hitpoints-bar-filled.png', '--hp-icon-img': 'images/hitpoints-symbol.png' },
      set: { '--bar-h': '11px', '--bar-border': '4', '--bar-border-px': '4px', '--bar-icon-w': '12px', '--bar-icon-h': '11px' } },
  },
  'hud.bar.mana': {
    name: 'Barra de mana', where: '.bar.mana', vars: ['--mana-fill-img', '--mana-icon-img'],
    public: 'cor do jogo (sem imagem), ícone próprio ui.icon_mana',
    rubinot: { kind: 'images', vars: { '--mana-fill-img': 'images/mana-bar-filled.png', '--mana-icon-img': 'images/mana-symbol.png' } },
  },
  'hud.bar.experience': {
    name: 'Barra de experiência', where: '.bar.xp', vars: ['--xp-fill-img'],
    public: 'cor do jogo (sem imagem)',
    rubinot: { kind: 'image', file: 'images/progressbar-yellow-small.png', img: '--xp-fill-img' },
  },
  'hud.bar.skill': {
    name: 'Barra de progresso de skill', where: '.skill .fill', vars: ['--skill-fill-img'],
    public: 'cor do jogo (sem imagem)',
    rubinot: { kind: 'image', file: 'images/progressbar-green-small.png', img: '--skill-fill-img' },
  },
  'hud.slot.container': {
    name: 'Célula de container e de equipamento', where: '#app.frame .cslot, .ebox', vars: ['--cslot-img', '--cslot-border', '--cslot-border-px'],
    public: 'moldura em CSS do jogo (M21.3)',
    rubinot: { kind: 'frame', file: 'images/containerslot.png', border: 1, img: '--cslot-img', borderVar: '--cslot-border', borderPx: '--cslot-border-px' },
  },
  'hud.actionbar.slot': {
    name: 'Célula da barra de atalhos', where: '#app.frame .hk', vars: ['--hk-img', '--hk-border', '--hk-border-px'],
    public: 'moldura em CSS do jogo (M15)',
    rubinot: { kind: 'frame', file: 'images/slot-actionbar.png', border: 1, img: '--hk-img', borderVar: '--hk-border', borderPx: '--hk-border-px' },
  },
  'hud.actionbar.cooldown': {
    name: 'Varredura do cooldown', where: '#app.frame .hk .cd', vars: ['--hk-cd-img', '--hk-cd-frames'],
    public: 'conic-gradient do jogo',
    rubinot: { kind: 'image', file: 'images/spells/action-bar-cooldown.png', img: '--hk-cd-img', set: { '--hk-cd-frames': '101' } },
  },
  'hud.cooldown.groups': {
    name: 'Ícones dos grupos na barra de cooldown (K2)', where: '#app.frame .cd-icon', vars: ['--cdg-img', '--cdg-cells'],
    public: 'símbolos de texto do jogo',
    rubinot: { kind: 'image', file: 'images/spells/spellgroup-icons-20x20.png', img: '--cdg-img', set: { '--cdg-cells': '10' } },
  },
  'ui.checkbox': {
    name: 'Caixa de marcar', where: '#app.frame input[type=checkbox]', vars: ['--check-off-img', '--check-on-img', '--check-on-disabled-img', '--check-size'],
    public: 'OTClient checkbox.png',
    rubinot: { kind: 'images', vars: { '--check-off-img': 'images/skin/classic/checkbox-unchecked.png', '--check-on-img': 'images/skin/classic/checkbox-checked.png', '--check-on-disabled-img': 'images/skin/classic/checkbox-checked-disabled.png' }, set: { '--check-size': '12px' } },
  },
  'ui.radio': {
    name: 'Botão de opção', where: '#app.frame input[type=radio]', vars: ['--radio-off-img', '--radio-on-img'],
    public: 'OTClient checkbox_round.png',
    rubinot: { kind: 'images', vars: { '--radio-off-img': 'images/skin/classic/radiobutton-unchecked.png', '--radio-on-img': 'images/skin/classic/radiobutton-checked.png' } },
  },
  'ui.tab': {
    name: 'Aba (console, sub-abas)', where: '#app.frame .console-tabs button', vars: ['--tab-img', '--tab-on-img', '--tab-border', '--tab-border-px', '--tab-h'],
    public: 'OTClient tabbutton_square.png',
    rubinot: { kind: 'frame', file: 'images/console-tab-passive.png', border: 2, img: '--tab-img', borderVar: '--tab-border', borderPx: '--tab-border-px',
      images: { '--tab-on-img': 'images/console-tab-active.png' }, set: { '--tab-h': '18px' } },
  },
  'hud.slot.equipment': {
    name: 'Silhueta dos slots de equipamento vazios', where: '.eslot img.silhouette', vars: ['--slot-head-img', '--slot-amulet-img', '--slot-armor-img', '--slot-weapon-img', '--slot-shield-img', '--slot-legs-img', '--slot-boots-img', '--slot-ring-img', '--slot-ammo-img', '--slot-backpack-img'],
    public: 'desenho próprio (src/ui/slot-silhouettes.js)',
    // the client's left column is the right hand (weapon), the right one the left hand (shield)
    rubinot: { kind: 'images', vars: { '--slot-head-img': 'images/inventory-head.png', '--slot-amulet-img': 'images/inventory-neck.png', '--slot-armor-img': 'images/inventory-torso.png', '--slot-weapon-img': 'images/inventory-right-hand.png', '--slot-shield-img': 'images/inventory-left-hand.png', '--slot-legs-img': 'images/inventory-legs.png', '--slot-boots-img': 'images/inventory-feet.png', '--slot-ring-img': 'images/inventory-finger.png', '--slot-ammo-img': 'images/inventory-hip.png', '--slot-backpack-img': 'images/inventory-back.png' } },
  },
  'hud.icon.condition': {
    name: 'Ícones de condição (sob a barra de vida)', where: '.conditions .cond', vars: ['--cond-sheet-img', '--cond-size', '--cond-count'],
    public: 'quadrado na cor do elemento (G1)',
    rubinot: { kind: 'image', file: 'images/creatures/player-state-flags.png', img: '--cond-sheet-img', set: { '--cond-size': '9px', '--cond-count': '41' } },
  },
  'hud.icon.fightmode': {
    name: 'Postura de combate', where: '#app.frame .ebtn[name^=stance]', vars: ['--fight-offensive-img', '--fight-offensive-on-img', '--fight-balanced-img', '--fight-balanced-on-img', '--fight-defensive-img', '--fight-defensive-on-img'],
    public: 'símbolos de texto do jogo',
    rubinot: { kind: 'images', vars: { '--fight-offensive-img': 'images/button-combat-offensive-up.png', '--fight-offensive-on-img': 'images/button-combat-offensive-down.png', '--fight-balanced-img': 'images/button-combat-balanced-up.png', '--fight-balanced-on-img': 'images/button-combat-balanced-down.png', '--fight-defensive-img': 'images/button-combat-defensive-up.png', '--fight-defensive-on-img': 'images/button-combat-defensive-down.png' } },
  },
  'hud.menu.icons': {
    name: 'Ícones do menu Janelas', where: '#app.frame .menu-list .micon', vars: ['--menu-icon-<janela>', '--menu-icon-size'],
    public: 'sem ícone',
    rubinot: { kind: 'images', vars: {
      '--menu-icon-skills': 'images/button-skills-up.png', '--menu-icon-battle': 'images/button-battlelist-up.png', '--menu-icon-game': 'images/button-options-up.png',
      '--menu-icon-cyclopedia': 'images/button-cyclopedia-up.png', '--menu-icon-prey': 'images/button-preywidget-up.png', '--menu-icon-forge': 'images/button-exaltation-forge-up.png',
      '--menu-icon-spells': 'images/button-spelllistwidget-up.png', '--menu-icon-tasks': 'images/button-questlog-up.png', '--menu-icon-bestiary': 'images/skin/classic/icon-bestiarytracker.png',
      '--menu-icon-shop': 'images/skin/classic/icon-trade.png', '--menu-icon-sellall': 'images/skin/classic/icon-trade.png', '--menu-icon-bag': 'images/inventory-back.png',
      '--menu-icon-equip': 'images/inventory-torso.png', '--menu-icon-character': 'images/icon-character-generalstats.png', '--menu-icon-hunts': 'images/icon-cyclopedia-map.png',
      '--menu-icon-loot': 'images/skin/classic/icon-loottracker-widget.png', '--menu-icon-analyser': 'images/skin/classic/icon-huntingsessionanalyser-widget.png',
      '--menu-icon-soulpit': 'images/indicator_soulcore.png', '--menu-icon-blessings': 'images/skin/classic/icon-crownsetoutfit.png', '--menu-icon-settings': 'images/skin/classic/icon-analyticsselector-widget.png',
      '--menu-icon-hotkeys': 'images/skin/classic/icon-spell-list-widget.png', '--menu-icon-log': 'images/button-news-up.png',
    }, set: { '--menu-icon-size': '20px' } },
  },
  'hud.cursor': {
    name: 'Cursor do mouse', where: '#app.frame', vars: ['--cursor-default', '--cursor-pointer'],
    public: 'cursor do sistema',
    rubinot: { kind: 'cursor', file: 'images/../cursors/cursor-default.png', hotspot: [1, 1], img: '--cursor-default',
      cursors: { '--cursor-pointer': { file: 'cursors/cursor-pointinghand.png', hotspot: [7, 1] } } },
  },
  'hud.login': {
    name: 'Tela de novo personagem', where: '.create', vars: ['--login-bg-img', '--login-logo-img'],
    public: 'painel do jogo',
    rubinot: { kind: 'images', vars: { '--login-bg-img': 'images/title.jpg', '--login-logo-img': 'images/skin/classic/client-dragon-logo-regular.png' } },
  },
  'ui.tooltip': {
    name: 'Balão de item', where: '.tip', vars: ['--tip-img', '--tip-border', '--tip-border-px'],
    public: 'moldura em CSS do jogo (M23.4)',
    rubinot: { kind: 'frame', file: 'images/1pixel-down-frame.png', border: 1, img: '--tip-img', borderVar: '--tip-border', borderPx: '--tip-border-px' },
  },
};
// the default cursor file is under cursors/, not images/
HUD_SKIN['hud.cursor'].rubinot.file = 'cursors/cursor-default.png';

export const HUD_KEYS = Object.keys(HUD_SKIN);

// Position (0-based) of each condition of the game in the client's
// player-state-flags strip (9x9 icons): K1 reads it from the client's own table
// (clip - 1, docs/ref/otui_conditions.json -> src/data/condition-hud.js).
export const CONDITION_FLAG_INDEX = Object.fromEntries(Object.entries(CONDITION_HUD).map(([t, c]) => [t, c.clip - 1]));

// Every client file the local skin uses, with the keys that use it.
export function filesUsed() {
  const out = new Map();
  const add = (file, key) => { if (!out.has(file)) out.set(file, new Set()); out.get(file).add(key); };
  for (const [key, e] of Object.entries(HUD_SKIN)) {
    const r = e.rubinot;
    if (r.file) add(r.file, key);
    for (const c of r.cells ?? []) add(c.file, key);
    for (const f of Object.values(r.vars ?? {})) add(f, key);
    for (const f of Object.values(r.images ?? {})) add(f, key);
    for (const c of Object.values(r.cursors ?? {})) add(c.file, key);
  }
  return out;
}

// Every CSS variable the local skin may write (the public skin must define
// each of them, so game.css has a value either way).
export function varsOfLocalSkin() {
  const out = new Set();
  for (const e of Object.values(HUD_SKIN)) {
    const r = e.rubinot;
    if (r.img) out.add(r.img);
    if (r.borderVar) out.add(r.borderVar);
    if (r.borderPx) out.add(r.borderPx);
    for (const v of Object.keys({ ...(r.vars ?? {}), ...(r.images ?? {}), ...(r.set ?? {}), ...(r.cursors ?? {}) })) out.add(v);
  }
  return [...out];
}
