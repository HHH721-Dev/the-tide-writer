// THE TIDE-WRITER — seven tide-letters (poem, recipient, destination) and delivery rules.
(function () {
  'use strict';
  const TW = globalThis.TideWriter = globalThis.TideWriter || {};
  const C = () => TW.CONFIG;

  const LETTERS = [
    {
      id: 'bell', landmarkId: 'bell', to: 'The Bellringer of Bell Dock',
      seal: 'coral',
      poem: 'Ring once for the boats that left,\ntwice for the ones still out.',
    },
    {
      id: 'light', landmarkId: 'light', to: 'The Keeper of Lighthouse Point',
      seal: 'amber',
      poem: 'At the lamp\u2019s foot the dusk is folded\nlike a letter never sent.',
    },
    {
      id: 'mill', landmarkId: 'mill', to: 'The Miller of Tide Mill',
      seal: 'teal',
      poem: 'The wheel turns only when the sea\ndecides to let it.',
    },
    {
      id: 'glass', landmarkId: 'glass', to: 'The Glassblower of Glassworks',
      seal: 'coral',
      poem: 'Bottle the last orange light\nbefore the harbor drinks it.',
    },
    {
      id: 'drydock', landmarkId: 'drydock', to: 'The Shipwright of Old Drydock',
      seal: 'amber',
      poem: 'Even a grounded keel remembers\nthe shape of the horizon.',
    },
    {
      id: 'kite', landmarkId: 'kite', to: 'The Kite-Maker of Kite Strand',
      seal: 'teal',
      poem: 'Send a thread up to the wind\nand let the tide read it.',
    },
    {
      id: 'watch', landmarkId: 'watch', to: 'The Watcher of Tidewatch Pavilion',
      seal: 'coral',
      poem: 'Count the waves between the lamps;\nthat is how far the evening is.',
    },
  ];

  function createDelivered() {
    const map = {};
    for (const l of LETTERS) map[l.id] = false;
    return map;
  }

  function letterById(id) {
    return LETTERS.find((l) => l.id === id) || null;
  }

  function letterForLandmark(landmarkId) {
    return LETTERS.find((l) => l.landmarkId === landmarkId) || null;
  }

  function deliveredCount(delivered) {
    let n = 0;
    for (const l of LETTERS) if (delivered[l.id]) n++;
    return n;
  }

  function remainingLetters(delivered) {
    return LETTERS.filter((l) => !delivered[l.id]);
  }

  function deliverLetter(delivered, letterId) {
    if (!delivered.hasOwnProperty(letterId)) return null;
    if (delivered[letterId]) return null;
    delivered[letterId] = true;
    return letterById(letterId);
  }

  function nearestTargetId(player, delivered, world) {
    let best = null, bestD = Infinity;
    for (const l of LETTERS) {
      if (delivered[l.id]) continue;
      const lm = TW.findLandmark(world, l.landmarkId);
      if (!lm) continue;
      const d = (lm.x - player.x) * (lm.x - player.x) + (lm.y - player.y) * (lm.y - player.y);
      if (d < bestD) { bestD = d; best = l.id; }
    }
    return best;
  }

  function currentTarget(state, world) {
    if (state.targetId && !state.delivered[state.targetId]) {
      return letterById(state.targetId);
    }
    const near = nearestTargetId(state.player, state.delivered, world);
    state.targetId = near;
    return near ? letterById(near) : null;
  }

  function cycleTarget(state, world) {
    const remaining = remainingLetters(state.delivered);
    if (remaining.length === 0) return null;
    const cur = state.targetId;
    const idx = remaining.findIndex((l) => l.id === cur);
    const next = remaining[(idx + 1) % remaining.length];
    state.targetId = next.id;
    return next;
  }

  function setTarget(state, letterId) {
    if (!letterId || state.delivered[letterId]) return false;
    state.targetId = letterId;
    return true;
  }

  function deliverableAt(player, world, delivered) {
    const lm = TW.findLandmarkAt(world, player.x, player.y, C().PLAYER.deliveryRadius);
    if (!lm) return null;
    const letter = letterForLandmark(lm.id);
    if (!letter || delivered[letter.id]) return null;
    return { letter, landmark: lm };
  }

  function progressSummary(delivered) {
    const n = deliveredCount(delivered);
    return { delivered: n, total: LETTERS.length, done: n === LETTERS.length };
  }

  TW.letters = {
    LETTERS, createDelivered, letterById, letterForLandmark, deliveredCount,
    remainingLetters, deliverLetter, nearestTargetId, currentTarget,
    cycleTarget, setTarget, deliverableAt, progressSummary,
  };
})();
