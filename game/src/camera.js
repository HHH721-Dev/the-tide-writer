// THE TIDE-WRITER — the camera that follows the postbird with look-ahead, zoom and shake.
(function () {
  'use strict';
  const TW = globalThis.TideWriter = globalThis.TideWriter || {};
  const C = () => TW.CONFIG;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function createCamera(x, y, zoom) {
    const cfg = C().CAMERA;
    return {
      x, y,
      zoom: zoom || cfg.footZoom,
      lookX: 0, lookY: 0,
      shake: 0,
      shakeTime: 0,
    };
  }

  function clampCameraToWorld(cam, world, zoom) {
    const cfg = C();
    const halfW = cfg.VIEW_W / (2 * zoom);
    const halfH = cfg.VIEW_H / (2 * zoom);
    cam.x = halfW * 2 >= world.w ? world.w / 2 : clamp(cam.x, halfW, world.w - halfW);
    cam.y = halfH * 2 >= world.h ? world.h / 2 : clamp(cam.y, halfH, world.h - halfH);
  }

  function updateCamera(cam, focus, heading, dt, world, opts) {
    const cfg = C().CAMERA;
    const riding = !!(opts && opts.riding);
    const targetZoom = riding ? cfg.rideZoom : cfg.footZoom;
    const desiredLookX = (heading.x || 0) * cfg.lookAhead;
    const desiredLookY = (heading.y || 0) * cfg.lookAhead;
    const lookK = 1 - Math.exp(-cfg.lookLerp * dt);
    cam.lookX += (desiredLookX - cam.lookX) * lookK;
    cam.lookY += (desiredLookY - cam.lookY) * lookK;
    const targetX = focus.x + cam.lookX;
    const targetY = focus.y + cam.lookY;
    const followK = 1 - Math.exp(-cfg.followLerp * dt);
    cam.x += (targetX - cam.x) * followK;
    cam.y += (targetY - cam.y) * followK;
    const zoomK = 1 - Math.exp(-cfg.zoomLerp * dt);
    cam.zoom += (targetZoom - cam.zoom) * zoomK;
    cam.shake = Math.max(0, cam.shake - cam.shake * cfg.shakeDecay * dt - dt * 0.6);
    cam.shakeTime += dt;
    clampCameraToWorld(cam, world, cam.zoom);
    return cam;
  }

  function snapCamera(cam, x, y, zoom, world) {
    cam.x = x; cam.y = y;
    if (zoom) cam.zoom = zoom;
    cam.lookX = 0; cam.lookY = 0;
    clampCameraToWorld(cam, world, cam.zoom);
    return cam;
  }

  function addShake(cam, amount) {
    cam.shake = Math.min(14, cam.shake + amount);
  }

  function shakeOffset(cam) {
    if (cam.shake <= 0.01) return { x: 0, y: 0 };
    const t = cam.shakeTime * 47;
    return {
      x: Math.sin(t * 1.3) * cam.shake * 0.65,
      y: Math.cos(t * 1.7) * cam.shake * 0.55,
    };
  }

  function worldToScreen(cam, x, y) {
    const cfg = C();
    const off = shakeOffset(cam);
    return {
      x: (x - cam.x) * cam.zoom + cfg.VIEW_W / 2 + off.x,
      y: (y - cam.y) * cam.zoom + cfg.VIEW_H / 2 + off.y,
    };
  }

  function applyCameraTransform(ctx, cam) {
    const cfg = C();
    const off = shakeOffset(cam);
    ctx.translate(cfg.VIEW_W / 2 + off.x, cfg.VIEW_H / 2 + off.y);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);
  }

  function visibleRect(cam, world, margin) {
    const cfg = C();
    const m = margin || 0;
    const halfW = cfg.VIEW_W / (2 * cam.zoom) + m;
    const halfH = cfg.VIEW_H / (2 * cam.zoom) + m;
    return {
      left: Math.max(0, cam.x - halfW),
      right: Math.min(world.w, cam.x + halfW),
      top: Math.max(0, cam.y - halfH),
      bottom: Math.min(world.h, cam.y + halfH),
    };
  }

  TW.camera = {
    createCamera, updateCamera, snapCamera, clampCameraToWorld, addShake,
    shakeOffset, worldToScreen, applyCameraTransform, visibleRect,
  };
})();
