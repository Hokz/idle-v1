// Opens the game (index.html) in headless Chrome/Edge at several screen sizes,
// with a test character already in the lobby or in a hunt, and checks the
// frame: no page scrolling, the phone layout unchanged (M20.1), and since M22.6
// the scene canvas fills its whole area (no black bands) at device size, with a
// whole scale k that shows at least 15 x 11 SQM. --smoke also opens and closes
// each big window (Esc) and hides/shows everything with Ctrl+H.
// Also saves a screenshot per size and scene.
// Zero dependencies: Chrome DevTools Protocol over Node's built-in WebSocket.
// Usage: node tools/layout-check.mjs [--out tests/out/layout] [--browser PATH] [--shots-only]
//   [--dpr 1.25] [--zoom auto|1|2|3] [--actionbar baixo|lados|ambos] [--sizes 1366x768,1920x1080] [--smoke] [--hide-bars]
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';
import { serialize, SAVE_KEY } from '../src/save/save.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const shotsOnly = args.includes('--shots-only');
const query = opt('--query', ''); // extra URL parameters, e.g. dev=1&latency=200
const openTab = opt('--tab', ''); // a tab to open before the screenshot, e.g. tuning
const layout = opt('--layout', ''); // windows of both scenes, e.g. {"left":[["shop"]],"right":[["forge"]]}
const zoom = opt('--zoom', 'auto'); // Opções > Tela (M22.6)
const actionbar = opt('--actionbar', 'baixo'); // Opções > Tela (K2): baixo | lados | ambos
const dpr = Number(opt('--dpr', '1'));
const smoke = args.includes('--smoke');
const hideBars = args.includes('--hide-bars'); // Ctrl+H before the screenshot
const outDir = resolve(root, opt('--out', 'tests/out/layout'));
mkdirSync(outDir, { recursive: true });

export const SIZES = opt('--sizes', '') ? opt('--sizes').split(',').map((s) => s.split('x').map(Number)) : [[1280, 720], [1366, 768], [1920, 1080], [2560, 1440], [390, 844]];

function findBrowser() {
  const given = opt('--browser', process.env.CHROME);
  if (given) return given;
  const cands = process.platform === 'win32'
    ? [`${process.env['ProgramFiles']}\\Google\\Chrome\\Application\\chrome.exe`, `${process.env['ProgramFiles(x86)']}\\Google\\Chrome\\Application\\chrome.exe`,
       `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`, `${process.env['ProgramFiles(x86)']}\\Microsoft\\Edge\\Application\\msedge.exe`]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
      : ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge'];
  for (const c of cands) {
    if (c.includes('/') || c.includes('\\')) { if (existsSync(c)) return c; continue; }
    try { execFileSync('which', [c], { stdio: 'ignore' }); return c; } catch { /* next */ }
  }
  throw new Error('Chrome/Chromium/Edge not found: pass --browser PATH or set CHROME');
}

// A level-8 knight standing in the lobby, and the same knight 90 s into Rats.
function fixtures() {
  const lobby = createCharacter({ name: 'Teste', vocation: 'knight', seed: 7, level: 8 });
  lobby.prefs.zoom = zoom; // Opções > Tela, kept in the save (M22.6)
  lobby.prefs.actionbar = actionbar;
  if (layout) lobby.prefs.layout = { lobby: JSON.parse(layout), hunt: JSON.parse(layout) };
  let hunt = selectHunt(lobby, 'rats');
  for (let i = 0; i < 900; i++) hunt = step(hunt, 100);
  return { lobby: serialize(lobby, Date.now()), hunt: serialize(hunt, Date.now()) };
}

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let n = 0;
  const waiting = new Map();
  const listeners = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && waiting.has(msg.id)) {
      const { ok, fail } = waiting.get(msg.id);
      waiting.delete(msg.id);
      if (msg.error) fail(new Error(msg.error.message)); else ok(msg.result);
    } else if (msg.method) listeners.forEach((l) => l(msg));
  };
  return {
    open: new Promise((ok) => (ws.onopen = ok)),
    send: (method, params = {}) => new Promise((ok, fail) => { const id = ++n; waiting.set(id, { ok, fail }); ws.send(JSON.stringify({ id, method, params })); }),
    listen: (fn) => listeners.push(fn),
    once: (method) => new Promise((ok) => { const l = (m) => { if (m.method === method) { listeners.splice(listeners.indexOf(l), 1); ok(m.params); } }; listeners.push(l); }),
    close: () => ws.close(),
  };
}

// Everything measured inside the page (runs in the browser).
const MEASURE = `(() => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: b.width, h: b.height }; };
  // H1: the map has the client's frame (border + padding): the scene fills the inside of it
  const inside = (e) => { const b = r(e); if (!b) return b; const s = getComputedStyle(e), n = (p) => parseFloat(s[p]) || 0;
    const l = n('borderLeftWidth') + n('paddingLeft'), t = n('borderTopWidth') + n('paddingTop');
    return { x: Math.round(b.x + l), y: Math.round(b.y + t), w: b.w - l - n('borderRightWidth') - n('paddingRight'), h: b.h - t - n('borderBottomWidth') - n('paddingBottom') }; };
  const de = document.documentElement;
  const vp = document.querySelector('.viewport');
  const area = document.querySelector('.viewport-area');
  const canvas = [...document.querySelectorAll('.viewport canvas.mapview')].find((c) => c.offsetParent) ?? document.querySelector('.viewport canvas.mapview');
  const panels = [...document.querySelectorAll('#app > *')].filter((e) => e.offsetParent || e.getClientRects().length).map((e) => ({ cls: e.className, ...r(e) }));
  return {
    inner: { w: innerWidth, h: innerHeight },
    scroll: { w: de.scrollWidth, h: de.scrollHeight, bodyW: document.body.scrollWidth, bodyH: document.body.scrollHeight },
    viewport: r(vp), area: inside(area), dpr: devicePixelRatio, k: vp ? Number(getComputedStyle(vp).getPropertyValue('--k')) : null,
    canvas: canvas ? { ...r(canvas), pxW: canvas.width, pxH: canvas.height, visible: !!canvas.offsetParent } : null,
    bars: [...document.querySelectorAll('.sidebar')].map((e) => ({ side: e.dataset.side, ...r(e) })),
    frame: !!document.querySelector('#app.frame'),
    panels,
  };
})()`;

// M22.6 smoke (runs in the browser): each big window opens in the middle from
// the window menu and Esc closes it; Ctrl+H hides every bar and shows them back.
const SMOKE = `(async () => {
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const out = { center: {}, hide: null };
  for (const name of ['Loja', 'Forja', 'Cyclopedia', 'Hunts']) {
    document.querySelector('.menu-btn').click();
    await wait(50);
    const item = [...document.querySelectorAll('.menu-list button')].find((b) => b.textContent.includes(name));
    item?.click();
    await wait(250);
    document.body.click();
    const open = document.querySelector('.center-layer.open .win.center');
    const r = open?.getBoundingClientRect();
    dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wait(250);
    out.center[name] = { opened: Boolean(open), w: r?.width ?? 0, h: r?.height ?? 0, closed: !document.querySelector('.center-layer.open .win.center') };
  }
  const shown = () => [...document.querySelectorAll('.sidebar')].some((s) => s.getClientRects().length && s.getBoundingClientRect().width > 0);
  const before = shown();
  dispatchEvent(new KeyboardEvent('keydown', { key: 'h', ctrlKey: true }));
  await wait(200);
  const hidden = !shown();
  dispatchEvent(new KeyboardEvent('keydown', { key: 'h', ctrlKey: true }));
  await wait(200);
  out.hide = { before, hidden, after: shown() };
  return out;
})()`;

async function run() {
  const fx = fixtures();
  const port = 8000 + Math.floor(Math.random() * 900);
  const server = spawn(process.execPath, [join(root, 'serve.mjs'), String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok) => server.stdout.once('data', ok));
  const dbg = 9200 + Math.floor(Math.random() * 600);
  const profile = join(tmpdir(), `layout-check-${process.pid}`);
  const chrome = spawn(findBrowser(), ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', `--remote-debugging-port=${dbg}`,
    `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  const results = [];
  try {
    let target = null;
    for (let i = 0; i < 100 && !target; i++) {
      await sleep(100);
      try { target = (await (await fetch(`http://127.0.0.1:${dbg}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* not up yet */ }
    }
    if (!target) throw new Error('could not reach the browser');
    const c = cdp(target.webSocketDebuggerUrl);
    await c.open;
    await c.send('Page.enable');
    await c.send('Runtime.enable');
    const errors = [];
    c.listen((m) => {
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
    });
    const base = `http://localhost:${port}/`;
    const evaluate = async (expression) => (await c.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
    for (const scene of ['lobby', 'hunt']) {
      for (const [w, h] of SIZES) {
        await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 1024 ? 1 : dpr, mobile: w < 1024 });
        let loaded = c.once('Page.loadEventFired');
        await c.send('Page.navigate', { url: `${base}index.html?layoutcheck=1${query ? `&${query}` : ''}` });
        await loaded;
        await evaluate(`localStorage.clear(); localStorage.setItem(${JSON.stringify(SAVE_KEY)}, ${JSON.stringify(fx[scene])}); true`);
        loaded = c.once('Page.loadEventFired');
        await c.send('Page.reload', { ignoreCache: true });
        await loaded;
        await sleep(1500);
        // close the offline summary if one opened
        await evaluate(`document.querySelector('.modal button')?.click(); true`);
        await sleep(300);
        if (openTab) { await evaluate(`document.querySelector('[data-tab=${JSON.stringify(openTab)}]')?.click(); true`); await sleep(500); }
        if (hideBars && w >= 1024) { await evaluate(`dispatchEvent(new KeyboardEvent('keydown', { key: 'h', ctrlKey: true })); true`); await sleep(400); }
        const m = await evaluate(MEASURE);
        if (smoke && scene === 'lobby' && w >= 1024) m.smoke = await evaluate(SMOKE);
        const shot = await c.send('Page.captureScreenshot', { format: 'png' });
        const file = `${scene}-${w}x${h}.png`;
        writeFileSync(join(outDir, file), Buffer.from(shot.data, 'base64'));
        results.push({ scene, w, h, file, errors: errors.splice(0), ...m });
      }
    }
    c.close();
  } finally {
    chrome.kill();
    server.kill();
  }
  return results;
}

// The phone layout measured on main before M20.1 (390x844): every panel must
// stay where it was. Refresh with --save-phone-baseline only on purpose.
const BASELINE = join(root, 'tests/layout-phone-baseline.json');
const phoneKey = (p) => `${p.cls}@${p.x},${p.y} ${Math.round(p.w)}x${Math.round(p.h)}`;

// The rules of the spec, applied to what was measured.
export function check(results) {
  const fails = [];
  const base = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : [];
  for (const b of base) {
    const r = results.find((x) => x.scene === b.scene && x.w === b.w && x.h === b.h);
    if (!r) continue;
    const was = b.panels.map(phoneKey).join(' | ');
    const now = r.panels.map(phoneKey).join(' | ');
    if (was !== now) fails.push(`${b.scene} ${b.w}x${b.h}: phone layout changed\n  was ${was}\n  now ${now}`);
  }
  for (const r of results) {
    const tag = `${r.scene} ${r.w}x${r.h}`;
    for (const e of r.errors ?? []) fails.push(`${tag}: page error: ${String(e).split('\n')[0]}`);
    if (r.scroll.h > r.inner.h || r.scroll.w > r.inner.w) {
      if (r.w >= 1024) fails.push(`${tag}: page scrolls (${r.scroll.w}x${r.scroll.h} > ${r.inner.w}x${r.inner.h})`);
    }
    if (r.w < 1024) continue;
    if (!r.frame) { fails.push(`${tag}: no #app.frame`); continue; }
    const v = r.viewport, a = r.area, cv = r.canvas;
    if (!v || !v.w) { fails.push(`${tag}: no viewport`); continue; }
    // M22.6: the scene fills its area (no black bands), canvas at device size, whole k
    if (Math.abs(v.w - a.w) > 1 || Math.abs(v.h - a.h) > 1) fails.push(`${tag}: viewport ${v.w}x${v.h} does not fill its area ${a.w}x${a.h}`);
    if (!cv || Math.abs(cv.w - a.w) > 1 || Math.abs(cv.h - a.h) > 1) fails.push(`${tag}: canvas ${cv?.w}x${cv?.h} does not fill the area ${a.w}x${a.h}`);
    else if (Math.abs(cv.pxW - Math.round(a.w * r.dpr)) > 1 || Math.abs(cv.pxH - Math.round(a.h * r.dpr)) > 1) fails.push(`${tag}: canvas ${cv.pxW}x${cv.pxH} px is not the device size of its area`);
    if (!Number.isInteger(r.k) || r.k < 1) fails.push(`${tag}: scale k=${r.k} is not a whole number >= 1`);
    else if (a.w * r.dpr >= 480 && a.h * r.dpr >= 352 && (cv.pxW / (32 * r.k) < 15 - 0.01 || cv.pxH / (32 * r.k) < 11 - 0.01)) fails.push(`${tag}: k=${r.k} shows less than 15x11 SQM`);
    if (v.y < 0 || v.x < 0 || v.y + v.h > r.inner.h + 0.5 || v.x + v.w > r.inner.w + 0.5) fails.push(`${tag}: viewport outside the screen`);
    if (r.smoke) {
      for (const [n, s] of Object.entries(r.smoke.center)) if (!s.opened || !s.closed) fails.push(`${tag}: ${n} ${s.opened ? 'did not close with Esc' : 'did not open in the middle'}`);
      if (!r.smoke.hide.before || !r.smoke.hide.hidden || !r.smoke.hide.after) fails.push(`${tag}: Ctrl+H ${JSON.stringify(r.smoke.hide)}`);
    }
  }
  return fails;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const results = await run();
  writeFileSync(join(outDir, 'layout-check.json'), JSON.stringify(results, null, 1) + '\n');
  for (const r of results) {
    const v = r.viewport;
    console.log(`${r.scene.padEnd(5)} ${`${r.w}x${r.h}`.padEnd(10)} scroll ${r.scroll.w}x${r.scroll.h}  viewport ${v ? `${v.w.toFixed(1)}x${v.h.toFixed(1)} at ${v.x},${v.y}` : '-'}  k ${r.k ?? '-'} canvas ${r.canvas ? `${r.canvas.pxW}x${r.canvas.pxH}` : '-'}  bars ${r.bars.map((b) => `${b.side}:${b.w}`).join(' ') || '-'}${r.smoke ? `  smoke ${JSON.stringify(r.smoke)}` : ''}`);
  }
  if (args.includes('--save-phone-baseline')) {
    writeFileSync(BASELINE, JSON.stringify(results.filter((r) => r.w < 1024).map(({ scene, w, h, scroll, panels }) => ({ scene, w, h, scroll, panels })), null, 1) + '\n');
    console.log('phone baseline saved');
  }
  if (shotsOnly) process.exit(0);
  const fails = check(results);
  for (const f of fails) console.log('FAIL', f);
  console.log(fails.length ? `layout-check: ${fails.length} failure(s)` : 'layout-check: OK');
  process.exit(fails.length ? 1 : 0);
}
