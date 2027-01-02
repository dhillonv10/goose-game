/* CODE GOOSE — boot, game states, fixed-timestep loop, campaign and Goose Rush flow. */
(function () {
  'use strict';
  const CG = window.CG;
  const U = CG.U, I = CG.Input;
  const STEP = 1 / 60;

  const Main = (CG.Main = {
    state: 'boot', world: null, renderer: null, levelId: null, rush: null, acc: 0, lastTs: 0, result: null,
    boot() {
      const app = document.getElementById('app');
      document.title = `Code Goose — ${CG.HOSPITAL.tag} ${CG.HOSPITAL.short}`;
      this.canvas = document.getElementById('game');
      this.renderer = new CG.Renderer(this.canvas);
      CG.UI.init(document.getElementById('ui'));
      if (this.wantTouch()) I.setupTouch(app);
      I.showTouch(false);
      // touch laptops: the on-screen buttons appear once the screen is actually touched...
      window.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch' || CG.Save.data.settings.touch !== 'auto' || I.usingTouch) return;
        this.touchSeen = true; I.setupTouch(app); I.showTouch(this.state === 'play'); this.touchChanged(); if (this.state === 'play') I.teach();
      }, { passive: true, capture: true });
      // ...and go away again when the player walks with the keyboard
      window.addEventListener('keydown', (e) => {
        if (CG.Save.data.settings.touch !== 'auto' || !I.usingTouch || this.touchFirst()) return;
        if (/^(Arrow(Up|Down|Left|Right)|Key[WASD])$/.test(e.code)) { this.touchSeen = false; I.teardownTouch(); this.touchChanged(); }
      });
      window.addEventListener('resize', () => { this.renderer.resize(); this.rotHint(); });
      window.addEventListener('orientationchange', () => setTimeout(() => { this.renderer.resize(); this.rotHint(); }, 250));
      // first touch anywhere unlocks audio (mobile browsers need a gesture)
      window.addEventListener('pointerdown', () => CG.Audio.init(), { passive: true });
      // tap/click the minimap to open the full map; tap the full map to close it
      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.state !== 'play') return;
        const r = this.renderer, m = r.miniRect;
        if (r.showMap) { r.showMap = false; return; }
        if (m && e.clientX >= m.x && e.clientX <= m.x + m.w && e.clientY >= m.y && e.clientY <= m.y + m.h) r.showMap = true;
      });
      document.addEventListener('contextmenu', (e) => { if (this.state === 'play') e.preventDefault(); });
      document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); CG.Audio.setHidden(document.hidden); });
      // iOS may only unlock audio on touchend/click, not pointerdown
      for (const ev of ['touchend', 'click', 'keydown']) document.addEventListener(ev, () => CG.Audio.init(), { passive: true });
      this.applySettings();
      // deep links: #floor=pav-lobby  (handy for testing / sharing a floor)
      const m = /^#floor=([\w-]+)$/.exec(location.hash || '');
      if (m && CG.LEVEL_BY_ID[m[1]]) this.start(m[1]);
      else this.toTitle();
      requestAnimationFrame((ts) => this.frame(ts));
    },
    // phones and tablets (a finger is the main pointer). Touch laptops count only once they're touched.
    touchFirst() {
      const mq = (q) => window.matchMedia && window.matchMedia(q).matches;
      return mq('(pointer: coarse)') || (navigator.maxTouchPoints > 0 && !mq('(any-pointer: fine)'));
    },
    wantTouch() { const s = CG.Save.data.settings; return s.touch === 'on' || (s.touch === 'auto' && (this.touchFirst() || !!this.touchSeen)); },
    // touch controls came or went: the camera distance, the HUD text and the contextual buttons all depend on it
    // "Turn your phone sideways": shown once a visit, for a few seconds, the first time a floor is up in portrait
    rotHint() {
      if (this.rotT || this.state !== 'play' || !I.usingTouch || !window.matchMedia('(orientation: portrait) and (max-width: 600px)').matches) return;
      this.rotT = setTimeout(() => document.body.classList.add('rot-seen'), 4500);
    },
    touchChanged() { if (this.renderer) this.renderer.applyZoom(); CG.UI.peekEls = null; if (CG.UI.last) { CG.UI.last.plan = null; CG.UI.last.held = null; CG.UI.last.hint = null; CG.UI.last.touch = null; } },
    applySettings() {
      const s = CG.Save.data.settings;
      // touch controls can be switched on/off live from Settings
      const touchy = this.wantTouch();
      if (touchy && !I.usingTouch) { I.setupTouch(document.getElementById('app')); I.showTouch(this.state === 'play'); }
      else if (!touchy && I.usingTouch) I.teardownTouch();
      this.touchChanged();
      CG.Audio.vol.master = s.muted ? 0 : s.master; CG.Audio.vol.sfx = s.sfx; CG.Audio.vol.music = s.music; CG.Audio.musicOn = s.musicOn;
      if (CG.Audio.ready) CG.Audio.apply();
    },
    setState(s) {
      this.state = s; I.showTouch(s === 'play');
      document.body.classList.toggle('playing', s === 'play');
      if (s === 'play') this.rotHint();
      I.latch = {};
      if (s !== 'play' && I.usingTouch) I.resetTouch(true);
    },
    toTitle() { this.renderer.showMap = false; this.renderer.clearWorld(); this.world = null; this.rush = null; CG.UI.showHud(false); this.setState('title'); CG.UI.title(); CG.Audio.mood = 'calm'; },

    // ---------------- flow ----------------
    start(id, opts) {
      const spec = CG.LEVEL_BY_ID[id]; if (!spec) return;
      this.levelId = id; opts = opts || {};
      CG.Audio.init();
      try { this.world = new CG.World(spec, { timeLimit: this.rush ? 180 : 0 }); }
      catch (e) { console.error('This floor failed to load:', e); this.toTitle(); return; }
      this.renderer.setWorld(this.world);
      CG.UI.hide(); CG.UI.showHud(true); CG.UI.planOpen = false;
      this.renderer.showMap = false;
      // touch: the top row has no room for the floor name, so the opening toast carries it (and stays short)
      this.world.toast(I.usingTouch ? `Floor ${spec.num} · ${spec.name}` : spec.name + ': check the Care Plan (Tab) and get honking.', 'info');
      if (I.usingTouch && !this.tipped) { this.tipped = true; this.world.toast('Hold HONK: big honk · Pinch: zoom', 'info'); }
      this.setState('play'); this.acc = 0;
      I.keys = {}; I.latch = {}; I.once = {}; if (I.usingTouch) { I.resetTouch(false); I.teach(); }
      I.prev = Object.assign({}, I.prev, { grab: true, honk: true, use: true, pause: true, options: true, map: true, plan: true, flap: true });
    },
    pause() { if (this.state !== 'play') return; this.setState('pause'); CG.UI.pause(this.world); },
    resume() {
      CG.UI.hide(); this.setState('play'); Object.assign(I.prev, { pause: true, grab: true, options: true, map: true, honk: true, use: true }); I.keys.options = false;
      if (I.teach) I.teach(); // (touch controls may have just been switched on in Options: show where the stick lives)
    },
    finishLevel() {
      const w = this.world, spec = w.spec;
      this.renderer.showMap = false;
      const tot = w.totals();
      CG.Save.addStats(w.stats, [...w.discovered]);
      if (w.cleared) CG.Save.addStats({ clears: 1 });
      const before = CG.Save.level(spec.id).best;
      const rec = CG.Save.record(spec.id, { total: tot.total, cleared: w.cleared, time: w.time, stars: tot.stars }, null);
      this.result = { id: spec.id, tot, time: w.time, stars: tot.stars, cleared: w.cleared };
      CG.UI.showHud(false);
      this.setState('complete');
      const idx = CG.LEVELS.indexOf(spec);
      const info = { qualifies: CG.Save.qualifies(spec.id, tot.total), newBest: rec.newBest, best: Math.max(before, tot.total) };
      if (this.rush) {
        this.rush.scores.push({ name: spec.name, score: tot.total, stars: tot.stars });
        this.rush.i++;
        if (this.rush.i < this.rush.floors.length) { info.next = this.rush.floors[this.rush.i].id; info.rushNext = true; }
        else info.rushDone = true;
      } else {
        const next = CG.LEVELS[idx + 1];
        if (next) info.next = next.id; // no locks: the next floor is always offered
      }
      CG.UI.complete(w, tot, info);
      CG.Audio.mood = 'calm';
    },
    startRush() {
      const pool = CG.LEVELS.slice(); U.rand.shuffle(pool);
      this.rush = { floors: pool.slice(0, 3), i: 0, scores: [] };
      this.setState('rushIntro'); CG.UI.rushIntro(this.rush.floors);
    },

    // ---------------- UI actions ----------------
    act(a, arg) {
      const UI = CG.UI;
      switch (a) {
        case 'title': this.toTitle(); break;
        case 'select': this.renderer.showMap = false; this.renderer.clearWorld(); this.world = null; this.rush = null; UI.showHud(false); this.setState('select'); UI.select(arg); break;
        case 'brief': { const L = CG.LEVEL_BY_ID[arg]; if (!L) return; this.setState('brief'); UI.brief(L); break; }
        case 'start': this.start(arg); break;
        case 'resume': this.resume(); break;
        case 'restart': if (!this.rush) this.start(this.levelId); break; // no restarts in Goose Rush (it would reset the clock)
        case 'quit': { const wing = this.world && this.world.spec.wing; if (this.rush) this.toTitle(); else { this.renderer.showMap = false; this.renderer.clearWorld(); this.world = null; UI.showHud(false); this.setState('select'); UI.select(wing); } break; }
        case 'settings': this.setState('settings'); UI.settings('title'); break;
        case 'options': if (this.world) { this.setState('options'); UI.options(this.world); } break;
        case 'fullmap': this.resume(); this.renderer.showMap = true; break;
        case 'fullscreen': {
          const d = document, el = d.documentElement;
          try {
            const pr = (d.fullscreenElement || d.webkitFullscreenElement) ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
            if (pr && pr.catch) pr.catch(() => {});
          } catch (e) { /* not allowed here */ }
          break;
        }
        case 'credits': this.setState('credits'); UI.credits(); break;
        case 'howto': this.setState('howto'); UI.howto('title'); break;
        case 'howto-pause': this.setState('pausehelp'); UI.howto('pause-back'); break;
        case 'pause-back': this.setState('pause'); UI.pause(this.world); break;
        case 'scores': this.setState('scores'); UI.scores(); break;
        case 'ledger': this.setState('ledger'); UI.ledger(); break;
        case 'resetData': if (confirm('Erase all progress, stars and high scores in this browser?')) { CG.Save.reset(); this.applySettings(); UI.settings('title'); } break;
        case 'saveName': {
          const inp = document.getElementById('nameIn'); const name = (inp && inp.value.trim()) || 'GOOSE';
          CG.Save.data.name = name; CG.Save.save();
          const r = this.result; if (!r) return;
          const d = CG.Save.data; const b = d.boards[r.id] || [];
          b.push({ name: name.slice(0, 12), score: r.tot.total, time: Math.round(r.time), stars: r.stars, date: new Date().toISOString().slice(0, 10) });
          b.sort((x, y) => y.score - x.score); d.boards[r.id] = b.slice(0, 5); CG.Save.save();
          const e = document.querySelector('.entry'); if (e) e.innerHTML = '<b class="hi">Saved to the Hall of Honk!</b>' + UI.boardHTML(d.boards[r.id]);
          break;
        }
        case 'rush': this.startRush(); break;
        case 'rushGo': this.start(this.rush.floors[0].id); break;
        case 'rushNext': this.start(arg); break;
        case 'rushEnd': {
          const total = this.rush.scores.reduce((s, f) => s + f.score, 0);
          this.rush.total = total; this.setState('rushEnd');
          UI.rushEnd(total, this.rush.scores, CG.Save.rushQualifies(total));
          break;
        }
        case 'saveRush': {
          const inp = document.getElementById('nameIn'); const name = (inp && inp.value.trim()) || 'GOOSE';
          CG.Save.data.name = name; CG.Save.recordRush(this.rush.total, this.rush.scores.length, name);
          UI.rushEnd(this.rush.total, this.rush.scores, false, true);
          break;
        }
      }
    },

    // ---------------- loop ----------------
    frame(ts) {
      requestAnimationFrame((t) => this.frame(t));
      let dt = this.lastTs ? (ts - this.lastTs) / 1000 : STEP; this.lastTs = ts;
      dt = Math.min(dt, 0.1);
      const t = ts / 1000;
      I.update();
      if (this.state === 'play') {
        const w = this.world;
        this.acc += dt;
        let n = 0;
        while (this.acc >= STEP && n < 6) {
          if (I.hit('pause')) { if (this.renderer.showMap) this.renderer.showMap = false; else { this.pause(); break; } }
          if (I.hit('options')) { this.renderer.showMap = false; this.act('options'); break; }
          if (I.hit('plan')) CG.UI.togglePlan();
          if (I.hit('map')) this.renderer.showMap = !this.renderer.showMap;
          w.update(STEP); this.acc -= STEP; n++;
          I.endFrame(); I.update(); // edge-triggered actions fire exactly once
          if (w.finished) break;
        }
        if (this.acc > STEP * 6) this.acc = 0;
        // adaptive resolution: if frames are slow for a few seconds, render at a lower pixel ratio
        const pf = this.perf || (this.perf = { sum: 0, n: 0 });
        pf.sum += dt; pf.n++;
        if (pf.n >= 150) {
          const avg = pf.sum / pf.n; pf.sum = 0; pf.n = 0;
          const R = this.renderer, cur = R.dprCap || 2;
          if (avg > 0.03 && cur > 1 && (window.devicePixelRatio || 1) > 1) { R.dprCap = Math.max(1, cur - 0.25); R.resize(); }
        }
        if (!CG.Save.data.settings.shake) w.shake = 0;
        this.renderer.draw(dt, t);
        if (this.state === 'play') CG.UI.updateHud(w, dt);
        if (w.finished && this.state === 'play') this.finishLevel();
        if (this.state === 'play') return;
      } else {
        if (this.world && ['pause', 'pausehelp', 'options', 'complete'].includes(this.state)) this.renderer.draw(0, t);
        else this.drawAttract(t);
        if (this.state === 'options' && (I.hit('options') || I.hit('pause'))) this.resume();
        else if (this.state === 'pause' && I.hit('options')) this.act('options');
        else if (I.hit('pause')) {
          if (this.state === 'pause') this.resume();
          else if (this.state === 'pausehelp') this.act('pause-back');
          else if (['select', 'scores', 'ledger', 'howto', 'settings', 'rushIntro', 'credits'].includes(this.state)) this.toTitle();
          else if (this.state === 'brief') this.act('select');
          else if (this.state === 'complete') { if (!this.rush) this.act('select'); else if (document.querySelector('[data-act="rushEnd"]')) this.act('rushEnd'); }
          else if (this.state === 'rushEnd') this.toTitle();
        }
      }
      I.endFrame();
    },
    // gentle animated backdrop behind menus
    drawAttract(t) {
      const c = this.canvas, ctx = c.getContext('2d');
      const r = this.renderer;
      ctx.setTransform(r.dpr, 0, 0, r.dpr, 0, 0);
      const g = ctx.createLinearGradient(0, 0, 0, r.ch); g.addColorStop(0, '#2f4a5a'); g.addColorStop(1, '#1d2d36');
      ctx.fillStyle = g; ctx.fillRect(0, 0, r.cw, r.ch);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 1;
      const s = 48, off = (t * 12) % s;
      for (let x = -s; x < r.cw + s; x += s) { ctx.beginPath(); ctx.moveTo(x + off, 0); ctx.lineTo(x + off, r.ch); ctx.stroke(); }
      for (let y = -s; y < r.ch + s; y += s) { ctx.beginPath(); ctx.moveTo(0, y + off); ctx.lineTo(r.cw, y + off); ctx.stroke(); }
      // drifting feathers
      for (let i = 0; i < 14; i++) {
        const fx = (i * 137 + t * (10 + i)) % (r.cw + 40) - 20, fy = (i * 89 + t * (14 + i % 5 * 3)) % (r.ch + 40) - 20;
        ctx.save(); ctx.translate(fx, fy); ctx.rotate(Math.sin(t + i) * 0.8); U.ellipse(ctx, 0, 0, 7, 3, 'rgba(255,255,255,0.18)'); ctx.restore();
      }
    },
  });
  window.addEventListener('DOMContentLoaded', () => Main.boot());
})();
