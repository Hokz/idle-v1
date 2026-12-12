// H1: writes src/ui/otc-skin.css (CSS custom properties of the client skin)
// from docs/ref/otui_layout.json (tools/import-otui.mjs). Every measure of the
// skin comes from that file; src/ui/game.css only uses the variables.
// Images: assets/ui-otc/ (OTClient, MIT, see LICENSE-otclient.txt).
// A clip of a sheet that has a 9-slice border (button, scrollbar) is wrapped in
// a small SVG holding the PNG, because border-image cannot clip a sheet.
// H4: the public values of every variable the local skin may override
// (src/data/hud-skin.js): OTClient art where it has a generic one (checkbox,
// tab, progress bar), else "none" and the game's own CSS drawing stays.
// Usage: node tools/build-otc-skin.mjs [--check]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HUD_SKIN, varsOfLocalSkin } from '../src/data/hud-skin.js';
import { COOLDOWN_GROUPS, clientGroupName } from '../src/ui/cooldown-bar.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const LAYOUT = join(root, 'docs/ref/otui_layout.json');
export const OUT = join(root, 'src/ui/otc-skin.css');
const ASSETS = 'assets/ui-otc';

const pngSize = (buf) => [buf.readUInt32BE(16), buf.readUInt32BE(20)];
const file = (src) => {
  const rel = `${src.replace(/^\/images\/ui\//, '').replace(/^\//, '')}.png`;
  const p = join(root, ASSETS, rel);
  if (!existsSync(p)) throw new Error(`${src}: not in ${ASSETS}/ (copy it from OTClient and list it in the license)`);
  return { rel, buf: readFileSync(p) };
};
const url = (src) => `url(../../${ASSETS}/${file(src).rel})`;
// a clip [x, y, w, h] of a sheet as its own image (for border-image)
const clipUrl = (src, [x, y, w, h]) => {
  const png = file(src).buf.toString('base64');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">`
    + `<image width="${pngSize(file(src).buf)[0]}" height="${pngSize(file(src).buf)[1]}" style="image-rendering:pixelated" xlink:href="data:image/png;base64,${png}"/></svg>`;
  return `url("data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}")`;
};
const px = (n) => `${n}px`;
// the game's own sizes (no client measure exists for them)
const BAR_ICON = 18; // icon beside the health/mana bar (ui.icon_hp / ui.icon_mana at 18 px)
const COND_ICON = 14; // src/ui/condition-icons.js CONDITION_ICON_PX
const MENU_ICON = 20; // picture in a menu entry
const int = (n, what) => { if (!Number.isInteger(n)) throw new Error(`${what}: ${n} is not a whole pixel`); return n; };

const find = (node, id) => {
  for (const c of node.children ?? []) {
    if (c.id === id) return c;
    const f = find(c, id);
    if (f) return f;
  }
  return null;
};
const child = (node, id) => find(node, id) ?? (() => { throw new Error(`${node.type}: child ${id} not found`); })();

export function buildSkin(doc) {
  const w = doc.widgets;
  const mini = w.MiniWindow;
  const head = child(mini, 'miniwindowHeader');
  const bevel = child(mini, 'miniwindowHeaderBevel');
  const line = child(mini, 'miniwindowHeaderBorder');
  const close = child(mini, 'closeButton');
  const minim = child(mini, 'minimizeButton');
  const pop = child(mini, 'newWindowButton');
  const grip = child(mini, 'bottomResizeBorder');
  const contents = w.MiniWindowContents;
  // header buttons: a 14x14 sprite drawn at 12x12, so the whole sheet is scaled
  const [drawW] = close.props.size;
  const [spriteW] = close.props['image-size'];
  const [sheetW, sheetH] = pngSize(file(close.props['image-source']).buf);
  const k = drawW / spriteW;
  const s = (n, what) => px(-int(n * k, what));
  const font = /verdana-(\d+)px/.exec(mini.props.font);
  const side = w.GameSidePanel;
  const map = w.GameMapPanel;
  const bottom = w.GameBottomPanel;
  const action = w.gameLeftActionPanel;
  const btn = w.Button;
  const [btnW, btnH] = btn.props.size;
  const vbar = w.VerticalScrollBar;
  const vslider = w.VerticalScrollBarSlider;
  const vdec = child(vbar, 'decrementButton');
  const vinc = child(vbar, 'incrementButton');
  const sliderBorder = w.ScrollBarSlider.props['image-border'];
  // the slider's border (6) can not be more than half of its 12x14 clip
  const thumbBorder = Math.min(sliderBorder, Math.floor(vslider.props['image-clip'][2] / 2), Math.floor(vslider.props['image-clip'][3] / 2));
  const clipPos = ([x, y]) => `${px(-x)} ${px(-y)}`;
  // H3: titled panel (MiniPanel), table rows, and the Blessings window (blessing.html + style.otui)
  const panel = w.MiniPanel;
  const bless = doc.html['modules/game_blessing/blessing.html'];
  const histRow = w.historyData;
  const card = w.blessingTEST;
  const cardText = child(card, 'text');
  // H4
  const progress = w.ProgressBar;
  const checkbox = w.CheckBox;
  const tab = w.TabBarButton;
  const [tabSheetW] = pngSize(file(tab.props['image-source']).buf);
  const tabClip = ([x, y, cw, ch]) => [x, y, Math.min(cw, tabSheetW - x), ch];
  // K1: the health/mana panel (modules/game_healthinfo/healthinfo.otui)
  const hm = w.mainhealthmanapanel;
  const hmHp = child(hm, 'health');
  const hmMana = child(hm, 'mana');
  const hmIcon = child(hmHp, 'icon');
  const hmText = child(hmHp, 'text');
  const hmTotal = child(hmHp, 'total');
  const hmCurrent = child(hmHp, 'current');
  // K2: the cooldown bar (modules/game_cooldown/cooldown.otui); the group sheet is drawn
  // at the icon size (20x20 clips at 22x22), so every clip is scaled by gk
  const cdWin = w.cooldownWindow;
  const gIcon = w.SpellGroupIcon;
  const [gSize] = gIcon.props.size;
  const clips = doc.spellGroups;
  const clipOf = (g) => {
    const name = clientGroupName(clips, g);
    if (!name) throw new Error(`cooldown.otui: no groupIcon for the game group ${g}`);
    return clips[name];
  };
  const gk = gSize / clips[clientGroupName(clips, 'attack')][2];
  const gFirst = child(cdWin, `groupIcon${clientGroupName(clips, COOLDOWN_GROUPS[0])}`);
  const gNext = child(cdWin, `groupIcon${clientGroupName(clips, COOLDOWN_GROUPS[1])}`);
  const sep = child(cdWin, 'separator');
  const cdSpells = child(cdWin, 'cooldownPanel');
  // K2: the side action bars (gameinterface.otui) and their slot (sideactionbar.otui)
  const actL = w.gameLeftActionPanel;
  const actR = w.gameRightActionPanel;
  const sideSlot = w.SideActionButton;

  const vars = [
    ['--win-w', px(mini.props.width)],
    ['--win-h', px(mini.props.height)],
    ['--win-min-h', px(mini.props.minimizedHeight)],
    ['--win-font', `${font[1]}px Verdana, sans-serif`],
    ['--win-body-img', url(mini.props['image-source'])],
    ['--win-border', mini.props['image-border']],
    ['--win-border-px', px(mini.props['image-border'])],
    ['--win-header-h', px(head.props.height)],
    ['--win-head-img', url(head.props['image-source'])],
    ['--win-head-border', head.props['image-border']],
    ['--win-bevel-hi', child(bevel, 'bevelHighlight').props['background-color']],
    ['--win-bevel-lo', child(bevel, 'bevelShadow').props['background-color']],
    ['--win-bevel-hi-h', px(child(bevel, 'bevelHighlight').props.height)],
    ['--win-bevel-h', px(bevel.props.height)],
    ['--win-head-line', line.props['background-color']],
    ['--win-head-line-h', px(line.props.height)],
    ['--win-bevel-inset', px(bevel.props['margin-left'])],
    ['--win-btn-img', url(close.props['image-source'])],
    ['--win-btn-size', px(drawW)],
    ['--win-btn-sheet', `${px(int(sheetW * k, 'sheet width'))} ${px(int(sheetH * k, 'sheet height'))}`],
    ['--win-btn-x-close', s(close.props['image-clip'][0], 'close')],
    ['--win-btn-x-min', s(minim.props['image-clip'][0], 'minimize')],
    ['--win-btn-x-min-on', s(minim.states.on['image-clip'][0], 'minimize on')],
    ['--win-btn-x-pop', s(pop.props['image-clip'][0], 'new window')],
    ['--win-btn-y-hover', s(close.states.hover['image-clip'][1], 'hover')],
    ['--win-btn-y-pressed', s(close.states.pressed['image-clip'][1], 'pressed')],
    ['--win-btn-top', px(close.props['margin-top'])],
    ['--win-btn-right', px(close.props['margin-right'])],
    ['--win-btn-gap', px(minim.props['margin-right'])],
    ['--win-content-top', px(contents.props['margin-top'])],
    ['--win-content-left', px(contents.props['margin-left'])],
    ['--win-content-right', px(contents.props['margin-right'])],
    ['--win-content-bottom', px(contents.props['margin-bottom'])],
    ['--win-grip-h', px(grip.props.height)],
    ['--win-grip-inset', px(grip.props['margin-left'])],
    ['--win-grip-hover', grip.props.background],
    ['--win-grip-min', px(grip.props.minimum)],
    ['--bar-w', px(side.props.width)],
    ['--bar-img', url(side.props['image-source'])],
    ['--bar-border', side.props['image-border']],
    ['--bar-border-px', px(side.props['image-border'])],
    ['--map-img', url(map.props['image-source'])],
    ['--map-border', map.props['image-border']],
    ['--map-border-px', px(map.props['image-border'])],
    ['--map-pad', px(map.props.padding)],
    ['--bottom-img', url(bottom.props['image-source'])],
    ['--bottom-min-h', px(child(bottom, 'bottomResizeBorder').props.minimum)],
    ['--bottom-min-w', px(child(bottom, 'rightResizeBorder').props.minimum)],
    ['--action-w', px(action.props.width)],
    ['--action-spacing', px(action.props.layout.spacing)],
    ['--action-margin-bottom', px(action.props['margin-bottom'])],
    ['--action-img', url(action.props['image-source'])],
    ['--action-border', action.props['image-border']],
    ['--topbar-h', px(w.topMenu.props.height)],
    ['--btn-w', px(btnW)],
    ['--btn-h', px(btnH)],
    ['--btn-border', btn.props['image-border']],
    ['--btn-border-px', px(btn.props['image-border'])],
    ['--btn-img', clipUrl(btn.props['image-source'], btn.props['image-clip'])],
    ['--btn-img-pressed', clipUrl(btn.props['image-source'], btn.states.pressed['image-clip'])],
    ['--btn-text-y', px(btn.props['text-offset'][1])],
    ['--btn-pressed-x', px(btn.states.pressed['text-offset'][0])],
    ['--btn-pressed-y', px(btn.states.pressed['text-offset'][1])],
    ['--scroll-w', px(vbar.props.width)],
    ['--scroll-img', url(vbar.props['image-source'])],
    ['--scroll-track-img', clipUrl(vbar.props['image-source'], vbar.props['image-clip'])],
    ['--scroll-track-border', vbar.props['image-border']],
    ['--scroll-track-border-px', px(vbar.props['image-border'])],
    ['--scroll-thumb-img', clipUrl(vslider.props['image-source'] ?? w.ScrollBarSlider.props['image-source'], vslider.props['image-clip'])],
    ['--scroll-thumb-border', thumbBorder],
    ['--scroll-thumb-border-px', px(thumbBorder)],
    ['--scroll-thumb-min', px(vslider.props.minimum)],
    ['--scroll-up', clipPos(vdec.props['image-clip'])],
    ['--scroll-up-pressed', clipPos(vdec.states.pressed['image-clip'])],
    ['--scroll-down', clipPos(vinc.props['image-clip'])],
    ['--scroll-down-pressed', clipPos(vinc.states.pressed['image-clip'])],
    ['--panel-img', url(panel.props['image-source'])],
    ['--panel-border', `${panel.props['image-border-top']} ${panel.props['image-border']} ${panel.props['image-border']}`],
    ['--panel-border-px', `${px(panel.props['image-border-top'])} ${px(panel.props['image-border'])} ${px(panel.props['image-border'])}`],
    ['--panel-pad', `${px(panel.props['padding-top'])} ${px(panel.props['padding-right'])} ${px(panel.props['padding-bottom'])} ${px(panel.props['padding-left'])}`],
    ['--panel-title-y', px(panel.props['text-offset'][1])],
    ['--panel-title-x', px(panel.props['padding-left'])],
    ['--panel-title-color', panel.props.color],
    ['--table-row-h', px(histRow.props.height)],
    ['--table-odd', w.TableRow.props['odd-background-color']],
    ['--bless-w', px(bless['.blessings-window'].width)],
    ['--bless-body-h', px(bless['.blessings-window'].height - head.props.height)],
    ['--bless-gap', px(bless['.record-panel']['margin-top'])],
    ['--bless-record-h', px(bless['.record-panel'].height)],
    ['--bless-death-h', px(bless['.death-panel'].height)],
    ['--bless-line-gap', px(bless['.justified']['margin-bottom'])],
    ['--bless-history-h', px(bless['.history-panel'].height)],
    ['--bless-history-bg', bless['.history-scroll']['background-color']],
    ['--bless-history-border', bless['.history-scroll'].border.replace(/^(\d+)px /, '$1px solid ')],
    ['--bless-card-w', px(card.props.width)],
    ['--bless-card-h', px(card.props.height)],
    ['--bless-card-text-w', px(cardText.props.width)],
    ['--bless-card-text-y', px(cardText.props['margin-top'])],
    ['--bless-card-text-img', url(cardText.props['image-source'])],
    ['--bless-rank-w', px(child(histRow, 'rank').props.width)],
    ['--bless-rank-x', px(child(histRow, 'rank').props['margin-left'])],
    ['--bless-name-w', px(child(histRow, 'name').props.width)],
    ['--bless-name-x', px(child(histRow, 'name').props['margin-left'])],
    ['--bless-rank-color', child(histRow, 'rank').props.color],
    ['--bless-name-color', child(histRow, 'name').props.color],
    // H4: dialogs (death, offline summary, new character) wear the window body frame
    ['--dialog-img', url(mini.props['image-source'])],
    ['--dialog-border', mini.props['image-border']],
    ['--dialog-border-px', px(mini.props['image-border'])],
    ['--dialog-pad', px(mini.props['image-border'] * 2)],
    // H4: health, mana, experience and skill bars: the game's colours, the client's ProgressBar height and border
    ['--bar-h', px(progress.props.height)],
    ['--bar-border', progress.props['image-border']],
    ['--bar-border-px', px(progress.props['image-border'])],
    ['--bar-icon-w', px(BAR_ICON)],
    ['--bar-icon-h', px(BAR_ICON)],
    ...['--hp-frame-img', '--hp-fill-img', '--hp-icon-img', '--mana-fill-img', '--mana-icon-img', '--xp-fill-img', '--skill-fill-img'].map((v) => [v, 'none']),
    // H4: container, equipment and hotkey cells keep the game's CSS frame (no image); the cooldown its conic sweep
    ['--cslot-img', 'none'], ['--cslot-border', 1], ['--cslot-border-px', px(1)],
    ['--hk-img', 'none'], ['--hk-border', 1], ['--hk-border-px', px(1)],
    ['--hk-cd-img', 'none'], ['--hk-cd-frames', 1],
    // H4: checkbox and radio (OTClient checkbox.png / checkbox_round.png, 12x12 clips)
    ['--check-size', px(checkbox.props.size[0])],
    ['--check-off-img', clipUrl(checkbox.props['image-source'], checkbox.states['!checked']['image-clip'])],
    ['--check-on-img', clipUrl(checkbox.props['image-source'], checkbox.states.checked['image-clip'])],
    ['--check-on-disabled-img', clipUrl(checkbox.props['image-source'], [0, checkbox.states.checked['image-clip'][1] * 2, ...checkbox.states.checked['image-clip'].slice(2)])],
    ['--radio-off-img', clipUrl('/images/ui/checkbox_round', checkbox.states['!checked']['image-clip'])],
    ['--radio-on-img', clipUrl('/images/ui/checkbox_round', checkbox.states.checked['image-clip'])],
    // H4: tabs (TabBarButton, tabbutton_square); the clip is as wide as the sheet
    ['--tab-h', px(tab.props.size[1])],
    ['--tab-border', tab.props['image-border']],
    ['--tab-border-px', px(tab.props['image-border'])],
    ['--tab-img', clipUrl(tab.props['image-source'], tabClip(tab.props['image-clip']))],
    ['--tab-on-img', clipUrl(tab.props['image-source'], tabClip(tab.states.checked['image-clip']))],
    // H4: pictures only the local skin has: empty equipment slots (the game draws
    // its silhouettes), conditions (coloured squares), fight modes (text), menu
    // icons (none), login (the game's panel), tooltip (CSS border), cursors (system)
    ...Object.keys(HUD_SKIN['hud.slot.equipment'].rubinot.vars).map((v) => [v, 'none']),
    ['--cond-sheet-img', 'none'], ['--cond-size', px(COND_ICON)], ['--cond-count', 1],
    ...Object.keys(HUD_SKIN['hud.icon.fightmode'].rubinot.vars).map((v) => [v, 'none']),
    ...Object.keys(HUD_SKIN['hud.menu.icons'].rubinot.vars).map((v) => [v, 'none']),
    ['--menu-icon-size', px(MENU_ICON)],
    ['--login-bg-img', 'none'], ['--login-logo-img', 'none'],
    ['--tip-img', 'none'], ['--tip-border', 1], ['--tip-border-px', px(1)],
    ['--cursor-default', 'auto'], ['--cursor-pointer', 'pointer'],
    // K1: the health/mana panel. Its pictures (hitpoints_*, mana_*) are copies of the
    // CipSoft client: only the local skin has them (--hp-frame-img...); here the measures
    ['--hm-h', px(hm.props.height)],
    ['--hm-left', px(hmHp.props['margin-left'])],
    ['--hm-right', px(hmHp.props['margin-right'])],
    ['--hm-top', px(hmHp.props['margin-top'])],
    ['--hm-mana-top', px(hmMana.props['margin-top'])],
    ['--hm-icon-w', px(hmIcon.props.size[0])],
    ['--hm-icon-h', px(hmIcon.props.size[1])],
    ['--hm-text-w', px(hmText.props.width)],
    ['--hm-text-color', hmText.props.color],
    ['--hm-bar-h', px(hmTotal.props.height)],
    ['--hm-bar-ml', px(hmTotal.props['margin-left'])],
    ['--hm-bar-mr', px(hmTotal.props['margin-right'])],
    ['--hm-frame-slice', `0 ${hmTotal.props['image-border-right']} 0 ${hmTotal.props['image-border-left']}`],
    ['--hm-frame-px', `0 ${px(hmTotal.props['image-border-right'])} 0 ${px(hmTotal.props['image-border-left'])}`],
    ['--hm-fill-slice', `0 ${hmCurrent.props['image-border-right']} 0 ${hmCurrent.props['image-border-left']}`],
    ['--hm-fill-px', `0 ${px(hmCurrent.props['image-border-right'])} 0 ${px(hmCurrent.props['image-border-left'])}`],
    // K2: cooldown bar. The group icons are a CipSoft sheet: only the local skin has it
    // (--cdg-img); here the game's own symbols stay. One x per group the game uses.
    ['--cd-w', px(cdWin.props.size[0])],
    ['--cd-h', px(cdWin.props.size[1])],
    ['--cd-pad', px(child(cdWin, 'contentsPanel2').props['margin-left'])],
    ['--cdg-size', px(gSize)],
    ['--cdg-top', px(gIcon.props['margin-top'])],
    ['--cdg-first', px(gFirst.props['margin-left'])],
    ['--cdg-gap', px(gNext.props['margin-left'])],
    ['--cdg-off', gIcon.props.opacity],
    ['--cdg-on', gIcon.states.on.opacity],
    ['--cdg-sweep', w.SpellProgressRect.props.background],
    ['--cdg-img', 'none'],
    ['--cdg-cells', 1],
    ...COOLDOWN_GROUPS.map((g) => [`--cdg-x-${g}`, px(-int(clipOf(g)[0] * gk, `${g} clip`))]),
    ['--cd-sep-gap', px(sep.props['margin-left'])],
    ['--cd-sep-top', px(sep.props['margin-top'])],
    ['--cd-sep-h', px(sep.props.height)],
    ['--cd-spells-top', px(cdSpells.props['margin-top'])],
    ['--cd-spell', px(w.SpellIcon.props.size[0])],
    ['--cd-spell-gap', px(w.SpellIcon.states['!first']['margin-left'])],
    // K2: side action bars (the background is --action-img, H1)
    ['--action-pad', px(actL.props['padding-right'])],
    ['--action-pad-top', px(actL.props['padding-top'])],
    ['--action-edge-l', px(actL.props['margin-left'])],
    ['--action-edge-r', px(actR.props['margin-right'])],
    ['--action-top-r', px(actR.props['margin-top'])],
    ['--action-line-w', px(actL.props['border-width-right'])],
    ['--action-line-l', actL.props['border-color-right']],
    ['--action-line-r', actR.props['border-color-left']],
    ['--action-slot', px(sideSlot.props.size[0])],
    ['--action-slot-gap', px(sideSlot.props['margin-top'])],
  ];
  const missing = varsOfLocalSkin().filter((v) => !vars.some(([n]) => n === v));
  if (missing.length) throw new Error(`the public skin lacks a value for ${missing.join(', ')} (src/data/hud-skin.js)`);
  return `/* Generated by tools/build-otc-skin.mjs from docs/ref/otui_layout.json (OTClient ${String(doc.commit).slice(0, 7)}). Do not edit. */\n`
    + `:root {\n${vars.map(([n, v]) => `  ${n}: ${v};`).join('\n')}\n}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const css = buildSkin(JSON.parse(readFileSync(LAYOUT, 'utf8')));
  if (process.argv.includes('--check')) {
    const same = existsSync(OUT) && readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') === css; // a Windows checkout may have CRLF
    console.log(same ? 'otc-skin.css is up to date' : 'otc-skin.css differs from the generator');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(OUT, css);
  console.log(`wrote ${OUT}`);
}
