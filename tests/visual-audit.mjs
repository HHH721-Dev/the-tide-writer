// Aesthetic audit (development tool, not shipped in game/): opens each deterministic
// stage in headless Chromium, reads the live 1280x720 canvas, and measures contrast,
// saturation, warm/cool balance, edge detail, blank tiles and palette coverage.
// Run: node tests/visual-audit.mjs [--json out.json]
// It also verifies the four final screenshot files against the competition limits.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = resolve(join(here, '..'));
const chromeBin = process.env.CHROMIUM || '/usr/local/bin/chromium';
const port = 9800 + Math.floor(Math.random() * 150);
const profile = mkdtempSync(join(tmpdir(), 'ow-audit-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const STAGES = [
  { name: 'recap', file: 'screenshots/1-cover.jpg' },
  { name: 'map', file: 'screenshots/2-chart.jpg' },
  { name: 'walk', file: 'screenshots/3-walk.jpg' },
  { name: 'tram', file: 'screenshots/4-tram.jpg' },
];

const chrome = spawn(chromeBin, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--disable-background-networking', '--disable-component-update', '--no-first-run',
  '--force-device-scale-factor=1', '--window-size=1280,720',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
let chromeErr = '';
chrome.stderr.on('data', (c) => { chromeErr += c.toString(); });

class CDP {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.pending = new Map();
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

const ANALYZE = `(() => {
  const cv = document.getElementById('game');
  const c = document.createElement('canvas');
  c.width = 320; c.height = 180;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(cv, 0, 0, c.width, c.height);
  const W = c.width, H = c.height;
  const d = x.getImageData(0, 0, W, H).data;
  let lumSum = 0, satSum = 0, dark = 0, bright = 0, warm = 0, cool = 0;
  let edgeSum = 0, edgeMax = 0, unique = new Set();
  const lums = new Float32Array(W * H);
  const buckets = {};
  for (let i = 0, p = 0; i < W * H; i++, p += 4) {
    const r = d[p] / 255, g = d[p + 1] / 255, b = d[p + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    lums[i] = l; lumSum += l;
    if (l < 0.12) dark++;
    if (l > 0.85) bright++;
    const s = max === 0 ? 0 : (max - min) / max;
    satSum += s;
    const delta = max - min;
    let hue = 0;
    if (delta > 0.02) {
      if (max === r) hue = ((g - b) / delta) % 6;
      else if (max === g) hue = (b - r) / delta + 2;
      else hue = (r - g) / delta + 4;
      hue *= 60; if (hue < 0) hue += 360;
    }
    if (s > 0.12) {
      if (hue >= 10 && hue <= 65) warm++;
      else if (hue >= 130 && hue <= 215) cool++;
      const key = hue < 20 ? 'red' : hue < 45 ? 'amber' : hue < 75 ? 'gold' : hue < 165 ? 'green' : hue < 210 ? 'cyan' : hue < 275 ? 'blue' : 'violet';
      buckets[key] = (buckets[key] || 0) + 1;
    }
    unique.add(((d[p] >> 4) << 8) | ((d[p + 1] >> 4) << 4) | (d[p + 2] >> 4));
  }
  for (let y = 1; y < H - 1; y++) {
    for (let x0 = 1; x0 < W - 1; x0++) {
      const i = y * W + x0;
      const gx = lums[i - 1] - lums[i + 1];
      const gy = lums[i - W] - lums[i + W];
      const e = Math.abs(gx) + Math.abs(gy);
      edgeSum += e; if (e > edgeMax) edgeMax = e;
    }
  }
  // 8x4 blank-tile scan: how many tiles have almost no local contrast?
  let blankTiles = 0; const totalTiles = 32;
  for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 8; tx++) {
    let m = 0, m2 = 0, n = 0;
    for (let yy = ty * 45; yy < (ty + 1) * 45; yy++) for (let xx = tx * 40; xx < (tx + 1) * 40; xx++) {
      const l = lums[yy * W + xx]; m += l; m2 += l * l; n++;
    }
    m /= n; const sd = Math.sqrt(Math.max(0, m2 / n - m * m));
    if (sd < 0.018) blankTiles++;
  }
  const n = W * H;
  const mean = lumSum / n;
  let varSum = 0;
  for (let i = 0; i < n; i++) varSum += (lums[i] - mean) ** 2;
  const palette = Object.entries(buckets).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / n * 100).toFixed(1)]);
  return {
    meanLum: +mean.toFixed(3),
    lumStd: +Math.sqrt(varSum / n).toFixed(3),
    darkPct: +(dark / n * 100).toFixed(1),
    brightPct: +(bright / n * 100).toFixed(1),
    satMean: +(satSum / n).toFixed(3),
    warmCool: +(warm / Math.max(1, cool)).toFixed(2),
    edgeMean: +(edgeSum / n).toFixed(4),
    uniqueColors: unique.size,
    blankTiles: blankTiles + '/' + totalTiles,
    palette,
  };
})()`;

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

const report = { stages: {}, files: [] };
for (const st of STAGES) {
  const url = 'file://' + resolve(join(repoRoot, 'game', 'index.html')) + `?shot=${st.name}`;
  await cdp.send('Page.navigate', { url });
  let ready = false;
  for (let i = 0; i < 120; i++) {
    ready = await evaluate('!!(window.__tideWriter && window.__tideWriter.ready)').catch(() => false);
    if (ready) break;
    await sleep(80);
  }
  if (!ready) throw new Error('stage did not become ready: ' + st.name);
  await sleep(250);
  report.stages[st.name] = await evaluate(ANALYZE);
  const fp = join(repoRoot, st.file);
  report.files.push({ file: st.file, bytes: statSync(fp).size });
}

cdp.close();
chrome.kill('SIGTERM');
await sleep(200);
rmSync(profile, { recursive: true, force: true });

const jsonArg = process.argv.indexOf('--json');
if (jsonArg >= 0 && process.argv[jsonArg + 1]) {
  writeFileSync(process.argv[jsonArg + 1], JSON.stringify(report, null, 2) + '\n');
}
for (const [name, m] of Object.entries(report.stages)) {
  console.log(`${name.padEnd(5)} lum=${m.meanLum} std=${m.lumStd} dark=${m.darkPct}% bright=${m.brightPct}% sat=${m.satMean} warm/cool=${m.warmCool} edge=${m.edgeMean} colors=${m.uniqueColors} blank=${m.blankTiles}`);
  console.log('      palette ' + m.palette.slice(0, 5).map(([k, v]) => `${k} ${v}%`).join(', '));
}
console.log('files ' + report.files.map((f) => `${f.file.split('/').pop()}=${f.bytes}B`).join(' '));

const failures = [];
for (const [name, m] of Object.entries(report.stages)) {
  if (m.blankTiles.startsWith('32/')) failures.push(`${name}: blank canvas`);
  if (m.lumStd < 0.07) failures.push(`${name}: too flat (lumStd ${m.lumStd})`);
  if (m.edgeMean < 0.02) failures.push(`${name}: too little detail (edgeMean ${m.edgeMean})`);
}
for (const f of report.files) {
  if (f.bytes > 262144) failures.push(`${f.file}: ${f.bytes} bytes exceeds 256 KiB`);
}
if (failures.length) {
  console.error('VISUAL AUDIT FAILED:\n - ' + failures.join('\n - '));
  process.exit(1);
}
console.log('VISUAL AUDIT OK');
