// Real-browser smoke test: opens game/index.html over file:// in headless Chromium,
// walks with real key events, hails/boards/rides/alights the tide-tram, delivers a
// letter by walking to its landmark, completes all seven, restarts, and checks that
// there are no page errors or network requests. Run: node tests/browser-smoke.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const here = fileURLToPath(new URL('.', import.meta.url));
const gameUrl = 'file://' + resolve(join(here, '..', 'game', 'index.html'));
const chromeBin = process.env.CHROMIUM || '/usr/local/bin/chromium';
const port = 9400 + Math.floor(Math.random() * 300);
const profile = mkdtempSync(join(tmpdir(), 'ow-smoke-'));

const chrome = spawn(chromeBin, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--disable-background-networking', '--disable-component-update', '--no-first-run',
  '--force-device-scale-factor=1', '--window-size=1280,720',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
let chromeErr = '';
chrome.stderr.on('data', (chunk) => { chromeErr += chunk.toString(); });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForEndpoint() {
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) return await res.json();
    } catch (err) {
      // devtools endpoint is not up yet
    }
    await sleep(100);
  }
  throw new Error('Chromium devtools endpoint did not start: ' + chromeErr.slice(-500));
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolveReady, rejectReady) => {
      this.ws.addEventListener('open', resolveReady);
      this.ws.addEventListener('error', rejectReady);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve: res, reject: rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message + ' ' + JSON.stringify(msg.error.data || '')));
        else res(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }
  send(method, params) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params: params || {} }));
    return new Promise((res, rej) => this.pending.set(id, { resolve: res, reject: rej }));
  }
  close() { this.ws.close(); }
}

const version = await waitForEndpoint();
const listRes = await fetch(`http://127.0.0.1:${port}/json/list`);
const targets = await listRes.json();
let page = targets.find((t) => t.type === 'page');
if (!page) {
  const newRes = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
  page = await newRes.json();
}
const cdp = new CDP(page.webSocketDebuggerUrl);
await cdp.ready;

const errors = [];
const requests = [];
cdp.ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.method === 'Runtime.exceptionThrown') {
    errors.push('exception: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
  } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    errors.push('log: ' + msg.params.entry.text);
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push('console: ' + msg.params.args.map((a) => a.value ?? a.description).join(' '));
  } else if (msg.method === 'Network.requestWillBeSent') {
    requests.push(msg.params.request.url);
  }
});

await cdp.send('Runtime.enable');
await cdp.send('Log.enable');
await cdp.send('Page.enable');
await cdp.send('Network.enable');
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await cdp.send('Page.navigate', { url: gameUrl });

async function evaluate(expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error('evaluate failed: ' + JSON.stringify(res.exceptionDetails));
  return res.result.value;
}
async function snap() { return evaluate('window.__tideWriter.snapshot()'); }

for (let i = 0; i < 100; i++) {
  const ready = await evaluate('!!(window.__tideWriter && window.__tideWriter.ready)').catch(() => false);
  if (ready) break;
  await sleep(80);
}
assert.equal(await evaluate('!!(window.__tideWriter && window.__tideWriter.ready)'), true, 'game booted');
await sleep(250);

const keyIds = { KeyW: 87, KeyA: 65, KeyS: 83, KeyD: 68, KeyE: 69, KeyM: 77, KeyQ: 81, KeyF: 70, Enter: 13, Escape: 27 };
async function keyDown(code, key) {
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: key || code, windowsVirtualKeyCode: keyIds[code] || 0, nativeVirtualKeyCode: keyIds[code] || 0 });
}
async function keyUp(code, key) {
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: key || code, windowsVirtualKeyCode: keyIds[code] || 0, nativeVirtualKeyCode: keyIds[code] || 0 });
}
async function tap(code, key) {
  await keyDown(code, key);
  await sleep(60);
  await keyUp(code, key);
}
async function hold(code, ms, key) {
  await keyDown(code, key);
  await sleep(ms);
  await keyUp(code, key);
}
async function waitUntil(fn, timeoutMs, label) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const s = await snap();
    if (fn(s)) return s;
    await sleep(120);
  }
  throw new Error('timeout waiting for: ' + label + ' — last ' + JSON.stringify(await snap()));
}
async function walkToward(targetX, targetY, timeoutMs) {
  const t0 = Date.now();
  let held = { left: false, right: false, up: false, down: false };
  const setHeld = async (next) => {
    for (const dir of ['left', 'right', 'up', 'down']) {
      const code = { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS' }[dir];
      if (next[dir] && !held[dir]) await keyDown(code, dir === 'left' ? 'a' : dir === 'right' ? 'd' : dir === 'up' ? 'w' : 's');
      if (!next[dir] && held[dir]) await keyUp(code, dir === 'left' ? 'a' : dir === 'right' ? 'd' : dir === 'up' ? 'w' : 's');
    }
    held = next;
  };
  try {
    while (Date.now() - t0 < timeoutMs) {
      const s = await snap();
      const dx = targetX - s.player.x, dy = targetY - s.player.y;
      if (Math.hypot(dx, dy) < 46) break;
      await setHeld({ left: dx < -14, right: dx > 14, up: dy < -14, down: dy > 14 });
      await sleep(90);
    }
  } finally {
    await setHeld({ left: false, right: false, up: false, down: false });
  }
  await sleep(180);
}

// 1. initial state and tide
const initial = await snap();
assert.equal(initial.progress, 0);
assert.equal(initial.player.riding, false);
assert.equal(initial.won, false);
assert.equal(initial.tide.open, true, 'starts on an open ebb');
assert.ok(await evaluate('typeof window.__tideWriter.interact === "function"'));
console.log('ok 1 - booted offline from file://, tide starts on open ebb');

// 2. walk with real keys to the Post Office Halt
const startPos = initial.player;
await hold('KeyD', 720, 'd');
await sleep(220);
const afterWalk = await snap();
assert.ok(afterWalk.player.x > startPos.x + 60, `walked right (dx=${afterWalk.player.x - startPos.x})`);
assert.ok(Math.abs(afterWalk.player.y - startPos.y) < 100);
console.log('ok 2 - walked with held key, inertia carried the postbird');

// 3. ring the bell / board the tide-tram from the halt
const posAtHalt = afterWalk.player;
assert.ok(Math.hypot(posAtHalt.x - 600, posAtHalt.y - 860) < 108, 'standing at Post Office Halt');
await tap('KeyE', 'e');
let s = await snap();
if (!s.player.riding) {
  // the bell was rung; stay put and wait for the hailed tram to arrive and auto-board
  s = await waitUntil((st) => st.player.riding === true, 14000, 'auto-board hailed tram');
}
assert.equal(s.player.riding, true);
assert.ok(s.stats.tramRides >= 1);
console.log('ok 3 - rang the halt bell and boarded the tide-tram');

// 4. ride away, ring the bell for the next halt, and auto-alight at Lighthouse Halt
const stopX = 1030, stopY = 482;
await waitUntil((st) => st.player.riding && st.tram.atStation === null && st.tram.speed > 60, 12000, 'tram departs Post Office Halt');
await tap('KeyE', 'e');
await sleep(120);
s = await waitUntil((st) => !st.player.riding && Math.hypot(st.player.x - stopX, st.player.y - stopY) < 90, 16000, 'auto-alight at Lighthouse Halt');
assert.equal(s.player.riding, false);
assert.ok(Math.hypot(s.player.x - stopX, s.player.y - stopY) < 80, 'alighted on the halt platform');
console.log('ok 4 - rode the tide-tram and auto-alighted at Lighthouse Halt');

// 5. walk from the halt up to Lighthouse Point and deliver by pressing E
await walkToward(1120, 362, 5000);
s = await snap();
assert.ok(Math.hypot(s.player.x - 1120, s.player.y - 326) < 100, 'walked to Lighthouse Point');
assert.ok(s.prompt && s.prompt.includes('Deliver'), 'deliver prompt visible: ' + s.prompt);
await tap('KeyE', 'e');
await sleep(180);
s = await snap();
assert.equal(s.delivered.light, true);
assert.equal(s.progress, 1);
assert.equal(s.letterReveal, 'light');
console.log('ok 5 - walked to Lighthouse Point and delivered the first tide-letter');

// 6. open and close the harbor chart with M
await tap('KeyM', 'm');
await sleep(150);
s = await snap();
assert.equal(s.mapOpen, true);
// click the Glassworks letter row on the chart to set the bearing
const glassSpot = await evaluate('window.__tideWriter.game.state.clickables.find(s => s.action === "letter" && s.letterId === "glass")');
assert.ok(glassSpot, 'chart has a clickable Glassworks letter row');
await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: glassSpot.x + glassSpot.w / 2, y: glassSpot.y + glassSpot.h / 2, button: 'left', clickCount: 1 });
await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: glassSpot.x + glassSpot.w / 2, y: glassSpot.y + glassSpot.h / 2, button: 'left', clickCount: 1 });
await sleep(150);
s = await snap();
assert.equal(s.targetId, 'glass', 'clicking a letter row sets the bearing');
// clicking a landmark with no letter must not change the bearing, and explains itself
const postSpot = await evaluate('window.__tideWriter.game.state.clickables.find(s => s.action === "landmark" && s.landmarkId === "postoffice")');
assert.ok(postSpot, 'chart has a clickable Post Office pin');
await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: postSpot.x + postSpot.w / 2, y: postSpot.y + postSpot.h / 2, button: 'left', clickCount: 1 });
await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: postSpot.x + postSpot.w / 2, y: postSpot.y + postSpot.h / 2, button: 'left', clickCount: 1 });
await sleep(150);
s = await snap();
assert.equal(s.targetId, 'glass', 'clicking Post Office keeps the bearing');
assert.ok((await evaluate('window.__tideWriter.game.state.toast && window.__tideWriter.game.state.toast.text')).includes('Post Office'), 'Post Office explains itself');
await tap('KeyM', 'm');
await sleep(150);
s = await snap();
assert.equal(s.mapOpen, false);
console.log('ok 6 - chart opens, click-to-bearing works, and Post Office keeps the bearing');

// mute before the final deliveries so we can check the setting survives a restart
await tap('KeyF', 'f');
await sleep(120);
s = await snap();
assert.equal(s.soundOn, false, 'F mutes the harbor');

// 7. deliver the remaining six letters (teleport helper moves the bird onto each landmark; E triggers the real delivery)
const rest = [
  ['bell', 742, 1054], ['mill', 1740, 452], ['glass', 2056, 1000],
  ['drydock', 1672, 1350], ['kite', 1078, 1382], ['watch', 608, 286],
];
for (const [id, x, y] of rest) {
  await evaluate(`window.__tideWriter.teleport(${x}, ${y})`);
  await sleep(140);
  await tap('KeyE', 'e');
  await sleep(160);
  s = await snap();
  assert.equal(s.delivered[id], true, `${id} delivered`);
}
assert.equal(s.progress, 7);
assert.equal(s.won, true);
console.log('ok 7 - all seven tide-letters delivered, harbor complete');

// 8. win chord plays after a beat; Enter restarts a fresh evening
await sleep(1400);
const winState = await snap();
assert.equal(winState.won, true);
await tap('Enter', 'Enter');
await sleep(220);
s = await snap();
assert.equal(s.won, false);
assert.equal(s.progress, 0);
assert.equal(s.soundOn, false, 'mute preference survives a new evening');
await tap('KeyF', 'f');
await sleep(120);
s = await snap();
assert.equal(s.soundOn, true, 'F restores sound');
console.log('ok 8 - closing screen reached, Enter starts a new evening and mute is preserved');

// 9. no errors, no network outside the game folder
assert.deepEqual(errors, [], 'no page errors');
const external = requests.filter((u) => !u.startsWith('file://') && !u.startsWith('data:') && !u.startsWith('about:'));
assert.deepEqual(external, [], 'no network requests: ' + external.join(', '));
assert.ok(requests.some((u) => u.endsWith('/game/index.html')), 'loaded game/index.html');
console.log(`ok 9 - ${requests.length} local file requests, zero network requests, zero page errors`);

cdp.close();
chrome.kill('SIGTERM');
await sleep(200);
rmSync(profile, { recursive: true, force: true });
console.log('\nALL BROWSER SMOKE TESTS PASSED');
