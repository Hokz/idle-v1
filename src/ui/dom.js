// Small DOM helpers shared by the screens (M21.1). They use the global
// `document` only when called, so the views can be drawn in tests with a fake
// document (tests/fake-dom.mjs).

export function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}

// A number box; `onchange` gets the typed text.
export function numberInput(value, { min, max, stepBy, onchange, name }) {
  const i = el('input', { type: 'number', min, max, step: stepBy, class: 'num', name, onchange: (e) => onchange(e.target.value) });
  i.value = value;
  return i;
}

export const fmt = (n) => Math.floor(n).toLocaleString('pt-BR');
