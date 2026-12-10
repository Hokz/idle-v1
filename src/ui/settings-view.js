// The "Ajustes" window (M21.1): how the character plays by itself. Healing
// potions, refill and automation, moved out of the Loja. Every change is a
// command checked by the game ('play.automation').
//
//   settingsView(ctx) -> nodes
//   ctx: { state, act(type, args) }
import { el, numberInput } from './dom.js';

export function settingsView({ state, act }) {
  const st = state.settings;
  const set = (key, value) => act('setSetting', { key, value });
  const toggle = (key, text) => {
    const c = el('input', { type: 'checkbox', name: key, onchange: (e) => set(key, e.target.checked) });
    c.checked = Boolean(st[key]);
    return el('label', { class: 'auto' }, c, ` ${text}`);
  };
  return [
    el('h4', { class: 'sec' }, 'Cura'),
    el('div', { class: 'settings' },
      el('label', {}, 'Poção de vida abaixo de (% do HP) ', numberInput(Math.round(st.potionHp * 100), { name: 'potionHp', min: 0, max: 95, stepBy: 5, onchange: (v) => set('potionHp', v / 100) })),
      el('label', {}, 'Poção de mana abaixo de (% da mana) ', numberInput(Math.round(st.potionMana * 100), { name: 'potionMana', min: 0, max: 95, stepBy: 5, onchange: (v) => set('potionMana', v / 100) }))),
    el('h4', { class: 'sec' }, 'Reabastecer'),
    el('div', { class: 'settings' },
      el('label', {}, 'Reabastecer até (0 desliga) ', numberInput(st.refill, { name: 'refill', min: 0, max: 200, stepBy: 5, onchange: (v) => set('refill', v) }))),
    el('h4', { class: 'sec' }, 'Automação'),
    el('div', { class: 'settings' }, toggle('autoSell', 'Vender loot de criatura e gemas automaticamente')),
  ];
}
