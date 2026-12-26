/* CODE GOOSE — WebAudio synthesiser: SFX and original generative music (no samples). */
(function () {
  'use strict';
  const CG = window.CG;
  const A = (CG.Audio = { ctx: null, vol: { master: 0.8, sfx: 0.9, music: 0.45 }, musicOn: true, mood: 'calm', ready: false });
  let master, sfxG, musG, noiseBuf, lastPlay = {};

  A.init = () => {
    if (A.ctx) { if (A.ctx.state !== 'running' && !A.hidden) { const p = A.ctx.resume(); if (p && p.catch) p.catch(() => {}); } return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (A.ctx = new AC());
    master = ctx.createGain(); master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
    sfxG = ctx.createGain(); sfxG.connect(comp);
    musG = ctx.createGain(); musG.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    A.ready = true; A.apply(); startMusic();
  };
  // tab hidden / app backgrounded: silence everything; resume when visible again
  A.setHidden = (h) => {
    A.hidden = h;
    if (!A.ctx) return;
    try { const p = h ? A.ctx.suspend() : A.ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ }
  };
  A.apply = () => {
    if (!A.ready) return;
    master.gain.value = A.vol.master; sfxG.gain.value = A.vol.sfx; musG.gain.value = A.musicOn ? A.vol.music : 0;
  };

  function env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function tone(o) {
    const ctx = A.ctx, t = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator(); osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + (o.slide || o.dur));
    if (o.detune) osc.detune.value = o.detune;
    const g = ctx.createGain(); env(g, t, o.a || 0.005, (o.v || 0.3), o.dur);
    let node = osc;
    if (o.filter) { const f = ctx.createBiquadFilter(); f.type = o.filter; f.frequency.value = o.ff || 1200; f.Q.value = o.q || 1; node.connect(f); node = f; }
    node.connect(g); g.connect(o.bus || sfxG);
    osc.start(t); osc.stop(t + o.dur + 0.05);
    return osc;
  }
  function noise(o) {
    const ctx = A.ctx, t = ctx.currentTime + (o.delay || 0);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.filter || 'bandpass'; f.frequency.setValueAtTime(o.ff || 1000, t); f.Q.value = o.q || 1;
    if (o.ff2) f.frequency.exponentialRampToValueAtTime(o.ff2, t + o.dur);
    const g = ctx.createGain(); env(g, t, o.a || 0.003, o.v || 0.3, o.dur);
    src.connect(f); f.connect(g); g.connect(o.bus || sfxG);
    src.start(t, Math.random()); src.stop(t + o.dur + 0.05);
  }
  const rnd = (a, b) => a + Math.random() * (b - a);

  // play a named sound. opts.v = volume scale (for distance attenuation)
  A.play = (name, opts) => {
    if (!A.ready || !A.ctx || A.ctx.state !== 'running') return; // don't queue sounds while suspended
    opts = opts || {};
    const v = opts.v === undefined ? 1 : opts.v;
    if (v < 0.03) return;
    const now = A.ctx.currentTime;
    const minGap = { step: 0.06, piano: 0.02, pop: 0.03, beep: 0.08, water: 0.2 }[name] || 0.025;
    if (lastPlay[name] && now - lastPlay[name] < minGap) return;
    lastPlay[name] = now;
    switch (name) {
      case 'honk': case 'honkBig': {
        const big = name === 'honkBig', p = rnd(0.92, 1.08) * (opts.pitch || 1);
        const base = (big ? 250 : 300) * p, dur = big ? 0.42 : 0.28;
        for (const [type, det, vv] of [['sawtooth', 0, 0.22], ['square', 12, 0.12], ['sawtooth', -9, 0.14]])
          tone({ f: base, f2: base * 0.82, slide: dur, type, detune: det, dur, v: vv * v, a: 0.015, filter: 'bandpass', ff: big ? 900 : 1100, q: 2.5 });
        noise({ dur: 0.08, v: 0.08 * v, ff: 2500, q: 1 });
        break;
      }
      case 'step': tone({ f: rnd(120, 160), f2: 70, dur: 0.05, type: 'triangle', v: 0.05 * v }); break;
      case 'pick': tone({ f: 520, f2: 900, dur: 0.09, type: 'triangle', v: 0.18 * v }); break;
      case 'drop': tone({ f: 600, f2: 260, dur: 0.1, type: 'triangle', v: 0.16 * v }); break;
      case 'thud': tone({ f: 120, f2: 50, dur: 0.18, type: 'sine', v: 0.35 * v }); noise({ dur: 0.1, v: 0.12 * v, ff: 400, q: 0.7 }); break;
      case 'crash':
        noise({ dur: 0.45, v: 0.35 * v, ff: 1800, ff2: 300, q: 0.8 });
        tone({ f: 90, f2: 40, dur: 0.3, type: 'sine', v: 0.3 * v });
        break;
      case 'glass':
        noise({ dur: 0.35, v: 0.25 * v, filter: 'highpass', ff: 3000, q: 0.5 });
        for (let i = 0; i < 6; i++) tone({ f: rnd(2500, 5200), dur: rnd(0.1, 0.3), type: 'sine', v: 0.06 * v, delay: rnd(0, 0.2) });
        break;
      case 'clang':
        for (const f of [420, 1130, 1970, 2840]) tone({ f: f * rnd(0.98, 1.02), dur: 1.2, type: 'sine', v: 0.09 * v, a: 0.002 });
        break;
      case 'slip':
        tone({ f: 1200, f2: 300, dur: 0.45, type: 'sine', v: 0.18 * v, slide: 0.45 });
        tone({ f: 160, f2: 60, dur: 0.2, type: 'sine', v: 0.35 * v, delay: 0.42 });
        break;
      case 'boing': tone({ f: 220, f2: 520, dur: 0.18, type: 'square', v: 0.07 * v, filter: 'lowpass', ff: 1500 }); break;
      case 'bell':
        for (const [f, vv] of [[660, 0.22], [1320, 0.1], [1980, 0.06], [2640, 0.04]]) tone({ f, dur: 2.2, type: 'sine', v: vv * v, a: 0.002 });
        break;
      case 'chime':
        tone({ f: 880, dur: 0.6, v: 0.15 * v }); tone({ f: 1108, dur: 0.6, v: 0.12 * v, delay: 0.12 }); tone({ f: 1318, dur: 0.9, v: 0.12 * v, delay: 0.24 });
        break;
      case 'page': tone({ f: 784, dur: 0.35, v: 0.18 * v }); tone({ f: 523, dur: 0.5, v: 0.18 * v, delay: 0.3 }); break;
      case 'piano': {
        const f = opts.f || 440;
        tone({ f, dur: 0.9, type: 'triangle', v: 0.18 * v, a: 0.004 });
        tone({ f: f * 2, dur: 0.5, type: 'sine', v: 0.05 * v, a: 0.004 });
        break;
      }
      case 'task':
        [523, 659, 784, 1046].forEach((f, i) => tone({ f, dur: 0.3, type: 'triangle', v: 0.16 * v, delay: i * 0.08 }));
        break;
      case 'cleared':
        [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone({ f, dur: 0.5, type: 'triangle', v: 0.16 * v, delay: i * 0.1 }));
        break;
      case 'joy':
        [784, 988, 1175, 1568].forEach((f, i) => tone({ f, dur: 0.4, type: 'sine', v: 0.14 * v, delay: i * 0.07 }));
        break;
      case 'cheer':
        for (let i = 0; i < 8; i++) tone({ f: rnd(500, 900), f2: rnd(700, 1200), dur: 0.25, type: 'sawtooth', v: 0.025 * v, delay: rnd(0, 0.35), filter: 'bandpass', ff: 1500, q: 3 });
        noise({ dur: 0.7, v: 0.08 * v, ff: 1600, q: 0.6 });
        break;
      case 'laugh':
        for (let i = 0; i < 4; i++) tone({ f: rnd(300, 380) * (1 + i * 0.03), f2: 250, dur: 0.1, type: 'triangle', v: 0.06 * v, delay: i * 0.13, filter: 'bandpass', ff: 900, q: 2 });
        break;
      case 'pop': tone({ f: rnd(700, 1000), f2: 200, dur: 0.06, type: 'square', v: 0.12 * v }); noise({ dur: 0.04, v: 0.2 * v, ff: 2000 }); break;
      case 'whoosh': noise({ dur: 0.5, v: 0.22 * v, ff: 400, ff2: 3000, q: 1.5 }); break;
      case 'snip': noise({ dur: 0.05, v: 0.25 * v, filter: 'highpass', ff: 4000 }); noise({ dur: 0.05, v: 0.2 * v, filter: 'highpass', ff: 5000, delay: 0.07 }); break;
      case 'bark': tone({ f: 380, f2: 240, dur: 0.12, type: 'sawtooth', v: 0.12 * v, filter: 'lowpass', ff: 1200 }); noise({ dur: 0.08, v: 0.1 * v, ff: 800 }); break;
      case 'beep': tone({ f: 2400, dur: 0.07, type: 'square', v: 0.06 * v }); tone({ f: 2400, dur: 0.07, type: 'square', v: 0.06 * v, delay: 0.12 }); break;
      case 'static': noise({ dur: 0.5, v: 0.12 * v, filter: 'highpass', ff: 1500 }); break;
      case 'vend': tone({ f: 200, f2: 120, dur: 0.15, type: 'square', v: 0.08 * v, filter: 'lowpass', ff: 600 }); tone({ f: 90, dur: 0.15, v: 0.25 * v, delay: 0.25 }); break;
      case 'copier': for (let i = 0; i < 4; i++) noise({ dur: 0.15, v: 0.1 * v, ff: 700 + i * 200, q: 3, delay: i * 0.18 }); break;
      case 'splash': noise({ dur: 0.4, v: 0.25 * v, ff: 900, ff2: 300, q: 0.6 }); for (let i = 0; i < 4; i++) tone({ f: rnd(600, 1200), f2: 300, dur: 0.08, v: 0.05 * v, delay: rnd(0, 0.2) }); break;
      case 'water': noise({ dur: 0.25, v: 0.05 * v, ff: 1200, q: 0.5 }); break;
      case 'spray': noise({ dur: 0.2, v: 0.15 * v, filter: 'highpass', ff: 3000 }); break;
      case 'foam': noise({ dur: 0.35, v: 0.18 * v, ff: 2000, ff2: 800, q: 0.5 }); break;
      case 'steam': noise({ dur: 0.9, v: 0.18 * v, filter: 'highpass', ff: 2500, ff2: 5000 }); break;
      case 'confetti': tone({ f: 150, f2: 60, dur: 0.15, v: 0.3 * v }); for (let i = 0; i < 10; i++) noise({ dur: 0.03, v: 0.08 * v, ff: rnd(2000, 6000), delay: rnd(0.05, 0.5) }); break;
      case 'squeak': tone({ f: 1400, f2: 1900, dur: 0.12, type: 'sine', v: 0.1 * v }); break;
      case 'elevator': tone({ f: 1046, dur: 0.6, v: 0.15 * v }); tone({ f: 784, dur: 0.9, v: 0.15 * v, delay: 0.25 }); break;
      case 'whistle': tone({ f: 2200, dur: 0.25, type: 'sine', v: 0.12 * v }); tone({ f: 2400, dur: 0.35, type: 'sine', v: 0.12 * v, delay: 0.28 }); break;
      case 'magnet': tone({ f: 60, f2: 120, dur: 0.6, type: 'sawtooth', v: 0.1 * v, filter: 'lowpass', ff: 400 }); break;
      case 'spin': tone({ f: 200, f2: 900, dur: 0.8, type: 'sawtooth', v: 0.05 * v, filter: 'lowpass', ff: 1000 }); break;
      case 'scribble': for (let i = 0; i < 5; i++) noise({ dur: 0.06, v: 0.08 * v, ff: 3000, q: 4, delay: i * 0.08 }); break;
      case 'type': for (let i = 0; i < 8; i++) tone({ f: rnd(1500, 2500), dur: 0.02, type: 'square', v: 0.04 * v, delay: i * 0.05 }); break;
      case 'error': tone({ f: 200, dur: 0.15, type: 'square', v: 0.07 * v }); tone({ f: 150, dur: 0.2, type: 'square', v: 0.07 * v, delay: 0.15 }); break;
      case 'ring': for (let i = 0; i < 6; i++) tone({ f: i % 2 ? 1300 : 1100, dur: 0.05, type: 'square', v: 0.05 * v, delay: i * 0.06 }); break;
      case 'alarm': for (let i = 0; i < 8; i++) tone({ f: i % 2 ? 880 : 660, f2: i % 2 ? 660 : 880, dur: 0.16, type: 'sawtooth', v: 0.045 * v, filter: 'lowpass', ff: 2400, delay: i * 0.17 }); break;
      case 'horn': tone({ f: 330, dur: 0.35, type: 'square', v: 0.06 * v, filter: 'lowpass', ff: 1400 }); tone({ f: 415, dur: 0.35, type: 'square', v: 0.05 * v, filter: 'lowpass', ff: 1400 }); break;
      case 'zip': tone({ f: 300, f2: 1600, dur: 0.15, type: 'sawtooth', v: 0.05 * v, filter: 'lowpass', ff: 2000 }); break;
      default: tone({ f: 440, dur: 0.1, v: 0.1 * v });
    }
  };

  // ---------- generative music ----------
  // Calm: gentle plucked pentatonic in C major. Chase: faster, minor-ish, with hats.
  let musicTimer = null, nextT = 0, step = 0, phrase = [], bassRoot = 0;
  const CALM = [0, 2, 4, 7, 9, 12, 14, 16];
  const CHASE = [0, 3, 5, 7, 10, 12, 15, 17];
  const CHORDS = [0, 5, 9, 7]; // I IV vi V (semitone roots from C)
  function newPhrase() {
    phrase = []; let n = 3;
    for (let i = 0; i < 16; i++) { n = U_clamp(n + Math.floor(Math.random() * 5) - 2, 0, 7); phrase.push(Math.random() < 0.62 ? n : -1); }
  }
  const U_clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function startMusic() {
    if (musicTimer) return;
    newPhrase(); nextT = A.ctx.currentTime + 0.2;
    musicTimer = setInterval(tick, 50);
  }
  function tick() {
    if (!A.ctx || A.ctx.state !== 'running') return;
    const chase = A.mood === 'chase', quiet = A.mood === 'quiet';
    const bpm = chase ? 150 : quiet ? 72 : 96;
    const dt = 60 / bpm / 2;
    if (nextT < A.ctx.currentTime) nextT = A.ctx.currentTime + 0.05; // after a stall, skip ahead instead of bunching notes
    while (nextT < A.ctx.currentTime + 0.25) {
      const bar = Math.floor(step / 16) % 4, s = step % 16;
      if (s === 0 && bar === 0 && Math.random() < 0.5) newPhrase();
      const root = 60 + CHORDS[bar] - (chase ? 3 : 0);
      const scale = chase ? CHASE : CALM;
      const deg = phrase[s];
      const at = nextT - A.ctx.currentTime;
      if (deg >= 0 && !(quiet && s % 2)) {
        const m = 60 + scale[deg] + (chase ? -3 : 0);
        tone({ f: mtof(m), dur: chase ? 0.18 : 0.42, type: 'triangle', v: 0.09, a: 0.004, bus: musG, delay: at });
        if (!chase && Math.random() < 0.2) tone({ f: mtof(m + 12), dur: 0.3, type: 'sine', v: 0.03, bus: musG, delay: at + 0.02 });
      }
      if (s % 4 === 0) tone({ f: mtof(root - 24), dur: chase ? 0.2 : 0.5, type: 'sine', v: 0.16, bus: musG, delay: at });
      if (s % 8 === 4 && !quiet) tone({ f: mtof(root - 17), dur: 0.3, type: 'sine', v: 0.08, bus: musG, delay: at });
      if (chase && s % 2 === 1) noise({ dur: 0.03, v: 0.04, filter: 'highpass', ff: 7000, bus: musG, delay: at });
      if (chase && s % 4 === 0) tone({ f: 90, f2: 40, dur: 0.12, v: 0.15, bus: musG, delay: at });
      nextT += dt; step++;
      void bassRoot;
    }
  }
})();
