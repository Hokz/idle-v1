// A tiny fake document, enough to draw the views of src/ui/ in Node tests
// (createElement, attributes, children, listeners, canvas). Not a browser.
class Node {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.attributes = {};
    this.children = [];
    this.listeners = {};
    this.dataset = {};
    this.style = {};
    this.className = '';
    this.value = '';
    this.checked = false;
    this.disabled = false;
    this._text = '';
    this.classList = {
      add: (...c) => { const s = new Set(this.className.split(' ').filter(Boolean)); c.forEach((x) => s.add(x)); this.className = [...s].join(' '); },
      remove: (...c) => { this.className = this.className.split(' ').filter((x) => x && !c.includes(x)).join(' '); },
      toggle: (c, on) => { const has = this.className.split(' ').includes(c); const want = on ?? !has; if (want) this.classList.add(c); else this.classList.remove(c); return want; },
      contains: (c) => this.className.split(' ').includes(c),
    };
  }
  setAttribute(k, v) { this.attributes[k] = String(v); if (k === 'disabled') this.disabled = true; if (k === 'name') this.name = String(v); }
  getAttribute(k) { return this.attributes[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] ?? []).filter((f) => f !== fn); }
  dispatch(type, extra = {}) { for (const fn of this.listeners[type] ?? []) fn({ target: this, currentTarget: this, preventDefault() {}, stopPropagation() {}, ...extra }); }
  append(...xs) { for (const x of xs) this.children.push(typeof x === 'object' ? x : String(x)); }
  prepend(...xs) { this.children.unshift(...xs); }
  replaceChildren(...xs) { this.children = []; this.append(...xs); }
  remove() {}
  get textContent() { return this._text + this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
  set textContent(t) { this._text = String(t); this.children = []; }
  getContext() { return new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } }); }
  getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0 }; }
}

export function installFakeDom() {
  globalThis.document = { createElement: (t) => new Node(t), querySelector: () => null, documentElement: new Node('html') };
  return globalThis.document;
}

// Every node under `root` (root included) that passes `keep`.
export function findAll(root, keep) {
  const out = [];
  const walk = (n) => { if (!n || typeof n !== 'object') return; if (keep(n)) out.push(n); n.children?.forEach(walk); };
  (Array.isArray(root) ? root : [root]).forEach(walk);
  return out;
}
export const inputsNamed = (root, name) => findAll(root, (n) => n.tagName === 'INPUT' && n.name === name);
