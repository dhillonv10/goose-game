/* CODE GOOSE — World: one playable floor. Holds entities, physics helpers, events and scoring. */
(function () {
  'use strict';
  const CG = window.CG;
  const U = CG.U, T = U.T;
  const { WALL, VOID, DOOR } = CG.TILE;
  let UID = 1;

  // chaos points & floater labels per event
  const CHAOS = {
    startle: [15, 'STARTLE'], slip: [60, 'SLIP!'], steal: [45, 'SNATCH!'], break: [null, 'SMASH!'], nest: [null, 'STASHED'],
    use: [15, ''], tool: [8, ''], cut: [30, 'SNIP!'], bonk: [25, 'BONK!'], magnet: [80, 'CLANG!'], tube: [30, 'WHOOSH'],
    shred: [20, 'SHRED'], spill: [20, 'SPILL'], wet: [3, ''], pop: [6, 'POP'], release: [15, 'BYE!'], page: [50, 'PAGE!'],
    push: [12, ''], alarm: [70, 'WEEOO!'], soak: [25, 'SPLOOSH'], trail: [2, ''], drop: [0, ''], give: [5, ''], chased: [4, ''], caught: [0, ''], npcZone: [0, ''], zone: [0, ''],
  };
  const JOY = { joy: [150, 'JOY ♥'], laugh: [25, 'HA!'], cheer: [40, 'CHEER!'] };

  class World {
    constructor(spec, opts) {
      this.spec = spec; this.opts = opts || {};
      this.map = CG.buildMap(spec);
      this.pop = CG.populate(this.map, spec);
      if (this.pop.errors.length) console.warn('[level ' + spec.id + ']', this.pop.errors);
      const map = this.map, W = map.W, H = map.H;
      this.time = 0; this.t = 0; this.finished = false; this.cleared = false;
      this.wet = new Float32Array(W * H); this.wetKind = new Uint8Array(W * H);
      this.trailGrid = new Uint8Array(W * H); this.trailSegs = [];
      this.decals = []; this.particles = []; this.floaters = []; this.toasts = []; this.bubbles = [];
      this.lightsOff = new Set(); this.shake = 0;
      this.score = { chaos: 0, joy: 0, tasks: 0, combo: 0, lastT: -10, mult: 1, bestCombo: 0 };
      this.farm = {}; this.chasedAcc = {}; this.stats = { honks: 0, breaks: 0, slips: 0, steals: 0, joys: 0, stashed: 0 };
      this.discovered = new Set();
      this.dark = !!spec.dark;
      // props
      this.props = this.pop.props.map((p, i) => ({
        uid: UID++, idx: i, def: p.def, tx: p.tx, ty: p.ty, x: p.tx * T, y: p.ty * T, w: p.def.w * T, h: p.def.h * T,
        cx: p.tx * T + p.def.w * T / 2, cy: p.ty * T + p.def.h * T / 2, room: p.room, seed: p.seed, key: !!p.key,
        state: { on: false, t: 0, uses: 0, cut: false, fixer: null, onT: 0, stock: p.def.vend ? Math.max(6, (CG.VEND[p.def.vend] || []).length) : 6 }, link: p.opts && p.opts.link, opts: p.opts || {},
      }));
      this.exitProp = this.pop.exit ? this.props[this.pop.props.indexOf(this.pop.exit)] : null;
      this.nestProp = this.pop.nest ? this.props[this.pop.props.indexOf(this.pop.nest)] : null;
      this.nestCount = 0;
      // dynamic objects
      this.dyns = this.pop.dyns.map((d) => this.makeDyn(d.def, d.x, d.y, d.room, d.seed));
      // items
      this.items = [];
      for (const it of this.pop.items) this.spawnItem(it.def.id, it.x, it.y, { home: true });
      // doors
      this.doorGrid = new Int16Array(W * H).fill(-1);
      this.doors = map.doors.filter((d) => d.locked).map((d, k) => {
        for (const i of d.tiles) this.doorGrid[i] = k;
        const xs = d.tiles.map((i) => (i % W) * T), ys = d.tiles.map((i) => ((i / W) | 0) * T);
        return { tiles: d.tiles, vertical: d.vertical, open: 0, openT: 0, x: Math.min(...xs), y: Math.min(...ys), x2: Math.max(...xs) + T, y2: Math.max(...ys) + T, cx: (Math.min(...xs) + Math.max(...xs) + T) / 2, cy: (Math.min(...ys) + Math.max(...ys) + T) / 2 };
      });
      // NPCs
      this.npcs = this.pop.npcs.map((n) => new CG.NPC(this, n));
      // goose
      const st = this.pop.start || { x: 100, y: 100 };
      this.goose = new CG.Goose(this, st.x, st.y);
      this.tasks = new CG.Tasks(this, spec.tasks);
      this.exitOpen = false; this.exitOpenAnim = 0;
      this.timeLimit = this.opts.timeLimit || 0;
      map.wetAt = (i) => this.wet[i];
    }

    // ---------------- spawning ----------------
    makeDyn(def, x, y, room, seed) {
      return { uid: UID++, def, x, y, vx: 0, vy: 0, r: def.r, mass: def.mass, broken: false, toppled: false, angle: 0, room, seed: seed || 0, home: { x, y }, dragBy: null, stuck: false, zone: room, wobble: 0, hit: 0 };
    }
    spawnItem(id, x, y, o) {
      const def = CG.ITEMS[id]; if (!def) return null;
      o = o || {};
      const room = this.map.roomAtPx(x, y);
      const it = { uid: UID++, def, x, y, z: o.z || 0, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, state: o.state || 'floor', holder: o.holder || null,
        home: { x, y, room: room ? room.idx : -1 }, homeNpc: null, claimed: null, beep: 0, pops: 0, bob: Math.random() * 6, floatT: 0, uses: 0 };
      if (!o.home) it.home = { x, y, room: -2 }; // spawned items have no tidy home
      this.items.push(it);
      return it;
    }

    // ---------------- events & scoring ----------------
    emit(type, p) {
      p = p || {};
      if (p.zone === undefined && p.x !== undefined) { const r = this.map.roomAtPx(p.x, p.y); p.zone = r ? r.id : null; }
      const c = CHAOS[type];
      if (c) {
        let pts = c[0] === null ? (p.val || 0) : c[0];
        if (pts > 0) this.addChaos(pts, p.label !== undefined ? p.label : c[1], p.x, p.y, p.key || null);
      }
      const j = JOY[type];
      if (j) this.addJoy(p.val || j[0], j[1], p.x, p.y, p.key);
      if (type === 'break') this.stats.breaks++;
      if (type === 'slip') this.stats.slips++;
      if (type === 'steal') this.stats.steals++;
      if (type === 'joy') this.stats.joys++;
      if (type === 'nest') this.stats.stashed++;
      this.tasks.onEvent(type, p, p.amount);
    }
    addChaos(pts, label, x, y, key) {
      if (key) { const n = this.farm[key] || 0; this.farm[key] = n + 1; pts = pts / (1 + n * 0.75); if (n > 6) pts = Math.min(pts, 1); }
      if (pts < 1) return;
      const s = this.score;
      if (this.time - s.lastT < 2.5) s.combo++; else s.combo = 0;
      s.lastT = this.time; s.mult = 1 + Math.min(s.combo, 12) * 0.25;
      s.bestCombo = Math.max(s.bestCombo, s.combo);
      const v = Math.round(pts * s.mult);
      s.chaos += v;
      if (label !== '' && x !== undefined) this.floater(x, y - 40, (label ? label + ' ' : '') + '+' + v, '#ffd34d');
    }
    addJoy(pts, label, x, y, key) {
      // repeated laughs from the same person still count, but give less joy each time
      if (key) { const n = this.farm['joy:' + key] || 0; this.farm['joy:' + key] = n + 1; pts = Math.round(pts / (1 + n * 0.5)); if (pts < 1) return; }
      this.score.joy += pts;
      if (x !== undefined) this.floater(x, y - 50, label + ' +' + pts, '#ff8fb8');
    }
    floater(x, y, text, color) { this.floaters.push({ x, y, text, color, t: 0 }); if (this.floaters.length > 40) this.floaters.shift(); }
    // A toast's age starts at 0. On a phone news is shown one item at a time, in the task strip, so one that
    // arrives while another is up waits its turn: it starts with a negative age and is not shown until that runs out.
    toast(text, kind) {
      const last = this.toasts[this.toasts.length - 1], wait = CG.Input && CG.Input.usingTouch && last;
      this.toasts.push({ text, kind: kind || 'info', t: wait ? Math.min(0, last.t - 2.4) : 0 });
      if (this.toasts.length > 5) this.toasts.shift();
    }
    say(ent, text, dur) { if (!text) return; ent.say = text; ent.sayT = dur || 2.4; }

    onTaskDone(t) {
      const pts = t.bonus ? 500 : 300;
      this.score.tasks += pts;
      this.toast((t.bonus ? '★ Bonus: ' : '✔ ') + t.t + '  +' + pts, t.bonus ? 'bonus' : 'task');
      CG.Audio.play('task');
      if (!this.exitOpen && this.tasks.allRequiredDone()) {
        this.exitOpen = true;
        this.toast('Care Plan complete! Waddle into the elevator (or keep honking for bonus points).', 'clear');
        CG.Audio.play('cleared');
      }
    }
    onTaskProgress(t) { if (t.n > 1 && t.ev !== 'chased' && t.ev !== 'trail') this.floater(this.goose.x, this.goose.y - 60, `${t.c}/${t.n}`, '#bfe3ff'); }

    totals() {
      const s = this.score;
      const clearBonus = this.cleared ? 1000 : 0;
      const par = this.spec.par || 300;
      const timeBonus = this.cleared ? Math.max(0, Math.round((par - this.time) * 4)) : 0;
      const total = Math.round(s.chaos + s.joy + s.tasks + clearBonus + timeBonus);
      const req = this.tasks.required.length, bon = this.tasks.bonus.length;
      const target = this.spec.target || (1500 + req * 300 + bon * 500 + 1200);
      let stars = 0;
      if (this.cleared) stars = 1;
      if (this.cleared && this.tasks.allBonusDone()) stars = 2;
      if (stars >= 1 && total >= target) stars = Math.max(stars, this.tasks.allBonusDone() ? 3 : 2);
      return { chaos: Math.round(s.chaos), joy: s.joy, tasks: s.tasks, clearBonus, timeBonus, total, stars, target, bestCombo: s.bestCombo };
    }

    // ---------------- queries ----------------
    roomOf(x, y) { return this.map.roomAtPx(x, y); }
    roomDark(room) { return room && (room.dark || this.lightsOff.has(room.idx)); }
    wetAtPx(x, y) { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (!this.map.inb(tx, ty)) return 0; return this.wet[ty * this.map.W + tx]; }
    addWet(x, y, amt, kind, radius) {
      const map = this.map, tx = Math.floor(x / T), ty = Math.floor(y / T), R = radius || 0;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const X = tx + dx, Y = ty + dy; if (!map.inb(X, Y)) continue;
        const i = Y * map.W + X; if (!map.walkTile(i) && map.tiles[i] !== DOOR) continue;
        const a = amt * (dx || dy ? 0.6 : 1);
        this.wet[i] = Math.min(1, this.wet[i] + a); if (kind !== undefined) this.wetKind[i] = kind;
      }
    }
    doorClosedAt(tx, ty) { const i = ty * this.map.W + tx; const k = this.doorGrid[i]; return k >= 0 && this.doors[k].open < 0.6; }
    solidFor(tx, ty, who) {
      const map = this.map;
      if (map.solidAt(tx, ty)) return true;
      if (who !== 'npc' && this.doors.length && this.doorClosedAt(tx, ty)) return true;
      return false;
    }
    resolve(e, r, who) {
      const x0 = Math.floor((e.x - r) / T), x1 = Math.floor((e.x + r) / T), y0 = Math.floor((e.y - r) / T), y1 = Math.floor((e.y + r) / T);
      let hit = false;
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (!this.solidFor(tx, ty, who)) continue;
        const rx = tx * T, ry = ty * T;
        const nx = U.clamp(e.x, rx, rx + T), ny = U.clamp(e.y, ry, ry + T);
        let dx = e.x - nx, dy = e.y - ny; const d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 < 1e-6) { // centre inside tile: push out along smallest axis
          const l = e.x - rx, rr = rx + T - e.x, t = e.y - ry, b = ry + T - e.y; const m = Math.min(l, rr, t, b);
          if (m === l) e.x = rx - r; else if (m === rr) e.x = rx + T + r; else if (m === t) e.y = ry - r; else e.y = ry + T + r;
          continue;
        }
        const d = Math.sqrt(d2), push = r - d;
        e.x += (dx / d) * push; e.y += (dy / d) * push;
      }
      return hit;
    }
    moveCircle(e, dx, dy, r, who) {
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
      let hit = false;
      for (let s = 0; s < steps; s++) {
        e.x += dx / steps; if (this.resolve(e, r, who)) hit = true;
        e.y += dy / steps; if (this.resolve(e, r, who)) hit = true;
      }
      return hit;
    }
    // does any staff NPC currently see the goose?
    gooseSeen() { return this.npcs.some((n) => (n.role.behavior === 'staff' || n.role.behavior === 'guard') && n.canSee(this.goose)); }
    nearestNpc(x, y, maxD, filter) {
      let best = null, bd = maxD * maxD;
      for (const n of this.npcs) { if (filter && !filter(n)) continue; const d = U.dist2(x, y, n.x, n.y); if (d < bd) { bd = d; best = n; } }
      return best;
    }
    distToProp(p, x, y) {
      const nx = U.clamp(x, p.x, p.x + p.w), ny = U.clamp(y, p.y, p.y + p.h);
      return Math.hypot(x - nx, y - ny);
    }
    hearSound(x, y, radius, kind) { // staff investigate noises
      let n = 0;
      for (const npc of this.npcs) {
        if (n >= 2) break;
        if (!npc.isStaff() || !['idle', 'walk'].includes(npc.state)) continue;
        if (U.dist(npc.x, npc.y, x, y) > radius) continue;
        npc.investigate(x, y, kind); n++;
      }
    }

    // ---------------- main update ----------------
    update(dt) {
      if (this.finished) return;
      this.time += dt; this.t += dt;
      this.goose.update(dt);
      for (const n of this.npcs) n.update(dt);
      this.updateDyns(dt);
      this.updateItems(dt);
      this.updateProps(dt);
      this.updateDoors(dt);
      this.updateFx(dt);
      this.collideBodies();
      // chase accounting
      const chasing = new Set();
      for (const n of this.npcs) if (n.state === 'chase' && n.target === 'goose') chasing.add(n.role.id);
      for (const r of chasing) {
        this.chasedAcc[r] = (this.chasedAcc[r] || 0) + dt;
        if (this.chasedAcc[r] >= 1) { this.chasedAcc[r] -= 1; this.emit('chased', { role: r, x: this.goose.x, y: this.goose.y, key: 'chased' }); }
      }
      this.chasing = chasing.size > 0;
      CG.Audio.mood = this.chasing ? 'chase' : (this.goose.crouch ? 'quiet' : 'calm');
      this.tasks.tickChaos(this.score.chaos);
      if (this.exitOpen) this.exitOpenAnim = Math.min(1, this.exitOpenAnim + dt * 1.5);
      // wet floors dry slowly
      const W = this.wet; for (let i = 0; i < W.length; i++) if (W[i] > 0) W[i] = Math.max(0, W[i] - dt * 0.0035);
      this.shake = Math.max(0, this.shake - dt * 8);
      if (this.timeLimit && this.time >= this.timeLimit) this.finish(this.exitOpen); // Rush: a finished Care Plan still counts as cleared
    }
    finish(cleared) {
      if (this.finished) return;
      this.cleared = !!cleared; this.finished = true;
      if (cleared) CG.Audio.play('elevator');
    }

    collideBodies() {
      const g = this.goose;
      for (const n of this.npcs) {
        if (n.state === 'slipped') continue;
        // patients (seated, standing or in wheelchairs) are never shoved: everyone else steps around them
        const anchored = !!(n.seat || n.beh === 'patient' || n.wheelchair || n.state === 'seated');
        const d = U.dist(g.x, g.y, n.x, n.y), m = g.r + n.r;
        if (d < m && d > 0.01) {
          const ux = (g.x - n.x) / d, uy = (g.y - n.y) / d;
          if (anchored) { g.x += ux * (m - d); g.y += uy * (m - d); this.resolve(g, g.r, 'goose'); }
          else { const push = (m - d) / 2; g.x += ux * push; g.y += uy * push; n.x -= ux * push; n.y -= uy * push; this.resolve(g, g.r, 'goose'); this.resolve(n, n.r, 'npc'); }
        }
        for (const o of this.npcs) {
          if (o === n || o.state === 'slipped') continue;
          const oAnch = !!(o.seat || o.beh === 'patient' || o.wheelchair || o.state === 'seated');
          if (oAnch && anchored) continue;
          const dd = U.dist(o.x, o.y, n.x, n.y), mm = o.r + n.r - 2;
          if (dd < mm && dd > 0.01) {
            const ux = (o.x - n.x) / dd, uy = (o.y - n.y) / dd, p = mm - dd;
            if (anchored) { o.x += ux * p; o.y += uy * p; }
            else if (oAnch) { n.x -= ux * p; n.y -= uy * p; }
            else { o.x += ux * p / 2; o.y += uy * p / 2; n.x -= ux * p / 2; n.y -= uy * p / 2; }
          }
        }
      }
    }
  }
  CG.World = World;
})();
