// THE TIDE-WRITER — the harbor world: islands, boardwalks, tidal causeways,
// tide-tram loop, nine landmarks and deterministic scenery, plus pure geometry queries.
(function () {
  'use strict';
  const TW = globalThis.TideWriter = globalThis.TideWriter || {};
  const C = () => TW.CONFIG;

  const ISLAND_DATA = [
    { id: 'west', x: 500, y: 840, rx: 250, ry: 320, wobble: 0.4, grass: 0.58 },
    { id: 'northwest', x: 600, y: 290, rx: 150, ry: 120, wobble: 1.7, grass: 0.52 },
    { id: 'north', x: 1120, y: 340, rx: 270, ry: 180, wobble: 2.5, grass: 0.55 },
    { id: 'northeast', x: 1750, y: 460, rx: 260, ry: 200, wobble: 3.3, grass: 0.5 },
    { id: 'east', x: 2050, y: 1010, rx: 230, ry: 250, wobble: 4.1, grass: 0.45 },
    { id: 'southeast', x: 1650, y: 1340, rx: 250, ry: 160, wobble: 4.9, grass: 0.4 },
    { id: 'south', x: 1050, y: 1360, rx: 280, ry: 170, wobble: 5.6, grass: 0.48 },
    { id: 'southwest', x: 470, y: 1340, rx: 210, ry: 160, wobble: 0.9, grass: 0.35 },
    { id: 'shoal', x: 1180, y: 830, rx: 96, ry: 66, wobble: 2.1, grass: 0.2 },
  ];

  const LANDMARK_DATA = [
    { id: 'postoffice', name: 'Post Office', subtitle: 'Tide-Post', x: 500, y: 812, kind: 'postoffice', letter: null },
    { id: 'bell', name: 'Bell Dock', subtitle: 'Harbor Bell', x: 742, y: 1054, kind: 'bell', letter: 'bell' },
    { id: 'watch', name: 'Tidewatch Pavilion', subtitle: 'Look-Out', x: 608, y: 286, kind: 'pavilion', letter: 'watch' },
    { id: 'light', name: 'Lighthouse Point', subtitle: 'Moth Lamp', x: 1120, y: 326, kind: 'lighthouse', letter: 'light' },
    { id: 'mill', name: 'Tide Mill', subtitle: 'Sail & Wheel', x: 1740, y: 452, kind: 'mill', letter: 'mill' },
    { id: 'glass', name: 'Glassworks', subtitle: 'Kiln Glow', x: 2056, y: 1000, kind: 'glass', letter: 'glass' },
    { id: 'drydock', name: 'Old Drydock', subtitle: 'Keel Cradle', x: 1672, y: 1350, kind: 'drydock', letter: 'drydock' },
    { id: 'kite', name: 'Kite Strand', subtitle: 'Wind Beach', x: 1078, y: 1382, kind: 'kite', letter: 'kite' },
    { id: 'salt', name: 'Salt Barn', subtitle: 'White Store', x: 470, y: 1370, kind: 'salt', letter: null },
  ];

  const BOARDWALK_DATA = [
    { id: 'bw-west-nw', name: 'Gull Stair', ax: 560, ay: 540, bx: 600, by: 420, w: 54 },
    { id: 'bw-nw-north', name: 'Vane Walk', ax: 720, ay: 300, bx: 900, by: 300, w: 52 },
    { id: 'bw-north-ne', name: 'Miller Bridge', ax: 1350, ay: 330, bx: 1540, by: 440, w: 52 },
    { id: 'bw-ne-east', name: 'Furnace Span', ax: 1930, ay: 630, bx: 1990, by: 800, w: 52 },
    { id: 'bw-east-se', name: 'Cradle Bridge', ax: 1920, ay: 1140, bx: 1880, by: 1270, w: 52 },
    { id: 'bw-se-south', name: 'Kite Boardwalk', ax: 1420, ay: 1400, bx: 1300, by: 1410, w: 52 },
    { id: 'bw-south-sw', name: 'Salt Walk', ax: 800, ay: 1400, bx: 660, by: 1390, w: 52 },
    { id: 'bw-sw-west', name: 'Barn Stair', ax: 500, ay: 1200, bx: 510, by: 1150, w: 54 },
    { id: 'bw-bell-pier', name: 'Bell Pier', ax: 648, ay: 1008, bx: 790, by: 1070, w: 64 },
  ];

  const CAUSEWAY_DATA = [
    { id: 'cw-west', name: 'Bellsand Cut', ax: 730, ay: 700, bx: 1105, by: 805, w: 46 },
    { id: 'cw-north', name: 'Lantern Knee', ax: 1200, ay: 775, bx: 1170, by: 500, w: 44 },
    { id: 'cw-mill', name: 'Mill Shoal', ax: 1260, ay: 800, bx: 1525, by: 545, w: 44 },
    { id: 'cw-south', name: 'Kite Shoal', ax: 1210, ay: 885, bx: 1120, by: 1210, w: 46 },
    { id: 'cw-salt', name: 'Salt Cut', ax: 650, ay: 1070, bx: 860, by: 1290, w: 44 },
    { id: 'cw-glass', name: 'Glass Run', ax: 1255, ay: 850, bx: 1840, by: 965, w: 44 },
  ];

  const TRAM_STOP_DATA = [
    { id: 'halt-post', name: 'Post Office Halt', x: 600, y: 860 },
    { id: 'halt-light', name: 'Lighthouse Halt', x: 1030, y: 482 },
    { id: 'halt-glass', name: 'Glassworks Halt', x: 1938, y: 978 },
    { id: 'halt-kite', name: 'Kite Strand Halt', x: 1142, y: 1238 },
  ];

  const TRAM_WAYPOINTS = [
    [600, 860], [652, 742], [744, 620], [884, 540], [1030, 482],
    [1180, 472], [1350, 512], [1508, 600], [1642, 722], [1780, 862],
    [1938, 978], [1882, 1148], [1758, 1220], [1580, 1240], [1400, 1252],
    [1142, 1238], [978, 1188], [858, 1100], [742, 1010], [652, 940],
  ];

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function dist2(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; }
  function dist(ax, ay, bx, by) { return Math.sqrt(dist2(ax, ay, bx, by)); }

  function makeIslandShape(isl) {
    const pts = [];
    const n = 40;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const wob = 1 + 0.055 * Math.sin(a * 3 + isl.wobble) + 0.035 * Math.sin(a * 5 + isl.wobble * 2.3);
      pts.push([isl.x + Math.cos(a) * isl.rx * 1.02 * wob, isl.y + Math.sin(a) * isl.ry * 1.02 * wob]);
    }
    return pts;
  }

  function capsuleInfo(x, y, seg) {
    const dx = seg.bx - seg.ax, dy = seg.by - seg.ay;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((x - seg.ax) * dx + (y - seg.ay) * dy) / len2;
    t = clamp(t, 0, 1);
    const px = seg.ax + dx * t, py = seg.ay + dy * t;
    return { t, px, py, d: Math.sqrt((x - px) * (x - px) + (y - py) * (y - py)), dx: dx, dy: dy, len: Math.sqrt(len2) };
  }

  function onCapsule(x, y, seg) {
    return capsuleInfo(x, y, seg).d <= (seg.w || 44) * 0.5;
  }

  function onIsland(x, y, world) {
    for (const isl of world.islands) {
      const nx = (x - isl.x) / isl.rx, ny = (y - isl.y) / isl.ry;
      if (nx * nx + ny * ny <= 1) return isl;
    }
    return null;
  }

  function onBoardwalk(x, y, world) {
    for (const bw of world.boardwalks) {
      if (onCapsule(x, y, bw)) return bw;
    }
    return null;
  }

  function onCauseway(x, y, world) {
    for (const cw of world.causeways) {
      if (onCapsule(x, y, cw)) return cw;
    }
    return null;
  }

  function causewayAt(x, y, world) {
    return onCauseway(x, y, world);
  }

  function isSafeGround(x, y, world) {
    return !!(onIsland(x, y, world) || onBoardwalk(x, y, world));
  }

  function surfaceAt(x, y, world) {
    if (onBoardwalk(x, y, world)) return 'boardwalk';
    if (onIsland(x, y, world)) return 'sand';
    if (onCauseway(x, y, world)) return 'causeway';
    return 'water';
  }

  function isWalkable(x, y, world, causewayOpen) {
    if (onIsland(x, y, world) || onBoardwalk(x, y, world)) return true;
    if (onCauseway(x, y, world)) return !!causewayOpen;
    return false;
  }

  function nearestWalkablePoint(x, y, world, causewayOpen) {
    if (isWalkable(x, y, world, causewayOpen)) return { x, y };
    let best = null, bestD = Infinity;
    for (const isl of world.islands) {
      const dx = x - isl.x, dy = y - isl.y;
      const k = Math.sqrt((dx * dx) / (isl.rx * isl.rx) + (dy * dy) / (isl.ry * isl.ry));
      if (k > 0) {
        const px = isl.x + dx / k * 0.9, py = isl.y + dy / k * 0.9;
        const d = dist2(x, y, px, py);
        if (d < bestD) { bestD = d; best = { x: px, y: py }; }
      }
    }
    for (const seg of world.boardwalks.concat(causewayOpen ? world.causeways : [])) {
      const ci = capsuleInfo(x, y, seg);
      const d = dist2(x, y, ci.px, ci.py);
      if (d < bestD) { bestD = d; best = { x: ci.px, y: ci.py }; }
    }
    return best || { x: 500, y: 820 };
  }

  // Closed Catmull-Rom loop sampled by arc length, shared by the tram and the map.
  function buildClosedPath(points, step) {
    const dense = [];
    const n = points.length;
    const sub = 22;
    for (let i = 0; i < n; i++) {
      const p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
      for (let j = 0; j < sub; j++) {
        const t = j / sub, t2 = t * t, t3 = t2 * t;
        const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
        const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
        dense.push({ x, y });
      }
    }
    dense.push({ x: dense[0].x, y: dense[0].y });
    const cum = [0];
    for (let i = 1; i < dense.length; i++) {
      cum.push(cum[i - 1] + dist(dense[i - 1].x, dense[i - 1].y, dense[i].x, dense[i].y));
    }
    const total = cum[cum.length - 1];
    const count = Math.max(64, Math.round(total / (step || 6)));
    const samples = [];
    let seg = 0;
    for (let i = 0; i < count; i++) {
      const s = (i / count) * total;
      while (seg < cum.length - 2 && cum[seg + 1] < s) seg++;
      const span = cum[seg + 1] - cum[seg] || 1;
      const f = (s - cum[seg]) / span;
      const a = dense[seg], b = dense[seg + 1];
      samples.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, s });
    }
    const path = { samples, length: total };
    for (let i = 0; i < count; i++) {
      const prev = samples[(i - 1 + count) % count], next = samples[(i + 1) % count];
      const dx = next.x - prev.x, dy = next.y - prev.y;
      const l = Math.hypot(dx, dy) || 1;
      samples[i].tx = dx / l;
      samples[i].ty = dy / l;
      samples[i].heading = Math.atan2(dy, dx);
    }
    return path;
  }

  function wrapS(s, length) {
    let v = s % length;
    if (v < 0) v += length;
    return v;
  }

  function pathIndexAt(path, s) {
    const total = path.length;
    const u = wrapS(s, total) / total;
    const f = u * path.samples.length;
    const i0 = Math.floor(f) % path.samples.length;
    const i1 = (i0 + 1) % path.samples.length;
    return { i0, i1, f: f - Math.floor(f) };
  }

  function pathPointAt(path, s) {
    const { i0, i1, f } = pathIndexAt(path, s);
    const a = path.samples[i0], b = path.samples[i1];
    const heading = a.heading + Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading)) * f;
    return {
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      heading,
      tx: a.tx + (b.tx - a.tx) * f,
      ty: a.ty + (b.ty - a.ty) * f,
    };
  }

  function projectPointOnPath(path, x, y) {
    let best = 0, bestD = Infinity;
    for (const smp of path.samples) {
      const d = dist2(x, y, smp.x, smp.y);
      if (d < bestD) { bestD = d; best = smp.s; }
    }
    return best;
  }

  function generateDecorations(islands, rng) {
    const rocks = [], tufts = [], shells = [], buoys = [], reeds = [], flowers = [];
    for (const isl of islands) {
      if (isl.id === 'shoal') continue;
      const count = Math.round((isl.rx * isl.ry) / 5200);
      for (let i = 0; i < count; i++) {
        const a = rng() * Math.PI * 2;
        const r = 0.35 + rng() * 0.58;
        const x = isl.x + Math.cos(a) * isl.rx * r;
        const y = isl.y + Math.sin(a) * isl.ry * r;
        const kind = rng();
        if (kind < 0.38) rocks.push({ x, y, r: 5 + rng() * 11, tone: rng() });
        else if (kind < 0.68) tufts.push({ x, y, h: 7 + rng() * 9, n: 3 + Math.floor(rng() * 3), phase: rng() * 6.28 });
        else if (kind < 0.82) {
          const fc = rng();
          flowers.push({ x, y, r: 2.2 + rng() * 1.8, phase: rng() * 6.28, color: fc < 0.5 ? 'coral' : fc < 0.82 ? 'cream' : 'amber' });
        }
        else if (kind < 0.94) shells.push({ x, y, r: 3 + rng() * 2.6, color: rng() < 0.5 ? 'coral' : 'cream' });
        else reeds.push({ x, y, h: 12 + rng() * 10, phase: rng() * 6.28 });
      }
    }
    const buoySpots = [
      [860, 720], [1400, 760], [1610, 1010], [1300, 1080], [930, 1010],
      [2050, 620], [300, 1060], [1820, 760], [760, 1210], [1450, 560], [2210, 1380], [260, 760],
    ];
    for (const [x, y] of buoySpots) buoys.push({ x, y, phase: rng() * 6.28, color: rng() < 0.5 ? 'coral' : 'amber' });
    const farRocks = [
      { x: 2230, y: 250, s: 1.2 }, { x: 2320, y: 760, s: 1.5 }, { x: 2210, y: 1440, s: 1.1 },
      { x: 130, y: 330, s: 1.3 }, { x: 95, y: 1010, s: 1.5 }, { x: 1280, y: 1545, s: 1.0 }, { x: 830, y: 85, s: 1.3 },
    ];
    // Small moored skiffs in open water — pure scenery, never blockers.
    const boatSpots = [
      [850, 640, 'coral', -0.25], [1340, 1010, 'teal', 0.4], [760, 1280, 'amber', 0.12],
      [2280, 1200, 'amber', -0.3], [1480, 1490, 'coral', 0.15], [1300, 150, 'teal', -0.1],
    ];
    const boats = boatSpots.map(([x, y, color, angle]) => ({ x, y, color, angle, phase: rng() * 6.28 }));
    const lampPosts = [];
    for (const seg of BOARDWALK_DATA) {
      const len = Math.hypot(seg.bx - seg.ax, seg.by - seg.ay);
      const n = Math.max(1, Math.round(len / 120));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const px = seg.ax + (seg.bx - seg.ax) * t;
        const py = seg.ay + (seg.by - seg.ay) * t;
        const nx = -(seg.by - seg.ay) / (len || 1), ny = (seg.bx - seg.ax) / (len || 1);
        lampPosts.push({ x: px + nx * (seg.w * 0.5 + 5), y: py + ny * (seg.w * 0.5 + 5), phase: rng() * 6.28 });
      }
    }
    return { rocks, tufts, shells, buoys, reeds, flowers, boats, farRocks, lampPosts };
  }

  function buildWorld() {
    const islands = ISLAND_DATA.map((d) => Object.assign({}, d, { shape: makeIslandShape(d) }));
    const landmarks = LANDMARK_DATA.map((d) => Object.assign({}, d));
    const boardwalks = BOARDWALK_DATA.map((d) => Object.assign({}, d));
    const causeways = CAUSEWAY_DATA.map((d) => Object.assign({}, d));
    const tramPath = buildClosedPath(TRAM_WAYPOINTS, 6);
    const tramStops = TRAM_STOP_DATA.map((d) => Object.assign({}, d, {
      s: projectPointOnPath(tramPath, d.x, d.y),
    })).sort((a, b) => a.s - b.s).map((st, idx) => Object.assign(st, { idx }));
    const rng = mulberry32(20261224);
    const decor = generateDecorations(islands, rng);
    const world = {
      w: C().WORLD_W,
      h: C().WORLD_H,
      islands,
      landmarks,
      boardwalks,
      causeways,
      tramWaypoints: TRAM_WAYPOINTS,
      tramPath,
      tramStops,
      decor,
      start: { x: 500, y: 840 },
    };
    return world;
  }

  function findLandmark(world, id) {
    return world.landmarks.find((l) => l.id === id) || null;
  }

  function findLandmarkAt(world, x, y, radius) {
    let best = null, bestD = radius * radius;
    for (const lm of world.landmarks) {
      const d = dist2(x, y, lm.x, lm.y);
      if (d <= bestD) { bestD = d; best = lm; }
    }
    return best;
  }

  function findStationAt(world, x, y, radius) {
    let best = null, bestD = radius * radius;
    for (const st of world.tramStops) {
      const d = dist2(x, y, st.x, st.y);
      if (d <= bestD) { bestD = d; best = st; }
    }
    return best;
  }

  function findNearCauseway(world, x, y, radius) {
    let best = null, bestD = radius;
    for (const cw of world.causeways) {
      const ci = capsuleInfo(x, y, cw);
      const d = ci.d - cw.w * 0.5;
      if (d < bestD) { bestD = d; best = { causeway: cw, info: ci, edgeDistance: d }; }
    }
    return best;
  }

  function islandContaining(world, x, y) { return onIsland(x, y, world); }

  TW.WORLD_UTIL = { clamp, dist, dist2, capsuleInfo, wrapS, mulberry32 };
  TW.buildWorld = buildWorld;
  TW.findLandmark = findLandmark;
  TW.findLandmarkAt = findLandmarkAt;
  TW.findStationAt = findStationAt;
  TW.findNearCauseway = findNearCauseway;
  TW.geometry = {
    onIsland, onBoardwalk, onCauseway, causewayAt, isSafeGround, surfaceAt,
    isWalkable, nearestWalkablePoint, onCapsule, capsuleInfo,
    pathPointAt, projectPointOnPath, wrapS,
  };
})();
