// Pure-logic test suite for THE TIDE-WRITER (no browser required).
// Run: node tests/run.mjs
import assert from 'node:assert/strict';

await import('../game/src/config.js');
await import('../game/src/world.js');
await import('../game/src/tide.js');
await import('../game/src/player.js');
await import('../game/src/tram.js');
await import('../game/src/letters.js');
await import('../game/src/camera.js');
const TW = globalThis.TideWriter;

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`ok ${passed} - ${name}`);
  } catch (err) {
    console.error(`FAIL - ${name}`);
    throw err;
  }
}

const world = TW.buildWorld();
const G = TW.geometry;

test('world: nine islands, nine landmarks, nine boardwalks, six causeways, four tram halts', () => {
  assert.equal(world.islands.length, 9);
  assert.equal(world.landmarks.length, 9);
  assert.equal(world.boardwalks.length, 9);
  assert.equal(world.causeways.length, 6);
  assert.equal(world.tramStops.length, 4);
  assert.equal(new Set(world.landmarks.map((l) => l.id)).size, 9);
  assert.ok(world.tramPath.length > 2000);
});

test('world: every landmark, halt and the start are on walkable ground', () => {
  assert.equal(G.isWalkable(world.start.x, world.start.y, world, false), true);
  for (const lm of world.landmarks) {
    assert.equal(G.isWalkable(lm.x, lm.y, world, false), true, `${lm.id} not walkable`);
  }
  for (const st of world.tramStops) {
    assert.equal(G.isWalkable(st.x, st.y, world, false), true, `${st.name} not walkable`);
  }
});

test('world: all landmarks and halts are connected on foot without causeways (boardwalk ring)', () => {
  const seen = reachable(world, false);
  for (const lm of world.landmarks) {
    assert.ok(seen.has(cellKey(lm.x, lm.y)), `${lm.id} unreachable on safe ground`);
  }
  for (const st of world.tramStops) {
    assert.ok(seen.has(cellKey(st.x, st.y)), `${st.name} unreachable on safe ground`);
  }
});

test('world: with low tide open, causeways add cross-lagoon reachability', () => {
  const seen = reachable(world, true);
  for (const lm of world.landmarks) {
    assert.ok(seen.has(cellKey(lm.x, lm.y)), `${lm.id} unreachable with causeways`);
  }
  for (const cw of world.causeways) {
    const mx = (cw.ax + cw.bx) / 2, my = (cw.ay + cw.by) / 2;
    assert.ok(seen.has(cellKey(mx, my)), `${cw.name} midpoint unreachable with low tide`);
    assert.equal(G.isWalkable(mx, my, world, true), true);
    assert.equal(G.isWalkable(mx, my, world, false), false);
  }
});

function cellKey(x, y) { return `${Math.round(x / 16)},${Math.round(y / 16)}`; }
function reachable(w, causewayOpen) {
  const step = 16;
  const sx = Math.round(w.start.x / step), sy = Math.round(w.start.y / step);
  const q = [[sx, sy]];
  const seen = new Set([`${sx},${sy}`]);
  const limX = Math.floor(w.w / step), limY = Math.floor(w.h / step);
  while (q.length) {
    const [cx, cy] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx > limX || ny > limY) continue;
      const k = `${nx},${ny}`;
      if (seen.has(k)) continue;
      if (!G.isWalkable(nx * step, ny * step, w, causewayOpen)) continue;
      seen.add(k);
      q.push([nx, ny]);
    }
  }
  return seen;
}

test('tide: starts on a falling, open ebb and cycles with the 88 s period', () => {
  assert.equal(TW.tide.tidePhaseAt(0), 0.8);
  const s0 = TW.tide.tideStatusAt(0);
  assert.equal(s0.open, true);
  assert.equal(s0.tone, 'open');
  assert.ok(s0.level < 0.56);
  assert.ok(s0.secondsToChange > 20);
  const s88 = TW.tide.tideStatusAt(88);
  assert.equal(s88.level, s0.level);
  assert.equal(s88.phase, s0.phase);
  assert.equal(s88.open, s0.open);
  assert.equal(s88.label, s0.label);
  // find a high-tide moment within a period
  let high = null;
  for (let t = 0; t < 176; t += 0.5) {
    const st = TW.tide.tideStatusAt(t);
    if (!st.open) { high = st; break; }
  }
  assert.ok(high, 'no flood tide found');
  assert.equal(high.open, false);
  assert.ok(high.level > 0.56);
  assert.ok(high.secondsToChange > 0);
});

test('tide: level is continuous and causeway threshold matches walkThreshold', () => {
  const th = TW.CONFIG.TIDE.walkThreshold;
  for (let t = 0; t < 90; t += 1.7) {
    const lvl = TW.tide.tideLevelAt(t);
    assert.ok(lvl >= 0 && lvl <= 1);
    assert.equal(TW.tide.isTideOpenAt(t), lvl <= th);
  }
});

test('player: inertia acceleration and drag feel weighty and stop cleanly', () => {
  const p = TW.player.createPlayer(world.start.x, world.start.y);
  const ev = TW.player.stepPlayer(p, { x: 1, y: 0 }, 1 / 60, world, true, true);
  assert.ok(p.vx > 0 && p.vx < TW.CONFIG.PLAYER.walkSpeed, 'first frame should accelerate, not snap');
  for (let i = 0; i < 44; i++) TW.player.stepPlayer(p, { x: 1, y: 0 }, 1 / 60, world, true, true);
  assert.ok(p.x > world.start.x + 55, 'walked a real distance');
  assert.ok(Math.abs(p.vx - TW.CONFIG.PLAYER.walkSpeed * 0.94) < 15, 'reaches sand speed');
  const xAtStop = p.x;
  for (let i = 0; i < 180; i++) TW.player.stepPlayer(p, { x: 0, y: 0 }, 1 / 60, world, true, true);
  assert.ok(p.x > xAtStop + 5, 'slides a little after release');
  assert.ok(Math.hypot(p.vx, p.vy) < 1, 'comes to rest');
  assert.ok(ev.footsteps.length === 0, 'no footsteps on first frame');
});

test('player: footsteps fire while walking and water blocks movement', () => {
  const p = TW.player.createPlayer(700, 760);
  let steps = 0;
  for (let i = 0; i < 180; i++) {
    const ev = TW.player.stepPlayer(p, { x: 0, y: -1 }, 1 / 60, world, false, true);
    steps += ev.footsteps.length;
  }
  assert.ok(steps >= 2, 'footsteps fired');
  // moving north from the west island into open water gets blocked before reaching the north island
  assert.ok(p.y > 500, 'water at x=700 stopped the bird');
  assert.equal(G.isWalkable(p.x, p.y, world, false), true);
});

const cwWest = world.causeways.find((c) => c.id === 'cw-west');
function onCausewayPoint(cw) {
  const t = 0.5;
  return { x: cw.ax + (cw.bx - cw.ax) * t, y: cw.ay + (cw.by - cw.ay) * t };
}

test('player: a low-tide causeway is walkable and carries the bird', () => {
  const cw = cwWest;
  const mid = onCausewayPoint(cw);
  assert.ok(G.onCauseway(mid.x, mid.y, world));
  const p = TW.player.createPlayer(world.start.x, world.start.y);
  const ang = Math.atan2(cw.by - cw.ay, cw.bx - cw.ax);
  const startX = cw.ax - Math.cos(ang) * 70, startY = cw.ay - Math.sin(ang) * 70;
  assert.equal(G.isSafeGround(startX, startY, world), true, 'causeway foot touches safe ground');
  TW.player.placePlayer(p, startX, startY);
  // walk onto the causeway
  let entered = false;
  for (let i = 0; i < 80; i++) {
    const ev = TW.player.stepPlayer(p, { x: Math.cos(ang), y: Math.sin(ang) }, 1 / 60, world, true, true);
    if (ev.enteredCauseway) entered = true;
    if (ev.washedBack) break;
  }
  assert.equal(entered, true, 'entered the causeway');
  assert.ok(G.onCauseway(p.x, p.y, world), 'still standing on it at low tide');
});

test('player: the rising tide washes a bird on a causeway back to its last safe ground', () => {
  const cw = cwWest;
  const p = TW.player.createPlayer(world.start.x, world.start.y);
  const ang = Math.atan2(cw.by - cw.ay, cw.bx - cw.ax);
  TW.player.placePlayer(p, cw.ax - Math.cos(ang) * 70, cw.ay - Math.sin(ang) * 70);
  for (let i = 0; i < 50; i++) {
    TW.player.stepPlayer(p, { x: Math.cos(ang), y: Math.sin(ang) }, 1 / 60, world, true, true);
  }
  assert.ok(G.onCauseway(p.x, p.y, world));
  const safeX = p.lastSafe.x, safeY = p.lastSafe.y;
  const ev = TW.player.stepPlayer(p, { x: 0, y: 0 }, 1 / 60, world, false, false);
  assert.equal(ev.washedBack, true);
  assert.ok(Math.hypot(p.x - safeX, p.y - safeY) < 1);
  assert.equal(G.isSafeGround(p.x, p.y, world), true);
  assert.equal(G.isWalkable(safeX, safeY, world, false), true);
});

test('player: closed causeways cannot be entered from land', () => {
  const cw = cwWest;
  const ang = Math.atan2(cw.by - cw.ay, cw.bx - cw.ax);
  const p = TW.player.createPlayer(world.start.x, world.start.y);
  TW.player.placePlayer(p, cw.ax - Math.cos(ang) * 70, cw.ay - Math.sin(ang) * 70);
  for (let i = 0; i < 120; i++) {
    TW.player.stepPlayer(p, { x: Math.cos(ang), y: Math.sin(ang) }, 1 / 60, world, false, false);
    assert.equal(G.onCauseway(p.x, p.y, world), null, 'never stands on a drowned causeway');
  }
  assert.ok(G.isSafeGround(p.x, p.y, world));
});

test('tram: loops the harbor, stops at every halt, rings its bell and dwells', () => {
  const tram = TW.tram.createTram(world);
  const visited = new Set();
  let bells = 0;
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 45; i++) {
    const ev = TW.tram.updateTram(tram, dt, world);
    if (ev.arrived != null) visited.add(ev.arrived);
    if (ev.bell) bells++;
  }
  assert.equal(visited.size, 4, `visited ${visited.size} stops`);
  assert.ok(bells >= 4);
});

test('tram: hail, arrive, board and alight work together', () => {
  const tram = TW.tram.createTram(world);
  const dt = 1 / 60;
  // let it leave the first stop
  for (let i = 0; i < 300; i++) TW.tram.updateTram(tram, dt, world);
  const wanted = world.tramStops[2];
  TW.tram.hailTram(tram, wanted.idx);
  assert.equal(tram.hailStation, wanted.idx);
  let arrived = false;
  for (let i = 0; i < 60 * 30 && !arrived; i++) {
    const ev = TW.tram.updateTram(tram, dt, world);
    if (ev.arrived === wanted.idx) arrived = true;
  }
  assert.equal(arrived, true, 'tram arrived at hailed halt');
  assert.equal(tram.atStation, wanted.idx);
  assert.ok(tram.dwell > 0);
  assert.equal(TW.tram.boardTram(tram), true);
  const stop = TW.tram.alightTram(tram, world);
  assert.ok(stop && stop.idx === wanted.idx);
  assert.equal(TW.tram.tramGapToStation(tram, world, wanted) < 1, true);
  const pose = TW.tram.tramPose(tram, world);
  assert.ok(Math.hypot(pose.x - wanted.x, pose.y - wanted.y) < 2);
});

test('tram: running past a halt never skips its arrival', () => {
  const tram = TW.tram.createTram(world);
  const dt = 1 / 30;
  let arrived = 0;
  for (let i = 0; i < 30 * 60; i++) {
    const ev = TW.tram.updateTram(tram, dt, world);
    if (ev.arrived != null) arrived++;
  }
  assert.ok(arrived >= 8, `arrived ${arrived} times in 60 s`);
});

test('tram: cancelling a hail restores the normal next-halt target', () => {
  const tram = TW.tram.createTram(world);
  const dt = 1 / 60;
  for (let i = 0; i < 240; i++) TW.tram.updateTram(tram, dt, world);
  const wanted = world.tramStops[2];
  TW.tram.hailTram(tram, wanted.idx);
  assert.equal(TW.tram.targetStop(tram, world).idx, wanted.idx);
  TW.tram.cancelHail(tram, world);
  assert.equal(tram.hailStation, null);
  const expected = TW.tram.nextStopAhead(world, tram.s + 3);
  assert.equal(TW.tram.targetStop(tram, world).idx, expected.idx);
  assert.notEqual(expected.idx, wanted.idx);
});

test('letters: seven original tide-letters with poems targeting seven distinct landmarks', () => {
  assert.equal(TW.letters.LETTERS.length, 7);
  assert.equal(new Set(TW.letters.LETTERS.map((l) => l.id)).size, 7);
  assert.equal(new Set(TW.letters.LETTERS.map((l) => l.landmarkId)).size, 7);
  for (const l of TW.letters.LETTERS) {
    const lm = TW.findLandmark(world, l.landmarkId);
    assert.ok(lm, `missing landmark ${l.landmarkId}`);
    assert.equal(lm.letter, l.id);
    assert.equal(l.poem.split('\n').length, 2);
    assert.ok(l.poem.length > 20);
    assert.ok(l.to.length > 5);
  }
});

test('letters: delivery is one-time, updates progress and completes after seven', () => {
  const delivered = TW.letters.createDelivered();
  assert.equal(TW.letters.deliveredCount(delivered), 0);
  const first = TW.letters.LETTERS[0];
  const got = TW.letters.deliverLetter(delivered, first.id);
  assert.equal(got.id, first.id);
  assert.equal(TW.letters.deliverLetter(delivered, first.id), null, 'no double delivery');
  assert.equal(TW.letters.deliveredCount(delivered), 1);
  for (const l of TW.letters.LETTERS.slice(1)) TW.letters.deliverLetter(delivered, l.id);
  assert.equal(TW.letters.deliveredCount(delivered), 7);
  assert.equal(TW.letters.progressSummary(delivered).done, true);
  assert.equal(TW.letters.remainingLetters(delivered).length, 0);
});

test('letters: deliverableAt matches landmark radius and target selection cycles', () => {
  const delivered = TW.letters.createDelivered();
  const lm = TW.findLandmark(world, 'bell');
  const state = { player: { x: lm.x, y: lm.y }, delivered, targetId: null };
  const deliv = TW.letters.deliverableAt(state.player, world, delivered);
  assert.equal(deliv.letter.id, 'bell');
  assert.equal(deliv.landmark.id, 'bell');
  const target = TW.letters.currentTarget(state, world);
  assert.equal(target.id, 'bell');
  const cyc = TW.letters.cycleTarget(state, world);
  assert.notEqual(cyc.id, 'bell');
  TW.letters.deliverLetter(delivered, 'bell');
  assert.equal(TW.letters.deliverableAt(state.player, world, delivered), null);
  assert.equal(TW.letters.setTarget(state, 'bell'), false);
  assert.equal(TW.letters.setTarget(state, 'light'), true);
});

test('camera: follows the focus, clamps to the world and maps screen center correctly', () => {
  const cam = TW.camera.createCamera(world.start.x, world.start.y, 0.94);
  TW.camera.clampCameraToWorld(cam, world, 0.94);
  const c = TW.camera.worldToScreen(cam, cam.x, cam.y);
  assert.ok(Math.abs(c.x - 640) < 0.001);
  assert.ok(Math.abs(c.y - 360) < 0.001);
  const dt = 1 / 60;
  for (let i = 0; i < 300; i++) {
    TW.camera.updateCamera(cam, { x: 300, y: 300 }, { x: -1, y: -1 }, dt, world, { riding: false });
  }
  const halfW = 1280 / (2 * cam.zoom);
  const halfH = 720 / (2 * cam.zoom);
  assert.ok(cam.x >= halfW - 0.01 && cam.x <= world.w - halfW + 0.01);
  assert.ok(cam.y >= halfH - 0.01 && cam.y <= world.h - halfH + 0.01);
  TW.camera.snapCamera(cam, 100, 100, 0.86, world);
  assert.ok(cam.x >= halfW, 'snap clamps too');
});

console.log(`\nALL ${passed} NODE TESTS PASSED`);
