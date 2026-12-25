// THE TIDE-WRITER — the dusk harbor painter: sea, islands, boardwalks, causeways,
// tram trestle, nine landmarks, the postbird, the tide-tram, particles and light.
(function () {
  'use strict';
  const TW = globalThis.TideWriter = globalThis.TideWriter || {};
  const C = () => TW.CONFIG;
  const G = () => TW.geometry;

  const FONT_DISPLAY = "'DejaVu Serif', Georgia, serif";
  const FONT_SANS = "'DejaVu Sans', 'Trebuchet MS', sans-serif";

  let cachedWaves = null;
  function getWaves() {
    if (cachedWaves) return cachedWaves;
    const rng = TW.WORLD_UTIL.mulberry32(77123);
    const list = [];
    for (let i = 0; i < 340; i++) {
      list.push({
        x: rng() * 2480 - 40,
        y: rng() * 1680 - 40,
        len: 12 + rng() * 24,
        phase: rng() * Math.PI * 2,
        speed: 0.35 + rng() * 0.5,
        alpha: 0.09 + rng() * 0.14,
      });
    }
    cachedWaves = list;
    return list;
  }

  let cachedGlints = null;
  function getGlints() {
    if (cachedGlints) return cachedGlints;
    const rng = TW.WORLD_UTIL.mulberry32(48151);
    const list = [];
    for (let i = 0; i < 170; i++) {
      list.push({
        x: rng() * 2460 - 30,
        y: rng() * 1660 - 30,
        len: 4 + rng() * 10,
        phase: rng() * Math.PI * 2,
        speed: 0.7 + rng() * 1.2,
        alpha: 0.14 + rng() * 0.26,
      });
    }
    cachedGlints = list;
    return list;
  }

  let cachedFireflies = null;
  let cachedFirefliesWorld = null;
  function getFireflies(world) {
    if (cachedFireflies && cachedFirefliesWorld === world) return cachedFireflies;
    const rng = TW.WORLD_UTIL.mulberry32(92537);
    const list = [];
    if (world) {
      for (const isl of world.islands) {
        if (isl.id === 'shoal') continue;
        for (let i = 0; i < 4; i++) {
          const a = rng() * Math.PI * 2;
          const r = 0.78 + rng() * 0.34;
          list.push({
            x: isl.x + Math.cos(a) * isl.rx * r,
            y: isl.y + Math.sin(a) * isl.ry * r,
            phase: rng() * Math.PI * 2,
            speed: 0.5 + rng() * 0.8,
            lift: 4 + rng() * 12,
          });
        }
      }
    }
    cachedFireflies = list;
    cachedFirefliesWorld = world;
    return list;
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function glow(ctx, x, y, r, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(0.45, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSea(ctx, game, cam, time) {
    const P = C().COLORS;
    const grd = ctx.createLinearGradient(0, 0, 0, C().VIEW_H);
    grd.addColorStop(0, '#0a2f42');
    grd.addColorStop(0.55, P.seaMid);
    grd.addColorStop(1, '#0c3a4d');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, C().VIEW_W, C().VIEW_H);

    ctx.save();
    TW.camera.applyCameraTransform(ctx, cam);
    const vis = TW.camera.visibleRect(cam, { w: C().WORLD_W, h: C().WORLD_H }, 80);

    // warm dusk reflection band near the top of the harbor
    const sheen = ctx.createLinearGradient(0, 0, 0, 520);
    sheen.addColorStop(0, 'rgba(255,170,105,0.16)');
    sheen.addColorStop(1, 'rgba(255,170,105,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, C().WORLD_W, 520);

    // drifting wave marks
    ctx.lineCap = 'round';
    for (const w of getWaves()) {
      if (w.x < vis.left - 40 || w.x > vis.right + 40 || w.y < vis.top - 40 || w.y > vis.bottom + 40) continue;
      const dx = Math.sin(time * w.speed + w.phase) * 10;
      const dy = Math.cos(time * w.speed * 0.7 + w.phase) * 3;
      ctx.strokeStyle = `rgba(169,217,207,${w.alpha})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(w.x + dx - w.len * 0.5, w.y + dy);
      ctx.quadraticCurveTo(w.x + dx, w.y + dy - 5, w.x + dx + w.len * 0.5, w.y + dy);
      ctx.stroke();
    }

    // crisp sun glints catching the swell (warmer toward the northern sunset)
    for (const gl of getGlints()) {
      if (gl.x < vis.left - 30 || gl.x > vis.right + 30 || gl.y < vis.top - 30 || gl.y > vis.bottom + 30) continue;
      const tw = 0.5 + 0.5 * Math.sin(time * gl.speed + gl.phase);
      if (tw < 0.22) continue;
      const warm = Math.max(0, 1 - gl.y / 1300);
      const dx = Math.sin(time * gl.speed * 0.6 + gl.phase) * 5;
      ctx.strokeStyle = warm > 0.35
        ? `rgba(255,228,170,${gl.alpha * tw * (0.55 + warm * 0.55)})`
        : `rgba(214,240,230,${gl.alpha * tw * 0.8})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(gl.x + dx - gl.len * 0.5, gl.y);
      ctx.lineTo(gl.x + dx + gl.len * 0.5, gl.y);
      ctx.stroke();
    }

    // far rock stacks in open water
    for (const rk of game.world.decor.farRocks) {
      drawRockStack(ctx, rk.x, rk.y, rk.s, time);
    }
    ctx.restore();
  }

  function drawRockStack(ctx, x, y, s, time) {
    const bob = Math.sin(time * 0.8 + x) * 1.5;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(169,217,207,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 46, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c4854';
    ctx.strokeStyle = '#0c2a34';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-28, 10); ctx.lineTo(-16, -26); ctx.lineTo(-4, -34);
    ctx.lineTo(8, -18); ctx.lineTo(22, -28); ctx.lineTo(32, 8); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(120,177,170,0.35)';
    ctx.beginPath();
    ctx.moveTo(-16, -26); ctx.lineTo(-4, -34); ctx.lineTo(0, -10); ctx.lineTo(-12, 2); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawIslands(ctx, game, time, tide) {
    const P = C().COLORS;
    ctx.save();
    for (const isl of game.world.islands) {
      // shallow-water halos
      ctx.fillStyle = 'rgba(42,133,128,0.30)';
      ctx.beginPath();
      ctx.ellipse(isl.x, isl.y + 4, isl.rx + 46, isl.ry + 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(70,160,148,0.22)';
      ctx.beginPath();
      ctx.ellipse(isl.x, isl.y + 2, isl.rx + 22, isl.ry + 18, 0, 0, Math.PI * 2);
      ctx.fill();

      // foam ring
      ctx.save();
      ctx.strokeStyle = `rgba(214,240,230,${0.35 + (tide.level > 0.6 ? 0.12 : 0)})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([16, 12]);
      ctx.lineDashOffset = -time * 9;
      ctx.beginPath();
      isl.shape.forEach((p, i) => {
        const px = isl.x + (p[0] - isl.x) * 1.085;
        const py = isl.y + (p[1] - isl.y) * 1.085;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.stroke();
      // solid foam lip hugging the wet sand
      ctx.strokeStyle = `rgba(230,248,238,${0.28 + 0.1 * Math.sin(time * 1.4 + isl.x)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([22, 7, 4, 7]);
      ctx.lineDashOffset = time * 5;
      ctx.beginPath();
      isl.shape.forEach((p, i) => {
        const px = isl.x + (p[0] - isl.x) * 1.035;
        const py = isl.y + (p[1] - isl.y) * 1.035;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // island shadow
      ctx.save();
      ctx.translate(7, 11);
      ctx.fillStyle = 'rgba(6,26,34,0.35)';
      ctx.beginPath();
      isl.shape.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // sand body
      ctx.beginPath();
      isl.shape.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
      ctx.closePath();
      ctx.fillStyle = isl.id === 'shoal' ? P.sandDark : P.sand;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = P.woodDark;
      ctx.globalAlpha = 0.55;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // wet sand inner rim
      ctx.save();
      ctx.clip();
      // sun-warmed sand speckle and tiny shell pits, deterministic per island
      {
        const rng = TW.WORLD_UTIL.mulberry32(4242 + Math.round(isl.x + isl.y));
        for (let i = 0; i < 46; i++) {
          const sx = isl.x + (rng() * 2 - 1) * isl.rx;
          const sy = isl.y + (rng() * 2 - 1) * isl.ry;
          ctx.fillStyle = i % 3 === 0 ? 'rgba(246,236,210,0.34)' : 'rgba(122,88,58,0.14)';
          ctx.beginPath();
          ctx.arc(sx, sy, 1 + rng() * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = 'rgba(199,166,118,0.75)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      isl.shape.forEach((p, i) => {
        const px = isl.x + (p[0] - isl.x) * 0.86;
        const py = isl.y + (p[1] - isl.y) * 0.86;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.stroke();

      // grassy interior
      ctx.beginPath();
      isl.shape.forEach((p, i) => {
        const px = isl.x + (p[0] - isl.x) * isl.grass;
        const py = isl.y + (p[1] - isl.y) * isl.grass;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = isl.id === 'shoal' ? '#c2a56f' : P.grass;
      ctx.fill();
      if (isl.id !== 'shoal') {
        ctx.fillStyle = P.grassDark;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        isl.shape.forEach((p, i) => {
          const px = isl.x + (p[0] - isl.x) * isl.grass * 0.72;
          const py = isl.y + 14 + (p[1] - isl.y) * isl.grass * 0.62;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      // sandy clearings around landmarks
      for (const lm of game.world.landmarks) {
        if ((lm.x - isl.x) * (lm.x - isl.x) / (isl.rx * isl.rx) + (lm.y - isl.y) * (lm.y - isl.y) / (isl.ry * isl.ry) < 0.92) {
          ctx.fillStyle = 'rgba(231,211,168,0.82)';
          ctx.beginPath();
          ctx.ellipse(lm.x, lm.y + 8, 66, 36, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCauseways(ctx, game, time, tide) {
    const P = C().COLORS;
    for (const cw of game.world.causeways) {
      const open = tide.open;
      const dx = cw.bx - cw.ax, dy = cw.by - cw.ay;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      ctx.save();
      ctx.lineCap = 'round';
      if (open) {
        // exposed wet sandbar path
        ctx.strokeStyle = 'rgba(6,26,34,0.28)';
        ctx.lineWidth = cw.w + 14;
        ctx.beginPath(); ctx.moveTo(cw.ax + 5, cw.ay + 9); ctx.lineTo(cw.bx + 5, cw.by + 9); ctx.stroke();
        ctx.strokeStyle = P.sandWet;
        ctx.lineWidth = cw.w + 6;
        ctx.beginPath(); ctx.moveTo(cw.ax, cw.ay); ctx.lineTo(cw.bx, cw.by); ctx.stroke();
        ctx.strokeStyle = P.sandDark;
        ctx.lineWidth = cw.w - 6;
        ctx.beginPath(); ctx.moveTo(cw.ax, cw.ay); ctx.lineTo(cw.bx, cw.by); ctx.stroke();
        ctx.strokeStyle = 'rgba(246,236,210,0.5)';
        ctx.lineWidth = cw.w - 22;
        ctx.setLineDash([8, 14]);
        ctx.beginPath(); ctx.moveTo(cw.ax, cw.ay); ctx.lineTo(cw.bx, cw.by); ctx.stroke();
        ctx.setLineDash([]);
      } else {
        // drowned path: ghostly strip under the water
        ctx.strokeStyle = 'rgba(169,217,207,0.16)';
        ctx.lineWidth = cw.w + 8;
        ctx.setLineDash([10, 16]);
        ctx.beginPath(); ctx.moveTo(cw.ax, cw.ay); ctx.lineTo(cw.bx, cw.by); ctx.stroke();
        ctx.setLineDash([]);
        // lapping foam on waterline
        for (let i = 1; i <= 4; i++) {
          const t = i / 5;
          const fx = cw.ax + dx * t, fy = cw.ay + dy * t;
          const pulse = 0.5 + 0.5 * Math.sin(time * 1.6 + i * 1.7);
          ctx.strokeStyle = `rgba(214,240,230,${0.22 + pulse * 0.22})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(fx, fy, cw.w * 0.42, 8 + pulse * 3, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // causeway marker posts along both edges
      const posts = Math.max(2, Math.round(len / 86));
      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const px = cw.ax + dx * t, py = cw.ay + dy * t;
        for (const side of [-1, 1]) {
          const ox = px + nx * side * (cw.w * 0.5 + 3);
          const oy = py + ny * side * (cw.w * 0.5 + 3);
          ctx.fillStyle = 'rgba(6,26,34,0.3)';
          ctx.beginPath(); ctx.ellipse(ox + 3, oy + 5, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = open ? P.wood : P.woodDark;
          ctx.strokeStyle = P.woodShadow;
          ctx.lineWidth = 2;
          ctx.beginPath();
          roundRect(ctx, ox - 4, oy - 18, 8, 24, 2);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = open ? P.amber : P.coral;
          ctx.beginPath(); ctx.arc(ox, oy - 21, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  function drawBoardwalks(ctx, game, time) {
    const P = C().COLORS;
    for (const bw of game.world.boardwalks) {
      const dx = bw.bx - bw.ax, dy = bw.by - bw.ay;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const nx = -uy, ny = ux;
      ctx.save();
      ctx.lineCap = 'round';
      // shadow
      ctx.strokeStyle = 'rgba(6,26,34,0.32)';
      ctx.lineWidth = bw.w + 8;
      ctx.beginPath(); ctx.moveTo(bw.ax + 6, bw.ay + 10); ctx.lineTo(bw.bx + 6, bw.by + 10); ctx.stroke();
      // dark edge
      ctx.strokeStyle = P.woodDark;
      ctx.lineWidth = bw.w + 6;
      ctx.beginPath(); ctx.moveTo(bw.ax, bw.ay); ctx.lineTo(bw.bx, bw.by); ctx.stroke();
      // deck
      ctx.strokeStyle = P.wood;
      ctx.lineWidth = bw.w;
      ctx.beginPath(); ctx.moveTo(bw.ax, bw.ay); ctx.lineTo(bw.bx, bw.by); ctx.stroke();
      // planks
      ctx.strokeStyle = 'rgba(87,56,41,0.55)';
      ctx.lineWidth = 2;
      const step = 15;
      for (let s = 6; s < len; s += step) {
        const px = bw.ax + ux * s, py = bw.ay + uy * s;
        ctx.beginPath();
        ctx.moveTo(px - nx * bw.w * 0.44, py - ny * bw.w * 0.44);
        ctx.lineTo(px + nx * bw.w * 0.44, py + ny * bw.w * 0.44);
        ctx.stroke();
      }
      // warm plank highlight
      ctx.strokeStyle = 'rgba(246,236,210,0.14)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bw.ax - nx * 10, bw.ay - ny * 10);
      ctx.lineTo(bw.bx - nx * 10, bw.by - ny * 10);
      ctx.stroke();
      // sagging hand-ropes between the rail posts
      ctx.strokeStyle = 'rgba(246,236,210,0.4)';
      ctx.lineWidth = 1.7;
      for (const side of [-1, 1]) {
        for (let s = 0; s + 46 <= len; s += 46) {
          const a0 = s, b0 = s + 46;
          const ax = bw.ax + ux * a0 + nx * side * (bw.w * 0.5 + 2);
          const ay = bw.ay + uy * a0 + ny * side * (bw.w * 0.5 + 2);
          const bx = bw.ax + ux * b0 + nx * side * (bw.w * 0.5 + 2);
          const by = bw.ay + uy * b0 + ny * side * (bw.w * 0.5 + 2);
          const mx = (ax + bx) / 2, my = (ay + by) / 2 + 3.5;
          ctx.beginPath();
          ctx.moveTo(ax, ay - 8);
          ctx.quadraticCurveTo(mx, my - 5, bx, by - 8);
          ctx.stroke();
        }
      }
      // rail posts
      ctx.fillStyle = P.woodLight;
      ctx.strokeStyle = P.woodShadow;
      ctx.lineWidth = 1.6;
      for (let s = 0; s <= len; s += 46) {
        const px = bw.ax + ux * s, py = bw.ay + uy * s;
        for (const side of [-1, 1]) {
          const ox = px + nx * side * (bw.w * 0.5 + 2);
          const oy = py + ny * side * (bw.w * 0.5 + 2);
          ctx.beginPath();
          roundRect(ctx, ox - 4, oy - 13, 8, 18, 2);
          ctx.fill(); ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function drawTramTrack(ctx, game, time) {
    const P = C().COLORS;
    const path = game.world.tramPath;
    const samples = path.samples;
    const n = samples.length;
    ctx.save();

    // shadow
    ctx.strokeStyle = 'rgba(6,26,34,0.28)';
    ctx.lineWidth = 22;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const s = samples[i % n];
      if (i === 0) ctx.moveTo(s.x + 5, s.y + 11); else ctx.lineTo(s.x + 5, s.y + 11);
    }
    ctx.stroke();

    // trestle posts over water
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const s = samples[i];
      acc += 6;
      if (acc < 54) continue;
      acc = 0;
      const water = G().surfaceAt(s.x, s.y, game.world) === 'water';
      const nx = -s.ty, ny = s.tx;
      for (const side of [-1, 1]) {
        const px = s.x + nx * side * 10, py = s.y + ny * side * 10;
        ctx.strokeStyle = water ? '#3d2a22' : 'rgba(60,42,34,0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px, py + 2);
        ctx.lineTo(px, py + (water ? 20 : 10));
        ctx.stroke();
      }
    }

    // wooden bed
    ctx.strokeStyle = P.woodDark;
    ctx.lineWidth = 24;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const s = samples[i % n];
      if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();
    ctx.strokeStyle = '#7a5236';
    ctx.lineWidth = 17;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const s = samples[i % n];
      if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();

    // sleepers
    ctx.strokeStyle = 'rgba(50,32,25,0.8)';
    ctx.lineWidth = 4;
    let sleeperAcc = 0;
    for (let i = 0; i < n; i++) {
      sleeperAcc += 6;
      if (sleeperAcc < 17) continue;
      sleeperAcc = 0;
      const s = samples[i];
      const nx = -s.ty, ny = s.tx;
      ctx.beginPath();
      ctx.moveTo(s.x - nx * 10, s.y - ny * 10);
      ctx.lineTo(s.x + nx * 10, s.y + ny * 10);
      ctx.stroke();
    }

    // twin brass rails
    for (const side of [-1, 1]) {
      ctx.strokeStyle = P.brass;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const s = samples[i % n];
        const nx = -s.ty, ny = s.tx;
        const px = s.x + nx * side * 5.5, py = s.y + ny * side * 5.5;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStations(ctx, game, time, delivered) {
    const P = C().COLORS;
    for (const st of game.world.tramStops) {
      ctx.save();
      ctx.translate(st.x, st.y);
      // shadow
      ctx.fillStyle = 'rgba(6,26,34,0.3)';
      ctx.beginPath(); ctx.ellipse(5, 8, 44, 22, 0, 0, Math.PI * 2); ctx.fill();
      // round platform
      ctx.fillStyle = P.woodDark;
      ctx.beginPath(); ctx.ellipse(0, 0, 42, 24, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = P.woodLight;
      ctx.beginPath(); ctx.ellipse(0, -2, 37, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = P.woodShadow;
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(-34, i * 7 - 2);
        ctx.lineTo(34, i * 7 - 2);
        ctx.stroke();
      }
      // little signpost
      ctx.strokeStyle = P.woodShadow;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-30, -2); ctx.lineTo(-30, -38); ctx.stroke();
      ctx.fillStyle = P.cream;
      ctx.strokeStyle = P.woodDark;
      ctx.lineWidth = 2;
      roundRect(ctx, -52, -54, 46, 18, 4);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.font = `bold 9px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TRAM', -29, -45);
      // lamp post
      ctx.strokeStyle = P.woodShadow;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(30, -4); ctx.lineTo(30, -42); ctx.stroke();
      glow(ctx, 30, -44, 32, P.amber, 0.5);
      ctx.fillStyle = P.lamp;
      ctx.beginPath(); ctx.arc(30, -44, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawDecor(ctx, game, time) {
    const P = C().COLORS;
    const d = game.world.decor;
    // moored skiffs (scenery only)
    for (const b of d.boats || []) {
      const bob = Math.sin(time * 1.25 + b.phase) * 2.4;
      const rock = Math.sin(time * 0.9 + b.phase * 1.7) * 0.045;
      ctx.save();
      ctx.translate(b.x, b.y + bob);
      // soft water shadow + rocking reflection
      ctx.fillStyle = 'rgba(6,26,34,0.3)';
      ctx.beginPath(); ctx.ellipse(2, 9, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(214,240,230,0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 13, 30, 8, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(b.angle + rock);
      // hull
      const hull = b.color === 'coral' ? P.coral : b.color === 'teal' ? P.teal : P.amber;
      ctx.fillStyle = hull;
      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-28, -2);
      ctx.quadraticCurveTo(-10, -13, 28, -6);
      ctx.quadraticCurveTo(22, 11, 0, 11);
      ctx.quadraticCurveTo(-20, 11, -28, -2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // warm gunwale + bench
      ctx.fillStyle = P.cream;
      ctx.strokeStyle = P.woodDark; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-17, -1); ctx.quadraticCurveTo(0, -7, 18, -2);
      ctx.quadraticCurveTo(12, 4, -12, 4); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = P.woodLight; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-6, -12); ctx.lineTo(8, 10); ctx.stroke();
      // bow lantern
      glow(ctx, 22, -3, 26, P.amber, 0.45);
      ctx.fillStyle = P.lamp;
      ctx.beginPath(); ctx.arc(22, -3, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // rocks
    for (const r of d.rocks) {
      ctx.fillStyle = r.tone < 0.5 ? '#6f7d7c' : '#8a9390';
      ctx.strokeStyle = 'rgba(29,42,51,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r.x - r.r, r.y + r.r * 0.45);
      ctx.lineTo(r.x - r.r * 0.5, r.y - r.r * 0.7);
      ctx.lineTo(r.x + r.r * 0.35, r.y - r.r * 0.85);
      ctx.lineTo(r.x + r.r, r.y + r.r * 0.35);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    // tufts
    ctx.lineCap = 'round';
    for (const t of d.tufts) {
      const sway = Math.sin(time * 1.5 + t.phase) * 2.2;
      ctx.strokeStyle = P.grassDark;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < t.n; i++) {
        const ox = (i - (t.n - 1) / 2) * 4.2;
        ctx.beginPath();
        ctx.moveTo(t.x + ox, t.y + 2);
        ctx.quadraticCurveTo(t.x + ox + sway, t.y - t.h * 0.5, t.x + ox + sway * 1.8, t.y - t.h);
        ctx.stroke();
      }
    }
    // shells
    for (const s of d.shells) {
      ctx.fillStyle = s.color === 'coral' ? P.coral : P.cream;
      ctx.strokeStyle = 'rgba(87,56,41,0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 1.5);
      ctx.lineTo(s.x, s.y);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    // little wildflowers
    for (const f of d.flowers || []) {
      const sway = Math.sin(time * 1.8 + f.phase) * 1.4;
      const col = f.color === 'coral' ? P.coral : f.color === 'amber' ? P.amber : P.cream;
      ctx.save();
      ctx.translate(f.x + sway, f.y);
      ctx.fillStyle = col;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + f.phase;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * f.r * 0.72, Math.sin(a) * f.r * 0.72, f.r * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffdf8e';
      ctx.beginPath(); ctx.arc(0, 0, f.r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // reeds on island rims
    for (const r of d.reeds) {
      const sway = Math.sin(time * 1.2 + r.phase) * 3;
      ctx.strokeStyle = '#7a9c5c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.quadraticCurveTo(r.x + sway * 0.5, r.y - r.h * 0.5, r.x + sway, r.y - r.h);
      ctx.stroke();
      ctx.fillStyle = '#c98a4b';
      ctx.beginPath(); ctx.ellipse(r.x + sway, r.y - r.h, 2.2, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
    // lamp posts along boardwalks
    for (const lp of d.lampPosts) {
      const flick = 0.82 + 0.18 * Math.sin(time * 5 + lp.phase);
      ctx.strokeStyle = P.woodShadow;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(lp.x, lp.y); ctx.lineTo(lp.x, lp.y - 30); ctx.stroke();
      ctx.fillStyle = P.brassDark;
      roundRect(ctx, lp.x - 6, lp.y - 38, 12, 12, 3); ctx.fill();
      glow(ctx, lp.x, lp.y - 32, 50, P.amber, 0.35 * flick);
      ctx.fillStyle = P.lamp;
      ctx.beginPath(); ctx.arc(lp.x, lp.y - 32, 5, 0, Math.PI * 2); ctx.fill();
    }
    // buoys
    for (const b of d.buoys) {
      const bob = Math.sin(time * 1.7 + b.phase) * 3;
      ctx.fillStyle = 'rgba(169,217,207,0.25)';
      ctx.beginPath(); ctx.ellipse(b.x, b.y + 8, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = b.color === 'coral' ? P.coral : P.amber;
      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y + bob, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = P.cream;
      ctx.beginPath(); ctx.arc(b.x, b.y + bob - 2, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ---------- Landmark sprites ----------

  function drawSmoke(ctx, x, y, time, scale) {
    const s = scale || 1;
    for (let i = 0; i < 5; i++) {
      const t = (time * 0.26 + i * 0.2) % 1;
      const alpha = 0.26 * (1 - t);
      const px = x + Math.sin(t * 5 + i * 1.7) * 8 + t * 12;
      const py = y - t * 48 * s;
      ctx.fillStyle = `rgba(246,236,210,${alpha})`;
      ctx.beginPath();
      ctx.ellipse(px, py, (3.5 + t * 8) * s, (3 + t * 6) * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function lampOrDark(ctx, lit, x, y, r, time, phase) {
    if (lit) {
      const flick = 0.85 + 0.15 * Math.sin(time * 4.5 + (phase || 0));
      glow(ctx, x, y, r, C().COLORS.amber, 0.55 * flick);
      ctx.fillStyle = C().COLORS.lamp;
    } else {
      ctx.fillStyle = '#6b6a5d';
    }
    ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2); ctx.fill();
  }

  function drawPostOffice(ctx, lm, lit, time, game) {
    const P = C().COLORS;
    ctx.save();
    ctx.translate(lm.x, lm.y);
    // body
    ctx.fillStyle = P.cream;
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 2.6;
    roundRect(ctx, -42, -66, 84, 66, 4); ctx.fill(); ctx.stroke();
    // crooked teal roof
    ctx.fillStyle = P.teal;
    ctx.beginPath();
    ctx.moveTo(-54, -62); ctx.quadraticCurveTo(-30, -102, 6, -100);
    ctx.quadraticCurveTo(40, -100, 54, -62);
    ctx.quadraticCurveTo(20, -72, -54, -62);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // little brick chimney with a thread of smoke
    ctx.fillStyle = '#9a5f4c'; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.2;
    roundRect(ctx, -34, -102, 13, 30, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c07a5c';
    roundRect(ctx, -37, -104, 19, 6, 2); ctx.fill(); ctx.stroke();
    drawSmoke(ctx, -28, -106, time, 0.7);
    // weathervane bird
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(4, -100); ctx.lineTo(4, -124); ctx.stroke();
    ctx.fillStyle = P.coral;
    ctx.beginPath();
    ctx.moveTo(-4, -124); ctx.quadraticCurveTo(6, -133, 18, -124);
    ctx.quadraticCurveTo(8, -119, -4, -124); ctx.fill(); ctx.stroke();
    // door
    ctx.fillStyle = P.coralDark;
    roundRect(ctx, 10, -40, 22, 40, 3); ctx.fill(); ctx.stroke();
    // round window
    ctx.fillStyle = lit ? P.windowGlow : '#5d6f72';
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(-14, -34, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -46); ctx.lineTo(-14, -22); ctx.moveTo(-26, -34); ctx.lineTo(-2, -34); ctx.stroke();
    // postbox
    ctx.fillStyle = P.coral;
    roundRect(ctx, -48, -28, 17, 28, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.ink; roundRect(ctx, -44, -21, 9, 3, 1); ctx.fill();
    // sign
    ctx.fillStyle = P.cream;
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2;
    roundRect(ctx, -38, -61, 44, 15, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.ink; ctx.font = `bold 9px ${FONT_SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('TIDE POST', -16, -53);
    lampOrDark(ctx, lit, -44, -70, 44, time, 0.3);
    ctx.restore();
  }

  function drawBellDock(ctx, lm, lit, time, game) {
    const P = C().COLORS;
    ctx.save();
    ctx.translate(lm.x, lm.y);
    // cross-beam and posts
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2.6;
    ctx.fillStyle = P.woodDark;
    roundRect(ctx, -34, -92, 12, 92, 3); ctx.fill(); ctx.stroke();
    roundRect(ctx, 22, -92, 12, 92, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.wood;
    roundRect(ctx, -48, -104, 96, 14, 4); ctx.fill(); ctx.stroke();
    // little coral gable roof
    ctx.fillStyle = P.coral;
    ctx.beginPath();
    ctx.moveTo(-56, -104); ctx.lineTo(0, -132); ctx.lineTo(56, -104); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // swinging bell
    const swing = Math.sin(time * 1.8) * 0.16;
    ctx.save();
    ctx.translate(0, -90);
    ctx.rotate(swing);
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 14); ctx.stroke();
    ctx.fillStyle = P.brass;
    ctx.strokeStyle = P.brassDark; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-16, 34); ctx.quadraticCurveTo(-16, 12, 0, 12);
    ctx.quadraticCurveTo(16, 12, 16, 34);
    ctx.lineTo(20, 38); ctx.lineTo(-20, 38); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.brassDark;
    ctx.beginPath(); ctx.arc(0, 42, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // crates
    ctx.fillStyle = P.woodLight; ctx.strokeStyle = P.ink; ctx.lineWidth = 2;
    for (const [cx, cy, s] of [[-46, -18, 16], [-30, -14, 13], [44, -16, 15]]) {
      roundRect(ctx, cx - s / 2, cy - s / 2, s, s, 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - s / 2, cy - s / 2); ctx.lineTo(cx + s / 2, cy + s / 2); ctx.stroke();
    }
    // moored rowboat
    ctx.save();
    ctx.translate(68, 8);
    ctx.fillStyle = P.coral;
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-26, -4); ctx.quadraticCurveTo(0, -12, 28, -6);
    ctx.quadraticCurveTo(22, 12, 0, 12); ctx.quadraticCurveTo(-22, 12, -26, -4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.woodLight;
    ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(16, 2); ctx.lineTo(12, 7); ctx.lineTo(-10, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
    lampOrDark(ctx, lit, -40, -112, 54, time, 1.1);
    lampOrDark(ctx, lit, 40, -112, 54, time, 2.2);
    ctx.restore();
  }

  function drawPavilion(ctx, lm, lit, time, game) {
    const P = C().COLORS;
    ctx.save();
    ctx.translate(lm.x, lm.y);
    // stone base
    ctx.fillStyle = '#9aa39b'; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.6;
    roundRect(ctx, -48, -18, 96, 18, 4); ctx.fill(); ctx.stroke();
    // posts
    ctx.fillStyle = P.woodDark;
    for (let i = 0; i < 5; i++) {
      const px = -38 + i * 19;
      roundRect(ctx, px - 4, -82, 8, 66, 2); ctx.fill(); ctx.stroke();
    }
    // railing
    ctx.strokeStyle = P.wood; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-42, -30); ctx.lineTo(42, -30); ctx.stroke();
    // curved pagoda roof
    ctx.fillStyle = P.tealDeep; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-66, -80);
    ctx.quadraticCurveTo(-40, -106, 0, -112);
    ctx.quadraticCurveTo(40, -106, 66, -80);
    ctx.quadraticCurveTo(44, -72, 22, -76);
    ctx.quadraticCurveTo(0, -70, -22, -76);
    ctx.quadraticCurveTo(-44, -72, -66, -80);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.brass;
    ctx.beginPath(); ctx.arc(0, -114, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // hanging lanterns
    lampOrDark(ctx, lit, -44, -70, 42, time, 0.5);
    lampOrDark(ctx, lit, 0, -66, 42, time, 1.7);
    lampOrDark(ctx, lit, 44, -70, 42, time, 2.9);
    // telescope pointing at sea
    ctx.save();
    ctx.translate(34, -20);
    ctx.strokeStyle = P.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-8, -26); ctx.moveTo(0, 0); ctx.lineTo(8, -26); ctx.moveTo(0, 0); ctx.lineTo(0, -26); ctx.stroke();
    ctx.rotate(-0.45);
    ctx.fillStyle = P.brass;
    roundRect(ctx, -8, -38, 38, 9, 4); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  function drawLighthouse(ctx, lm, lit, time, game) {
    const P = C().COLORS;
    ctx.save();
    ctx.translate(lm.x, lm.y);
    // rocky outcrop
    ctx.fillStyle = '#667472'; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-48, 4); ctx.lineTo(-34, -24); ctx.lineTo(-18, -34); ctx.lineTo(10, -30);
    ctx.lineTo(34, -20); ctx.lineTo(50, 4); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // tapered striped tower
    ctx.beginPath();
    ctx.moveTo(-24, -30); ctx.lineTo(-15, -132); ctx.lineTo(15, -132); ctx.lineTo(24, -30); ctx.closePath();
    ctx.fillStyle = P.cream; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = P.coral;
    for (let i = 0; i < 3; i++) {
      const y0 = -36 - i * 34;
      ctx.fillRect(-30, y0 - 15, 60, 16);
    }
    ctx.restore();
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-24, -30); ctx.lineTo(-15, -132); ctx.lineTo(15, -132); ctx.lineTo(24, -30); ctx.closePath();
    ctx.stroke();
    // door and window
    ctx.fillStyle = P.coralDark; roundRect(ctx, -7, -58, 14, 22, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = lit ? P.windowGlow : '#5d6f72';
    roundRect(ctx, -6, -98, 12, 14, 5); ctx.fill(); ctx.stroke();
    // gallery
    ctx.fillStyle = P.woodDark;
    roundRect(ctx, -25, -142, 50, 10, 3); ctx.fill(); ctx.stroke();
    // lantern room
    ctx.fillStyle = lit ? P.lamp : '#6b7b7d';
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2.4;
    roundRect(ctx, -17, -176, 34, 34, 5); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(29,42,51,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-6, -176); ctx.lineTo(-6, -142); ctx.moveTo(6, -176); ctx.lineTo(6, -142); ctx.stroke();
    // roof cap
    ctx.fillStyle = P.tealDeep; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-22, -176); ctx.lineTo(0, -200); ctx.lineTo(22, -176); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -203, 4, 0, Math.PI * 2); ctx.fillStyle = P.brass; ctx.fill(); ctx.stroke();
    if (lit) {
      glow(ctx, 0, -160, 100, P.amber, 0.65);
    }
    ctx.restore();
  }

  function drawLighthouseBeams(ctx, game, time, delivered) {
    const lm = TW.findLandmark(game.world, 'light');
    const lit = delivered['light'];
    const alpha = lit ? 0.42 : 0.15;
    const cx = lm.x, cy = lm.y - 160;
    const sweep = time * 0.55;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) {
      const a = sweep + k * Math.PI;
      const spread = 0.17;
      const len = 430;
      const g = ctx.createLinearGradient(cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      g.addColorStop(0, `rgba(255,224,150,${alpha})`);
      g.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a - spread) * len, cy + Math.sin(a - spread) * len);
      ctx.quadraticCurveTo(cx + Math.cos(a) * len * 1.08, cy + Math.sin(a) * len * 1.08, cx + Math.cos(a + spread) * len, cy + Math.sin(a + spread) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTideMill(ctx, lm, lit, time, game) {
    const P = C().COLORS;
    ctx.save();
    ctx.translate(lm.x, lm.y);
    // stone tower
    ctx.fillStyle = '#d8c9a6'; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-34, 0); ctx.lineTo(-26, -80); ctx.lineTo(26, -80); ctx.lineTo(34, 0); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // stone marks
    ctx.strokeStyle = 'rgba(87,56,41,0.35)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(-30 + i * 2, -16 - i * 18); ctx.lineTo(-26 + i * 2, -14 - i * 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(14 - i * 2, -22 - i * 18); ctx.lineTo(22 - i * 2, -20 - i * 18); ctx.stroke();
    }
    // door and windows
    ctx.fillStyle = P.coralDark; roundRect(ctx, -9, -30, 18, 30, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = lit ? P.windowGlow : '#5d6f72';
    for (const [wx, wy] of [[-12, -56], [10, -64]]) {
      roundRect(ctx, wx - 5, wy - 6, 10, 12, 4); ctx.fill(); ctx.stroke();
    }
    // cap
    ctx.fillStyle = P.tealDeep;
    ctx.beginPath(); ctx.moveTo(-31, -80); ctx.lineTo(0, -102); ctx.lineTo(31, -80); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // rotating sails
    const ang = time * 0.65;
    ctx.save();
    ctx.translate(0, -98);
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(ang + i * Math.PI / 2);
      ctx.strokeStyle = P.woodShadow; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -64); ctx.stroke();
      ctx.fillStyle = i % 2 === 0 ? P.coral : P.cream;
      ctx.strokeStyle = P.ink; ctx.lineWidth = 2;
      roundRect(ctx, 2, -62, 17, 42, 3); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(29,42,51,0.5)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(2, -48); ctx.lineTo(19, -48); ctx.moveTo(2, -34); ctx.lineTo(19, -34); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = P.brass; ctx.strokeStyle = P.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    // water wheel at base right
    const wheelA = time * 0.9;
    ctx.save();
    ctx.translate(36, -14);
    ctx.strokeStyle = P.woodShadow; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = P.woodLight; ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = wheelA + i * Math.PI / 3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4); ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16); ctx.stroke();
    }
    ctx.restore();
    lampOrDark(ctx, lit, -22, -44, 44, time, 1.4);
    ctx.restore();
  }

  function drawGlassworks(ctx, lm, lit, time, game) {
    const P = C().COLORS;
    ctx.save();
    ctx.translate(lm.x, lm.y);
    // workshop body
    ctx.fillStyle = '#b56a4e'; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.6;
    roundRect(ctx, -52, -62, 100, 62, 5); ctx.fill(); ctx.stroke();
    // roof
    ctx.fillStyle = P.tealDeep;
    ctx.beginPath(); ctx.moveTo(-58, -62); ctx.lineTo(-34, -86); ctx.lineTo(34, -86); ctx.lineTo(58, -62); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // dome kiln
    ctx.fillStyle = '#8f4d3a'; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(-22, -34, 26, Math.PI, 0); ctx.lineTo(4, -14); ctx.lineTo(-48, -14); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // furnace mouth + glow
    const pulse = 0.75 + 0.25 * Math.sin(time * 3.2);
    ctx.fillStyle = '#ff8a3d';
    ctx.beginPath(); ctx.ellipse(-22, -16, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe29a';
    ctx.beginPath(); ctx.ellipse(-22, -16, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
    glow(ctx, -22, -18, 80, '#ff9a4d', (lit ? 0.55 : 0.28) * pulse);
    // chimney
    ctx.fillStyle = '#8a5a4a'; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.4;
    roundRect(ctx, 24, -104, 18, 52, 2); ctx.fill(); ctx.stroke();
    // smoke puffs
    drawSmoke(ctx, 33, -108, time, 1.05);
    // rising kiln embers
    for (let i = 0; i < 7; i++) {
      const t = (time * 0.55 + i * 0.143) % 1;
      const ex = 33 + Math.sin(t * 9 + i * 2.1) * (5 + t * 12);
      const ey = -108 - t * 62;
      const a = (1 - t) * 0.85;
      glow(ctx, ex, ey, 8, '#ffb85c', a * 0.7);
      ctx.fillStyle = `rgba(255,214,140,${a})`;
      ctx.beginPath(); ctx.arc(ex, ey, 1.6 + (1 - t) * 1.2, 0, Math.PI * 2); ctx.fill();
    }
    // striped awning
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? P.coral : P.cream;
      ctx.strokeStyle = P.ink; ctx.lineWidth = 1.6;
      roundRect(ctx, 16 + i * 9, -48, 9, 16, 2); ctx.fill(); ctx.stroke();
    }
    // glass bottles shelf
    const colors = ['#8fe3d2', '#ffd58a', '#f3a38b'];
    for (let i = 0; i < 3; i++) {
      const gx = -2 + i * 10, gy = -46;
      const tw = 0.6 + 0.4 * Math.sin(time * 2.5 + i * 2.1);
      ctx.fillStyle = colors[i];
      ctx.globalAlpha = 0.55 + 0.45 * tw;
      roundRect(ctx, gx, gy, 6, 12, 2); ctx.fill();
      ctx.fillRect(gx + 2, gy - 4, 2, 4);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawDrydock(ctx, lm, lit, time, game) {
    const P = C().COLORS;
    ctx.save();
    ctx.translate(lm.x, lm.y);
    // cradle beams
    ctx.fillStyle = P.woodDark; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.4;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 34, -4);
      ctx.rotate(side * 0.08);
      roundRect(ctx, -8, -12, 14, 22, 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = P.wood;
    roundRect(ctx, -56, -14, 112, 12, 3); ctx.fill(); ctx.stroke();
    // hull ribs
    ctx.strokeStyle = P.woodShadow; ctx.lineWidth = 7;
    ctx.fillStyle = '#c97b5b';
    ctx.beginPath();
    ctx.moveTo(-46, -18); ctx.quadraticCurveTo(-40, -88, 4, -96);
    ctx.quadraticCurveTo(48, -90, 52, -18);
    ctx.quadraticCurveTo(26, -34, 0, -32);
    ctx.quadraticCurveTo(-26, -34, -46, -18);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // ribs
    ctx.strokeStyle = P.woodDark; ctx.lineWidth = 4;
    for (let i = -2; i <= 2; i++) {
      const rx = i * 16;
      ctx.beginPath();
      ctx.moveTo(rx, -26);
      ctx.quadraticCurveTo(rx + 4, -84 + Math.abs(i) * 12, rx * 0.7, -88 + Math.abs(i) * 12);
      ctx.stroke();
    }
    // bow post
    ctx.strokeStyle = P.ink; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(30, -16); ctx.lineTo(30, -110); ctx.stroke();
    // crane arm and rope
    ctx.strokeStyle = P.woodDark; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(30, -108); ctx.lineTo(-12, -122); ctx.stroke();
    ctx.strokeStyle = P.cream; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-12, -122); ctx.lineTo(-12, -94 + Math.sin(time * 1.4) * 3); ctx.stroke();
    ctx.fillStyle = P.woodLight;
    roundRect(ctx, -18, -94, 12, 12, 2); ctx.fill(); ctx.stroke();
    // ladder
    ctx.strokeStyle = P.woodLight; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-50, -10); ctx.lineTo(-36, -54); ctx.moveTo(-42, -10); ctx.lineTo(-28, -54); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(-49 + i * 4.5, -20 - i * 10); ctx.lineTo(-41 + i * 4.5, -20 - i * 10); ctx.stroke();
    }
    lampOrDark(ctx, lit, 44, -96, 50, time, 0.8);
    ctx.restore();
  }

  function drawKiteStrand(ctx, lm, lit, time, game) {
    const P = C().COLORS;
    ctx.save();
    ctx.translate(lm.x, lm.y);
    // stall
    ctx.fillStyle = P.woodLight; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.4;
    roundRect(ctx, -42, -44, 84, 44, 4); ctx.fill(); ctx.stroke();
    // striped awning
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? P.coral : P.cream;
      roundRect(ctx, -46 + i * 15.5, -66, 15.5, 22, 2); ctx.fill(); ctx.stroke();
    }
    // counter & kite rack
    ctx.fillStyle = P.woodDark; roundRect(ctx, -42, -26, 84, 8, 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = P.woodShadow; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(-28 + i * 12, -18); ctx.lineTo(-28 + i * 12, -6); ctx.stroke();
    }
    // flying kites
    const kites = [
      [-52, -112, P.coral, 0], [8, -142, P.amber, 1.4], [56, -104, P.teal, 2.6], [28, -158, P.cream, 3.7],
    ];
    for (const [kx, ky, col, ph] of kites) {
      const bob = Math.sin(time * 1.5 + ph) * 6;
      const drift = Math.sin(time * 0.9 + ph) * 10;
      const ox = kx + drift, oy = ky + bob;
      ctx.strokeStyle = 'rgba(246,236,210,0.55)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, -58); ctx.quadraticCurveTo(ox * 0.5, (oy - 58) * 0.35, ox, oy); ctx.stroke();
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(Math.sin(time * 2 + ph) * 0.25);
      ctx.fillStyle = col; ctx.strokeStyle = P.ink; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(12, 0); ctx.lineTo(0, 17); ctx.lineTo(-12, 0); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, 17); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, 17); ctx.quadraticCurveTo(6 + Math.sin(time * 4 + ph) * 5, 26, 2, 34); ctx.stroke();
      ctx.restore();
    }
    // windbreak flags
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = P.woodShadow; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(48 + i * 10, 4); ctx.lineTo(48 + i * 10, -24); ctx.stroke();
      const wave = Math.sin(time * 3 + i) * 3;
      ctx.fillStyle = i % 2 === 0 ? P.coral : P.amber;
      ctx.beginPath();
      ctx.moveTo(48 + i * 10, -24); ctx.quadraticCurveTo(58 + i * 10 + wave, -21, 62 + i * 10, -17);
      ctx.lineTo(48 + i * 10, -14); ctx.closePath(); ctx.fill();
    }
    lampOrDark(ctx, lit, -36, -70, 48, time, 2.0);
    ctx.restore();
  }

  function drawSaltBarn(ctx, lm, lit, time, game) {
    const P = C().COLORS;
    ctx.save();
    ctx.translate(lm.x, lm.y);
    // barn
    ctx.fillStyle = '#a85543'; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.6;
    roundRect(ctx, -52, -74, 104, 74, 4); ctx.fill(); ctx.stroke();
    // roof
    ctx.fillStyle = P.coralDark;
    ctx.beginPath(); ctx.moveTo(-62, -72); ctx.lineTo(0, -112); ctx.lineTo(62, -72); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // doors
    ctx.fillStyle = P.cream;
    roundRect(ctx, -22, -52, 22, 52, 2); ctx.fill(); ctx.stroke();
    roundRect(ctx, 0, -52, 22, 52, 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(0, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -26); ctx.lineTo(22, -26); ctx.stroke();
    // salt piles and sacks
    ctx.fillStyle = P.white; ctx.strokeStyle = 'rgba(29,42,51,0.4)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-52, 4); ctx.quadraticCurveTo(-44, -18, -28, -4); ctx.quadraticCurveTo(-20, 4, -28, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(44, 6); ctx.quadraticCurveTo(52, -14, 64, 2); ctx.quadraticCurveTo(68, 8, 58, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.cream;
    roundRect(ctx, 24, -14, 15, 16, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.ink; ctx.font = `bold 9px ${FONT_SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SALT', 0, -66);
    lampOrDark(ctx, true, -40, -62, 40, time, 0.4);
    ctx.restore();
  }

  const LANDMARK_DRAWERS = {
    postoffice: drawPostOffice,
    bell: drawBellDock,
    pavilion: drawPavilion,
    lighthouse: drawLighthouse,
    mill: drawTideMill,
    glass: drawGlassworks,
    drydock: drawDrydock,
    kite: drawKiteStrand,
    salt: drawSaltBarn,
  };

  function isLandmarkLit(lm, game) {
    if (lm.id === 'postoffice' || lm.id === 'salt') return true;
    if (lm.letter) return !!game.state.delivered[lm.letter];
    return true;
  }

  // ---------- Characters and vehicles ----------

  function drawPlayer(ctx, game, time) {
    const pl = game.state.player;
    if (pl.riding) return;
    const P = C().COLORS;
    ctx.save();
    // shadow
    ctx.fillStyle = 'rgba(8,28,36,0.38)';
    ctx.beginPath();
    ctx.ellipse(pl.x + 2, pl.y + 15, 20, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(pl.x, pl.y);
    const bob = pl.moving ? Math.abs(Math.sin(pl.walkPhase)) * 2.6 : Math.sin(time * 2.2) * 1.2;
    const stride = pl.moving ? Math.sin(pl.walkPhase) * 6.4 : 0;
    ctx.translate(0, -bob);
    ctx.scale(pl.facing * 1.16, 1.16);
    // feet
    ctx.strokeStyle = '#d9772f'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, -4); ctx.lineTo(-5 - stride * 0.45, 3 + Math.max(0, stride) * 0.35); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(6 + stride * 0.45, 3 + Math.max(0, -stride) * 0.35); ctx.stroke();
    ctx.fillStyle = '#f2b05f';
    ctx.beginPath(); ctx.ellipse(-5 - stride * 0.45 + 2, 4 + Math.max(0, stride) * 0.35, 4.2, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6 + stride * 0.45 + 2, 4 + Math.max(0, -stride) * 0.35, 4.2, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    // tail
    ctx.fillStyle = '#16222c';
    ctx.beginPath(); ctx.moveTo(-14, -23); ctx.lineTo(-29, -18 + Math.sin(time * 6 + pl.walkPhase) * 2.4); ctx.lineTo(-16, -11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a3c48';
    ctx.beginPath(); ctx.moveTo(-17, -20); ctx.lineTo(-25, -17 + Math.sin(time * 6 + pl.walkPhase) * 1.6); ctx.lineTo(-17, -14); ctx.closePath(); ctx.fill();
    // body
    ctx.fillStyle = '#16222c';
    ctx.beginPath();
    ctx.ellipse(-2, -26, 17, 21, -0.08, 0, Math.PI * 2);
    ctx.fill();
    // warm dusk rim light along the back
    ctx.strokeStyle = 'rgba(255,196,120,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-2, -26, 17.5, -2.5, -0.7);
    ctx.stroke();
    // white belly
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.ellipse(4, -23, 10, 15, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,214,150,0.22)';
    ctx.beginPath();
    ctx.ellipse(5, -22, 7, 11, -0.05, 0, Math.PI * 2);
    ctx.fill();
    // wing
    ctx.fillStyle = '#20303c';
    ctx.strokeStyle = '#0b1319'; ctx.lineWidth = 2;
    const wingLift = pl.moving ? Math.sin(pl.walkPhase * 2) * 2 : 0;
    ctx.beginPath();
    ctx.moveTo(-8, -34);
    ctx.quadraticCurveTo(-22, -26 - wingLift, -15, -10);
    ctx.quadraticCurveTo(-2, -16, 1, -28);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(190,214,214,0.28)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-11, -29); ctx.quadraticCurveTo(-16, -23 - wingLift, -13, -15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, -27); ctx.quadraticCurveTo(-9, -22 - wingLift, -8, -16); ctx.stroke();
    // satchel strap and bag
    ctx.strokeStyle = '#6b4429'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-8, -40); ctx.lineTo(10, -18); ctx.stroke();
    ctx.fillStyle = '#9a643c'; ctx.strokeStyle = '#4b2e1d'; ctx.lineWidth = 2;
    roundRect(ctx, 8, -24, 16, 15, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b97b4a';
    roundRect(ctx, 8, -24, 16, 6, 3); ctx.fill();
    ctx.strokeStyle = '#4b2e1d'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(16, -18); ctx.lineTo(16, -11); ctx.stroke();
    ctx.fillStyle = '#ffd58a';
    ctx.beginPath(); ctx.arc(16, -15.5, 1.6, 0, Math.PI * 2); ctx.fill();
    // envelope peeking out
    ctx.fillStyle = P.cream;
    ctx.save();
    ctx.translate(15, -24); ctx.rotate(-0.2);
    ctx.fillRect(-5, -8, 11, 8);
    ctx.strokeStyle = P.coral; ctx.lineWidth = 1.4; ctx.strokeRect(-5, -8, 11, 8);
    ctx.beginPath(); ctx.moveTo(-5, -8); ctx.lineTo(0, -4); ctx.lineTo(5, -8); ctx.stroke();
    ctx.restore();
    // head
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath(); ctx.arc(5, -45, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,206,160,0.35)';
    ctx.beginPath(); ctx.arc(0, -40, 5.5, 0, Math.PI * 2); ctx.fill();
    // dark cap
    ctx.fillStyle = '#16222c';
    ctx.beginPath(); ctx.arc(5, -46, 13.2, Math.PI * 1.02, Math.PI * 1.95); ctx.lineTo(12, -50); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd58a'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(5, -46, 13.2, Math.PI * 1.08, Math.PI * 1.88); ctx.stroke();
    // brass post-badge on the cap
    ctx.fillStyle = '#ffd58a'; ctx.strokeStyle = '#8d6424'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, -55, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b44436';
    ctx.fillRect(-1.5, -56.2, 3, 2.4);
    // eye
    ctx.fillStyle = '#10181e';
    const blink = (Math.sin(time * 1.1 + 0.6) > 0.985) ? 0.35 : 1;
    ctx.beginPath(); ctx.ellipse(10, -46, 2.4, 2.4 * blink, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath(); ctx.arc(10.8, -46.8, 0.9, 0, Math.PI * 2); ctx.fill();
    // coral beak
    ctx.fillStyle = P.coral;
    ctx.strokeStyle = '#8f3527'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(16, -46); ctx.lineTo(29, -43); ctx.lineTo(17, -39); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // scarf with two wind-caught tails
    ctx.fillStyle = P.coral;
    ctx.beginPath();
    ctx.moveTo(-7, -36); ctx.quadraticCurveTo(2, -31, 9, -36);
    ctx.quadraticCurveTo(18, -40 + Math.sin(time * 7) * 3, 23, -33);
    ctx.quadraticCurveTo(10, -29, -7, -32); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffb39e'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-6, -35); ctx.quadraticCurveTo(2, -31, 8, -35); ctx.stroke();
    ctx.fillStyle = '#d9543f';
    ctx.beginPath();
    ctx.moveTo(-6, -35); ctx.quadraticCurveTo(-15, -38 + Math.sin(time * 6 + 1) * 3, -21, -31 + Math.sin(time * 6) * 2);
    ctx.quadraticCurveTo(-12, -28, -5, -31); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawTram(ctx, game, time) {
    const tram = game.state.tram;
    const pose = TW.tram.tramPose(tram, game.world);
    const P = C().COLORS;
    ctx.save();
    // shadow
    ctx.fillStyle = 'rgba(8,28,36,0.36)';
    ctx.beginPath();
    ctx.ellipse(pose.x + 6, pose.y + 13, 58, 20, pose.heading, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(pose.heading);
    ctx.scale(1.16, 1.16);
    const wob = (pose.wobble || 0) * 1.5;
    ctx.translate(0, wob);
    // warm cabin light pooling on the rails beneath the tram
    ctx.fillStyle = 'rgba(255,214,138,0.14)';
    ctx.beginPath(); ctx.ellipse(0, 4, 62, 26, 0, 0, Math.PI * 2); ctx.fill();
    // headlight cone
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cone = ctx.createLinearGradient(40, 0, 190, 0);
    cone.addColorStop(0, 'rgba(255,225,150,0.38)');
    cone.addColorStop(1, 'rgba(255,225,150,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(42, -8); ctx.lineTo(198, -44); ctx.lineTo(198, 44); ctx.lineTo(42, 8); ctx.closePath();
    ctx.fill();
    ctx.restore();
    // wheels
    ctx.fillStyle = '#1b252c';
    for (const wx of [-28, 0, 28]) {
      roundRect(ctx, wx - 7, -19, 14, 8, 3); ctx.fill();
      roundRect(ctx, wx - 7, 11, 14, 8, 3); ctx.fill();
    }
    // chassis
    ctx.fillStyle = P.coralDark; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.4;
    roundRect(ctx, -46, -16, 92, 32, 8); ctx.fill(); ctx.stroke();
    // little cowcatcher at the prow
    ctx.fillStyle = P.brassDark;
    ctx.beginPath(); ctx.moveTo(44, -9); ctx.lineTo(55, -3); ctx.lineTo(55, 7); ctx.lineTo(44, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = P.brass; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(47, -4); ctx.lineTo(53, 0); ctx.moveTo(47, 3); ctx.lineTo(53, 4); ctx.stroke();
    // body
    ctx.fillStyle = P.tealDeep;
    roundRect(ctx, -42, -19, 84, 31, 7); ctx.fill(); ctx.stroke();
    // cream upper band
    ctx.fillStyle = P.cream;
    roundRect(ctx, -42, -19, 84, 10, 5); ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2;
    roundRect(ctx, -42, -19, 84, 31, 7); ctx.stroke();
    // glowing windows
    const warm = 0.82 + 0.18 * Math.sin(time * 3.4);
    ctx.fillStyle = `rgba(255,222,138,${warm})`;
    for (const wx of [-30, -9, 12, 28]) {
      roundRect(ctx, wx, -15, 14, 13, 3); ctx.fill();
      ctx.strokeStyle = P.ink; ctx.lineWidth = 1.6; ctx.stroke();
    }
    // rider bird silhouette in middle window
    if (game.state.player.riding) {
      ctx.fillStyle = '#16222c';
      ctx.beginPath(); ctx.arc(19, -9, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = P.coral;
      ctx.beginPath(); ctx.moveTo(23, -9); ctx.lineTo(29, -8); ctx.lineTo(23, -6); ctx.closePath(); ctx.fill();
    }
    // roof cap
    ctx.fillStyle = P.brass;
    roundRect(ctx, -38, -23, 76, 6, 3); ctx.fill();
    // bell on roof
    const swing = Math.sin(tram.wobble * 2.4) * 0.2;
    ctx.save();
    ctx.translate(-4, -23);
    ctx.rotate(swing);
    ctx.fillStyle = P.amber; ctx.strokeStyle = P.brassDark; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, -5, 4.2, Math.PI, 0); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // headlamp
    glow(ctx, 43, 2, 34, '#ffe29a', 0.55 + 0.12 * Math.sin(time * 4.2));
    ctx.fillStyle = P.lamp;
    ctx.beginPath(); ctx.arc(43, 2, 5, 0, Math.PI * 2); ctx.fill();
    // tail lamp
    glow(ctx, -44, 3, 20, P.coral, 0.45);
    ctx.fillStyle = P.coral;
    ctx.beginPath(); ctx.arc(-44, 3, 3, 0, Math.PI * 2); ctx.fill();
    if (tram.bellFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const a = tram.bellFlash;
      ctx.strokeStyle = `rgba(255,222,138,${a})`;
      ctx.lineWidth = 2.4;
      for (let r = 1; r <= 2; r++) {
        ctx.beginPath();
        ctx.arc(0, -20, 14 + r * 12 + (1 - a) * 18, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawTargetMarker(ctx, game, time) {
    const state = game.state;
    const target = TW.letters.currentTarget(state, game.world);
    if (!target) return;
    const lm = TW.findLandmark(game.world, target.landmarkId);
    if (!lm) return;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
    ctx.save();
    ctx.strokeStyle = `rgba(255,184,77,${0.45 + pulse * 0.4})`;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([12, 10]);
    ctx.lineDashOffset = -time * 16;
    ctx.beginPath();
    ctx.ellipse(lm.x, lm.y + 6, 70 + pulse * 8, 42 + pulse * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // floating envelope marker
    const my = lm.y - 176 - Math.sin(time * 2.6) * 6;
    ctx.fillStyle = 'rgba(8,28,36,0.35)';
    ctx.beginPath(); ctx.ellipse(lm.x, lm.y - 160, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(lm.x, my);
    ctx.fillStyle = '#f6ecd2'; ctx.strokeStyle = '#b44436'; ctx.lineWidth = 2.4;
    roundRect(ctx, -14, -10, 28, 20, 4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -9); ctx.lineTo(0, 2); ctx.lineTo(14, -9); ctx.stroke();
    ctx.fillStyle = '#e8674f';
    ctx.beginPath(); ctx.arc(0, 2, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawDeliveredSeals(ctx, game, time) {
    const state = game.state;
    for (const l of TW.letters.LETTERS) {
      if (!state.delivered[l.id]) continue;
      const lm = TW.findLandmark(game.world, l.landmarkId);
      if (!lm) continue;
      const my = lm.y - 152;
      const bob = Math.sin(time * 1.8 + lm.x) * 2.5;
      ctx.save();
      ctx.translate(lm.x, my + bob);
      ctx.fillStyle = '#f6ecd2';
      ctx.strokeStyle = '#2a7d6f';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#2a7d6f'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-1, 4); ctx.lineTo(6, -4); ctx.stroke();
      ctx.restore();
    }
  }

  function drawRipples(ctx, game) {
    for (const r of game.state.ripples) {
      const t = 1 - r.life / r.maxLife;
      const rad = r.r0 + (r.r1 - r.r0) * t;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.strokeStyle = r.color || C().COLORS.foamBright;
      ctx.lineWidth = r.width || 2.4;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, rad, rad * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles(ctx, game) {
    for (const p of game.state.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.3);
      if (p.kind === 'paper') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot + (1 - a) * 6);
        ctx.fillStyle = p.color || C().COLORS.cream;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      } else if (p.kind === 'glow') {
        glow(ctx, p.x, p.y, p.size * 2.6, p.color || C().COLORS.amber, a * 0.8);
        ctx.fillStyle = p.color || C().COLORS.amber;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'splash') {
        ctx.fillStyle = p.color || C().COLORS.foam;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + a * 0.6), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.strokeStyle = p.color || C().COLORS.amber;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-p.size, 0); ctx.lineTo(p.size, 0); ctx.moveTo(0, -p.size); ctx.lineTo(0, p.size); ctx.stroke();
      } else {
        ctx.fillStyle = p.color || C().COLORS.cream;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawGulls(ctx, game, time) {
    const gulls = [
      [900, 520, 0.4], [1460, 640, 1.7], [620, 640, 3.1], [1900, 1240, 4.4], [1250, 1030, 5.2],
    ];
    ctx.save();
    ctx.strokeStyle = 'rgba(246,236,210,0.75)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (const [gx, gy, ph] of gulls) {
      const x = gx + Math.sin(time * 0.23 + ph) * 90;
      const y = gy + Math.cos(time * 0.31 + ph * 1.3) * 46;
      const flap = Math.sin(time * 3.2 + ph) * 4;
      ctx.beginPath();
      ctx.moveTo(x - 10, y + flap);
      ctx.quadraticCurveTo(x - 4, y - 5, x, y);
      ctx.quadraticCurveTo(x + 4, y - 5, x + 10, y + flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCloudShadows(ctx, time, vis) {
    const clouds = [
      { x0: 380, y: 470, rx: 470, ry: 190, speed: 15, alpha: 0.12 },
      { x0: 1520, y: 1010, rx: 390, ry: 165, speed: 11, alpha: 0.1 },
      { x0: 2180, y: 300, rx: 430, ry: 175, speed: 18, alpha: 0.1 },
    ];
    ctx.save();
    for (const cl of clouds) {
      const x = ((cl.x0 + time * cl.speed) % 3100) - 350;
      if (x + cl.rx < vis.left || x - cl.rx > vis.right || cl.y + cl.ry < vis.top || cl.y - cl.ry > vis.bottom) continue;
      const g = ctx.createRadialGradient(x, cl.y, cl.rx * 0.15, x, cl.y, cl.rx);
      g.addColorStop(0, `rgba(6,24,34,${cl.alpha})`);
      g.addColorStop(0.6, `rgba(6,24,34,${cl.alpha * 0.55})`);
      g.addColorStop(1, 'rgba(6,24,34,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, cl.y, cl.rx, cl.ry, -0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFireflies(ctx, game, time, vis) {
    for (const f of getFireflies(game.world)) {
      if (f.x < vis.left - 30 || f.x > vis.right + 30 || f.y < vis.top - 30 || f.y > vis.bottom + 30) continue;
      const x = f.x + Math.sin(time * 0.85 + f.phase) * 15;
      const y = f.y + Math.cos(time * 1.1 + f.phase * 1.7) * 9 - f.lift * 0.4;
      const pulse = 0.35 + 0.65 * Math.max(0, Math.sin(time * f.speed + f.phase));
      glow(ctx, x, y, 16, '#ffd27a', 0.45 * pulse);
      ctx.fillStyle = `rgba(255,242,190,${0.65 + 0.3 * pulse})`;
      ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Screen-space golden-hour grade: warm haze from the north-west sunset,
  // soft diagonal light shafts, and a cool indigo lift in the lower corners.
  function drawScreenLight(ctx, time) {
    const W = C().VIEW_W, H = C().VIEW_H;
    ctx.save();
    const haze = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    haze.addColorStop(0, 'rgba(255,160,96,0.11)');
    haze.addColorStop(0.55, 'rgba(255,180,110,0.035)');
    haze.addColorStop(1, 'rgba(255,180,110,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, W, H * 0.62);
    const sun = ctx.createRadialGradient(W * 0.84, -40, 10, W * 0.84, -40, 520);
    sun.addColorStop(0, 'rgba(255,206,140,0.22)');
    sun.addColorStop(0.45, 'rgba(255,176,108,0.07)');
    sun.addColorStop(1, 'rgba(255,176,108,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, W, H * 0.6);

    ctx.globalCompositeOperation = 'lighter';
    ctx.save();
    ctx.translate(-180, -160);
    ctx.rotate(0.62);
    for (let i = 0; i < 5; i++) {
      const bx = 240 + i * 205 + Math.sin(time * 0.18 + i) * 16;
      const bw = 46 + i * 13;
      const g = ctx.createLinearGradient(0, 0, 0, 1080);
      g.addColorStop(0, 'rgba(255,198,130,0.075)');
      g.addColorStop(0.55, 'rgba(255,190,120,0.04)');
      g.addColorStop(1, 'rgba(255,190,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx, 0); ctx.lineTo(bx + bw, 0);
      ctx.lineTo(bx + bw + 250, 1080); ctx.lineTo(bx + 250, 1080);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  // ---------- Main world scene ----------

  function drawWorld(ctx, game, opts) {
    const state = game.state;
    const cam = (opts && opts.camera) || state.camera;
    const time = (opts && opts.time != null) ? opts.time : state.time;
    const tide = TW.tide.tideStatusAt(time);
    const delivered = state.delivered;

    drawSea(ctx, game, cam, time);

    ctx.save();
    TW.camera.applyCameraTransform(ctx, cam);

    drawIslands(ctx, game, time, tide);
    drawCauseways(ctx, game, time, tide);
    drawBoardwalks(ctx, game, time);
    drawTramTrack(ctx, game, time);
    drawStations(ctx, game, time, delivered);
    drawDecor(ctx, game, time);

    // shadow layer for landmarks
    for (const lm of game.world.landmarks) {
      ctx.fillStyle = 'rgba(8,28,36,0.25)';
      ctx.beginPath();
      ctx.ellipse(lm.x + 8, lm.y + 6, 54, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // depth-sorted sprites (and their shadow bases)
    const sprites = [];
    for (const lm of game.world.landmarks) {
      sprites.push({ y: lm.y, draw: () => LANDMARK_DRAWERS[lm.kind](ctx, lm, isLandmarkLit(lm, game), time, game) });
    }
    if (!state.player.riding) {
      sprites.push({ y: state.player.y, draw: () => drawPlayer(ctx, game, time) });
    }
    sprites.push({ y: state.tram && state.tram.atStation != null ? TW.tram.tramPose(state.tram, game.world).y : TW.tram.tramPose(state.tram, game.world).y + 2, draw: () => drawTram(ctx, game, time) });
    sprites.sort((a, b) => a.y - b.y);
    for (const sp of sprites) sp.draw();

    // lighthouse beams sweep above everything on the water
    drawLighthouseBeams(ctx, game, time, delivered);
    drawTargetMarker(ctx, game, time);
    drawDeliveredSeals(ctx, game, time);
    drawRipples(ctx, game);
    drawParticles(ctx, game);
    drawGulls(ctx, game, time);
    {
      const vis = TW.camera.visibleRect(cam, { w: C().WORLD_W, h: C().WORLD_H }, 120);
      drawCloudShadows(ctx, time, vis);
      drawFireflies(ctx, game, time, vis);
    }
    ctx.restore();

    drawScreenLight(ctx, time);
    // screen-space dusk vignette
    ctx.save();
    const vg = ctx.createRadialGradient(C().VIEW_W / 2, C().VIEW_H * 0.46, 260, C().VIEW_W / 2, C().VIEW_H * 0.5, 780);
    vg.addColorStop(0, 'rgba(6,20,28,0)');
    vg.addColorStop(1, 'rgba(5,18,25,0.55)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, C().VIEW_W, C().VIEW_H);
    ctx.restore();
  }

  function drawCausewayLabels(ctx, game, opts) {
    const state = game.state;
    const cam = (opts && opts.camera) || state.camera;
    const time = (opts && opts.time != null) ? opts.time : state.time;
    if (cam.zoom < 0.62) return;
    const tide = TW.tide.tideStatusAt(time);
    const P = C().COLORS;
    for (const cw of game.world.causeways) {
      const mx = (cw.ax + cw.bx) / 2, my = (cw.ay + cw.by) / 2;
      const sp = TW.camera.worldToScreen(cam, mx, my);
      if (sp.x < -130 || sp.x > C().VIEW_W + 130 || sp.y < -40 || sp.y > C().VIEW_H + 40) continue;
      const open = tide.open;
      const label = `${cw.name.toUpperCase()}  ·  ${open ? 'OPEN' : 'DROWNED'}`;
      ctx.save();
      ctx.font = `bold 10px ${FONT_SANS}`;
      const w = ctx.measureText(label).width + 26;
      const h = 19;
      const x = sp.x - w / 2, y = sp.y - h / 2;
      ctx.fillStyle = open ? 'rgba(10,37,48,0.74)' : 'rgba(74,31,28,0.82)';
      roundRect(ctx, x, y, w, h, 9.5); ctx.fill();
      ctx.strokeStyle = open ? 'rgba(255,184,77,0.7)' : 'rgba(232,103,79,0.8)';
      ctx.lineWidth = 1.3;
      roundRect(ctx, x, y, w, h, 9.5); ctx.stroke();
      ctx.fillStyle = open ? P.amber : P.coral;
      ctx.beginPath(); ctx.arc(x + 10, y + h / 2, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = open ? P.cream : '#ffd2c8';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(label, x + 17, y + h / 2 + 0.5);
      ctx.restore();
    }
  }

  function drawLandmarkLabels(ctx, game, opts) {
    const state = game.state;
    const cam = (opts && opts.camera) || state.camera;
    const time = (opts && opts.time != null) ? opts.time : state.time;
    const target = TW.letters.currentTarget(state, game.world);
    const targetLm = target ? target.landmarkId : null;
    const P = C().COLORS;
    for (const lm of game.world.landmarks) {
      const sp = TW.camera.worldToScreen(cam, lm.x, lm.y + 22);
      if (sp.x < -120 || sp.x > C().VIEW_W + 120 || sp.y < -40 || sp.y > C().VIEW_H + 60) continue;
      const label = lm.name.toUpperCase();
      ctx.save();
      ctx.font = `bold 12px ${FONT_SANS}`;
      const w = ctx.measureText(label).width + 22;
      const h = 22;
      const x = sp.x - w / 2, y = sp.y;
      const isTarget = lm.id === targetLm;
      const lit = isLandmarkLit(lm, game);
      ctx.fillStyle = isTarget ? 'rgba(255,224,150,0.95)' : 'rgba(246,236,210,0.88)';
      ctx.strokeStyle = isTarget ? P.coralDark : 'rgba(29,42,51,0.55)';
      ctx.lineWidth = isTarget ? 2 : 1.4;
      roundRect(ctx, x, y, w, h, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = isTarget ? '#5a2a20' : P.ink;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, sp.x, y + h / 2 + 0.5);
      if (isTarget) {
        const bx = sp.x, by = y - 8 + Math.sin(time * 3) * 2;
        ctx.fillStyle = P.coral;
        ctx.beginPath(); ctx.moveTo(bx - 5, by - 6); ctx.lineTo(bx + 5, by - 6); ctx.lineTo(bx, by + 2); ctx.closePath(); ctx.fill();
      } else if (lit && lm.letter && state.delivered[lm.letter]) {
        ctx.fillStyle = P.teal;
        ctx.beginPath(); ctx.arc(x + 6, y + h / 2, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  TW.render = {
    drawWorld, drawLandmarkLabels, drawCausewayLabels,
    drawSea, drawIslands, drawCauseways, drawBoardwalks, drawTramTrack,
    drawStations, drawDecor, drawPlayer, drawTram, drawTargetMarker,
    drawDeliveredSeals, drawLighthouseBeams, drawGulls,
    drawParticles, drawRipples, drawRockStack, glow, roundRect,
    drawCloudShadows, drawFireflies, drawScreenLight, drawSmoke,
    LANDMARK_DRAWERS, isLandmarkLit, FONT_DISPLAY, FONT_SANS,
  };
})();
