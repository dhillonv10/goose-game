/* CODE GOOSE — NPCs: perception, state machine, reactions and drawing.
 * Tone rules: patients never chase, slip or get startled. They laugh, and they light up when the goose grants a wish.
 */
(function () {
  'use strict';
  const CG = window.CG;
  const U = CG.U, T = U.T;
  const pick = (a) => (a && a.length ? a[(Math.random() * a.length) | 0] : '');

  class NPC {
    constructor(w, n) {
      this.w = w; this.role = n.role; this.spec = n.spec;
      this.x = n.x; this.y = n.y; this.home = { x: n.x, y: n.y };
      this.homeRoom = n.room;
      this.zones = new Set([n.room]);
      for (const z of n.spec.patrol || []) { const r = w.map.byId[z]; if (r) this.zones.add(r.idx); }
      this.patrol = [...this.zones];
      const beh = this.role.behavior;
      this.beh = beh;
      this.r = beh === 'dog' ? 8 : this.role.scale ? 7 : 9;
      this.a = Math.PI / 2; this.vx = 0; this.vy = 0; this.walk = Math.random() * 10; this.moving = 0;
      this.state = 'idle'; this.stateT = 1 + Math.random() * 3; this.path = null; this.pi = 0; this.goal = null;
      this.target = null; this.reason = null; this.lostT = 0; this.calm = 0; this.startleCool = 0; this.slipCool = 0; this.laughCool = 0;
      this.annoy = 0; this.spotCool = 0; this.perceiveT = Math.random() * 0.25; this.sees = false; this.say = ''; this.sayT = 0; this.emote = null; this.emoteT = 0;
      this.stuckT = 0; this.lastX = this.x; this.lastY = this.y; this.idleLineT = 8 + Math.random() * 20; this.jump = 0; this.kick = 0;
      this.room = w.map.rooms[n.room]; this.seed = (U.hash(this.role.id + n.x + ',' + n.y) >>> 0);
      const rr = U.rng(this.seed);
      this.skin = rr.pick(CG.SKINS); this.hair = rr.pick(CG.HAIRS); this.hairStyle = rr.int(0, 3);
      this.look = Object.assign({}, this.role.look);
      if (beh === 'patient') this.look = Object.assign({}, this.look, rr.pick(CG.PATIENT_LOOKS));
      if (beh === 'patient' && this.role.id === 'patient_child') this.look.top = rr.pick(['#f6d55c', '#93c47d', '#f4a6c0', '#6fa8dc']);
      if (beh === 'visitor') this.look.top = rr.pick(['#76a5af', '#e69138', '#8e7cc3', '#c27ba0', '#6aa84f', '#3d85c6']);
      // seat / station / wheelchair
      this.seat = null; this.pose = 'stand';
      if (n.seat) { const k = w.pop.props.indexOf(n.seat.prop); this.seat = w.props[k] || null; this.pose = n.seat.pose; }
      this.station = n.station ? w.props[w.pop.props.indexOf(n.station)] : null;
      if (this.station) this.a = Math.atan2(this.station.cy - this.y, this.station.cx - this.x);
      const seatMode = n.spec.seat || (n.spec.opts && n.spec.opts.seat);
      this.wheelchair = seatMode === 'wheelchair';
      this.walker = beh === 'patient' ? seatMode === 'walk' : true;
      if (beh === 'patient' && (this.seat || this.wheelchair || seatMode === 'stand')) this.walker = false;
      if (this.seat) this.state = 'seated';
      if (this.wheelchair || seatMode === 'stand') this.state = 'seated';
      // wishes
      this.wishes = (n.spec.wish || (n.spec.opts && n.spec.opts.wish) || []).slice();
      this.wishShow = 0; this.joyT = 0; this.happy = 0;
      // held item
      this.held = null;
      if (n.spec.holds) {
        const it = w.spawnItem(n.spec.holds, this.x, this.y, { holder: this, state: 'held' });
        if (it) { it.homeNpc = this; it.home = { x: this.x, y: this.y, room: n.room }; this.held = it; this.ownItem = it; }
      }
      this.carryBack = null; // item being returned to its home
      this.fixProp = null; this.fixDyn = null;
    }
    isStaff() { return this.beh === 'staff' || this.beh === 'guard'; }
    get speed() { return this.role.speed; }
    // gait: `walk` is the stride phase in cycles (one cycle = two steps). It advances by distance moved over
    // the cycle length, so feet keep pace with the ground instead of skating.
    gaitRun() { return this.state === 'chase' || this.moving > 90; }
    strideD() { const s = this.role.scale || 1; return this.beh === 'dog' ? 22 : (this.gaitRun() ? 44 : 32) * s; }

    sayLine(kind, dur, chance) {
      if (chance !== undefined && Math.random() > chance) return;
      const l = this.role.lines[kind]; if (!l || !l.length) return;
      this.w.say(this, pick(l), dur || 2.2);
    }
    setEmote(e, t) { this.emote = e; this.emoteT = t || 1.2; }
    setState(s, t, keepPath) {
      // leaving a repair job any way at all (honked at, slipped, called away) frees the prop for the next fixer
      if ((this.state === 'fix' || this.state === 'fixing') && s !== 'fixing' && s !== 'fix') this.endFix();
      if (this.state === 'retrieve' && s !== 'retrieve') this.retrieveItem = null;
      if (s !== 'walk') this.mopAfter = false;
      this.state = s; this.stateT = t || 0; if (!keepPath) this.path = null;
    }

    // ---------------- perception ----------------
    canSee(g) {
      if (this.state === 'slipped' || this.state === 'startled') return false;
      const room = this.w.roomOf(this.x, this.y);
      let range = this.role.sight * T;
      if (g.crouch) range *= 0.55;
      if (this.w.roomDark(room) && !g.lightOn) range *= 0.5;
      if (this.w.roomDark(this.w.roomOf(g.x, g.y)) && !g.lightOn) range *= 0.7;
      const d = U.dist(this.x, this.y, g.x, g.y);
      if (d > range) return false;
      if (d > 44) {
        const ang = Math.atan2(g.y - this.y, g.x - this.x);
        if (Math.abs(U.angDiff(this.a, ang)) > (this.state === 'chase' ? 2.6 : 1.3)) return false;
      }
      return CG.Path.los(this.w.map, this.x, this.y - 4, g.x, g.y - 4);
    }
    // does the goose hold something this NPC cares about?
    caresAbout(it) {
      if (!it) return null;
      if (it.def.tags.includes('sharp')) return 'sharp';
      if (it.homeNpc === this) return 'item';
      if (it.home && it.home.room >= 0 && this.zones.has(it.home.room)) return 'item';
      return null;
    }

    // ---------------- movement ----------------
    goTo(x, y) {
      const p = CG.Path.find(this.w.map, this.x, this.y, x, y, 6000);
      this.path = p; this.pi = 0; this.goal = [x, y]; this.stuckT = 0;
      return !!p;
    }
    follow(dt, speed) {
      if (!this.path || this.pi >= this.path.length) { this.moving = 0; return true; }
      const [tx, ty] = this.path[this.pi];
      const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
      if (d < 5) { this.pi++; if (this.pi >= this.path.length) { this.moving = 0; return true; } return false; }
      const wet = this.w.wetAtPx(this.x, this.y);
      const sp = speed * (this.role.mops ? 1 : 1);
      const ux = dx / d, uy = dy / d;
      this.vx = ux * sp; this.vy = uy * sp;
      this.a += U.angDiff(this.a, Math.atan2(uy, ux)) * Math.min(1, dt * 10);
      const ox = this.x, oy = this.y;
      this.w.moveCircle(this, ux * sp * dt, uy * sp * dt, this.r, 'npc');
      const moved = Math.hypot(this.x - ox, this.y - oy);
      this.moving = moved / Math.max(dt, 1e-4);
      this.walk += moved / this.strideD();
      if (moved < sp * dt * 0.25) { this.stuckT += dt; if (this.stuckT > 1.2) { this.stuckT = 0; if (this.goal) this.goTo(this.goal[0], this.goal[1]); if (!this.path) return true; } }
      else this.stuckT = 0;
      // slipping
      if (this.beh !== 'patient' && this.beh !== 'dog' && this.slipCool <= 0 && this.moving > 25) {
        if (wet > 0.3 && !(this.role.mops && this.state === 'mopping')) this.slip(this.w.wetKind[Math.floor(this.y / T) * this.w.map.W + Math.floor(this.x / T)] === 1 ? 'gel' : 'wet');
        else {
          for (const it of this.w.items) {
            if (it.state !== 'floor' || it.def.id !== 'banana_peel') continue;
            if (U.dist2(it.x, it.y, this.x, this.y) < 12 * 12) { this.slip('banana'); it.vx = ux * 120; it.vy = uy * 120; break; }
          }
        }
      }
      return false;
    }
    randomSpotIn(roomIdx) {
      const r = this.w.map.rooms[roomIdx];
      const map = this.w.map;
      for (let k = 0; k < 20; k++) {
        const i = r.cells[(Math.random() * r.cells.length) | 0];
        if (map.walkTile(i) && this.w.doorGrid[i] < 0) return [(i % map.W) * T + T / 2, ((i / map.W) | 0) * T + T / 2];
      }
      return [this.home.x, this.home.y];
    }

    // ---------------- reactions (called by world/objects) ----------------
    startle(src, big) {
      const w = this.w;
      if (this.beh === 'patient') { this.laugh(); return false; }
      if (this.startleCool > 0 || this.state === 'slipped') return false;
      let p = this.role.startle; if (big) p = Math.min(1, p + 0.35);
      if (this.state === 'chase') p *= 0.35;
      if (Math.random() > p) { this.annoy += 1; this.setEmote('💢', 1); return false; }
      this.startleCool = 2.6;
      this.prevState = this.state === 'startled' ? this.prevState : this.state;
      const wasSeated = this.state === 'seated';
      this.setState('startled', 0.95); this.jump = 1; this.setEmote('!', 1);
      this.sayLine('startle', 1.6);
      CG.Audio.play('squeak', { pitch: 0.8 + Math.random() * 0.5 });
      if (this.held && !this.role.firm && !wasSeated) this.dropHeld(src ? Math.atan2(this.y - src[1], this.x - src[0]) : this.a + Math.PI);
      w.emit('startle', { role: this.role.id, x: this.x, y: this.y, key: 'startle:' + this.role.id });
      this.annoy += 1;
      if (this.beh === 'dog') { this.annoy = 0; this.afterStartle = 'play'; }
      return true;
    }
    laugh() {
      if (this.laughCool > 0) return;
      this.laughCool = 5; this.happy = 1.5; this.jump = 0.6;
      this.sayLine('laugh', 2);
      CG.Audio.play('laugh', { pitch: this.role.scale ? 1.4 : 1 });
      this.w.emit('laugh', { role: this.role.id, x: this.x, y: this.y, key: 'laugh:' + this.seed });
      this.w.particles.push({ kind: 'heart', x: this.x, y: this.y - 40, z: 0, vx: 0, vy: -20, life: 1.2, t: 0 });
    }
    cheer() {
      if (this.beh !== 'patient' && this.beh !== 'visitor') return;
      if (this.laughCool > 0) return;
      this.laughCool = 6; this.happy = 2; this.jump = 0.8;
      this.sayLine('cheer', 2);
      this.w.emit('cheer', { role: this.role.id, x: this.x, y: this.y, key: 'cheer:' + this.seed });
    }
    slip(cause) {
      if (this.beh === 'patient' || this.slipCool > 0 || this.state === 'slipped') return;
      const w = this.w;
      this.slipCool = 5; this.slipA = this.a;
      this.setState('slipped', 2.4); this.setEmote('✶', 2.2);
      this.sayLine('slip', 2);
      CG.Audio.play('slip');
      w.shake = Math.max(w.shake, 0.5);
      if (this.held) this.dropHeld(this.a);
      w.emit('slip', { role: this.role.id, cause, x: this.x, y: this.y, key: 'slip:' + this.seed });
    }
    bonk() {
      this.kick = 0.6;
      if (this.beh === 'patient') { this.laugh(); return; }
      CG.Audio.play('boing');
      this.setEmote('‼', 1);
      if (this.state !== 'chase') this.startle(null, false);
      this.annoy += 1;
    }
    dropHeld(ang) {
      const it = this.held; if (!it) return;
      this.held = null; it.holder = null; it.state = 'floor';
      it.x = this.x + Math.cos(ang) * 10; it.y = this.y + Math.sin(ang) * 10; it.z = 18;
      it.vx = Math.cos(ang) * 70; it.vy = Math.sin(ang) * 70; it.vz = 120;
      if (this.carryBack === it) this.carryBack = null;
    }
    take(it) { // pick up an item
      if (this.held && this.held !== it) {
        // a patient keeps earlier gifts (tucked away safely) rather than dropping them where nobody can pick them up
        if (this.held.wished) { const old = this.held; old.state = 'gone'; old.holder = null; this.held = null; this.keptGifts = (this.keptGifts || 0) + 1; }
        else this.dropHeld(this.a + Math.PI);
      }
      if (it.nested) { it.nested = false; this.w.nestCount = Math.max(0, this.w.nestCount - 1); }
      it.state = 'held'; it.holder = this; it.vx = it.vy = it.vz = 0; this.held = it;
    }
    investigate(x, y, kind) {
      if (!this.isStaff() || this.state === 'seated' || this.state === 'fixing' || this.state === 'chase') return;
      if (this.role.stationary && Math.random() < 0.5) { this.a = Math.atan2(y - this.y, x - this.x); this.setEmote('?', 1.2); return; }
      this.setEmote('?', 1.5);
      const path = CG.Path.find(this.w.map, this.x, this.y, x, y, 6000);
      if (path) { this.setState('investigate', 9); this.path = path; this.pi = 0; this.goal = [x, y]; this.lookT = 0; }
    }
    fix(prop) {
      if (this.state === 'chase' || this.state === 'slipped') return false;
      const tx = prop.cx, ty = prop.def.kind === 'wall' ? prop.y + T * 0.7 : prop.y + prop.h + 10;
      const path = CG.Path.find(this.w.map, this.x, this.y, tx, ty, 6000) || CG.Path.find(this.w.map, this.x, this.y, prop.cx, prop.cy, 6000);
      if (!path) return false;
      this.endFix(); this.setState('fix', 14);
      this.fixProp = prop; this.path = path; this.pi = 0; this.goal = path[path.length - 1].slice(); prop.state.fixer = this;
      this.sayLine('fix', 2, 0.5);
      return true;
    }
    fixDynamic(d) {
      if (this.state === 'chase' || this.state === 'slipped') return false;
      const path = CG.Path.find(this.w.map, this.x, this.y, d.x, d.y, 6000);
      if (!path) return false;
      this.endFix(); this.setState('fix', 14);
      this.fixDyn = d; d.fixer = this; this.path = path; this.pi = 0; this.goal = [d.x, d.y];
      return true;
    }
    giveWish(it) { // goose drops an item next to a patient
      const w = this.w;
      if (this.beh !== 'patient' || !this.wishes.length) return false;
      const k = this.wishes.findIndex((wi) => (wi[0] === '#' ? it.def.tags.includes(wi.slice(1)) : wi === it.def.id));
      if (k < 0) return false;
      this.wishes.splice(k, 1);
      this.take(it); it.claimed = this; it.wished = true;
      this.joyT = 3; this.happy = 3; this.jump = 1;
      this.sayLine('thanks', 2.6);
      CG.Audio.play('joy');
      for (let i = 0; i < 6; i++) w.particles.push({ kind: 'heart', x: this.x + (Math.random() - 0.5) * 20, y: this.y - 36, z: 0, vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 30, life: 1.4, t: 0 });
      w.emit('joy', { role: this.role.id, item: it.def.id, x: this.x, y: this.y, src: 'npc' + this.seed, key: 'joy:' + this.seed + ':' + it.uid });
      return true;
    }
    currentWish() { return this.wishes.length ? this.wishes[0] : null; }

    // ---------------- main update ----------------
    update(dt) {
      const w = this.w, g = w.goose;
      this.sayT = Math.max(0, this.sayT - dt); if (this.sayT <= 0) this.say = '';
      this.emoteT = Math.max(0, this.emoteT - dt); if (this.emoteT <= 0) this.emote = null;
      this.startleCool = Math.max(0, this.startleCool - dt); this.slipCool = Math.max(0, this.slipCool - dt);
      this.laughCool = Math.max(0, this.laughCool - dt); this.calm = Math.max(0, this.calm - dt); this.spotCool = Math.max(0, this.spotCool - dt);
      this.jump = Math.max(0, this.jump - dt * 3); this.kick = Math.max(0, this.kick - dt * 3); this.happy = Math.max(0, this.happy - dt);
      this.annoy = Math.max(0, this.annoy - dt * 0.15);
      // ease the stride in and out so legs settle to standing instead of freezing mid-step
      this.gaitK = (this.gaitK || 0) + (Math.min(1, this.moving / 35) - (this.gaitK || 0)) * Math.min(1, dt * 9);
      this.stateT -= dt;
      // npcZone events
      const room = w.roomOf(this.x, this.y);
      if (room && room !== this.room) { this.room = room; w.emit('npcZone', { role: this.role.id, zone: room.id, state: this.state, x: this.x, y: this.y }); }
      // patients
      if (this.beh === 'patient') { this.updatePatient(dt); return; }
      // perception
      this.perceiveT -= dt;
      if (this.perceiveT <= 0) { this.perceiveT = 0.25; this.perceive(); }
      const S = this.state;
      if (S === 'startled') {
        this.moving = 0;
        if (this.stateT <= 0) {
          if (this.beh === 'dog' && this.afterStartle === 'play') { this.afterStartle = null; this.beginChase('play'); }
          else if (this.annoy >= 3 && this.isStaff() && this.canSee(g) && this.calm <= 0) this.beginChase('annoyed');
          else if (this.prevState === 'seated') this.setState('seated');
          else this.setState('return');
        }
      } else if (S === 'slipped') {
        this.moving = 0;
        if (this.stateT <= 0) { this.sayLine('giveup', 1.5, 0.4); this.setState('return'); }
      } else if (S === 'seated') {
        this.moving = 0;
      } else if (S === 'idle') {
        this.moving = 0;
        if (this.station) this.a += U.angDiff(this.a, Math.atan2(this.station.cy - this.y, this.station.cx - this.x)) * Math.min(1, dt * 4);
        this.idleLineT -= dt;
        if (this.idleLineT <= 0) { this.idleLineT = 15 + Math.random() * 25; if (U.dist(g.x, g.y, this.x, this.y) < 300) this.sayLine('idle', 2.5, 0.5); }
        if (this.stateT <= 0) this.chooseActivity();
      } else if (S === 'walk' || S === 'return') {
        if (!this.path) {
          if (S === 'return') { if (!this.goTo(this.home.x, this.home.y)) { this.setState('idle', 2); return; } }
          else { this.setState('idle', 1); return; }
        }
        const done = this.follow(dt, this.speed);
        if (done) {
          if (S === 'return' && this.carryBack) this.putBack();
          if (S === 'walk' && this.mopAfter) { this.mopAfter = false; this.setState('mopping', 4 + Math.random() * 3); CG.Audio.play('water', { v: 0.5 }); return; }
          this.setState('idle', this.role.stationary ? 6 + Math.random() * 8 : 1.5 + Math.random() * 4);
          if (S === 'return' && this.station) this.a = Math.atan2(this.station.cy - this.y, this.station.cx - this.x);
        }
        if (this.state === 'walk' && this.stateT < -25) this.setState('return');
      } else if (S === 'mopping') {
        this.moving = 0; this.walk += dt * 2;
        this.mopT = (this.mopT || 0) + dt;
        if (this.mopT > 0.35) { this.mopT = 0; const ax = this.x + Math.cos(this.a) * 14, ay = this.y + Math.sin(this.a) * 14; w.wetArea(ax, ay, 0.22, 0, 0, null); this.a += 0.9; }
        if (this.stateT <= 0) this.setState('idle', 1);
      } else if (S === 'investigate') {
        const done = this.follow(dt, this.speed * 1.15);
        if (done || !this.path) {
          this.moving = 0; this.lookT = (this.lookT || 0) + dt; this.a += Math.sin(this.lookT * 3) * dt * 2;
          if (this.lookT > 1.8) { this.lookT = 0; this.sayLine('giveup', 1.6, 0.4); this.setState('return'); }
        }
        if (this.stateT <= 0) this.setState('return');
      } else if (S === 'fix') {
        const p = this.fixProp, d = this.fixDyn;
        if ((!p || !p.state.on) && (!d || !d.toppled)) { this.endFix(); this.setState('return'); }
        else {
          const done = this.follow(dt, this.speed * 1.2);
          const tx = p ? p.cx : d.x, ty = p ? p.cy : d.y;
          const near = p ? w.distToProp(p, this.x, this.y) < 30 : U.dist(this.x, this.y, d.x, d.y) < 26;
          if (near || done) {
            if (!near && done) { this.endFix(); this.setState('return'); }
            else { this.a = Math.atan2(ty - this.y, tx - this.x); this.setState('fixing', 2.2); }
          }
          if (this.stateT <= 0) { this.endFix(); this.setState('return'); }
        }
      } else if (S === 'fixing') {
        this.moving = 0; this.walk += dt * 1.5;
        if (this.stateT <= 0) {
          const p = this.fixProp, d = this.fixDyn;
          if (p) { p.state.on = false; p.state.t = 0; if (p.def.interact === 'light' || p.def.interact === 'light_box') w.setLights(p, false); w.onPropFixed(p); }
          if (d && d.toppled) { d.toppled = false; d.angle = 0; d.restoredT = w.time; }
          this.endFix(); this.setState('return');
        }
      } else if (S === 'retrieve') {
        const it = this.retrieveItem;
        if (!it || it.state !== 'floor' || it.holder || it.nested || it.claimed) { this.setState('return'); }
        else {
          if (this.pathT === undefined || (this.pathT -= dt) <= 0) { this.pathT = 0.8; this.goTo(it.x, it.y); }
          const done = this.follow(dt, this.speed * 1.2);
          const dd = U.dist(this.x, this.y, it.x, it.y);
          if (dd < this.r + 10 || (done && dd < this.r + 26)) {
            this.take(it); this.carryBack = it; this.retrieveItem = null;
            this.sayLine('found', 1.8, 0.6);
            this.setState('return'); this.goTo(it.home.x, it.home.y);
          }
          else if (this.stateT <= 0) { it.noRetrieveUntil = w.time + 40; this.setState('return'); }
        }
      } else if (S === 'chase') {
        this.updateChase(dt);
      } else if (S === 'shoo') {
        this.moving = 0;
        if (this.stateT <= 0) this.setState('return');
      }
      if (S === 'return' && this.carryBack && this.path && this.goal && (Math.abs(this.goal[0] - this.carryBack.home.x) > 1 || Math.abs(this.goal[1] - this.carryBack.home.y) > 1)) this.goTo(this.carryBack.home.x, this.carryBack.home.y);
      if (this.held) this.syncHeld();
    }
    endFix() { if (this.fixProp) this.fixProp.state.fixer = null; if (this.fixDyn) this.fixDyn.fixer = null; this.fixProp = null; this.fixDyn = null; }
    putBack() {
      const it = this.carryBack; this.carryBack = null;
      if (!it || this.held !== it) return;
      if (it.homeNpc === this) return; // keep holding own item
      this.held = null; it.holder = null; it.state = 'floor';
      it.x = it.home.x; it.y = it.home.y; it.z = 10; it.vz = 0; it.vx = it.vy = 0;
    }
    syncHeld() {
      const it = this.held; const s = this.role.scale || 1;
      const side = this.a + Math.PI / 2;
      it.x = this.x + Math.cos(side) * 8 * s + Math.cos(this.a) * 4; it.y = this.y + Math.sin(side) * 3 * s + 2; it.z = 18 * s;
    }
    chooseActivity() {
      const w = this.w;
      const own = this.ownItem;
      if (own && own.state === 'floor' && !own.holder && !own.nested && !own.claimed && this.beh !== 'dog' && !(own.noRetrieveUntil > w.time) && U.dist(own.x, own.y, this.x, this.y) < this.role.sight * T * 1.5) {
        this.setState('retrieve', 15); this.retrieveItem = own; this.pathT = 0; this.setEmote('?', 1); return;
      }
      // janitors mop
      if (this.role.mops && Math.random() < 0.55) {
        const [x, y] = this.randomSpotIn(this.patrol[(Math.random() * this.patrol.length) | 0]);
        if (this.goTo(x, y)) { this.setState('walk', 20, true); this.mopAfter = true; return; }
      }
      // tidy misplaced items within zones (visible ones)
      if (this.isStaff() && this.role.fixer) {
        for (const it of w.items) {
          if (it.state !== 'floor' || it.holder || it.home.room < 0 || it.wished || it.nested || it.claimed || it.noRetrieveUntil > w.time) continue;
          if (!this.zones.has(it.home.room)) continue;
          if (U.dist2(it.x, it.y, it.home.x, it.home.y) < 48 * 48) continue;
          if (U.dist2(it.x, it.y, this.x, this.y) > (this.role.sight * T) ** 2) continue;
          if (w.npcs.some((n) => n !== this && n.retrieveItem === it)) continue;
          if (!CG.Path.los(w.map, this.x, this.y, it.x, it.y)) continue;
          this.setState('retrieve', 15); this.retrieveItem = it; this.pathT = 0; this.setEmote('?', 1);
          return;
        }
      }
      if (this.role.stationary || this.beh === 'visitor' && Math.random() < 0.3) {
        if (U.dist(this.x, this.y, this.home.x, this.home.y) > 6) { this.setState('return'); return; }
        this.setState('idle', 4 + Math.random() * 6);
        if (this.role.stationary && Math.random() < 0.8) return;
      }
      const z = this.patrol[(Math.random() * this.patrol.length) | 0];
      const [x, y] = this.randomSpotIn(z);
      if (this.goTo(x, y)) this.setState('walk', 0, true); else this.setState('idle', 2);
    }

    perceive() {
      const w = this.w, g = w.goose;
      const S = this.state;
      if (S === 'startled' || S === 'slipped' || S === 'seated' || S === 'chase' || S === 'fixing' && Math.random() < 0.5) {
        if (S === 'seated' && this.beh === 'visitor') {/* seated visitors just watch */ }
        return;
      }
      const sees = this.canSee(g);
      this.sees = sees;
      if (!sees) return;
      if (this.beh === 'visitor') { if (this.spotCool <= 0 && U.dist(g.x, g.y, this.x, this.y) < 90) { this.spotCool = 12; this.a = Math.atan2(g.y - this.y, g.x - this.x); this.sayLine('laugh', 2, 0.5); } return; }
      if (this.calm > 0) return;
      const care = this.caresAbout(g.held);
      if (this.beh === 'dog') {
        if (g.held && U.dist(g.x, g.y, this.x, this.y) < 200) this.beginChase('play');
        return;
      }
      if (care && !(g.disguised && care !== 'sharp' && Math.random() < 0.5)) { this.beginChase(care); return; }
      const groom = w.roomOf(g.x, g.y);
      if (groom && groom.restricted && !g.disguised && this.zones.has(groom.idx) && U.dist(g.x, g.y, this.x, this.y) < this.role.sight * T * 0.8) { this.beginChase('shoo'); return; }
      if (this.annoy >= 3) { this.beginChase('annoyed'); return; }
      if (this.spotCool <= 0 && !g.disguised) { this.spotCool = 10 + Math.random() * 8; this.sayLine('spot', 2); this.setEmote('!', 0.8); this.a = Math.atan2(g.y - this.y, g.x - this.x); }
    }
    beginChase(reason) {
      const w = this.w;
      if (this.carryBack && this.held === this.carryBack) { /* keep carrying */ }
      this.endFix();
      this.setState('chase', 0); this.reason = reason; this.target = 'goose'; this.lostT = 0; this.chaseT = 0; this.repathT = 0;
      this.setEmote(reason === 'play' ? '♪' : '!', 1.2);
      if (reason === 'play') CG.Audio.play('bark');
      else if (reason === 'shoo') this.sayLine('shoo', 2);
      else this.sayLine('chase', 2);
      if (this.role.behavior === 'guard') CG.Audio.play('whistle');
    }
    updateChase(dt) {
      const w = this.w, g = w.goose;
      this.chaseT += dt;
      const sees = this.canSee(g);
      if (sees) { this.lostT = 0; this.lastSeen = [g.x, g.y]; } else this.lostT += dt;
      const d = U.dist(this.x, this.y, g.x, g.y);
      // still worth chasing?
      let still = true;
      if (this.reason === 'item' || this.reason === 'sharp') still = !!this.caresAbout(g.held);
      if (this.reason === 'play') still = !!g.held;
      if (this.reason === 'shoo') { const gr = w.roomOf(g.x, g.y); still = gr && gr.restricted && this.zones.has(gr.idx) && !g.disguised; }
      if (this.reason === 'annoyed') still = this.chaseT < 7;
      if (!still) { this.endChase(false); return; }
      if (this.lostT > 3.5 || d > this.role.sight * T * 2.2 || this.chaseT > 30) { this.sayLine('giveup', 2); this.endChase(true); return; }
      const sp = this.role.chase * (this.reason === 'annoyed' ? 0.9 : 1);
      this.repathT -= dt;
      const tx = sees ? g.x : (this.lastSeen ? this.lastSeen[0] : g.x), ty = sees ? g.y : (this.lastSeen ? this.lastSeen[1] : g.y);
      if (sees && CG.Path.clear(w.map, this.x, this.y, tx, ty, this.r - 1)) { this.path = [[tx, ty]]; this.pi = 0; }
      else if (this.repathT <= 0) { this.repathT = 0.45; this.path = CG.Path.find(w.map, this.x, this.y, tx, ty, 4000); this.pi = 0; }
      this.goal = [tx, ty];
      this.follow(dt, sp);
      if (this.state !== 'chase') return; // slipped mid-chase
      if (d < this.r + g.r + 5 && g.stun <= 0) this.catchGoose();
    }
    catchGoose() {
      const w = this.w, g = w.goose;
      const ang = Math.atan2(g.y - this.y, g.x - this.x);
      if (this.reason === 'play') { // dog makes the goose drop its item
        if (g.held) w.gooseDrop(g, true);
        CG.Audio.play('bark'); this.setEmote('♥', 1.5);
        this.calm = 4; this.setState('idle', 1.5);
        g.knock(ang, 140, 0.25);
        return;
      }
      let item = null;
      if ((this.reason === 'item' || this.reason === 'sharp') && g.held) {
        item = g.held; g.held = null; item.holder = null;
        this.take(item); this.carryBack = item;
      }
      g.knock(ang, item ? 200 : 300, item ? 0.35 : 0.6);
      CG.Audio.play('thud');
      this.sayLine(this.reason === 'shoo' ? 'shoo' : 'caught', 2);
      w.emit('caught', { role: this.role.id, item: item ? item.def.id : null, x: g.x, y: g.y });
      w.shake = Math.max(w.shake, 0.4);
      this.annoy = 0; this.calm = 3.5;
      this.setState('return');
      if (item) this.goTo(item.home.x, item.home.y);
    }
    endChase(gaveUp) {
      this.target = null; this.reason = null; this.calm = gaveUp ? 4 : 1.5; this.annoy = 0;
      this.setState('return');
    }

    updatePatient(dt) {
      const w = this.w, g = w.goose;
      const d = U.dist(g.x, g.y, this.x, this.y);
      this.wishShow = U.approach(this.wishShow, this.wishes.length && d < 5 * T ? 1 : 0, dt * 4);
      if (this.joyT > 0) this.joyT -= dt;
      if (d < 120 && this.state !== 'walk') this.a += U.angDiff(this.a, Math.atan2(g.y - this.y, g.x - this.x)) * Math.min(1, dt * 3);
      if (this.held) this.syncHeld();
      if (!this.walker) { this.moving = 0; return; }
      if (this.state === 'idle') { if (this.stateT <= 0) { const z = this.patrol[(Math.random() * this.patrol.length) | 0]; const [x, y] = this.randomSpotIn(z); if (this.goTo(x, y)) this.setState('walk', 0, true); else this.setState('idle', 3); } }
      else if (this.state === 'walk' || this.state === 'return') {
        if (!this.path) { this.setState('idle', 4); return; }
        const done = this.follow(dt, this.speed);
        if (done) this.setState('idle', 5 + Math.random() * 8);
      } else this.setState('idle', 2);
    }

    // ---------------- drawing ----------------
    draw(ctx, t) {
      if (this.beh === 'dog') return this.drawDog(ctx, t);
      const s = this.role.scale || 1;
      const L = this.look;
      let x = this.x, y = this.y;
      const st = this.state;
      const facing = Math.sin(this.a), faceX = Math.cos(this.a);
      const back = facing < -0.35;
      const jumpY = Math.sin(this.jump * Math.PI) * 8 + (this.happy > 0 ? Math.abs(Math.sin(t * 9)) * 3 : 0);
      ctx.save();
      // slipped: lying on the floor
      if (st === 'slipped') {
        const k = U.clamp((2.4 - this.stateT) * 5, 0, 1);
        U.ellipse(ctx, x, y + 2, 20 * s, 7, 'rgba(20,15,10,0.22)');
        ctx.translate(x, y); ctx.rotate((Math.cos(this.slipA || 0) >= 0 ? -1 : 1) * Math.PI / 2 * k); ctx.translate(-x, -y + 6 * k);
        this.drawBody(ctx, x, y, s, L, null, false, t, 'stand', 0);
        ctx.restore();
        for (let i = 0; i < 3; i++) { const an = t * 5 + i * 2.1; U.shape(ctx, [['t', '✶', x + Math.cos(an) * 14, y - 24 + Math.sin(an) * 4, '#ffd34d', 10]]); }
        return;
      }
      const pose = this.seat ? this.pose : this.wheelchair ? 'sit' : st === 'seated' ? 'stand' : 'stand';
      if (this.wheelchair) this.drawWheelchair(ctx, x, y, false);
      if (pose === 'lie') {
        // lying in a bed / on a table: draw head on pillow and blanket bump
        const px = this.seat.x + 16, py = this.seat.y + 8;
        U.ellipse(ctx, px, py - 6, 7, 7, this.skin, 1, 1.2);
        this.drawHat(ctx, px, py - 6, 7, L, false);
        ctx.fillStyle = '#1d1d1d'; ctx.fillRect(px - 3, py - 6, 1.6, 1.6); ctx.fillRect(px + 1.5, py - 6, 1.6, 1.6);
        if (this.happy > 0 || this.joyT > 0) { ctx.strokeStyle = '#1d1d1d'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px, py - 3, 2.5, 0.2, Math.PI - 0.2); ctx.stroke(); }
        U.rr(ctx, this.seat.x + 4, this.seat.y + 14 - this.seat.def.z, 24, 30, 6, L.top, 1, 1.2);
        if (this.held) this.drawHeldIcon(ctx, px + 12, py + 6);
        ctx.restore();
        return;
      }
      U.ellipse(ctx, x, y + 1, 10 * s, 4.5 * s, 'rgba(20,15,10,0.22)');
      ctx.translate(0, -jumpY);
      this.drawBody(ctx, x, y, s, L, this.gait(s), back, t, pose, faceX);
      ctx.restore();
      if (this.held && !(pose === 'lie')) {
        // held item drawn near hand
        const hx = this.held.x, hy = this.held.y - this.held.z - jumpY;
        if (!back) this.drawHeldIcon(ctx, hx, hy);
      }
      if (this.wheelchair) this.drawWheelchair(ctx, x, y, true);
    }
    drawHeldIcon(ctx, x, y) {
      ctx.save(); ctx.translate(x, y); ctx.scale(0.75, 0.75); U.shape(ctx, this.held.def.icon, 1.4); ctx.restore();
    }
    drawWheelchair(ctx, x, y, front) {
      if (!front) {
        U.ellipse(ctx, x, y + 2, 14, 6, 'rgba(20,15,10,0.22)');
        U.rr(ctx, x - 11, y - 30, 22, 16, 3, '#3d85c6', 1, 1.2);
      } else {
        ctx.strokeStyle = '#555'; ctx.lineWidth = 2.5;
        U.ellipse(ctx, x - 12, y - 6, 3, 9, null, '#333', 2.2); U.ellipse(ctx, x + 12, y - 6, 3, 9, null, '#333', 2.2);
        ctx.strokeStyle = '#888'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 9, y - 12); ctx.lineTo(x + 9, y - 12); ctx.stroke();
      }
    }
    // Stride state for this frame. Each foot is planted for part of the cycle (sliding back under the body at
    // ground speed) and swings forward with a lift for the rest; the two feet are half a cycle apart.
    gait(s) {
      const k = this.gaitK === undefined ? Math.min(1, (this.moving || 0) / 35) : this.gaitK;
      const run = this.gaitRun(), D = this.strideD();
      const duty = run ? 0.42 : 0.6; // share of the cycle a foot is on the ground (running has a flight phase)
      const S = (run ? 16 : 15) * s * k; // foot travel relative to the hip
      const ux = Math.cos(this.a), uy = Math.sin(this.a);
      const ph = ((this.walk % 1) + 1) % 1;
      const foot = (p) => {
        p = ((p % 1) + 1) % 1;
        if (p < duty) return { f: S / 2 - S * (p / duty), lift: 0 };
        const u = (p - duty) / (1 - duty), e = u * u * (3 - 2 * u);
        return { f: -S / 2 + S * e, lift: Math.sin(Math.PI * u) * (run ? 5.5 : 3.2) * s * k };
      };
      // body: up and down twice a cycle (high over the planted leg when walking, in the air when running),
      // a little side-to-side weight shift, and a forward lean when running
      const bob = k * (run ? 1.9 : 1.1) * s * (0.5 + 0.5 * Math.cos(4 * Math.PI * (ph - (run ? 0.46 : duty / 2))));
      const sway = k * 0.7 * s * Math.sin(2 * Math.PI * (ph - duty / 2));
      return { k, run, D, ux, uy, ph, feet: [foot(ph), foot(ph + 0.5)], bob, sway, lean: run ? 1.6 * s * k : 0 };
    }
    drawBody(ctx, x, y, s, L, gt, back, t, pose, faceX) {
      const OUT = U.OUT;
      const sit = pose === 'sit';
      const legH = (sit ? 6 : 13) * s, torsoH = 15 * s, torsoW = 15 * s, headR = 7 * s;
      const G = gt || { k: 0, run: false, ux: Math.cos(this.a || 0), uy: Math.sin(this.a || 0), ph: 0, feet: [{ f: 0, lift: 0 }, { f: 0, lift: 0 }], bob: 0, sway: 0, lean: 0 };
      // the upper body rides on the hips; the feet stay on the ground
      const perpX = -G.uy;
      const bx = x + perpX * G.sway + G.ux * G.lean, bob = sit ? 0 : G.bob;
      const hipY = y - legH - bob;
      x = bx;
      // legs
      if (sit) {
        U.rr(ctx, x - 6 * s, hipY - 1, 5 * s, 9 * s, 2, L.pants, OUT, 1);
        U.rr(ctx, x + 1 * s, hipY - 1, 5 * s, 9 * s, 2, L.pants, OUT, 1);
      } else {
        const kick = this.kick > 0 ? Math.sin(this.kick * Math.PI) : 0;
        const spread = 3.4 * s * (0.55 + 0.45 * Math.abs(G.uy)); // legs line up one behind the other when walking sideways
        const legs = [-1, 1].map((side, i) => {
          const ft = G.feet[i];
          let f = ft.f, lift = ft.lift;
          if (side === 1 && kick) { f += kick * 5 * s; lift += kick * 8 * s; }
          const fx = (x - perpX * G.sway - G.ux * G.lean) + side * spread + G.ux * f;
          const fy = y + G.uy * f * 0.8 + side * 1.1 * s * Math.abs(G.ux) - lift;
          return { side, hx: x + side * spread, hy: hipY, fx, fy, lift };
        });
        legs.sort((a, b) => a.fy + a.lift - (b.fy + b.lift)); // far leg first
        const segL = legH * (1 + 0.07 * G.k);
        for (const lg of legs) {
          const dx = lg.fx - lg.hx, dy = lg.fy - lg.hy, d = Math.hypot(dx, dy) || 1;
          const pts = [[lg.hx, lg.hy]];
          if (d < segL) { // bend the knee forward, in the walking direction
            let nx = -dy / d, ny = dx / d; const dot = nx * G.ux + ny * G.uy;
            if (dot < 0) { nx = -nx; ny = -ny; }
            const h = Math.sqrt(Math.max(0, (segL / 2) ** 2 - (d / 2) ** 2)) * Math.min(1, Math.abs(dot) * 1.3);
            pts.push([lg.hx + dx / 2 + nx * h, lg.hy + dy / 2 + ny * h]);
          }
          pts.push([lg.fx, lg.fy - 1.2 * s]);
          limb(ctx, pts, 4.6 * s, L.pants);
          // shoe: toe points where they face; a lifted foot tips its toe down and looks a little shorter
          const toe = faceX * 1.6 * s, sw = 6 * s * (1 - 0.22 * Math.min(1, lg.lift / (3 * s)));
          U.rr(ctx, lg.fx - sw / 2 + toe, lg.fy - 2.6, sw, 3.2, 1.4, '#2b2522', null, 0);
        }
      }
      // torso
      const ty = hipY - torsoH + 2;
      const coat = L.coat;
      U.rr(ctx, x - torsoW / 2, ty, torsoW, torsoH, 4 * s, coat ? '#fbfbfb' : L.top, OUT, 1.2);
      if (coat) { ctx.fillStyle = L.top; ctx.beginPath(); ctx.moveTo(x - 3 * s, ty + 1); ctx.lineTo(x + 3 * s, ty + 1); ctx.lineTo(x, ty + 8 * s); ctx.closePath(); ctx.fill(); if (!back) { ctx.strokeStyle = '#ccc'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, ty + 8 * s); ctx.lineTo(x, ty + torsoH - 1); ctx.stroke(); } }
      const acc = L.acc || [];
      if (!back) {
        if (acc.includes('vest')) { ctx.fillStyle = 'rgba(255,170,30,0.9)'; ctx.fillRect(x - torsoW / 2 + 1, ty + 3, 4 * s, torsoH - 5); ctx.fillRect(x + torsoW / 2 - 5 * s, ty + 3, 4 * s, torsoH - 5); ctx.fillStyle = '#eee'; ctx.fillRect(x - torsoW / 2 + 1, ty + torsoH - 6, torsoW - 2, 1.5); }
        if (acc.includes('apron')) U.rr(ctx, x - 5 * s, ty + 5, 10 * s, torsoH - 4, 2, '#f3efe6', OUT, 0.8);
        if (acc.includes('tie')) { ctx.fillStyle = '#cc0000'; ctx.beginPath(); ctx.moveTo(x - 1.5, ty + 1); ctx.lineTo(x + 1.5, ty + 1); ctx.lineTo(x + 2, ty + 10); ctx.lineTo(x, ty + 12); ctx.lineTo(x - 2, ty + 10); ctx.closePath(); ctx.fill(); }
        if (acc.includes('badge')) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 2 * s, ty + 4 * s, 3.5 * s, 4.5 * s); ctx.fillStyle = '#3d85c6'; ctx.fillRect(x + 2 * s, ty + 4 * s, 3.5 * s, 1.4); }
        if (acc.includes('lanyard')) { ctx.strokeStyle = '#3d85c6'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 3, ty + 1); ctx.lineTo(x, ty + 8); ctx.lineTo(x + 3, ty + 1); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(x - 2, ty + 8, 4, 5); }
        if (acc.includes('steth')) { ctx.strokeStyle = '#333'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 4 * s, ty + 1); ctx.quadraticCurveTo(x - 5 * s, ty + 9 * s, x - 1, ty + 10 * s); ctx.stroke(); U.ellipse(ctx, x - 1, ty + 10 * s, 1.6, 1.6, '#aaa'); }
        if (acc.includes('dosimeter')) { ctx.fillStyle = '#f1c232'; ctx.fillRect(x - 5 * s, ty + 3 * s, 3, 4); }
        if (acc.includes('clipboardAcc') && !this.held) U.rr(ctx, x + torsoW / 2 - 2, ty + 6, 7 * s, 9 * s, 1, '#a0714a', OUT, 0.8);
        if (acc.includes('camera')) U.rr(ctx, x - 4, ty + 5, 8, 6, 1, '#222', OUT, 0.8);
        if (acc.includes('stickers')) { U.ellipse(ctx, x - 3, ty + 6, 1.6, 1.6, '#e06666'); U.ellipse(ctx, x + 3, ty + 9, 1.6, 1.6, '#6fa8dc'); }
        if (acc.includes('radio')) { ctx.fillStyle = '#222'; ctx.fillRect(x - torsoW / 2 + 1, ty + 3, 3, 5); }
      }
      // arms: swing opposite to the leg on the same side, bend when running, fly up when startled
      const armC = coat ? '#fbfbfb' : L.top;
      const startled = this.state === 'startled';
      for (const side of [-1, 1]) {
        const sx = x + side * (torsoW / 2 + 0.6 * s), sy = ty + 3 * s;
        let ex, ey, hx, hy;
        if (startled) { ex = sx + side * 4 * s; ey = sy - 1 * s; hx = sx + side * 4.5 * s; hy = sy - 7 * s; }
        else {
          const opp = G.feet[side === -1 ? 1 : 0]; // the other leg's foot: forward together
          const swing = (G.k ? opp.f / ((G.run ? 16 : 15) * s / 2 || 1) : 0) * (G.run ? 4.2 : 3.2) * s * G.k;
          const ax = G.ux * swing, ay = G.uy * swing * 0.6;
          ex = sx + ax * 0.45 + side * 0.4 * s; ey = sy + 6 * s + ay * 0.45;
          const bend = G.run ? (2.5 + Math.max(0, swing) * 0.5) * s * G.k : 0;
          hx = sx + ax + side * 0.6 * s - G.ux * bend * 0.4; hy = sy + 11.5 * s + ay - bend;
        }
        limb(ctx, [[sx, sy], [ex, ey], [hx, hy]], 4 * s, armC);
        U.ellipse(ctx, hx, hy, 2.2 * s, 2.2 * s, this.skin);
      }
      // head
      const hy = ty - headR + 1;
      U.ellipse(ctx, x, hy, headR, headR, this.skin, OUT, 1.2);
      // hair
      if (!L.bald && L.hat !== 'beanie' && L.hat !== 'scarf') {
        ctx.fillStyle = this.hair;
        if (back) { ctx.beginPath(); ctx.arc(x, hy, headR - 0.5, 0, U.TAU); ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(x, hy - 1, headR - 0.3, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); if (this.hairStyle === 1) { ctx.fillRect(x - headR + 0.5, hy - 2, 2.5, 7); ctx.fillRect(x + headR - 3, hy - 2, 2.5, 7); } }
      }
      // face
      if (!back) {
        const fx = x + faceX * 2.2 * s;
        if (acc.includes('mask')) { U.rr(ctx, fx - 4.5 * s, hy + 0.5, 9 * s, 5 * s, 2, '#a8d5e8', OUT, 0.6); }
        const eyeY = hy - 1;
        if (this.state === 'startled') { U.ellipse(ctx, fx - 2.5 * s, eyeY, 1.6, 2, '#fff', OUT, 0.6); U.ellipse(ctx, fx + 2.5 * s, eyeY, 1.6, 2, '#fff', OUT, 0.6); ctx.fillStyle = '#1d1d1d'; ctx.fillRect(fx - 2.8 * s, eyeY - 0.5, 1, 1); ctx.fillRect(fx + 2.2 * s, eyeY - 0.5, 1, 1); }
        else { ctx.fillStyle = '#1d1d1d'; ctx.fillRect(fx - 3 * s, eyeY - 0.8, 1.6, 1.8); ctx.fillRect(fx + 1.6 * s, eyeY - 0.8, 1.6, 1.8); }
        if (this.state === 'chase' || this.annoy > 2) { ctx.strokeStyle = '#1d1d1d'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(fx - 4 * s, eyeY - 3.5); ctx.lineTo(fx - 1 * s, eyeY - 2.5); ctx.moveTo(fx + 4 * s, eyeY - 3.5); ctx.lineTo(fx + 1 * s, eyeY - 2.5); ctx.stroke(); }
        if (!acc.includes('mask')) {
          ctx.strokeStyle = '#6b3a2a'; ctx.lineWidth = 1;
          ctx.beginPath();
          if (this.happy > 0 || this.joyT > 0) ctx.arc(fx, hy + 1.5, 2.6 * s, 0.15, Math.PI - 0.15);
          else if (this.state === 'startled' || this.say) ctx.ellipse(fx, hy + 3, 1.5, 1.8, 0, 0, U.TAU);
          else { ctx.moveTo(fx - 2, hy + 3); ctx.lineTo(fx + 2, hy + 3); }
          ctx.stroke();
        }
        if (acc.includes('glasses')) { ctx.strokeStyle = '#222'; ctx.lineWidth = 0.9; ctx.strokeRect(fx - 4.4 * s, eyeY - 2, 3.6 * s, 3); ctx.strokeRect(fx + 0.8 * s, eyeY - 2, 3.6 * s, 3); }
        if (acc.includes('goggles')) { U.rr(ctx, fx - 5 * s, eyeY - 2.5, 10 * s, 4, 2, 'rgba(170,220,255,0.6)', OUT, 0.7); }
      }
      if (acc.includes('headset')) { ctx.strokeStyle = '#222'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, hy, headR + 0.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      if (acc.includes('headband')) { ctx.fillStyle = '#e06666'; ctx.fillRect(x - headR, hy - 4, headR * 2, 2); }
      if (acc.includes('bandage')) { ctx.fillStyle = '#fff'; ctx.fillRect(x - torsoW / 2 - 3.5 * s, ty + 6, 4 * s, 2.5); }
      this.drawHat(ctx, x, hy, headR, L, back);
    }
    drawHat(ctx, x, hy, R, L, back) {
      const c = L.hatC || '#555', OUT = U.OUT;
      switch (L.hat) {
        case 'scrubcap': ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, hy - 1, R, Math.PI, 0); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke(); break;
        case 'bouffant': U.ellipse(ctx, x, hy - 3, R + 1.5, R * 0.8, c, OUT, 1); break;
        case 'hairnet': ctx.strokeStyle = 'rgba(120,120,140,0.8)'; ctx.lineWidth = 0.8; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(x + i * 2, hy - 2, R - 1, Math.PI, 0); ctx.stroke(); } break;
        case 'chef': U.rr(ctx, x - R + 1, hy - R - 9, R * 2 - 2, 10, 4, '#fff', OUT, 1); ctx.fillStyle = '#fff'; ctx.fillRect(x - R, hy - R + 0.5, R * 2, 3); break;
        case 'cap': ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, hy - 1.5, R, Math.PI, 0); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke(); if (!back) { U.ellipse(ctx, x + 2, hy - 2, R * 0.9, 2.2, c, OUT, 0.8); } break;
        case 'beanie': ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, hy - 0.5, R + 0.5, Math.PI, 0); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke(); U.ellipse(ctx, x, hy - R - 1.5, 2.2, 2.2, U.shade(c, 0.3), OUT, 0.6); ctx.fillStyle = U.shade(c, -0.2); ctx.fillRect(x - R, hy - 2, R * 2, 2.2); break;
        case 'scarf': ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, hy, R + 1, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + R, hy); ctx.lineTo(x + R + 3, hy + 6); ctx.lineTo(x + R - 1, hy + 5); ctx.fill(); break;
        case 'sunhat': U.ellipse(ctx, x, hy - 3, R + 5, 3, c, OUT, 1); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, hy - 3, R - 1.5, Math.PI, 0); ctx.fill(); ctx.stroke(); break;
        case 'hardhat': ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, hy - 2, R + 0.5, Math.PI, 0); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke(); ctx.fillRect(x - R - 2, hy - 2.5, R * 2 + 4, 2.5); break;
        case 'helmet': U.ellipse(ctx, x, hy - 2, R + 1.5, R, c, OUT, 1); ctx.fillStyle = 'rgba(40,40,60,0.7)'; if (!back) ctx.fillRect(x - R + 1, hy - 3, R * 2 - 2, 3); break;
        default: break;
      }
    }
    drawDog(ctx, t) {
      const x = this.x, y = this.y, mv = Math.min(1, this.moving / 40), c = this.look.top;
      const dir = Math.cos(this.a) >= 0 ? 1 : -1;
      const jumpY = Math.sin(this.jump * Math.PI) * 6;
      U.ellipse(ctx, x, y + 1, 13, 5, 'rgba(20,15,10,0.22)');
      ctx.save(); ctx.translate(x, y - jumpY); ctx.scale(dir, 1);
      // trot: diagonal pairs move together; each paw plants, then swings forward with a lift
      const k = this.gaitK === undefined ? mv : this.gaitK, ph = this.walk;
      for (const [lx, off, far] of [[-8, 0, 1], [9, 0, 0], [-4, 0.5, 0], [5, 0.5, 1]]) {
        const p = (((ph + off) % 1) + 1) % 1;
        let f, lift = 0;
        if (p < 0.55) f = 4 - 8 * (p / 0.55);
        else { const u = (p - 0.55) / 0.45; f = -4 + 8 * u * u * (3 - 2 * u); lift = Math.sin(Math.PI * u) * 2.6; }
        f *= k; lift *= k;
        const col = far ? U.shade(c, -0.32) : U.shade(c, -0.18);
        const kx = lx + f * 0.55 + (lx < 0 ? -1 : 1) * lift * 0.35;
        limb(ctx, [[lx, -9], [kx, -4.5 - lift * 0.5], [lx + f, -1 - lift]], 3, col);
        U.ellipse(ctx, lx + f + 0.8, -0.8 - lift, 2, 1.3, U.shade(c, -0.4));
      }
      // tail
      const wag = Math.sin(t * (this.state === 'chase' ? 22 : 8)) * 0.6;
      ctx.save(); ctx.translate(-11, -12); ctx.rotate(-0.8 + wag); U.rr(ctx, -1.5, -9, 3, 10, 1.5, c, U.OUT, 1); ctx.restore();
      U.ellipse(ctx, 0, -12, 12, 6.5, c, U.OUT, 1.2);
      if ((this.look.acc || []).includes('vest')) { U.rr(ctx, -5, -18, 10, 9, 2, '#cc4125', U.OUT, 0.8); ctx.fillStyle = '#fff'; ctx.fillRect(-1, -16, 2, 5); ctx.fillRect(-2.5, -14.5, 5, 2); }
      // head
      U.ellipse(ctx, 11, -19, 6.5, 5.5, c, U.OUT, 1.2);
      U.ellipse(ctx, 16, -17, 3.5, 2.6, U.shade(c, 0.15), U.OUT, 1);
      U.ellipse(ctx, 19, -17.5, 1.3, 1.1, '#222');
      U.ellipse(ctx, 8, -18, 2.5, 4.5, U.shade(c, -0.35), U.OUT, 0.8);
      ctx.fillStyle = '#1d1d1d'; ctx.fillRect(12.5, -21, 1.6, 1.6);
      if (this.state === 'chase' || this.happy > 0) { ctx.fillStyle = '#e06666'; ctx.fillRect(15, -15, 2, 3); }
      ctx.restore();
      if (this.held) this.drawHeldIcon(ctx, x + dir * 20, y - 16 - jumpY);
    }
  }
  // a rounded limb (outline, then colour) through a list of points
  function limb(ctx, pts, w, color) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = U.OUT; ctx.lineWidth = w + 1.8; ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
  }
  CG.NPC = NPC;
  CG.drawNpcPortrait = (ctx, roleId, x, y, scale, t) => {
    const fake = Object.create(NPC.prototype);
    const role = CG.ROLES[roleId];
    Object.assign(fake, { role, beh: role.behavior, look: Object.assign({}, role.look), x: 0, y: 0, a: Math.PI / 2, moving: 30, gaitK: 1, walk: t * 1.3, state: 'idle', jump: 0, kick: 0, happy: 0, joyT: 0, annoy: 0, say: '', skin: CG.SKINS[1], hair: CG.HAIRS[1], hairStyle: 0, seat: null, wheelchair: false, held: null, stateT: 0 });
    if (role.behavior === 'patient') Object.assign(fake.look, CG.PATIENT_LOOKS[0]);
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); fake.draw(ctx, t); ctx.restore();
  };
})();
