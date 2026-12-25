// THE TIDE-WRITER — HUD, circular minimap, quest compass, tide gauge, letter card,
// full-screen hand-drawn harbor chart, prompts, toasts and the closing screen.
(function () {
  'use strict';
  const TW = globalThis.TideWriter = globalThis.TideWriter || {};
  const C = () => TW.CONFIG;
  const P = () => TW.CONFIG.COLORS;
  const FONT_D = "'DejaVu Serif', Georgia, serif";
  const FONT_S = "'DejaVu Sans', 'Trebuchet MS', sans-serif";

  function rr(ctx, x, y, w, h, r) { TW.render.roundRect(ctx, x, y, w, h, r); }

  function panel(ctx, x, y, w, h, opts) {
    const o = opts || {};
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = o.fill || 'rgba(10,37,48,0.86)';
    rr(ctx, x, y, w, h, o.r || 14);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = o.stroke || 'rgba(246,236,210,0.36)';
    ctx.lineWidth = o.lw || 1.6;
    rr(ctx, x, y, w, h, o.r || 14);
    ctx.stroke();
    if (o.inner !== false) {
      ctx.strokeStyle = 'rgba(246,236,210,0.12)';
      ctx.lineWidth = 1;
      rr(ctx, x + 4, y + 4, w - 8, h - 8, Math.max(2, (o.r || 14) - 4));
      ctx.stroke();
    }
    ctx.restore();
  }

  function envelopeIcon(ctx, x, y, s, stroke, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = fill || P().cream;
    ctx.strokeStyle = stroke || P().coralDark;
    ctx.lineWidth = 1.8;
    rr(ctx, -s, -s * 0.7, s * 2, s * 1.4, s * 0.28);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s, -s * 0.62); ctx.lineTo(0, s * 0.1); ctx.lineTo(s, -s * 0.62);
    ctx.stroke();
    ctx.restore();
  }

  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  function mapTransform(x0, y0, scale, wx, wy) {
    return { x: x0 + wx * scale, y: y0 + wy * scale };
  }

  function drawMiniWorld(ctx, game, cx, cy, radius, scale, time, tide) {
    const world = game.world;
    const state = game.state;

    // sea disc
    const g = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.3, 8, cx, cy, radius);
    g.addColorStop(0, '#17566a');
    g.addColorStop(1, '#0a2d3c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, radius - 2, 0, Math.PI * 2); ctx.clip();
    const ox = cx - world.w * 0.5 * scale;
    const oy = cy - world.h * 0.5 * scale;

    // islands
    for (const isl of world.islands) {
      ctx.fillStyle = isl.id === 'shoal' ? '#c8ab72' : '#d9c596';
      ctx.strokeStyle = 'rgba(29,42,51,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      isl.shape.forEach((p, i) => {
        const px = ox + p[0] * scale, py = oy + p[1] * scale;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // boardwalks
    ctx.strokeStyle = '#9c6a45';
    ctx.lineWidth = Math.max(1.6, 2.4);
    for (const bw of world.boardwalks) {
      ctx.beginPath();
      ctx.moveTo(ox + bw.ax * scale, oy + bw.ay * scale);
      ctx.lineTo(ox + bw.bx * scale, oy + bw.by * scale);
      ctx.stroke();
    }
    // causeways
    for (const cw of world.causeways) {
      ctx.save();
      ctx.strokeStyle = tide.open ? '#ffb84d' : 'rgba(169,217,207,0.35)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash(tide.open ? [3, 2] : [2, 3]);
      ctx.beginPath();
      ctx.moveTo(ox + cw.ax * scale, oy + cw.ay * scale);
      ctx.lineTo(ox + cw.bx * scale, oy + cw.by * scale);
      ctx.stroke();
      ctx.restore();
    }
    // tram loop
    ctx.strokeStyle = 'rgba(255,184,77,0.75)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    const samples = world.tramPath.samples;
    for (let i = 0; i <= samples.length; i += 2) {
      const s = samples[i % samples.length];
      const px = ox + s.x * scale, py = oy + s.y * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // landmarks
    const target = TW.letters.currentTarget(state, world);
    for (const lm of world.landmarks) {
      const px = ox + lm.x * scale, py = oy + lm.y * scale;
      const lit = TW.render.isLandmarkLit(lm, game);
      ctx.fillStyle = lit ? '#ffb84d' : '#f6ecd2';
      ctx.strokeStyle = '#1d2a33';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(px, py, 3.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (target && target.landmarkId === lm.id) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 4);
        ctx.strokeStyle = `rgba(232,103,79,${0.6 + pulse * 0.4})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 6 + pulse * 3, 0, Math.PI * 2); ctx.stroke();
      }
    }
    // tram
    const pose = TW.tram.tramPose(state.tram, world);
    ctx.fillStyle = '#e8674f';
    ctx.strokeStyle = '#f6ecd2';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(ox + pose.x * scale, oy + pose.y * scale, 3.4, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // player arrow
    const pl = state.player;
    const ppx = ox + pl.x * scale, ppy = oy + pl.y * scale;
    const ang = Math.atan2(pl.vy, pl.vx);
    ctx.save();
    ctx.translate(ppx, ppy);
    ctx.rotate(state.player.moving ? ang : -Math.PI / 2);
    ctx.fillStyle = '#fffaf0';
    ctx.strokeStyle = '#1d2a33';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(7.5, 0); ctx.lineTo(-5.5, -5); ctx.lineTo(-2.5, 0); ctx.lineTo(-5.5, 5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  function drawMinimap(ctx, game, time, tide) {
    const cx = 112, cy = 118, radius = 86;
    const scale = 0.0505;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = 'rgba(8,30,40,0.95)';
    ctx.beginPath(); ctx.arc(cx, cy, radius + 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    drawMiniWorld(ctx, game, cx, cy, radius, scale, time, tide);
    // outer ring
    ctx.save();
    ctx.strokeStyle = P().cream;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, radius + 3, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = P().coral;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, radius + 7, -0.4, 0.7); ctx.stroke();
    // north tick
    ctx.fillStyle = P().coral;
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius - 12); ctx.lineTo(cx - 6, cy - radius - 2); ctx.lineTo(cx + 6, cy - radius - 2); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = P().cream;
    ctx.font = `bold 11px ${FONT_S}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('HARBOR', cx, cy + radius + 21);
    ctx.restore();
  }

  function drawQuestBar(ctx, game, time) {
    const state = game.state;
    const target = TW.letters.currentTarget(state, game.world);
    const prog = TW.letters.progressSummary(state.delivered);
    const x = 250, y = 18, w = 600, h = 66;
    panel(ctx, x, y, w, h, { r: 16 });
    ctx.save();
    // compass dial
    const ccx = x + 42, ccy = y + 33;
    ctx.fillStyle = 'rgba(6,26,34,0.75)';
    ctx.beginPath(); ctx.arc(ccx, ccy, 23, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P().amberSoft; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ccx, ccy, 23, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(246,236,210,0.3)'; ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(ccx + Math.cos(a) * 19, ccy + Math.sin(a) * 19);
      ctx.lineTo(ccx + Math.cos(a) * 22, ccy + Math.sin(a) * 22);
      ctx.stroke();
    }
    let distM = 0;
    if (target) {
      const lm = TW.findLandmark(game.world, target.landmarkId);
      const dx = lm.x - state.player.x, dy = lm.y - state.player.y;
      const ang = Math.atan2(dy, dx);
      distM = Math.round(Math.hypot(dx, dy) / 6);
      ctx.save();
      ctx.translate(ccx, ccy);
      ctx.rotate(ang);
      ctx.fillStyle = P().coral;
      ctx.strokeStyle = P().cream; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(15, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = P().cream;
      ctx.font = `bold 9px ${FONT_S}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('N', ccx, ccy - 30);
    }
    // text block
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = P().amberSoft;
    ctx.font = `bold 10px ${FONT_S}`;
    ctx.fillText('CURRENT TIDE-LETTER', x + 78, y + 23);
    if (target) {
      const lm = TW.findLandmark(game.world, target.landmarkId);
      ctx.fillStyle = P().white;
      ctx.font = `bold 22px ${FONT_D}`;
      ctx.fillText(lm.name.toUpperCase(), x + 78, y + 47);
      ctx.fillStyle = 'rgba(246,236,210,0.78)';
      ctx.font = `11px ${FONT_S}`;
      ctx.fillText(`${target.to}  ·  ${distM} m`, x + 78, y + 62);
    } else {
      ctx.fillStyle = P().white;
      ctx.font = `bold 22px ${FONT_D}`;
      ctx.fillText('ALL LETTERS DELIVERED', x + 78, y + 45);
    }
    // progress pill
    const px = x + w - 104, py = y + 12, pw = 90, ph = 42;
    ctx.fillStyle = 'rgba(255,184,77,0.14)';
    rr(ctx, px, py, pw, ph, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,184,77,0.55)'; ctx.lineWidth = 1.4;
    rr(ctx, px, py, pw, ph, 10); ctx.stroke();
    ctx.fillStyle = P().amber;
    ctx.font = `bold 21px ${FONT_D}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${prog.delivered} / ${prog.total}`, px + pw / 2, py + 16);
    ctx.fillStyle = 'rgba(246,236,210,0.72)';
    ctx.font = `bold 8.5px ${FONT_S}`;
    ctx.fillText('DELIVERED', px + pw / 2, py + 33);
    ctx.restore();
  }

  function drawTideBar(ctx, game, time, tide) {
    const x = 932, y = 18, w = 328, h = 66;
    panel(ctx, x, y, w, h, { r: 16 });
    ctx.save();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = P().amberSoft;
    ctx.font = `bold 10px ${FONT_S}`;
    ctx.fillText('TIDE CLOCK', x + 18, y + 22);
    ctx.fillStyle = tide.warning ? P().coral : P().white;
    ctx.font = `bold 18px ${FONT_D}`;
    ctx.fillText(tide.label, x + 18, y + 43);
    ctx.fillStyle = tide.open ? '#9fe3c8' : '#f0a08f';
    ctx.font = `bold 10px ${FONT_S}`;
    ctx.textAlign = 'right';
    ctx.fillText(tide.sublabel.toUpperCase(), x + w - 18, y + 22);
    ctx.fillStyle = 'rgba(246,236,210,0.75)';
    ctx.font = `11px ${FONT_S}`;
    ctx.fillText(`${tide.open ? 'closing' : 'ebb'} in ${formatClock(tide.secondsToChange)}`, x + w - 18, y + 42);
    // gauge
    const gx = x + 18, gy = y + 51, gw = w - 36, gh = 7;
    ctx.fillStyle = 'rgba(6,26,34,0.8)';
    rr(ctx, gx, gy, gw, gh, 4); ctx.fill();
    const fillW = Math.max(3, gw * Math.min(1, tide.level));
    const grad = ctx.createLinearGradient(gx, 0, gx + gw, 0);
    grad.addColorStop(0, '#7ed0b8');
    grad.addColorStop(0.55, '#ffcf7a');
    grad.addColorStop(1, '#e8674f');
    ctx.fillStyle = grad;
    rr(ctx, gx, gy, fillW, gh, 4); ctx.fill();
    const thX = gx + gw * C().TIDE.walkThreshold;
    ctx.strokeStyle = 'rgba(246,236,210,0.75)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(thX, gy - 3); ctx.lineTo(thX, gy + gh + 3); ctx.stroke();
    const mx = gx + gw * tide.level;
    ctx.fillStyle = P().cream; ctx.strokeStyle = P().ink; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(mx, gy + gh / 2, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(246,236,210,0.55)';
    ctx.font = `bold 8px ${FONT_S}`;
    ctx.textAlign = 'left'; ctx.fillText('EBB', gx, y + 28);
    ctx.textAlign = 'right'; ctx.fillText('FLOW', gx + gw, y + 28);
    ctx.restore();
  }

  function drawPrompt(ctx, game, prompt) {
    if (!prompt) return;
    const text = prompt.text;
    ctx.save();
    ctx.font = `bold 15px ${FONT_S}`;
    const tw = ctx.measureText(text).width;
    const w = tw + 96, h = 42;
    const x = (C().VIEW_W - w) / 2, y = C().VIEW_H - 88;
    panel(ctx, x, y, w, h, { r: 21, fill: 'rgba(10,37,48,0.92)', stroke: 'rgba(255,224,150,0.65)' });
    const kx = x + 14, ky = y + 9;
    ctx.fillStyle = prompt.tone === 'warn' ? P().coral : P().amber;
    rr(ctx, kx, ky, 30, 24, 6); ctx.fill();
    ctx.fillStyle = '#3a2412';
    ctx.font = `bold 13px ${FONT_S}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(prompt.key || 'E', kx + 15, ky + 12.5);
    ctx.fillStyle = P().white;
    ctx.font = `bold 15px ${FONT_S}`;
    ctx.textAlign = 'left';
    ctx.fillText(text, kx + 42, y + h / 2 + 1);
    ctx.restore();
  }

  function drawLetterReveal(ctx, game) {
    const reveal = game.state.letterReveal;
    if (!reveal) return;
    const t = reveal.t;
    const dur = reveal.duration;
    const fadeIn = Math.min(1, t / 0.22);
    const fadeOut = Math.min(1, (dur - t) / 0.32);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    if (alpha <= 0) return;
    const letter = reveal.letter;
    const lm = TW.findLandmark(game.world, letter.landmarkId);
    const W = 620, H = 336;
    const x = (C().VIEW_W - W) / 2, y = 176 + (1 - fadeIn) * 26 - (1 - fadeOut) * 18;
    ctx.save();
    ctx.globalAlpha = alpha;
    // shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
    ctx.fillStyle = P().cream;
    rr(ctx, x, y, W, H, 10); ctx.fill();
    ctx.restore();
    // paper texture lines
    ctx.save();
    rr(ctx, x, y, W, H, 10); ctx.clip();
    ctx.fillStyle = '#f9f1dd';
    ctx.fillRect(x, y, W, H);
    ctx.strokeStyle = 'rgba(141,100,36,0.12)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath(); ctx.moveTo(x + 24, y + 40 + i * 30); ctx.lineTo(x + W - 24, y + 40 + i * 30); ctx.stroke();
    }
    // decorative deckle edge
    ctx.strokeStyle = 'rgba(180,68,54,0.4)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    rr(ctx, x + 10, y + 10, W - 20, H - 20, 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.strokeStyle = P().coralDark; ctx.lineWidth = 2;
    rr(ctx, x, y, W, H, 10); ctx.stroke();
    // header
    ctx.fillStyle = P().coralDark;
    ctx.font = `bold 12px ${FONT_S}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('TIDE-LETTER DELIVERED', x + 38, y + 42);
    ctx.fillStyle = P().ink;
    ctx.font = `bold 23px ${FONT_D}`;
    ctx.fillText(letter.to, x + 38, y + 72);
    ctx.fillStyle = P().inkSoft;
    ctx.font = `italic 16px ${FONT_D}`;
    ctx.fillText(`at ${lm.name}`, x + 38, y + 97);
    // poem
    ctx.fillStyle = P().ink;
    ctx.font = `italic 25px ${FONT_D}`;
    const lines = letter.poem.split('\n');
    lines.forEach((line, i) => ctx.fillText(line, x + 38, y + 154 + i * 38));
    // wax seal with progress
    const sx = x + W - 94, sy = y + 84;
    ctx.fillStyle = letter.seal === 'teal' ? '#2a7d6f' : letter.seal === 'amber' ? '#d9a441' : '#e8674f';
    ctx.strokeStyle = 'rgba(29,42,51,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,250,240,0.65)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(sx, sy, 23, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = P().white;
    ctx.font = `bold 22px ${FONT_D}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('T', sx, sy + 1);
    // stamp
    const px = x + W - 200, py = y + H - 76;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.1);
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = P().coral; ctx.lineWidth = 3.5;
    rr(ctx, -78, -24, 156, 48, 8); ctx.stroke();
    ctx.fillStyle = P().coral;
    ctx.font = `bold 20px ${FONT_S}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SEALED', 0, 1);
    ctx.restore();
    // progress
    const prog = TW.letters.progressSummary(game.state.delivered);
    ctx.fillStyle = P().inkSoft;
    ctx.font = `bold 13px ${FONT_S}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${prog.delivered} of ${prog.total} letters delivered${prog.done ? ' — the harbor is lit' : ''}`, x + 38, y + H - 42);
    ctx.restore();
  }

  function drawToast(ctx, game) {
    const toast = game.state.toast;
    if (!toast) return;
    const fade = Math.min(1, toast.t / 0.2, (toast.duration - toast.t) / 0.4);
    if (fade <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, fade));
    ctx.font = `bold 14px ${FONT_S}`;
    const tw = ctx.measureText(toast.text).width;
    const w = tw + 48, h = 38;
    const x = (C().VIEW_W - w) / 2, y = 96;
    panel(ctx, x, y, w, h, { r: 19, fill: 'rgba(10,37,48,0.9)', stroke: 'rgba(246,236,210,0.35)' });
    ctx.fillStyle = P().white;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(toast.text, C().VIEW_W / 2, y + h / 2 + 1);
    ctx.restore();
  }

  function drawIntro(ctx, game) {
    if (!game.state.intro || game.state.intro <= 0 || game.state.mapOpen) return;
    const a = Math.min(1, game.state.intro / 1.2, (6.2 - game.state.intro) / 0.8);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    const w = 640, h = 54, x = (C().VIEW_W - w) / 2, y = 100;
    panel(ctx, x, y, w, h, { r: 27, fill: 'rgba(10,37,48,0.88)', stroke: 'rgba(255,184,77,0.45)' });
    ctx.fillStyle = P().cream;
    ctx.font = `italic 16px ${FONT_D}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Dusk, seven tide-letters, one small postbird. Deliver them before the lamps go out.', C().VIEW_W / 2, y + h / 2 + 1);
    ctx.restore();
  }

  function drawControlsHint(ctx, game) {
    const state = game.state;
    ctx.save();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(246,236,210,0.68)';
    ctx.font = `11px ${FONT_S}`;
    ctx.fillText('WASD / arrows — walk     E — deliver · board     Q — next bearing     M — chart     F — sound', 24, C().VIEW_H - 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(246,236,210,0.58)';
    ctx.font = `italic 13px ${FONT_D}`;
    ctx.fillText('THE TIDE-WRITER', C().VIEW_W - 24, C().VIEW_H - 18);
    // clickable sound and chart mini buttons near bottom-right above hint
    const btns = [];
    const by = C().VIEW_H - 62;
    const soundLabel = state.soundOn ? 'SOUND ON' : 'MUTED';
    ctx.font = `bold 10px ${FONT_S}`;
    const soundW = ctx.measureText(soundLabel).width + 30;
    const soundRect = { x: C().VIEW_W - 24 - soundW, y: by, w: soundW, h: 26, action: 'sound' };
    const chartRect = { x: soundRect.x - 66, y: by, w: 58, h: 26, action: 'map' };
    for (const [rect, label] of [[chartRect, 'CHART'], [soundRect, soundLabel]]) {
      ctx.fillStyle = 'rgba(10,37,48,0.78)';
      rr(ctx, rect.x, rect.y, rect.w, rect.h, 13); ctx.fill();
      ctx.strokeStyle = 'rgba(246,236,210,0.3)'; ctx.lineWidth = 1;
      rr(ctx, rect.x, rect.y, rect.w, rect.h, 13); ctx.stroke();
      ctx.fillStyle = 'rgba(246,236,210,0.85)';
      ctx.font = `bold 10px ${FONT_S}`;
      ctx.textAlign = 'center';
      ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
    }
    state.clickables = [chartRect, soundRect];
    ctx.restore();
  }

  function drawWinOverlay(ctx, game) {
    const state = game.state;
    if (!state.won || state.time < state.winAt + C().DELIVERY.winDelay) return;
    const fade = Math.min(1, (state.time - (state.winAt + C().DELIVERY.winDelay)) / 0.7);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, fade));
    ctx.fillStyle = 'rgba(5,18,25,0.7)';
    ctx.fillRect(0, 0, C().VIEW_W, C().VIEW_H);
    const W = 780, H = 440, x = (C().VIEW_W - W) / 2, y = 140;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 16;
    ctx.fillStyle = P().cream;
    rr(ctx, x, y, W, H, 14); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = P().coralDark; ctx.lineWidth = 2.5;
    rr(ctx, x, y, W, H, 14); ctx.stroke();
    ctx.strokeStyle = 'rgba(180,68,54,0.4)'; ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 5]);
    rr(ctx, x + 14, y + 14, W - 28, H - 28, 8); ctx.stroke();
    ctx.setLineDash([]);
    // little lamp row
    for (let i = 0; i < 9; i++) {
      const lx = x + 130 + i * 65, ly = y + 74 + Math.sin(i * 1.3) * 4;
      TW.render.glow(ctx, lx, ly, 34, P().amber, 0.55);
      ctx.fillStyle = P().amber;
      ctx.beginPath(); ctx.arc(lx, ly, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = P().brassDark; ctx.lineWidth = 1.6; ctx.stroke();
    }
    ctx.fillStyle = P().coralDark;
    ctx.font = `bold 13px ${FONT_S}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('ALL SEVEN TIDE-LETTERS DELIVERED', x + W / 2, y + 130);
    ctx.fillStyle = P().ink;
    ctx.font = `bold 50px ${FONT_D}`;
    ctx.fillText('THE TIDE HAS TOLD', x + W / 2, y + 196);
    ctx.fillStyle = P().inkSoft;
    ctx.font = `italic 19px ${FONT_D}`;
    ctx.fillText('Every lamp on the harbor is lit, and the evening has somewhere to go.', x + W / 2, y + 236);
    // stats row
    const stats = [
      ['LETTERS', '7 / 7'],
      ['HARBOR LAMPS', '9 / 9'],
      ['EVENING', formatClock(state.winAt)],
      ['TRAM RIDES', String(state.stats.tramRides)],
    ];
    stats.forEach(([label, val], i) => {
      const sx = x + 90 + i * 160;
      ctx.fillStyle = 'rgba(42,125,111,0.1)';
      rr(ctx, sx - 62, y + 272, 124, 74, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(42,125,111,0.35)'; ctx.lineWidth = 1.3;
      rr(ctx, sx - 62, y + 272, 124, 74, 10); ctx.stroke();
      ctx.fillStyle = P().ink;
      ctx.font = `bold 25px ${FONT_D}`;
      ctx.fillText(val, sx, y + 314);
      ctx.fillStyle = P().inkSoft;
      ctx.font = `bold 9.5px ${FONT_S}`;
      ctx.fillText(label, sx, y + 334);
    });
    ctx.fillStyle = P().tealDeep;
    ctx.font = `bold 14px ${FONT_S}`;
    ctx.fillText('PRESS ENTER — WRITE THE EVENING AGAIN', x + W / 2, y + H - 42);
    ctx.restore();
  }

  // ---------- Full-screen harbor chart ----------

  function drawMapOverlay(ctx, game) {
    const state = game.state;
    const world = game.world;
    const time = state.time;
    const tide = TW.tide.tideStatusAt(time);
    const target = TW.letters.currentTarget(state, world);
    const hotspots = [];

    // parchment sheet
    const bg = ctx.createLinearGradient(0, 0, 0, C().VIEW_H);
    bg.addColorStop(0, '#f4e6c8');
    bg.addColorStop(0.55, '#efdcb8');
    bg.addColorStop(1, '#e6ce9f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, C().VIEW_W, C().VIEW_H);
    // paper grain
    ctx.save();
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 70; i++) {
      const y = (i * 97) % C().VIEW_H;
      ctx.fillStyle = i % 2 ? '#8d6424' : '#5a3a28';
      ctx.fillRect(0, y, C().VIEW_W, 1);
    }
    ctx.restore();
    // frame
    ctx.strokeStyle = '#5a3a28'; ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, C().VIEW_W - 28, C().VIEW_H - 28);
    ctx.strokeStyle = 'rgba(90,58,40,0.55)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(22, 22, C().VIEW_W - 44, C().VIEW_H - 44);
    // small brass corner studs on the chart frame
    for (const [cx, cy] of [[14, 14], [C().VIEW_W - 14, 14], [14, C().VIEW_H - 14], [C().VIEW_W - 14, C().VIEW_H - 14]]) {
      ctx.fillStyle = '#8d6424'; ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 6, cy); ctx.lineTo(cx, cy + 6); ctx.lineTo(cx - 6, cy);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // header
    ctx.fillStyle = '#3a2418';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = `bold 34px ${FONT_D}`;
    ctx.fillText('THE HARBOR OF SEVEN LETTERS', 440, 66);
    ctx.fillStyle = '#8d6424';
    ctx.font = `italic 14px ${FONT_D}`;
    ctx.fillText('Tide-Writer\u2019s Chart  ·  dusk edition  ·  boardwalk, low-tide causeway and tide-tram', 440, 88);

    // map area
    const x0 = 44, y0 = 108, scale = 0.33;
    const mw = world.w * scale, mh = world.h * scale;
    ctx.save();
    // sea paper
    const seaGrad = ctx.createLinearGradient(x0, y0, x0 + mw, y0 + mh);
    seaGrad.addColorStop(0, '#c8e2d7');
    seaGrad.addColorStop(0.5, '#b9d7cd');
    seaGrad.addColorStop(1, '#a9cbc2');
    ctx.fillStyle = seaGrad;
    rr(ctx, x0, y0, mw, mh, 6); ctx.fill();
    ctx.save();
    rr(ctx, x0, y0, mw, mh, 6); ctx.clip();
    // sea wave marks
    ctx.strokeStyle = 'rgba(42,125,111,0.28)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 46; i++) {
      const wx = x0 + ((i * 137) % mw), wy = y0 + ((i * 83) % mh);
      ctx.beginPath();
      ctx.moveTo(wx - 8, wy);
      ctx.quadraticCurveTo(wx, wy - 4, wx + 8, wy);
      ctx.stroke();
    }
    // faint rhumb lines fanning out from the chart compass
    ctx.save();
    ctx.strokeStyle = 'rgba(90,138,138,0.18)';
    ctx.lineWidth = 1;
    const roseX = x0 + 58, roseY = y0 + mh - 58;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + Math.PI / 8;
      ctx.beginPath();
      ctx.moveTo(roseX, roseY);
      ctx.lineTo(roseX + Math.cos(a) * 900, roseY + Math.sin(a) * 900);
      ctx.stroke();
    }
    ctx.restore();
    // hand-lettered sea names in the quiet water
    ctx.save();
    ctx.fillStyle = 'rgba(58,116,112,0.62)';
    ctx.font = `italic 12px ${FONT_D}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('T H E   L A N T E R N   S E A', x0 + mw / 2 - 12, y0 + 23);
    ctx.textAlign = 'right';
    ctx.fillText('T H E   E B B I N G   R E A C H', x0 + mw - 12, y0 + mh - 22);
    ctx.restore();
    // islands
    for (const isl of world.islands) {
      const pts = isl.shape.map((p) => mapTransform(x0, y0, scale, p[0], p[1]));
      ctx.beginPath();
      pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.closePath();
      ctx.fillStyle = isl.id === 'shoal' ? '#e2c98f' : '#d8c183';
      ctx.fill();
      ctx.strokeStyle = '#6b472f'; ctx.lineWidth = 1.8; ctx.stroke();
      const inner = isl.shape.map((p) => mapTransform(x0, y0, scale, isl.x + (p[0] - isl.x) * isl.grass, isl.y + (p[1] - isl.y) * isl.grass));
      ctx.beginPath();
      inner.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.closePath();
      ctx.fillStyle = isl.id === 'shoal' ? 'rgba(200,171,114,0.8)' : 'rgba(125,168,122,0.62)';
      ctx.fill();
    }
    // boardwalks
    for (const bw of world.boardwalks) {
      const a = mapTransform(x0, y0, scale, bw.ax, bw.ay);
      const b = mapTransform(x0, y0, scale, bw.bx, bw.by);
      ctx.strokeStyle = '#6b472f'; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = '#d6a66b'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // causeways
    for (const cw of world.causeways) {
      const a = mapTransform(x0, y0, scale, cw.ax, cw.ay);
      const b = mapTransform(x0, y0, scale, cw.bx, cw.by);
      ctx.save();
      ctx.strokeStyle = tide.open ? '#c9793d' : 'rgba(90,138,138,0.75)';
      ctx.lineWidth = 2.8;
      ctx.setLineDash(tide.open ? [7, 5] : [3, 5]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.restore();
    }
    // tram loop
    const samples = world.tramPath.samples;
    ctx.save();
    ctx.strokeStyle = '#c04a3b';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    for (let i = 0; i <= samples.length; i += 3) {
      const s = samples[i % samples.length];
      const p = mapTransform(x0, y0, scale, s.x, s.y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    // stations
    // tiny charted skiffs in open water
    for (const [wx, wy, col] of [[850, 640, '#c04a3b'], [2280, 1200, '#d9a441'], [760, 1280, '#2a7d6f'], [1480, 1490, '#e8674f']]) {
      const p = mapTransform(x0, y0, scale, wx, wy);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = 'rgba(90,138,138,0.28)';
      ctx.beginPath(); ctx.ellipse(0, 5, 10, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col; ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-8, 0); ctx.quadraticCurveTo(0, 5, 9, -1);
      ctx.quadraticCurveTo(4, 4, 0, 4); ctx.quadraticCurveTo(-5, 4, -8, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(0, -12); ctx.stroke();
      ctx.fillStyle = '#f6ecd2';
      ctx.beginPath(); ctx.moveTo(1, -11); ctx.lineTo(9, -5); ctx.lineTo(1, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    for (const st of world.tramStops) {
      const p = mapTransform(x0, y0, scale, st.x, st.y);
      ctx.fillStyle = '#f6ecd2'; ctx.strokeStyle = '#c04a3b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8d4a3a';
      ctx.font = `bold 7.5px ${FONT_S}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText('HALT', p.x, p.y + 8);
    }
    // landmark pins
    for (const lm of world.landmarks) {
      const p = mapTransform(x0, y0, scale, lm.x, lm.y);
      const isTarget = target && target.landmarkId === lm.id;
      const delivered = lm.letter && state.delivered[lm.letter];
      if (isTarget) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 4);
        ctx.strokeStyle = `rgba(232,103,79,${0.55 + pulse * 0.4})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, 14 + pulse * 4, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = isTarget ? '#e8674f' : (delivered || lm.id === 'postoffice' || lm.id === 'salt') ? '#2a7d6f' : '#f6ecd2';
      ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (delivered) {
        ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x - 3, p.y); ctx.lineTo(p.x - 0.5, p.y + 2.6); ctx.lineTo(p.x + 3.4, p.y - 2.6); ctx.stroke();
      }
      const label = lm.name.toUpperCase();
      ctx.font = `bold 11.5px ${FONT_S}`;
      const tw = ctx.measureText(label).width;
      const lx = Math.min(x0 + mw - tw - 6, Math.max(x0 + 4, p.x - tw / 2));
      const ly = p.y > y0 + mh - 40 ? p.y - 26 : p.y + 12;
      ctx.fillStyle = isTarget ? '#e8674f' : 'rgba(246,236,210,0.92)';
      rr(ctx, lx - 5, ly - 2, tw + 10, 17, 4); ctx.fill();
      ctx.strokeStyle = isTarget ? '#5a2a20' : 'rgba(90,58,40,0.5)'; ctx.lineWidth = 1.2;
      rr(ctx, lx - 5, ly - 2, tw + 10, 17, 4); ctx.stroke();
      ctx.fillStyle = isTarget ? '#fffaf0' : '#3a2418';
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(label, lx, ly + 1.5);
      hotspots.push({ x: p.x - 26, y: p.y - 20, w: 52, h: 54, letterId: lm.letter, landmarkId: lm.id, action: 'landmark' });
    }
    // player marker
    const pl = state.player;
    const pp = mapTransform(x0, y0, scale, pl.x, pl.y);
    const ang = Math.atan2(pl.vy, pl.vx);
    ctx.save();
    ctx.translate(pp.x, pp.y);
    ctx.fillStyle = 'rgba(255,250,240,0.85)';
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(pl.moving ? ang : -Math.PI / 2);
    ctx.fillStyle = '#1d2a33'; ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    // warm paper edge burn inside the chart
    const paperVg = ctx.createRadialGradient(x0 + mw / 2, y0 + mh / 2, mh * 0.35, x0 + mw / 2, y0 + mh / 2, mw * 0.72);
    paperVg.addColorStop(0, 'rgba(90,58,40,0)');
    paperVg.addColorStop(1, 'rgba(90,58,40,0.13)');
    ctx.fillStyle = paperVg;
    ctx.fillRect(x0, y0, mw, mh);
    ctx.restore();

    // map border
    ctx.strokeStyle = '#5a3a28'; ctx.lineWidth = 2.5;
    rr(ctx, x0, y0, mw, mh, 6); ctx.stroke();

    // compass rose bottom-left inside map
    const rcx = x0 + 58, rcy = y0 + mh - 58;
    ctx.save();
    ctx.translate(rcx, rcy);
    ctx.fillStyle = 'rgba(246,236,210,0.85)';
    ctx.strokeStyle = '#5a3a28'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const long = i % 2 === 0 ? 28 : 16;
      ctx.strokeStyle = i % 2 === 0 ? '#5a3a28' : '#8d6424';
      ctx.lineWidth = i % 2 === 0 ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
      ctx.lineTo(Math.cos(a) * long, Math.sin(a) * long);
      ctx.stroke();
    }
    ctx.fillStyle = '#8d6424';
    ctx.font = `bold 11px ${FONT_D}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, -29);
    ctx.restore();

    // horizontal legend strip below the map
    ctx.save();
    ctx.fillStyle = 'rgba(246,236,210,0.88)';
    ctx.strokeStyle = 'rgba(90,58,40,0.55)'; ctx.lineWidth = 1.4;
    rr(ctx, x0, y0 + mh + 8, mw, 28, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2418';
    ctx.font = `bold 9.5px ${FONT_S}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const leg = [
      ['#6b472f', 'boardwalk (always open)', 'solid'],
      ['#c9793d', 'causeway (low tide only)', 'dash'],
      ['#c04a3b', 'tide-tram loop', 'dash2'],
      ['#e8674f', 'current bearing', 'dot'],
    ];
    leg.forEach(([col, text, kind], i) => {
      const lx = x0 + 16 + i * 194;
      const ly = y0 + mh + 22;
      ctx.strokeStyle = col; ctx.lineWidth = 2.4;
      if (kind === 'dot') {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(lx + 8, ly, 4, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.setLineDash(kind === 'dash' ? [4, 3] : kind === 'dash2' ? [6, 4] : []);
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 20, ly); ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = '#3a2418';
      ctx.font = `10.5px ${FONT_S}`;
      ctx.fillText(text, lx + 28, ly);
    });
    ctx.restore();

    // right-hand panel: letters & tide
    const px0 = 864, py0 = 108, pw = 378;
    ctx.fillStyle = 'rgba(246,236,210,0.72)';
    ctx.strokeStyle = '#5a3a28'; ctx.lineWidth = 2;
    rr(ctx, px0, py0, pw, 560, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8d6424';
    ctx.font = `bold 11px ${FONT_S}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('THE SEVEN TIDE-LETTERS', px0 + 16, py0 + 26);
    ctx.strokeStyle = 'rgba(90,58,40,0.4)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px0 + 14, py0 + 34); ctx.lineTo(px0 + pw - 14, py0 + 34); ctx.stroke();
    let rowY = py0 + 42;
    for (const letter of TW.letters.LETTERS) {
      const lm = TW.findLandmark(world, letter.landmarkId);
      const isTarget = target && target.id === letter.id;
      const done = state.delivered[letter.id];
      const rh = 60;
      if (isTarget) {
        ctx.fillStyle = 'rgba(232,103,79,0.14)';
        rr(ctx, px0 + 8, rowY, pw - 16, rh - 4, 6); ctx.fill();
        ctx.strokeStyle = 'rgba(232,103,79,0.7)'; ctx.lineWidth = 1.5;
        rr(ctx, px0 + 8, rowY, pw - 16, rh - 4, 6); ctx.stroke();
      }
      ctx.fillStyle = done ? '#2a7d6f' : letter.seal === 'amber' ? '#d9a441' : letter.seal === 'teal' ? '#2a7d6f' : '#e8674f';
      ctx.beginPath(); ctx.arc(px0 + 26, rowY + 16, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(58,36,24,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#3a2418';
      ctx.font = `bold 12px ${FONT_S}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(lm ? lm.name.toUpperCase() : letter.id, px0 + 40, rowY + 16);
      ctx.fillStyle = done ? '#2a7d6f' : '#8d6424';
      ctx.font = `bold 9px ${FONT_S}`;
      ctx.textAlign = 'right';
      ctx.fillText(done ? 'DELIVERED' : isTarget ? 'BEARING' : 'WAITING', px0 + pw - 16, rowY + 16);
      ctx.fillStyle = '#5a4a3a';
      ctx.font = `italic 11px ${FONT_D}`;
      ctx.textAlign = 'left';
      const lines = letter.poem.split('\n');
      ctx.fillText(lines[0], px0 + 40, rowY + 32);
      ctx.fillText(lines[1], px0 + 40, rowY + 46);
      hotspots.push({ x: px0 + 8, y: rowY, w: pw - 16, h: rh - 4, letterId: letter.id, landmarkId: letter.landmarkId, action: 'letter' });
      rowY += rh;
    }
    // tide status box in panel
    const ty = rowY + 8;
    ctx.fillStyle = tide.open ? 'rgba(42,125,111,0.15)' : 'rgba(232,103,79,0.15)';
    rr(ctx, px0 + 12, ty, pw - 24, 58, 6); ctx.fill();
    ctx.strokeStyle = tide.open ? 'rgba(42,125,111,0.6)' : 'rgba(232,103,79,0.6)'; ctx.lineWidth = 1.4;
    rr(ctx, px0 + 12, ty, pw - 24, 58, 6); ctx.stroke();
    ctx.fillStyle = tide.open ? '#1c5954' : '#8f3527';
    ctx.font = `bold 15px ${FONT_D}`;
    ctx.textAlign = 'left';
    ctx.fillText(`TIDE: ${tide.label}`, px0 + 24, ty + 23);
    ctx.fillStyle = '#4a3a2a';
    ctx.font = `11px ${FONT_S}`;
    ctx.fillText(`${tide.sublabel} — ${tide.open ? 'closing' : 'ebb'} in ${formatClock(tide.secondsToChange)}`, px0 + 24, ty + 41);

    // footer
    ctx.fillStyle = '#5a4a3a';
    ctx.font = `bold 12px ${FONT_S}`;
    ctx.textAlign = 'center';
    ctx.fillText('M / Esc — close chart     ·     Click a landmark or letter to set your bearing', 600, C().VIEW_H - 34);
    ctx.fillStyle = 'rgba(90,74,58,0.8)';
    ctx.font = `italic 12px ${FONT_D}`;
    ctx.textAlign = 'right';
    ctx.fillText('Tide-Writer\u2019s Chart · 1 unit = 6 m', 1244, C().VIEW_H - 34);

    state.clickables = hotspots;
    state.mapArea = { x: x0, y: y0, w: mw, h: mh, scale };
  }

  function drawHUD(ctx, game) {
    if (game.state.mapOpen) {
      drawMapOverlay(ctx, game);
      return;
    }
    const time = game.state.time;
    const tide = TW.tide.tideStatusAt(time);
    ctx.save();
    drawMinimap(ctx, game, time, tide);
    drawQuestBar(ctx, game, time);
    drawTideBar(ctx, game, time, tide);
    drawIntro(ctx, game);
    drawToast(ctx, game);
    drawPrompt(ctx, game, game.state.prompt);
    drawLetterReveal(ctx, game);
    drawControlsHint(ctx, game);
    drawWinOverlay(ctx, game);
    ctx.restore();
  }

  function handleClick(game, mx, my) {
    const state = game.state;
    if (state.won && state.time >= state.winAt + C().DELIVERY.winDelay) return 'win';
    const spots = state.clickables || [];
    for (const sp of spots) {
      if (mx >= sp.x && mx <= sp.x + sp.w && my >= sp.y && my <= sp.y + sp.h) {
        if (sp.action === 'sound') return 'sound';
        if (sp.action === 'map') return 'toggleMap';
        if (sp.action === 'landmark' || sp.action === 'letter') {
          if (sp.letterId) {
            if (TW.letters.setTarget(state, sp.letterId)) return 'target';
          }
          return 'landmarkInfo:' + sp.landmarkId;
        }
      }
    }
    if (state.mapOpen && state.mapArea) {
      const area = state.mapArea;
      if (mx < area.x || mx > area.x + area.w || my < area.y || my > area.y + area.h) return 'closeMap';
    }
    return null;
  }

  TW.hud = {
    drawHUD, drawMapOverlay, drawMinimap, drawQuestBar, drawTideBar, drawPrompt,
    drawLetterReveal, drawToast, drawWinOverlay, drawControlsHint, handleClick,
    drawMiniWorld, formatClock, panel,
  };
})();
