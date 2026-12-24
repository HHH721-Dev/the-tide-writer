// THE TIDE-WRITER — the tide-tram: a one-car harbor trolley looping past four halts.
// Pure simulation of dwell, acceleration, braking, hailing and boarding checks.
(function () {
  'use strict';
  const TW = globalThis.TideWriter = globalThis.TideWriter || {};
  const C = () => TW.CONFIG;
  const G = () => TW.geometry;

  function createTram(world) {
    const path = world.tramPath;
    const first = world.tramStops[0];
    const s = G().wrapS(first.s - 34, path.length);
    return {
      s,
      speed: 70,
      dwell: 0,
      atStation: null,
      targetIdx: first.idx,
      hailStation: null,
      wobble: 0,
      travelled: 0,
      bellFlash: 0,
      doorOpen: 0,
    };
  }

  function stopGap(tram, stop, path) {
    return G().wrapS(stop.s - tram.s, path.length);
  }

  function nextStopAhead(world, s) {
    const len = world.tramPath.length;
    let best = null, bestGap = Infinity;
    for (const st of world.tramStops) {
      let gap = G().wrapS(st.s - s, len);
      if (gap < 3) gap += len;
      if (gap < bestGap) { bestGap = gap; best = st; }
    }
    return best;
  }

  function targetStop(tram, world) {
    if (tram.hailStation != null) {
      return world.tramStops.find((st) => st.idx === tram.hailStation) || null;
    }
    if (tram.targetIdx != null) {
      return world.tramStops.find((st) => st.idx === tram.targetIdx) || null;
    }
    return null;
  }

  function hailTram(tram, stationIdx) {
    if (tram.atStation === stationIdx && tram.dwell > 0) return false;
    tram.hailStation = stationIdx;
    tram.targetIdx = stationIdx;
    if (tram.dwell > 0) tram.dwell = Math.min(tram.dwell, 0.25);
    return true;
  }

  function cancelHail(tram, world) {
    tram.hailStation = null;
    if (tram.atStation == null) {
      const next = nextStopAhead(world, tram.s + 3);
      tram.targetIdx = next ? next.idx : null;
    }
    return true;
  }

  function boardTram(tram) {
    if (tram.atStation == null || tram.dwell <= 0) return false;
    tram.dwell = Math.min(tram.dwell, 0.9);
    tram.hailStation = null;
    return true;
  }

  function alightTram(tram, world) {
    if (tram.atStation != null && tram.dwell > 0) {
      const st = world.tramStops.find((s) => s.idx === tram.atStation);
      return st || null;
    }
    return null;
  }

  function updateTram(tram, dt, world) {
    const cfg = C().TRAM;
    const path = world.tramPath;
    const events = { arrived: null, departed: false, bell: false };
    tram.bellFlash = Math.max(0, tram.bellFlash - dt);
    if (tram.dwell > 0) {
      tram.dwell -= dt;
      tram.speed = Math.max(0, tram.speed - cfg.brake * dt);
      tram.doorOpen = Math.min(1, tram.doorOpen + dt * 4);
      if (tram.dwell <= 0) {
        tram.dwell = 0;
        tram.atStation = null;
        tram.doorOpen = 0;
        const nxt = nextStopAhead(world, tram.s + 2);
        tram.targetIdx = nxt ? nxt.idx : null;
        events.departed = true;
        tram.speed = 26;
      }
      return events;
    }
    tram.doorOpen = Math.max(0, tram.doorOpen - dt * 4);
    const stop = targetStop(tram, world);
    const desired = tram.hailStation != null ? cfg.expressSpeed : cfg.cruiseSpeed;
    if (!stop) {
      tram.targetIdx = null;
      tram.speed = Math.min(desired, tram.speed + cfg.accel * dt);
    } else {
      const gap = stopGap(tram, stop, path);
      const brakeDist = (tram.speed * tram.speed) / (2 * cfg.brake);
      if (gap <= brakeDist + cfg.stationSnap) {
        tram.speed = Math.max(26, tram.speed - cfg.brake * dt);
      } else {
        tram.speed = Math.min(desired, tram.speed + cfg.accel * dt);
      }
    }
    const prevS = tram.s;
    tram.s = G().wrapS(tram.s + tram.speed * dt, path.length);
    tram.travelled += tram.speed * dt;
    tram.wobble += dt * (4 + tram.speed * 0.02);

    if (stop) {
      const gapAfter = stopGap(tram, stop, path);
      const passed = (prevS < stop.s && tram.s >= stop.s) ||
        (prevS > tram.s && (prevS < stop.s || tram.s >= stop.s));
      if (gapAfter <= cfg.stationSnap || passed) {
        tram.s = stop.s;
        tram.atStation = stop.idx;
        tram.targetIdx = null;
        const wasHail = tram.hailStation === stop.idx;
        tram.dwell = wasHail ? cfg.hailDwell : cfg.dwell;
        tram.hailStation = null;
        tram.speed = 0;
        tram.doorOpen = 1;
        tram.bellFlash = 0.9;
        events.arrived = tram.atStation;
        events.bell = true;
      }
    }
    return events;
  }

  function tramPose(tram, world) {
    const p = G().pathPointAt(world.tramPath, tram.s);
    return {
      x: p.x, y: p.y, heading: p.heading, tx: p.tx, ty: p.ty,
      wobble: Math.sin(tram.wobble) * Math.min(1, tram.speed / 80),
    };
  }

  function tramGapToStation(tram, world, station) {
    return stopGap(tram, station, world.tramPath);
  }

  TW.tram = {
    createTram, updateTram, boardTram, alightTram, hailTram, cancelHail,
    targetStop, tramPose, tramGapToStation, nextStopAhead,
  };
})();
