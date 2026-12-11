// I1: the "Sistemas" window (Dev): every system of src/integration/systems.js
// with its status, contract and data through the connector. The functional
// preview of the integration layer: a connected system shows the server's data,
// a mock one its demo data and no-op commands, a pending one why it waits.
import { el } from './dom.js';
import { SYSTEMS, SYSTEM_IDS, STATUSES } from '../integration/systems.js';

const short = (v) => { const s = JSON.stringify(v); return s == null ? '—' : s.length > 90 ? `${s.slice(0, 87)}…` : s; };
const STATE_NAMES = { loading: 'carregando…', ready: 'pronto', mock: 'dados simulados (mock)', unavailable: 'indisponível', error: 'erro' };

// view: { id, result } kept between redraws. Returns the nodes of the window body.
export function systemsView({ connector, view, redraw }) {
  view.id ??= SYSTEM_IDS[0];
  const sys = SYSTEMS[view.id];
  const r = connector.read(view.id);
  const list = el('select', { name: 'system', onchange: (e) => { view.id = e.target.value; view.result = null; redraw(); } },
    ...SYSTEM_IDS.map((id) => el('option', { value: id, selected: id === view.id ? '' : null }, `${SYSTEMS[id].name} · ${STATUSES[SYSTEMS[id].status]}`)));
  const head = el('div', { class: 'sys-head' }, list, el('span', { class: `sys-state ${r.status}` }, STATE_NAMES[r.status]), sys.window ? el('small', {}, `janela: ${sys.window}`) : el('small', {}, 'sem janela ainda'));
  const commands = Array.isArray(sys.commands) ? sys.commands.map((c) => [c, null]) : Object.entries(sys.commands);
  const contract = el('div', { class: 'sys-contract' },
    el('b', {}, 'Contrato'),
    el('div', {}, 'lê: ', sys.reads.length ? sys.reads.map((p) => el('code', {}, p)) : '—'),
    el('div', {}, 'comandos: ', commands.length ? commands.map(([c, schema]) => el('code', { title: schema ? JSON.stringify(schema) : 'args validados pelo engine' }, c)) : '—'),
    el('div', {}, 'eventos: ', sys.events.length ? sys.events.map((e) => el('code', {}, e)) : '—'));
  const body = [];
  if (r.status === 'loading') body.push(el('p', { class: 'muted' }, 'Esperando o primeiro snapshot do servidor.'));
  else if (r.status === 'unavailable') body.push(el('p', { class: 'muted' }, `Sem dados: ${r.reason}.`));
  else {
    if (r.status === 'error') body.push(el('p', { class: 'sys-error' }, `Último comando recusado: ${r.error}`));
    if (r.status === 'mock') body.push(el('p', { class: 'muted' }, 'Demonstração: nada daqui existe no servidor; um comando simulado não muda ouro, itens nem experiência.'));
    body.push(el('table', { class: 'otc-table sys-data' }, ...Object.entries(r.data).filter(([k]) => k !== 'mock').map(([k, v]) => el('tr', {}, el('td', {}, k), el('td', {}, short(v))))));
  }
  // mock commands: a form with one field per key of the schema, so a handler can be tried
  if (sys.status === 'mock' && commands.length) {
    body.push(el('div', { class: 'sys-try' }, el('b', {}, 'Testar um comando simulado'), ...commands.map(([c, schema]) => {
      const inputs = Object.entries(schema).map(([k, t]) => el('input', { name: k, placeholder: `${k} (${t})`, size: 10 }));
      const run = async () => {
        const args = {};
        for (const i of inputs) { const t = schema[i.name]; args[i.name] = t === 'int' ? Number(i.value) : t === 'bool' ? i.value === 'true' : t === 'array' ? i.value.split(',').filter(Boolean) : i.value; }
        view.result = { c, r: await connector.send(view.id, c, args) };
        redraw();
      };
      return el('div', { class: 'sys-cmd' }, el('code', {}, c), ...inputs, el('button', { type: 'button', onclick: run }, 'enviar'));
    })));
  }
  if (view.result) body.push(el('p', { class: view.result.r.ok ? 'sys-ok' : 'sys-error' }, `${view.result.c}: ${view.result.r.ok ? (view.result.r.mock ? 'aceito (simulado, nada mudou)' : 'ok') : view.result.r.error}`));
  const summary = el('p', { class: 'muted sys-summary' }, `${SYSTEM_IDS.filter((i) => SYSTEMS[i].status === 'connected').length} conectados · ${SYSTEM_IDS.filter((i) => SYSTEMS[i].status === 'mock').length} simulados · ${SYSTEM_IDS.filter((i) => SYSTEMS[i].status === 'pending').length} aguardando gameplay`);
  return [head, contract, ...body, summary];
}
