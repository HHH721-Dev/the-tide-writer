// THE TIDE-WRITER — deterministic screenshot stages and the in-game four-panel
// recap cover poster, composed from the game's own renderer into one canvas.
(function () {
  'use strict';
  const TW = globalThis.TideWriter = globalThis.TideWriter || {};
  const C = () => TW.CONFIG;
  const P = () => TW.CONFIG.COLORS;

  function clearTransient(state) {
    state.intro = 0;
    state.toast = null;
    state.particles = [];
    state.ripples = [];
    state.prompt = null;
    state.won = false;
    state.letterReveal = null;
    state.mapOpen = false;
    state.targetId = null;
  }

  function setDelivered(state, ids) {
    state.delivered = TW.letters.createDelivered();
    for (const id of ids) state.delivered[id] = true;
  }

  function placeTramAtPath(tram, world, x, y, opts) {
    const o = opts || {};
    tram.s = TW.geometry.projectPointOnPath(world.tramPath, x, y);
    tram.speed = o.speed != null ? o.speed : C().TRAM.cruiseSpeed;
    tram.dwell = o.dwell || 0;
    tram.atStation = null;
    tram.hailStation = null;
    tram.wobble = o.wobble != null ? o.wobble : 1.4;
    const nxt = TW.tram.nextStopAhead(world, tram.s + 4);
    tram.targetIdx = nxt ? nxt.idx : null;
  }

  function setupWalk(game) {
    const s = game.state;
    const world = game.world;
    clearTransient(s);
    s.time = 11.0;
    setDelivered(s, ['bell', 'watch']);
    s.targetId = 'mill';
    s.player.riding = false;
    s.player.wantsAlight = false;
    TW.player.placePlayer(s.player, 842, 300);
    s.player.vx = 140; s.player.vy = 12;
    s.player.moving = true;
    s.player.facing = 1;
    s.player.facingAngle = 0;
    s.player.walkPhase = 2.1;
    s.player.speed = 140;
    placeTramAtPath(s.tram, world, 1600, 690, { wobble: 0.4 });
    TW.camera.snapCamera(s.camera, 1210, 420, 0.9, world);
    s.camera.lookX = 24; s.camera.lookY = 0;
  }

  function setupMap(game) {
    const s = game.state;
    const world = game.world;
    clearTransient(s);
    s.time = 12.2;
    setDelivered(s, ['bell', 'light', 'watch']);
    s.targetId = 'mill';
    s.player.riding = false;
    TW.player.placePlayer(s.player, 880, 320);
    s.player.moving = false;
    s.player.vx = 0; s.player.vy = 0;
    placeTramAtPath(s.tram, world, 1120, 1180, { wobble: 0.2 });
    TW.camera.snapCamera(s.camera, 1180, 480, 0.9, world);
    s.mapOpen = true;
  }

  function setupTram(game) {
    const s = game.state;
    const world = game.world;
    clearTransient(s);
    s.time = 14.0;
    setDelivered(s, ['bell', 'light', 'kite']);
    s.targetId = 'glass';
    placeTramAtPath(s.tram, world, 1712, 800, { speed: 236, wobble: 1.2 });
    const pose = TW.tram.tramPose(s.tram, world);
    TW.player.placePlayer(s.player, pose.x, pose.y);
    s.player.riding = true;
    s.player.moving = false;
    s.player.vx = Math.cos(pose.heading) * 200;
    s.player.vy = Math.sin(pose.heading) * 200;
    TW.camera.snapCamera(s.camera, 1720, 900, 0.95, world);
    s.camera.lookX = 18; s.camera.lookY = 4;
    s.prompt = { key: 'E', text: 'Ring for Glassworks Halt', tone: 'normal' };
  }

  function applyShot(game, name) {
    if (name === 'walk') setupWalk(game);
    else if (name === 'map') setupMap(game);
    else if (name === 'tram') setupTram(game);
    else if (name === 'recap') {
      setupWalk(game);
      game.state.time = 11;
    }
    return name;
  }

  function drawPanelBigLabels(ctx, game, size, offsets) {
    const cam = game.state.camera;
    const state = game.state;
    const world = game.world;
    const fs = size || 17;
    const dyMap = offsets || {};
    for (const lm of world.landmarks) {
      const sp = TW.camera.worldToScreen(cam, lm.x, lm.y + 26 + (dyMap[lm.id] || 0));
      if (sp.x < -40 || sp.x > C().VIEW_W + 40 || sp.y < -30 || sp.y > C().VIEW_H + 30) continue;
      const lit = TW.render.isLandmarkLit(lm, game);
      const label = lm.name.toUpperCase();
      ctx.save();
      ctx.font = `bold ${fs}px ${TW.render.FONT_SANS}`;
      const w = ctx.measureText(label).width + fs * 0.9;
      const h = fs + 8;
      const lx = Math.max(10, Math.min(C().VIEW_W - w - 10, sp.x - w / 2));
      ctx.fillStyle = 'rgba(10,37,48,0.82)';
      TW.render.roundRect(ctx, lx, sp.y, w, h, fs * 0.4);
      ctx.fill();
      ctx.strokeStyle = lit ? '#ffb84d' : 'rgba(246,236,210,0.5)';
      ctx.lineWidth = 2;
      TW.render.roundRect(ctx, lx, sp.y, w, h, fs * 0.4);
      ctx.stroke();
      ctx.fillStyle = lit ? '#ffe29a' : '#f6ecd2';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, lx + w / 2, sp.y + h / 2 + 1);
      ctx.restore();
    }
  }

  function renderPanelTo(game, setupFn, targetCtx, dx, dy, dw, dh) {
    const canvas = document.createElement('canvas');
    canvas.width = C().VIEW_W;
    canvas.height = C().VIEW_H;
    const ctx = canvas.getContext('2d');
    const info = setupFn(game) || {};
    // set camera/time into shared state for HUD readers
    if (info.camera) game.state.camera = info.camera;
    if (info.time != null) game.state.time = info.time;
    TW.render.drawWorld(ctx, game);
    if (info.showHud !== false) {
      if (info.labels !== false) {
        TW.render.drawLandmarkLabels(ctx, game);
        TW.render.drawCausewayLabels(ctx, game);
      }
      TW.hud.drawHUD(ctx, game);
    } else if (info.letterOnly) {
      if (info.labels) drawPanelBigLabels(ctx, game, info.labelSize, info.labelOffsets);
      TW.hud.drawLetterReveal(ctx, game);
    } else {
      if (info.labels) drawPanelBigLabels(ctx, game, info.labelSize, info.labelOffsets);
    }
    targetCtx.drawImage(canvas, dx, dy, dw, dh);
  }

  function panelBackdrop(ctx, x, y, w, h) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 7;
    ctx.fillStyle = '#0a2530';
    TW.render.roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 12);
    ctx.fill();
    ctx.restore();
  }

  function panelFrame(ctx, x, y, w, h, index, title, sub) {
    const Pc = P();
    // caption strip
    ctx.save();
    const ch = 34;
    ctx.fillStyle = 'rgba(8,28,37,0.9)';
    TW.render.roundRect(ctx, x, y + h - ch, w, ch, 0);
    ctx.fill();
    ctx.fillStyle = Pc.coral;
    ctx.beginPath();
    ctx.arc(x + 22, y + h - ch / 2, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = Pc.white;
    ctx.font = `bold 13px ${TW.render.FONT_SANS}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(index), x + 22, y + h - ch / 2 + 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = Pc.cream;
    ctx.font = `bold 17px ${TW.render.FONT_SERIF || TW.render.FONT_DISPLAY}`;
    ctx.fillText(title, x + 42, y + h - ch / 2 + 1);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(246,236,210,0.72)';
    ctx.font = `10.5px ${TW.render.FONT_SANS}`;
    ctx.fillText(sub, x + w - 14, y + h - ch / 2 + 1);
    ctx.restore();
    // border
    ctx.save();
    ctx.strokeStyle = 'rgba(246,236,210,0.62)';
    ctx.lineWidth = 2.2;
    TW.render.roundRect(ctx, x, y, w, h, 8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,184,77,0.28)';
    ctx.lineWidth = 1;
    TW.render.roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 5);
    ctx.stroke();
    ctx.restore();
  }

  function renderRecap(ctx, game) {
    const Pc = P();
    const s = game.state;
    const world = game.world;

    // poster background
    const bg = ctx.createLinearGradient(0, 0, 0, C().VIEW_H);
    bg.addColorStop(0, '#0b2c3a');
    bg.addColorStop(0.45, '#0e3d50');
    bg.addColorStop(1, '#071b25');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, C().VIEW_W, C().VIEW_H);
    // warm dusk glow behind the title and upper-right corner
    const warmGlow = ctx.createRadialGradient(1040, -30, 20, 1040, -30, 560);
    warmGlow.addColorStop(0, 'rgba(255,176,108,0.34)');
    warmGlow.addColorStop(0.5, 'rgba(255,168,96,0.1)');
    warmGlow.addColorStop(1, 'rgba(255,168,96,0)');
    ctx.fillStyle = warmGlow;
    ctx.fillRect(0, 0, C().VIEW_W, C().VIEW_H);
    const titleGlow = ctx.createRadialGradient(640, 50, 10, 640, 50, 390);
    titleGlow.addColorStop(0, 'rgba(255,196,120,0.16)');
    titleGlow.addColorStop(1, 'rgba(255,196,120,0)');
    ctx.fillStyle = titleGlow;
    ctx.fillRect(200, 0, 880, 130);
    ctx.save();
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 90; i++) {
      const x = (i * 173) % C().VIEW_W, y = (i * 89) % C().VIEW_H;
      ctx.fillStyle = i % 3 === 0 ? '#ffd58a' : '#9fe3c8';
      ctx.beginPath(); ctx.arc(x, y, 1.1 + (i % 3) * 0.4, 0, Math.PI * 2); ctx.fill();
    }
    // faint engraved chart lines in the lower corners
    ctx.globalAlpha = 0.07;
    ctx.strokeStyle = '#ffb84d';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(40, 700, 220 + i * 38, 110 + i * 22, -0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(1250, 30, 210 + i * 36, 100 + i * 20, -0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    // frame lines
    ctx.strokeStyle = 'rgba(255,184,77,0.55)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(12, 12, C().VIEW_W - 24, C().VIEW_H - 24);
    ctx.strokeStyle = 'rgba(246,236,210,0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(17, 17, C().VIEW_W - 34, C().VIEW_H - 34);

    // title
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = Pc.amber;
    ctx.font = `bold 12.5px ${TW.render.FONT_SANS}`;
    ctx.fillText('A DUSK HARBOR OPEN WORLD  ·  WALK OR RIDE THE TIDE-TRAM', 640, 31);
    ctx.strokeStyle = 'rgba(255,184,77,0.55)';
    ctx.lineWidth = 1.2;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(640 + dir * 238, 66); ctx.lineTo(640 + dir * 308, 66);
      ctx.stroke();
      ctx.fillStyle = Pc.amber;
      ctx.beginPath();
      ctx.moveTo(640 + dir * 318, 66); ctx.lineTo(640 + dir * 311, 62); ctx.lineTo(640 + dir * 311, 70);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(4,16,22,0.55)';
    ctx.font = `bold 47px ${TW.render.FONT_DISPLAY}`;
    ctx.fillText('THE TIDE-WRITER', 640, 75);
    ctx.fillStyle = Pc.white;
    ctx.font = `bold 47px ${TW.render.FONT_DISPLAY}`;
    ctx.fillText('THE TIDE-WRITER', 640, 73);
    ctx.restore();

    const x1 = 116, x2 = 652, w = 512, h = 288, y1 = 82, y2 = 380;

    // panel 1 — whole harbor panorama, all lamps lit
    panelBackdrop(ctx, x1, y1, w, h);
    renderPanelTo(game, () => {
      clearTransient(s);
      s.time = 10.4;
      setDelivered(s, ['bell', 'light', 'mill', 'glass', 'drydock', 'kite', 'watch']);
      s.targetId = null;
      s.player.riding = false;
      TW.player.placePlayer(s.player, 500, 824);
      s.player.moving = false;
      placeTramAtPath(s.tram, world, 1030, 482, { speed: 0, dwell: 0, wobble: 0.2 });
      const cam = TW.camera.createCamera(1200, 800, 0.355);
      TW.camera.snapCamera(cam, 1200, 800, 0.355, world);
      return { camera: cam, time: 10.4, showHud: false, labels: true, labelOffsets: { watch: -24 } };
    }, ctx, x1, y1, w, h);
    panelFrame(ctx, x1, y1, w, h, 1, 'THE HARBOR', '9 landmarks · 6 tidal causeways · 7 letters');

    // panel 2 — postbird under the lighthouse
    panelBackdrop(ctx, x2, y1, w, h);
    renderPanelTo(game, () => {
      clearTransient(s);
      s.time = 12.0;
      setDelivered(s, ['bell', 'light']);
      s.targetId = 'mill';
      s.player.riding = false;
      TW.player.placePlayer(s.player, 1052, 392);
      s.player.moving = true;
      s.player.vx = 80; s.player.vy = -20;
      s.player.facing = 1;
      s.player.walkPhase = 1.4;
      placeTramAtPath(s.tram, world, 1030, 482, { speed: 0, dwell: 2, wobble: 0.1 });
      s.tram.atStation = 1;
      const cam = TW.camera.createCamera(1165, 420, 0.92);
      TW.camera.snapCamera(cam, 1165, 420, 0.92, world);
      return { camera: cam, time: 12.0, showHud: false, labels: true, labelSize: 30 };
    }, ctx, x2, y1, w, h);
    panelFrame(ctx, x2, y1, w, h, 2, 'LIGHTHOUSE POINT', 'walk the boardwalks · tide clock');

    // panel 3 — tide-tram on the trestle
    panelBackdrop(ctx, x1, y2, w, h);
    renderPanelTo(game, () => {
      clearTransient(s);
      s.time = 14.0;
      setDelivered(s, ['bell', 'light', 'kite']);
      s.targetId = 'glass';
      placeTramAtPath(s.tram, world, 1712, 800, { speed: 236, wobble: 1.2 });
      const pose = TW.tram.tramPose(s.tram, world);
      TW.player.placePlayer(s.player, pose.x, pose.y);
      s.player.riding = true;
      s.player.vx = 200;
      const cam = TW.camera.createCamera(1720, 900, 0.95);
      TW.camera.snapCamera(cam, 1720, 900, 0.95, world);
      s.camera = cam;
      s.prompt = { key: 'E', text: 'Ring for Glassworks Halt', tone: 'normal' };
      return { camera: cam, time: 14.0, showHud: false, labels: true, labelSize: 30 };
    }, ctx, x1, y2, w, h);
    panelFrame(ctx, x1, y2, w, h, 3, 'THE TIDE-TRAM', 'ride the trestle · four halts · bell');

    // panel 4 — a tide-letter delivered at the Glassworks
    panelBackdrop(ctx, x2, y2, w, h);
    renderPanelTo(game, () => {
      clearTransient(s);
      s.time = 15.5;
      setDelivered(s, ['bell', 'light', 'mill', 'drydock', 'glass']);
      s.targetId = 'kite';
      s.player.riding = false;
      TW.player.placePlayer(s.player, 1988, 1042);
      s.player.moving = false;
      placeTramAtPath(s.tram, world, 1938, 978, { speed: 0, dwell: 2, wobble: 0.1 });
      s.tram.atStation = 2;
      const cam = TW.camera.createCamera(2028, 985, 0.9);
      TW.camera.snapCamera(cam, 2028, 985, 0.9, world);
      s.letterReveal = { letter: TW.letters.letterById('glass'), t: 1.1, duration: 2.7 };
      return { camera: cam, time: 15.5, showHud: false, letterOnly: true, labels: false };
    }, ctx, x2, y2, w, h);
    panelFrame(ctx, x2, y2, w, h, 4, 'LETTER DELIVERED', 'poem card · wax seal · n/7');

    // footer
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(246,236,210,0.85)';
    ctx.font = `bold 12.5px ${TW.render.FONT_SANS}`;
    ctx.fillText('WASD  WALK   ·   E  DELIVER / BOARD   ·   M  HARBOR CHART   ·   Q  BEARING   ·   F  SOUND', 640, 689);
    ctx.fillStyle = 'rgba(255,184,77,0.75)';
    ctx.font = `italic 10px ${TW.render.FONT_DISPLAY}`;
    ctx.fillText('Original harbor, art, letters and WebAudio — drawn live in Canvas 2D', 640, 703);
    ctx.restore();
  }

  TW.shots = { applyShot, renderRecap, setupWalk, setupMap, setupTram };
})();
