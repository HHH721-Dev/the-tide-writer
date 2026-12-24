// THE TIDE-WRITER — fully synthesized WebAudio: harbor surf ambience, footsteps,
// wax seal stamp and wind chimes, tram bell, wash-back splash and the closing chord.
(function () {
  'use strict';
  const TW = globalThis.TideWriter = globalThis.TideWriter || {};

  function createAudio() {
    return {
      ctx: null,
      master: null,
      ambience: null,
      enabled: true,
      noiseBuffer: null,
      ambientNodes: [],
      lastStep: 0,
    };
  }

  function makeNoise(ctx, seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2 + white * 0.25;
    }
    return buf;
  }

  function ensure(audio) {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
      return audio.ctx;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    audio.ctx = ctx;
    audio.master = ctx.createGain();
    audio.master.gain.value = audio.enabled ? 0.9 : 0;
    audio.master.connect(ctx.destination);
    audio.noiseBuffer = makeNoise(ctx, 2.5);
    startAmbience(audio);
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function startAmbience(audio) {
    const ctx = audio.ctx;
    const src = ctx.createBufferSource();
    src.buffer = audio.noiseBuffer;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.085;
    src.connect(lp).connect(gain).connect(audio.master);
    src.start();
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.035;
    lfo.connect(lfoGain).connect(gain.gain);
    lfo.start();
    // a thin high wash for the far surf
    const src2 = ctx.createBufferSource();
    src2.buffer = audio.noiseBuffer;
    src2.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1150;
    bp.Q.value = 0.7;
    const g2 = ctx.createGain();
    g2.gain.value = 0.016;
    src2.connect(bp).connect(g2).connect(audio.master);
    src2.start();
    audio.ambientNodes = [src, src2, lfo];
  }

  function setEnabled(audio, on) {
    audio.enabled = !!on;
    if (audio.ctx && audio.master) {
      const now = audio.ctx.currentTime;
      audio.master.gain.cancelScheduledValues(now);
      audio.master.gain.setTargetAtTime(on ? 0.9 : 0, now, 0.06);
    }
  }

  function tone(ctx, dest, freq, start, dur, type, gain, slideTo) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  function noiseBurst(ctx, dest, buffer, start, dur, filterType, freq, gain, freqEnd) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const f = ctx.createBiquadFilter();
    f.type = filterType || 'lowpass';
    f.frequency.setValueAtTime(freq, start);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, start + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(start);
    src.stop(start + dur + 0.05);
  }

  function play(audio, name, detail) {
    if (!audio.enabled && name !== 'win') return;
    const ctx = ensure(audio);
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = audio.master;
    const buf = audio.noiseBuffer;
    switch (name) {
      case 'step': {
        const wood = detail === 'boardwalk';
        noiseBurst(ctx, out, buf, t, wood ? 0.055 : 0.075, wood ? 'bandpass' : 'lowpass', wood ? 760 : 320, wood ? 0.16 : 0.13);
        if (wood) tone(ctx, out, 210, t, 0.05, 'triangle', 0.05, 150);
        break;
      }
      case 'tideWarn':
        tone(ctx, out, 220, t, 0.28, 'sine', 0.08, 185);
        tone(ctx, out, 330, t + 0.18, 0.3, 'sine', 0.06, 280);
        break;
      case 'stamp': {
        noiseBurst(ctx, out, buf, t, 0.12, 'lowpass', 480, 0.28, 160);
        tone(ctx, out, 120, t, 0.16, 'sine', 0.22, 68);
        const chimes = [523.25, 659.25, 783.99, 1046.5];
        chimes.forEach((f, i) => {
          tone(ctx, out, f, t + 0.1 + i * 0.085, 0.75, 'triangle', 0.11);
          tone(ctx, out, f * 2, t + 0.1 + i * 0.085, 0.45, 'sine', 0.035);
        });
        break;
      }
      case 'tramBell':
        for (let k = 0; k < 2; k++) {
          const st = t + k * 0.22;
          tone(ctx, out, 1046, st, 0.75, 'sine', 0.13);
          tone(ctx, out, 1568, st, 0.5, 'triangle', 0.07);
          tone(ctx, out, 2093, st, 0.3, 'sine', 0.03);
        }
        break;
      case 'tramClack':
        noiseBurst(ctx, out, buf, t, 0.06, 'bandpass', 320, 0.12);
        tone(ctx, out, 95, t, 0.08, 'sine', 0.08, 70);
        break;
      case 'tramBoard':
        tone(ctx, out, 392, t, 0.12, 'triangle', 0.09);
        tone(ctx, out, 587.33, t + 0.1, 0.2, 'triangle', 0.09);
        break;
      case 'wash':
        noiseBurst(ctx, out, buf, t, 0.75, 'lowpass', 900, 0.3, 140);
        tone(ctx, out, 260, t, 0.6, 'sine', 0.1, 90);
        break;
      case 'map':
        noiseBurst(ctx, out, buf, t, 0.18, 'highpass', 1100, 0.08);
        tone(ctx, out, 880, t + 0.02, 0.07, 'sine', 0.035);
        break;
      case 'tick':
        tone(ctx, out, 720, t, 0.05, 'triangle', 0.05);
        break;
      case 'target':
        tone(ctx, out, 660, t, 0.09, 'triangle', 0.07);
        tone(ctx, out, 880, t + 0.07, 0.12, 'triangle', 0.06);
        break;
      case 'win': {
        const chord = [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5];
        chord.forEach((f, i) => {
          tone(ctx, out, f, t + i * 0.13, 2.4, 'triangle', 0.085);
          tone(ctx, out, f * 0.5, t + i * 0.13, 2.8, 'sine', 0.05);
        });
        noiseBurst(ctx, out, buf, t, 1.4, 'lowpass', 700, 0.12, 200);
        break;
      }
      case 'move':
        noiseBurst(ctx, out, buf, t, 0.1, 'highpass', 900, 0.06);
        break;
      default:
        break;
    }
  }

  TW.audio = { createAudio, ensure, setEnabled, play };
})();
