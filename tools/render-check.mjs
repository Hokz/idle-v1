// Opens the real entry point (gallery.html) in headless Chrome/Edge, runs the
// in-page self-check (?selfcheck=1) and saves its result and a screenshot.
// Zero dependencies: needs only an installed Chrome, Chromium or Edge.
// Usage: node tools/render-check.mjs [--out tests/out] [--browser PATH]
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const outDir = join(root, opt('--out', 'tests/out'));
mkdirSync(outDir, { recursive: true });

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

const port = 8000 + Math.floor(Math.random() * 900);
const server = spawn(process.execPath, [join(root, 'serve.mjs'), String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok) => server.stdout.once('data', ok));
const url = `http://localhost:${port}/gallery.html?selfcheck=1`;
const browser = findBrowser();
const common = ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--virtual-time-budget=20000', '--run-all-compositor-stages-before-draw'];
let code = 1;
try {
  const dom = execFileSync(browser, [...common, '--dump-dom', url], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
  const m = /<pre id="selfcheck">([\s\S]*?)<\/pre>/.exec(dom);
  if (!m) throw new Error('self-check output not found in the page');
  const text = m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const result = JSON.parse(text);
  const assetsHash = createHash('sha256').update(readFileSync(join(root, 'assets/catalog/game-assets.json'))).digest('hex');
  const report = { entryPoint: 'gallery.html', browser: browser.split(/[\\/]/).pop(), gameAssetsSha256: assetsHash, ...result };
  writeFileSync(join(outDir, 'render-check.json'), JSON.stringify(report, null, 1) + '\n');
  execFileSync(browser, [...common, '--window-size=1100,1500', `--screenshot=${join(outDir, 'render-check.png')}`, url], { stdio: 'ignore' });
  console.log(`self-check: ${result.ok ? 'OK' : 'FAILED'} (${result.total} checks, ${result.failed.length} failed); ` +
    `render-validated ${result.renderValidated.length}, visual pending ${result.visualPending.length}`);
  for (const f of result.failed) console.log('  FAIL', JSON.stringify(f));
  if (result.proof) {
    const p = result.proof;
    console.log(`proof ${p.assetKey}: loaded ${p.load.loaded} (${p.load.naturalWidth}x${p.load.naturalHeight}), fallback=${p.load.fallback}, ` +
      `association verified=${p.states.associationVerified}, image loaded=${p.states.imageLoaded}, approved by user=${p.states.visualApprovedByUser}`);
  }
  code = result.ok ? 0 : 1;
} finally {
  server.kill();
}
process.exit(code);
