// THE TIDE-WRITER — boot, input, simulation loop, delivery/tram interactions,
// particles, prompts, automatic screenshot modes and the debug hook for tests.
(function () {
  'use strict';
  const TW = globalThis.TideWriter = globalThis.TideWriter || {};
  const C = () => TW.CONFIG;

  function createState(world) {
    const cfg = C();
    const cam = TW.camera.createCamera(world.start.x, world.start.y, cfg.CAMERA.footZoom);
    TW.camera.snapCamera(cam, world.start.x, world.start.y, cfg.CAMERA.footZoom, world);
    return {
      time: 0,
      player: TW.player.createPlayer(world.start.x, world.start.y),
      tram: TW.tram.createTram(world),
      delivered: TW.letters.createDelivered(),
      targetId: null,
      camera: cam,
      letterReveal: null,
      toast: null,
      prompt: null,
      particles: [],
      ripples: [],
      won: false,
      winAt: 0,
      winTime: 0,
      winChimeDone: false,
      mapOpen: false,
      soundOn: true,
      intro: 6.4,
      waitingTram: null,
      keys: { left: false, right: false, up: false, down: false },
      stats: { tramRides: 0, deliveries: 0, washed: 0 },
      clickables: [],
      mapArea: null,
      tideWarned: false,
      lastTramClack: 0,
      visitedCauseways: {},
    };
  }

  function showToast(state, text, duration) {
    state.toast = { text, t: 0, duration: duration || 2.6 };
  }

  function addRipple(state, x, y, r0, r1, life, color, width) {
    if (state.ripples.length > 60) state.ripples.shift();
    state.ripples.push({ x, y, r0, r1, life, maxLife: life, color, width });
  }

  function addParticle(state, p) {
    if (state.particles.length > 220) state.particles.shift();
    p.maxLife = p.maxLife || p.life;
    state.particles.push(p);
  }

  function spawnStepEffect(state, step) {
    if (step.surface === 'water') return;
    const wood = step.surface === 'boardwalk';
    addRipple(state, step.x, step.y + 4, 5, wood ? 17 : 22, 0.45,
      wood ? 'rgba(246,236,210,0.6)' : 'rgba(231,211,168,0.7)', 1.8);
    if (!wood) {
      for (let i = 0; i < 2; i++) {
        addParticle(state, {
          x: step.x + (Math.random() - 0.5) * 10, y: step.y + 4,
          vx: (Math.random() - 0.5) * 18, vy: -8 - Math.random() * 10,
          life: 0.35 + Math.random() * 0.2, kind: 'dot', size: 2 + Math.random() * 1.5,
          color: 'rgba(231,211,168,0.8)', rot: 0,
        });
      }
    }
  }

  function spawnDeliverBurst(state, lm) {
    addRipple(state, lm.x, lm.y + 8, 20, 118, 0.95, 'rgba(255,224,150,0.9)', 3.5);
    addRipple(state, lm.x, lm.y + 8, 10, 74, 0.75, 'rgba(246,236,210,0.8)', 2.4);
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 130;
      const kind = i % 4 === 0 ? 'paper' : i % 4 === 1 ? 'spark' : 'glow';
      addParticle(state, {
        x: lm.x + (Math.random() - 0.5) * 30, y: lm.y - 40 - Math.random() * 60,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50,
        life: 0.8 + Math.random() * 0.8,
        kind,
        size: kind === 'paper' ? 7 + Math.random() * 5 : kind === 'spark' ? 5 + Math.random() * 5 : 3 + Math.random() * 4,
        color: i % 3 === 0 ? '#e8674f' : i % 3 === 1 ? '#ffd58a' : '#f6ecd2',
        rot: Math.random() * 6.28,
      });
    }
  }

  function spawnSplash(state, x, y) {
    addRipple(state, x, y, 8, 58, 0.8, 'rgba(214,240,230,0.9)', 3);
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 30 + Math.random() * 90;
      addParticle(state, {
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        life: 0.5 + Math.random() * 0.5, kind: 'splash',
        size: 3 + Math.random() * 3, color: '#a9d9cf', rot: 0,
      });
    }
  }

  function spawnBellRings(state, x, y) {
    addRipple(state, x, y, 14, 64, 0.6, 'rgba(255,224,150,0.9)', 2.6);
    for (let i = 0; i < 5; i++) {
      addParticle(state, {
        x: x + (Math.random() - 0.5) * 26, y: y - 40 - Math.random() * 30,
        vx: (Math.random() - 0.5) * 30, vy: -26 - Math.random() * 30,
        life: 0.7 + Math.random() * 0.4, kind: 'spark', size: 5, color: '#ffd58a', rot: Math.random() * 3,
      });
    }
  }

  function updateEffects(state, dt) {
    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const r = state.ripples[i];
      r.life -= dt;
      if (r.life <= 0) state.ripples.splice(i, 1);
    }
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) { state.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= (1 - dt * 1.6);
      p.vy *= (1 - dt * 1.6);
      if (p.kind === 'paper') { p.vy += 16 * dt; p.rot += dt * 4; }
      if (p.kind === 'splash') p.vy += 120 * dt;
      if (p.kind === 'glow' || p.kind === 'spark') p.vy -= 8 * dt;
    }
    if (state.letterReveal) {
      state.letterReveal.t += dt;
      if (state.letterReveal.t >= state.letterReveal.duration) state.letterReveal = null;
    }
    if (state.toast) {
      state.toast.t += dt;
      if (state.toast.t >= state.toast.duration) state.toast = null;
    }
    if (state.intro > 0) state.intro = Math.max(0, state.intro - dt);
  }

  function stationByIndex(world, idx) {
    return world.tramStops.find((s) => s.idx === idx) || null;
  }

  function nextStopName(tram, world) {
    const st = TW.tram.targetStop(tram, world);
    return st ? st.name : (TW.tram.nextStopAhead(world, tram.s + 3) || { name: 'the next halt' }).name;
  }

  function computePrompt(game) {
    const s = game.state;
    const world = game.world;
    if (s.won) return null;
    if (s.mapOpen) return null;
    const pl = s.player;
    const tide = TW.tide.tideStatusAt(s.time);
    if (pl.riding) {
      const pose = TW.tram.tramPose(s.tram, world);
      if (s.tram.atStation != null && s.tram.dwell > 0) {
        const st = stationByIndex(world, s.tram.atStation);
        return { key: 'E', text: `Alight at ${st ? st.name : 'the halt'}`, tone: 'normal' };
      }
      if (pl.wantsAlight) {
        return { key: 'E', text: `Alighting at ${nextStopName(s.tram, world)}`, tone: 'normal' };
      }
      return { key: 'E', text: `Ring for next halt — ${nextStopName(s.tram, world)}`, tone: 'normal' };
    }
    const deliv = TW.letters.deliverableAt(pl, world, s.delivered);
    if (deliv) {
      return { key: 'E', text: `Deliver tide-letter at ${deliv.landmark.name}`, tone: 'normal' };
    }
    const st = TW.findStationAt(world, pl.x, pl.y, C().PLAYER.stationRadius);
    if (st) {
      if (s.tram.atStation === st.idx && s.tram.dwell > 0) {
        return { key: 'E', text: `Board the Tide-Tram at ${st.name}`, tone: 'normal' };
      }
      if (s.waitingTram === st.idx) {
        return { key: 'E', text: `Waiting for the Tide-Tram — press E to cancel bell`, tone: 'warn' };
      }
      return { key: 'E', text: `Ring the bell for the Tide-Tram (${st.name})`, tone: 'normal' };
    }
    const lm = TW.findLandmarkAt(world, pl.x, pl.y, C().PLAYER.pierRadius);
    if (lm) {
      const letter = TW.letters.letterForLandmark(lm.id);
      if (letter && !s.delivered[letter.id]) {
        return { key: 'E', text: `Deliver tide-letter at ${lm.name}`, tone: 'normal' };
      }
      if (letter && s.delivered[letter.id]) {
        return { key: 'E', text: `Re-read the tide-letter at ${lm.name}`, tone: 'normal' };
      }
      if (lm.id === 'postoffice') {
        return { key: 'E', text: 'Check the post satchel — seven tide-letters', tone: 'normal' };
      }
      if (lm.id === 'salt') {
        return { key: 'E', text: 'Salt Barn — white store, closed for the evening', tone: 'normal' };
      }
    }
    if (!tide.open) {
      const near = TW.player.nearCausewayWarning(pl, world);
      if (near) {
        const secs = TW.hud.formatClock(tide.secondsToChange);
        return { key: '!', text: `Causeway drowned (${near.name}) — ebb in ${secs}`, tone: 'warn' };
      }
    }
    return null;
  }

  function startGame(canvas, ctx) {
    const world = TW.buildWorld();
    const audio = TW.audio.createAudio();
    const game = {
      world,
      state: createState(world),
      canvas,
      ctx,
      audio,
      shotMode: null,
      ready: false,
      lastFrame: 0,
    };

    function addShake(amount) { TW.camera.addShake(game.state.camera, amount); }

    function toggleMap(open) {
      const s = game.state;
      s.mapOpen = open != null ? open : !s.mapOpen;
      if (s.mapOpen) s.prompt = null;
      TW.audio.play(audio, 'map');
    }

    function toggleSound() {
      const s = game.state;
      s.soundOn = !s.soundOn;
      TW.audio.setEnabled(audio, s.soundOn);
      TW.audio.play(audio, 'tick');
      showToast(s, s.soundOn ? 'Harbor sound on.' : 'Harbor sound muted.', 1.6);
    }

    function boardAtStation(station) {
      const s = game.state;
      s.player.riding = true;
      s.player.wantsAlight = false;
      s.waitingTram = null;
      TW.tram.boardTram(s.tram);
      s.stats.tramRides++;
      TW.audio.play(audio, 'tramBoard');
      showToast(s, `All aboard the Tide-Tram — next halt: ${nextStopName(s.tram, world)}`, 2.6);
    }

    function alightAtStation(station) {
      const s = game.state;
      TW.player.placePlayer(s.player, station.x, station.y);
      s.player.riding = false;
      s.player.wantsAlight = false;
      s.waitingTram = null;
      TW.camera.snapCamera(s.camera, station.x, station.y, C().CAMERA.footZoom, world);
      TW.audio.play(audio, 'move');
      showToast(s, `Alighted at ${station.name}.`, 1.8);
    }

    function deliverAt(letter, landmark) {
      const s = game.state;
      const got = TW.letters.deliverLetter(s.delivered, letter.id);
      if (!got) return false;
      s.stats.deliveries++;
      s.letterReveal = { letter: got, t: 0, duration: C().DELIVERY.revealSeconds };
      if (s.targetId === got.id) s.targetId = null;
      TW.audio.play(audio, 'stamp');
      addShake(4.5);
      spawnDeliverBurst(s, landmark);
      const prog = TW.letters.progressSummary(s.delivered);
      if (prog.done) {
        s.won = true;
        s.winAt = s.time;
        s.winTime = s.time;
        s.winChimeDone = false;
        s.targetId = null;
        s.player.vx = 0; s.player.vy = 0;
        for (const lm of world.landmarks) {
          if (lm.id === landmark.id) continue;
          addRipple(s, lm.x, lm.y + 8, 14, 80, 1.1, 'rgba(255,224,150,0.7)', 2.2);
        }
      }
      return true;
    }

    function interact() {
      const s = game.state;
      if (s.won || s.mapOpen) return false;
      const pl = s.player;
      if (pl.riding) {
        if (s.tram.atStation != null && s.tram.dwell > 0) {
          const st = stationByIndex(world, s.tram.atStation);
          if (st) alightAtStation(st);
        } else if (pl.wantsAlight) {
          pl.wantsAlight = false;
          showToast(s, 'Staying aboard — next halt: ' + nextStopName(s.tram, world), 1.8);
          TW.audio.play(audio, 'tick');
        } else {
          pl.wantsAlight = true;
          TW.audio.play(audio, 'tick');
          showToast(s, `The conductor nods — alighting at ${nextStopName(s.tram, world)}.`, 2.2);
        }
        return true;
      }
      const deliv = TW.letters.deliverableAt(pl, world, s.delivered);
      if (deliv) {
        deliverAt(deliv.letter, deliv.landmark);
        return true;
      }
      const st = TW.findStationAt(world, pl.x, pl.y, C().PLAYER.stationRadius);
      if (st) {
        if (s.tram.atStation === st.idx && s.tram.dwell > 0) {
          boardAtStation(st);
        } else if (s.waitingTram === st.idx) {
          s.waitingTram = null;
          TW.tram.cancelHail(s.tram, world);
          TW.audio.play(audio, 'tick');
          showToast(s, 'Bell cancelled.', 1.6);
        } else {
          s.waitingTram = st.idx;
          TW.tram.hailTram(s.tram, st.idx);
          TW.audio.play(audio, 'tramBell');
          addShake(1.6);
          spawnBellRings(s, st.x, st.y);
          showToast(s, `Rang ${st.name} — the Tide-Tram is on its way.`, 2.4);
        }
        return true;
      }
      const lm = TW.findLandmarkAt(world, pl.x, pl.y, C().PLAYER.pierRadius);
      if (lm) {
        const letter = TW.letters.letterForLandmark(lm.id);
        if (letter && !s.delivered[letter.id]) {
          deliverAt(letter, lm);
          return true;
        }
        if (letter && s.delivered[letter.id]) {
          s.letterReveal = { letter, t: 0, duration: C().DELIVERY.revealSeconds };
          TW.audio.play(audio, 'map');
          return true;
        }
        if (lm.id === 'postoffice') {
          showToast(s, 'Your satchel holds seven tide-letters. Walk the boardwalks or wave down the tide-tram.', 3.0);
          TW.audio.play(audio, 'tick');
          return true;
        }
        if (lm.id === 'salt') {
          showToast(s, 'Salt Barn — white store, closed for the evening. A lantern burns in the window.', 2.8);
          TW.audio.play(audio, 'tick');
          return true;
        }
      }
      const tide = TW.tide.tideStatusAt(s.time);
      const nearCw = TW.player.nearCausewayWarning(pl, world);
      if (nearCw && !tide.open) {
        TW.audio.play(audio, 'tideWarn');
        showToast(s, `${nearCw.name} is drowned. The ebb returns in ${TW.hud.formatClock(tide.secondsToChange)}.`, 2.4);
        return true;
      }
      return false;
    }

    function handleAction(action) {
      if (action === 'sound') toggleSound();
      else if (action === 'toggleMap') toggleMap();
      else if (action === 'closeMap') toggleMap(false);
      else if (action === 'target') {
        TW.audio.play(audio, 'target');
        const s = game.state;
        const target = TW.letters.currentTarget(s, world);
        if (target) {
          const lm = TW.findLandmark(world, target.landmarkId);
          showToast(s, `Bearing set: ${lm.name}.`, 1.6);
        }
      } else if (typeof action === 'string' && action.startsWith('landmarkInfo:')) {
        const lm = TW.findLandmark(world, action.slice('landmarkInfo:'.length));
        if (lm) {
          TW.audio.play(audio, 'tick');
          const s = game.state;
          const letter = TW.letters.letterForLandmark(lm.id);
          if (lm.id === 'postoffice') showToast(s, 'Post Office — where the seven tide-letters set out.', 2.3);
          else if (lm.id === 'salt') showToast(s, 'Salt Barn — white store, closed for the evening.', 2.3);
          else if (letter && s.delivered[letter.id]) showToast(s, `${lm.name} — tide-letter delivered. Visit to read it again.`, 2.3);
          else showToast(s, `${lm.name} — no tide-letter waiting here.`, 2.3);
        }
      } else if (action === 'win') {
        restart();
      }
    }

    function restart() {
      const soundOn = game.state.soundOn;
      game.state = createState(world);
      game.state.soundOn = soundOn;
      TW.audio.setEnabled(audio, soundOn);
      game.lastFrame = 0;
      TW.audio.play(audio, 'map');
    }

    function bindInput() {
      const keyMap = {
        KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
        KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
      };
      window.addEventListener('keydown', (e) => {
        if (game.shotMode) return;
        if (keyMap[e.code]) {
          game.state.keys[keyMap[e.code]] = true;
          e.preventDefault();
          TW.audio.ensure(audio);
          return;
        }
        if (e.repeat) return;
        if (e.code === 'KeyE') {
          e.preventDefault();
          TW.audio.ensure(audio);
          interact();
        } else if (e.code === 'KeyM') {
          e.preventDefault();
          TW.audio.ensure(audio);
          toggleMap();
        } else if (e.code === 'KeyF') {
          e.preventDefault();
          TW.audio.ensure(audio);
          toggleSound();
        } else if (e.code === 'KeyQ' || e.code === 'Tab') {
          e.preventDefault();
          TW.audio.ensure(audio);
          if (!game.state.mapOpen && !game.state.won) {
            const next = TW.letters.cycleTarget(game.state, world);
            if (next) {
              const lm = TW.findLandmark(world, next.landmarkId);
              showToast(game.state, `Bearing set: ${lm.name}.`, 1.6);
              TW.audio.play(audio, 'target');
            }
          }
        } else if (e.code === 'Escape') {
          if (game.state.mapOpen) { toggleMap(false); e.preventDefault(); }
        } else if (e.code === 'Enter') {
          if (game.state.won && game.state.time >= game.state.winAt + C().DELIVERY.winDelay) {
            e.preventDefault();
            restart();
          }
        }
      });
      window.addEventListener('keyup', (e) => {
        if (keyMap[e.code]) {
          game.state.keys[keyMap[e.code]] = false;
          if (game.state) e.preventDefault();
        }
      });
      window.addEventListener('blur', () => {
        if (game.state) {
          game.state.keys.left = false; game.state.keys.right = false;
          game.state.keys.up = false; game.state.keys.down = false;
        }
      });
      canvas.addEventListener('pointerdown', (e) => {
        TW.audio.ensure(audio);
        if (game.shotMode) return;
        const rect = canvas.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * C().VIEW_W;
        const my = ((e.clientY - rect.top) / rect.height) * C().VIEW_H;
        const action = TW.hud.handleClick(game, mx, my);
        handleAction(action);
      });
    }

    function update(dt) {
      const s = game.state;
      const worldRef = game.world;
      s.time += dt;
      const tide = TW.tide.tideStatusAt(s.time);

      if (!s.won) {
        if (tide.warning && !s.tideWarned) {
          s.tideWarned = true;
          TW.audio.play(audio, 'tideWarn');
          if (!s.toast && !s.letterReveal) showToast(s, 'The ebb is almost over — causeways are closing.', 2.4);
        }
        if (!tide.warning && tide.open) s.tideWarned = false;
      }

      // tide-tram simulation runs even while reading the chart (the harbor lives on)
      {
        const tramEvents = TW.tram.updateTram(s.tram, dt, worldRef);
        if (tramEvents.bell) {
          TW.audio.play(audio, 'tramBell');
          if (!s.player.riding) addShake(0.8);
          if (s.player.riding && s.player.wantsAlight && s.tram.atStation != null) {
            const st = stationByIndex(worldRef, s.tram.atStation);
            if (st) {
              addRipple(s, st.x, st.y, 12, 60, 0.6, 'rgba(255,224,150,0.9)', 2.4);
            }
          }
        }
        if (s.player.riding) {
          const pose = TW.tram.tramPose(s.tram, worldRef);
          s.player.x = pose.x;
          s.player.y = pose.y;
          s.player.vx = Math.cos(pose.heading) * s.tram.speed;
          s.player.vy = Math.sin(pose.heading) * s.tram.speed;
          s.player.moving = s.tram.speed > 20;
          s.player.facingAngle = pose.heading;
          s.player.facing = Math.cos(pose.heading) >= 0 ? 1 : -1;
          s.player.walkPhase += dt * (s.tram.speed * 0.02);
          if (s.tram.speed > 40 && s.time - s.lastTramClack > 0.42) {
            s.lastTramClack = s.time;
            TW.audio.play(audio, 'tramClack');
          }
          if (tramEvents.arrived != null && s.player.wantsAlight) {
            const st = stationByIndex(worldRef, s.tram.atStation);
            if (st) alightAtStation(st);
          }
        } else if (!s.mapOpen && !s.won) {
          const input = TW.player.readInput(s.keys);
          const ev = TW.player.stepPlayer(s.player, input, dt, worldRef, tide.open, tide.open);
          for (const step of ev.footsteps) {
            TW.audio.play(audio, 'step', step.surface);
            spawnStepEffect(s, step);
          }
          if (ev.washedBack) {
            s.stats.washed++;
            addShake(8);
            TW.audio.play(audio, 'wash');
            spawnSplash(s, s.player.x, s.player.y);
            showToast(s, 'The tide swallowed the causeway — washed back to shore.', 2.8);
            s.tideWarned = false;
          }
          if (ev.enteredCauseway && !s.visitedCauseways[ev.enteredCauseway.id]) {
            s.visitedCauseways[ev.enteredCauseway.id] = true;
            if (!s.toast) showToast(s, `${ev.enteredCauseway.name} — causeway open, mind the ebb.`, 2.2);
          }
          // auto-board when the hailed tram arrives
          if (s.waitingTram != null) {
            const st = stationByIndex(worldRef, s.waitingTram);
            if (st) {
              const d = Math.hypot(s.player.x - st.x, s.player.y - st.y);
              if (s.tram.atStation === st.idx && s.tram.dwell > 0 && d <= C().PLAYER.stationRadius + 36) {
                boardAtStation(st);
              } else if (d > C().PLAYER.stationRadius + 90) {
                s.waitingTram = null;
              }
            }
          }
        }
      }

      // camera follows the postbird or the tram
      if (s.player.riding) {
        const pose = TW.tram.tramPose(s.tram, worldRef);
        TW.camera.updateCamera(s.camera, pose, { x: Math.cos(pose.heading), y: Math.sin(pose.heading) }, dt, worldRef, { riding: true });
      } else {
        const sp = Math.hypot(s.player.vx, s.player.vy);
        const heading = sp > 24 ? { x: s.player.vx / sp, y: s.player.vy / sp } : { x: 0, y: 0 };
        TW.camera.updateCamera(s.camera, s.player, heading, dt, worldRef, { riding: false });
      }

      s.prompt = computePrompt(game);
      updateEffects(s, dt);

      if (s.won && !s.winChimeDone && s.time >= s.winAt + 0.85) {
        s.winChimeDone = true;
        TW.audio.play(audio, 'win');
        addShake(6);
      }
    }

    function render() {
      const s = game.state;
      if (game.shotMode === 'recap') {
        TW.shots.renderRecap(ctx, game);
        return;
      }
      ctx.clearRect(0, 0, C().VIEW_W, C().VIEW_H);
      TW.render.drawWorld(ctx, game);
      if (!s.mapOpen) {
        TW.render.drawLandmarkLabels(ctx, game);
        TW.render.drawCausewayLabels(ctx, game);
      }
      TW.hud.drawHUD(ctx, game);
    }

    function frame(now) {
      if (!game.lastFrame) game.lastFrame = now;
      let dt = (now - game.lastFrame) / 1000;
      game.lastFrame = now;
      if (dt > 0.05) dt = 0.05;
      if (dt < 0) dt = 0;
      update(dt);
      render();
      requestAnimationFrame(frame);
    }

    // Screenshot / stage mode: ?shot=recap|map|walk|tram
    const params = new URLSearchParams(location.search);
    const shot = params.get('shot');
    if (shot === 'recap' || shot === 'map' || shot === 'walk' || shot === 'tram') {
      game.shotMode = shot;
      TW.shots.applyShot(game, shot);
      render();
      // redraw once after layout settles, deterministic state unchanged
      requestAnimationFrame(() => { render(); game.ready = true; });
    } else {
      bindInput();
      requestAnimationFrame(frame);
      game.ready = true;
    }

    // Debug and test hook (no network, local state only)
    window.__tideWriter = {
      game,
      get ready() { return !!game.ready; },
      teleport(x, y) {
        TW.player.placePlayer(game.state.player, x, y);
        TW.camera.snapCamera(game.state.camera, x, y, C().CAMERA.footZoom, world);
      },
      setTime(t) { game.state.time = t; },
      setTideOpenPhase() { game.state.time = 0; game.state.tideWarned = false; },
      interact,
      deliverAt,
      toggleMap,
      toggleSound,
      restart,
      snapshot() {
        const s = game.state;
        return {
          time: s.time,
          player: { x: s.player.x, y: s.player.y, riding: s.player.riding, vx: s.player.vx, vy: s.player.vy, facing: s.player.facing },
          tram: { s: s.tram.s, speed: s.tram.speed, dwell: s.tram.dwell, atStation: s.tram.atStation },
          delivered: Object.assign({}, s.delivered),
          progress: TW.letters.deliveredCount(s.delivered),
          targetId: s.targetId,
          mapOpen: s.mapOpen,
          won: s.won,
          soundOn: s.soundOn,
          prompt: s.prompt ? s.prompt.text : null,
          letterReveal: s.letterReveal ? s.letterReveal.letter.id : null,
          tide: TW.tide.tideStatusAt(s.time),
          stats: Object.assign({}, s.stats),
          camera: { x: s.camera.x, y: s.camera.y, zoom: s.camera.zoom },
        };
      },
    };
    return game;
  }

  function boot() {
    const canvas = document.getElementById('game');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    startGame(canvas, ctx);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  TW.createState = createState;
  TW.boot = boot;
})();
