// THE TIDE-WRITER — tide clock and causeway state, all pure functions of time.
(function () {
  'use strict';
  const TW = globalThis.TideWriter = globalThis.TideWriter || {};
  const C = () => TW.CONFIG;

  function createTide() {
    return { time: 0 };
  }

  function updateTide(tide, dt) {
    tide.time += dt;
    return tide;
  }

  function tidePhaseAt(time) {
    const cfg = C().TIDE;
    const u = (time / cfg.period + cfg.startPhase) % 1;
    return u < 0 ? u + 1 : u;
  }

  function tideLevelAt(time) {
    const u = tidePhaseAt(time);
    return 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
  }

  function tideDirectionAt(time) {
    return tidePhaseAt(time) < 0.5 ? 'flow' : 'ebb';
  }

  function isTideOpenAt(time) {
    return tideLevelAt(time) <= C().TIDE.walkThreshold;
  }

  function secondsToTideChange(time) {
    const cfg = C().TIDE;
    const openNow = isTideOpenAt(time);
    const step = 0.2;
    for (let t = step; t <= cfg.period + step; t += step) {
      if (isTideOpenAt(time + t) !== openNow) return t;
    }
    return cfg.period;
  }

  function tideStatusAt(time) {
    const cfg = C().TIDE;
    const phase = tidePhaseAt(time);
    const level = tideLevelAt(time);
    const open = level <= cfg.walkThreshold;
    const direction = phase < 0.5 ? 'flow' : 'ebb';
    const secondsToChange = secondsToTideChange(time);
    let label, sublabel, tone;
    if (open) {
      const warning = secondsToChange <= 10;
      label = warning ? 'EBB ALMOST OVER' : (direction === 'ebb' ? 'EBBING' : 'LOW WATER');
      sublabel = warning ? 'Causeways closing' : 'Causeways open';
      tone = warning ? 'warn' : 'open';
    } else {
      const turning = secondsToChange <= 10;
      label = turning ? 'TIDE TURNING' : (direction === 'flow' ? 'FLOWING' : 'DEEP WATER');
      sublabel = turning ? 'Ebb returning' : 'Causeways drowned';
      tone = 'closed';
    }
    return {
      time, phase, level, open, direction,
      label, sublabel, tone,
      secondsToChange,
      warning: open && secondsToChange <= 10,
      causewayOpen: open,
    };
  }

  function createTideState() {
    return createTide();
  }

  TW.tide = {
    createTide, createTideState, updateTide,
    tidePhaseAt, tideLevelAt, tideDirectionAt,
    isTideOpenAt, secondsToTideChange, tideStatusAt,
  };
})();
