// Real-render screenshot capture: loads the game in headless Chromium at each
// deterministic stage (?shot=recap|map|walk|tram) and saves 1280x720 JPEGs under
// screenshots/, keeping every file under the 256 KiB cap. Run: node tests/shoot.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = resolve(join(here, '..'));
const shotsDir = join(repoRoot, 'screenshots');
mkdirSync(shotsDir, { recursive: true });
const chromeBin = process.env.CHROMIUM || '/usr/local/bin/chromium';
const port = 9700 + Math.floor(Math.random() * 250);
const profile = mkdtempSync(join(tmpdir(), 'ow-shots-'));
const MAX_BYTES = 262144;

const SHOTS = [
  { file: '1-cover.jpg', shot: 'recap' },
  { file: '2-chart.jpg', shot: 'map' },
  { file: '3-walk.jpg', shot: 'walk' },
  { file: '4-tram.jpg', shot: 'tram' },
];

const chrome = spawn(chromeBin, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--disable-background-networking', '--disable-component-update', '--no-first-run',
  '--force-device-scale-factor=1', '--window-size=1280,720',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
let chromeErr = '';
chrome.stderr.on('data', (c) => { chromeErr += c.toString(); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function endpoint() {
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) return await res.json();
    } catch (err) { /* not up yet */ }
    await sleep(100);
  }
  throw new Error('Chromium did not start: ' + chromeErr.slice(-400));
}

class CDP {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.pending = new Map();
    this.errors = [];
    this.ready = new Promise((res, rej) => {
      this.ws.addEventListener('open', res);
      this.ws.addEventListener('error', rej);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) p.rej(new Error(msg.error.message));
        else p.res(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
      }
    });
  }
  send(method, params) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params: params || {} }));
    return new Promise((res, rej) => this.pending.set(id, { res, rej }));
  }
  close() { this.ws.close(); }
}

await endpoint();
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const page = targets.find((t) => t.type === 'page') || await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
const cdp = new CDP(page.webSocketDebuggerUrl);
await cdp.ready;
await cdp.send('Runtime.enable');
await cdp.send('Page.enable');
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

async function evaluate(expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error('evaluate failed: ' + JSON.stringify(res.exceptionDetails));
  return res.result.value;
}

for (const spec of SHOTS) {
  const url = 'file://' + resolve(join(repoRoot, 'game', 'index.html')) + `?shot=${spec.shot}`;
  await cdp.send('Page.navigate', { url });
  let ready = false;
  for (let i = 0; i < 120; i++) {
    ready = await evaluate('!!(window.__tideWriter && window.__tideWriter.ready)').catch(() => false);
    if (ready) break;
    await sleep(80);
  }
  if (!ready) throw new Error('shot mode did not become ready: ' + spec.shot);
  await sleep(350);
  let quality = 86;
  let buf = null;
  let size = 0;
  for (let attempt = 0; attempt < 12; attempt++) {
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality, fromSurface: true });
    buf = Buffer.from(shot.data, 'base64');
    size = buf.length;
    if (size <= MAX_BYTES) break;
    quality -= 4;
  }
  if (size > MAX_BYTES) throw new Error(`${spec.file} still ${size} bytes at quality ${quality}`);
  writeFileSync(join(shotsDir, spec.file), buf);
  console.log(`${spec.file}: ${size} bytes (quality ${quality}), ${await evaluate('window.__tideWriter.game.shotMode')}`);
}
if (cdp.errors.length) throw new Error('page errors: ' + cdp.errors.join('; '));
cdp.close();
chrome.kill('SIGTERM');
await sleep(200);
rmSync(profile, { recursive: true, force: true });
console.log('SHOTS DONE');
