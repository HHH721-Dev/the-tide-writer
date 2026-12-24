// THE TIDE-WRITER — the postbird's weighty on-foot movement, collision and tidal wash-back.
(function () {
  'use strict';
  const TW = globalThis.TideWriter = globalThis.TideWriter || {};
  const C = () => TW.CONFIG;
  const G = () => TW.geometry;

  function createPlayer(x, y) {
    return {
      x, y,
      vx: 0, vy: 0,
      facing: 1,
      facingAngle: 0,
      walkPhase: 0,
      moving: false,
      speed: 0,
      surface: 'sand',
      onCauseway: null,
      lastSafe: { x, y },
      walkDistance: 0,
      riding: false,
      wantsAlight: false,
      stepTimer: C().PLAYER.stepDistance,
    };
  }

  function readInput(keys) {
    let x = 0, y = 0;
    if (keys.left) x -= 1;
    if (keys.right) x += 1;
    if (keys.up) y -= 1;
    if (keys.down) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  function stepPlayer(player, input, dt, world, causewayOpen, tideOpen) {
    const cfg = C().PLAYER;
    const events = { footsteps: [], washedBack: false, enteredCauseway: null, blockedWater: false };
    const surface = G().surfaceAt(player.x, player.y, world);
    player.surface = surface;
    const speedMul = cfg.surfaceSpeeds[surface] || 0.9;
    const targetVx = input.x * cfg.walkSpeed * speedMul;
    const targetVy = input.y * cfg.walkSpeed * speedMul;
    const accel = cfg.accel * dt;
    player.vx += Math.max(-accel, Math.min(accel, targetVx - player.vx));
    player.vy += Math.max(-accel, Math.min(accel, targetVy - player.vy));
    if (input.x === 0 && input.y === 0) {
      const drag = cfg.drag * dt;
      const sp = Math.hypot(player.vx, player.vy);
      if (sp <= drag) { player.vx = 0; player.vy = 0; }
      else { player.vx -= (player.vx / sp) * drag; player.vy -= (player.vy / sp) * drag; }
    }

    const nx = player.x + player.vx * dt;
    const ny = player.y + player.vy * dt;
    const wasOnCauseway = G().causewayAt(player.x, player.y, world);
    const canX = G().isWalkable(nx, player.y, world, causewayOpen);
    const canY = G().isWalkable(player.x, ny, world, causewayOpen);
    const canBoth = G().isWalkable(nx, ny, world, causewayOpen);
    let moved = false;
    if (canBoth) {
      player.x = nx; player.y = ny; moved = true;
    } else {
      if (canX) { player.x = nx; moved = true; } else player.vx = 0;
      if (canY) { player.y = ny; moved = true; } else player.vy = 0;
      if (!canX && !canY && (Math.abs(input.x) + Math.abs(input.y) > 0)) events.blockedWater = true;
    }

    const newCauseway = G().causewayAt(player.x, player.y, world);
    player.onCauseway = newCauseway ? newCauseway.id : null;
    if (newCauseway && (!wasOnCauseway || wasOnCauseway.id !== newCauseway.id)) {
      events.enteredCauseway = newCauseway;
    }

    player.speed = Math.hypot(player.vx, player.vy);
    player.moving = player.speed > 10;
    if (player.moving) {
      player.facingAngle = Math.atan2(player.vy, player.vx);
      if (Math.abs(player.vx) > 12) player.facing = player.vx < 0 ? -1 : 1;
      const stepDist = player.speed * dt;
      player.walkDistance += stepDist;
      player.walkPhase += stepDist * 0.075;
      player.stepTimer -= stepDist;
      if (player.stepTimer <= 0) {
        player.stepTimer += cfg.stepDistance;
        events.footsteps.push({ x: player.x, y: player.y, surface: player.surface });
      }
    } else {
      player.walkPhase += dt * 1.4;
    }

    if (!newCauseway && G().isSafeGround(player.x, player.y, world)) {
      player.lastSafe.x = player.x;
      player.lastSafe.y = player.y;
    }

    if (newCauseway && !tideOpen) {
      player.x = player.lastSafe.x;
      player.y = player.lastSafe.y;
      player.vx = 0; player.vy = 0;
      player.onCauseway = null;
      player.speed = 0;
      player.moving = false;
      events.washedBack = true;
    }
    return events;
  }

  function placePlayer(player, x, y) {
    player.x = x; player.y = y;
    player.vx = 0; player.vy = 0;
    player.lastSafe.x = x; player.lastSafe.y = y;
    player.riding = false;
    player.wantsAlight = false;
    player.onCauseway = null;
    player.moving = false;
    player.speed = 0;
    player.stepTimer = C().PLAYER.stepDistance;
  }

  function nearCausewayWarning(player, world) {
    const near = TW.findNearCauseway(world, player.x, player.y, 120);
    if (!near) return null;
    return near.causeway;
  }

  TW.player = {
    createPlayer, readInput, stepPlayer, placePlayer, nearCausewayWarning,
  };
})();
