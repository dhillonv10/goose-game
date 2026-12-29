/* CODE GOOSE — interactions: grabbing, dropping, tools, props, dynamic objects, doors, particles.
 * Mixed into CG.World.prototype.
 */
(function () {
  'use strict';
  const CG = window.CG;
  const U = CG.U, T = U.T;
  const W = CG.World.prototype;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const FIXABLE = new Set(['faucet', 'copier', 'tv', 'light', 'light_box', 'phone', 'scatter', 'barrier', 'curtain']);
  const FX_COLORS = {
    glass: ['#d6eef8', '#ffffff', '#a8d5e8'], ceramic: ['#e6d3b3', '#c27ba0', '#f3ece0'], plant: ['#6aa84f', '#7a5230', '#93c47d'],
    paper: ['#f7f4ea', '#ffffff', '#dcd6c4'], trash: ['#bbb', '#e06666', '#f7f4ea'], blocks: ['#e06666', '#6fa8dc', '#f6d55c', '#93c47d'],
    splat: ['#f4a6c0', '#ffffff', '#f9e3c3'], metal: ['#c9d2da', '#8e9aa6'],
  };
  const PUDDLE = { water: 0, gel: 1, foam: 2, coffee: 3, juice: 4, cider: 5 };
  const ITEM_PUDDLE = { coffee_cup: 3, smoothie: 4, contrast_cup: 4, sparkling_cider: 5, ultrasound_gel: 1, hand_sanitizer: 1 };

  // ---------------- particles ----------------
  W.burst = function (x, y, z, n, colors, o) {
    o = o || {};
    for (let i = 0; i < n; i++) {
      const a = Math.random() * U.TAU, sp = rnd(o.min || 40, o.max || 140);
      this.particles.push({ kind: o.kind || 'bit', x, y, z: z || 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, vz: rnd(80, 220) * (o.up || 1), life: rnd(0.6, 1.2) * (o.life || 1), t: 0, color: colors[i % colors.length], size: rnd(2, 4) * (o.size || 1), rot: Math.random() * 6, vr: rnd(-10, 10), stay: o.stay });
    }
    if (this.particles.length > 700) this.particles.splice(0, this.particles.length - 700);
  };
  W.decal = function (kind, x, y, o) {
    this.decals.push(Object.assign({ kind, x, y, seed: (Math.random() * 1e6) | 0, r: 10, color: '#fff', t: this.time }, o || {}));
    if (this.decals.length > 400) this.decals.shift();
  };

  // ---------------- wet floors ----------------
  W.wetArea = function (x, y, amt, kind, radius, cause) {
    const map = this.map, tx = Math.floor(x / T), ty = Math.floor(y / T), R = radius || 0;
    let newly = 0;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const X = tx + dx, Y = ty + dy; if (!map.inb(X, Y)) continue;
      const i = Y * map.W + X; if (!map.walkTile(i)) continue;
      const before = this.wet[i];
      const a = amt * (dx || dy ? 0.7 : 1);
      this.wet[i] = Math.min(1, before + a);
      if (kind !== undefined && kind !== null) this.wetKind[i] = kind;
      if (before <= 0.3 && this.wet[i] > 0.3) newly++;
    }
    if (newly && cause !== null) this.emit('wet', { x, y, key: 'wet', amount: newly });
    return newly;
  };

  // ---------------- lights ----------------
  W.setLights = function (prop, off) {
    const r = this.map.rooms[prop.room]; if (!r) return;
    if (off) this.lightsOff.add(r.idx); else this.lightsOff.delete(r.idx);
  };
  W.onPropFixed = function (p) {
    if (p.def.interact === 'curtain') this.setPropSolid(p, true);
    if (p.def.interact === 'barrier') { /* arm back down */ }
    if (p.def.interact === 'scatter') { this.decals = this.decals.filter((d) => !(d.src === p.uid)); }
    if (p.def.interact === 'copier') { this.decals = this.decals.filter((d) => !(d.src === p.uid)); }
  };
  W.setPropSolid = function (p, solid) {
    const map = this.map;
    for (let dy = 0; dy < p.def.h; dy++) for (let dx = 0; dx < p.def.w; dx++) map.solidProp[(p.ty + dy) * map.W + p.tx + dx] = solid ? 1 : 0;
  };

  // front point of a prop (where water spills / items come out)
  W.propFront = function (p) {
    if (p.def.kind === 'wall') return [p.cx, p.y + T * 0.75];
    const map = this.map;
    // prefer south side, then others
    const opts = [[p.cx, p.y + p.h + 12], [p.x - 12, p.cy], [p.x + p.w + 12, p.cy], [p.cx, p.y - 12]];
    for (const [x, y] of opts) { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (map.inb(tx, ty) && map.walkTile(ty * map.W + tx)) return [x, y]; }
    return [p.cx, p.y + p.h + 12];
  };

  // ---------------- finding things near the beak ----------------
  W.findNear = function (g) {
    const [bx, by] = g.beak(18);
    let best = null, bd = 1e9;
    const consider = (kind, obj, d, bias) => { const s = d + (bias || 0); if (s < bd) { bd = s; best = { kind, obj, d }; } };
    for (const it of this.items) {
      if (it.state !== 'floor' && it.state !== 'float') continue;
      if (it.z > 20) continue;
      const d = U.dist(bx, by, it.x, it.y); if (d < 24) consider('item', it, d, -6);
    }
    for (const n of this.npcs) {
      if (!n.held || n.beh === 'patient') continue;
      const d = U.dist(bx, by, n.x, n.y); if (d < 30) consider('npcItem', n, d, 2);
    }
    for (const p of this.props) {
      if (!p.def.interact && !p.def.cut && p.def.recept !== 'tube') continue;
      if (p.def.interact === 'elevator' && !this.exitOpen) { /* still allow message */ }
      const d = p.def.kind === 'wall' ? U.dist(bx, by, U.clamp(bx, p.x, p.x + p.w), p.y + 4) : this.distToProp(p, bx, by);
      if (d < (p.def.kind === 'wall' ? 26 : 18)) consider('prop', p, d, 4);
    }
    for (const dn of this.dyns) {
      if (dn.broken || dn.stuck) continue;
      const d = U.dist(bx, by, dn.x, dn.y) - dn.r; if (d < 14) consider('dyn', dn, d, 0);
    }
    return best;
  };

  // ---------------- grabbing ----------------
  W.gooseGrab = function (g) {
    if (g.drag) { g.drag.dragBy = null; g.drag = null; CG.Audio.play('drop'); return; }
    if (g.held) { this.gooseDrop(g); return; }
    const near = this.findNear(g);
    if (!near) { CG.Audio.play('step', { v: 0.6 }); return; }
    const o = near.obj;
    switch (near.kind) {
      case 'item': this.pickItem(g, o); break;
      case 'npcItem': this.trySnatch(g, o); break;
      case 'prop': this.interactProp(o, g); break;
      case 'dyn': this.grabDyn(g, o); break;
    }
  };
  W.pickItem = function (g, it) {
    if (it.claimed && it.claimed.beh === 'patient') { this.say(it.claimed, 'That one\'s mine now, sweet goose.', 1.6); return; }
    it.state = 'held'; it.holder = g; it.vx = it.vy = it.vz = 0; it.beep = it.beep || 0;
    if (it.nested) { it.nested = false; this.nestCount = Math.max(0, this.nestCount - 1); }
    g.held = it; g.lastTrailPt = null; CG.Audio.play('pick');
    this.discovered.add(it.def.id);
    const owner = it.homeNpc;
    if (owner && owner.held !== it && owner.beh !== 'patient') {
      this.emit('steal', { item: it.def.id, role: owner.role.id, x: it.x, y: it.y, key: 'steal:' + it.uid });
      if (owner.isStaff() && owner.canSee(g) && owner.calm <= 0 && owner.state !== 'slipped') owner.beginChase('item');
    }
    if (!this.firstPick) { this.firstPick = true; }
  };
  W.trySnatch = function (g, n) {
    const ang = Math.atan2(g.y - n.y, g.x - n.x);
    const behind = Math.abs(U.angDiff(n.a, ang)) > 1.9;
    const busy = ['startled', 'slipped', 'fixing', 'mopping'].includes(n.state);
    const unaware = !n.canSee(g);
    if (!(behind || busy || unaware) || n.role.firm && !busy && !behind) {
      n.setEmote('!', 0.8); n.a = ang; this.say(n, 'Nope.', 1.2); CG.Audio.play('error'); n.annoy += 1.2;
      return;
    }
    const it = n.held; n.held = null; it.holder = g; it.state = 'held';
    if (n.carryBack === it) n.carryBack = null;
    g.held = it; this.discovered.add(it.def.id);
    CG.Audio.play('zip');
    this.emit('steal', { item: it.def.id, role: n.role.id, x: n.x, y: n.y, key: 'steal:' + it.uid });
    if (n.beh !== 'visitor') { if (n.state === 'slipped' || n.state === 'startled') n.annoy = 3; else n.beginChase(n.beh === 'dog' ? 'play' : (n.caresAbout(it) || 'item')); }
    else { n.setEmote('!', 1); n.sayLine('startle', 1.5); }
  };
  W.grabDyn = function (g, d) {
    if (d.toppled) { // pecking a toppled thing pushes it
      d.vx += Math.cos(g.a) * 60 / d.mass; d.vy += Math.sin(g.a) * 60 / d.mass; CG.Audio.play('thud', { v: 0.4 }); return;
    }
    if (d.def.topple && d.mass < 0.75) { this.toppleDyn(d, g.a, 'peck'); return; }
    if (d.def.brk && !d.def.push) { this.breakDyn(d, g.a); return; }
    if (d.def.push) { g.drag = d; d.dragBy = g; CG.Audio.play('pick', { pitch: 0.6 }); return; }
    if (d.def.brk) this.breakDyn(d, g.a);
  };

  // ---------------- dropping ----------------
  W.gooseDrop = function (g, forced) {
    const it = g.held; if (!it) return;
    g.held = null; it.holder = null;
    const [bx, by] = g.beak(22);
    it.x = bx; it.y = by; it.z = 14; it.vz = 40; it.vx = g.vx * 0.4; it.vy = g.vy * 0.4; it.state = 'floor';
    g.lastTrailPt = null;
    if (this.map.solidAt(Math.floor(it.x / T), Math.floor(it.y / T))) { it.x = g.x + Math.cos(g.a) * 6; it.y = g.y + Math.sin(g.a) * 6; } // beak poked into a desk: drop at the goose's feet
    CG.Audio.play('drop');
    if (forced) { it.vx += rnd(-60, 60); it.vy += rnd(-60, 60); it.vz = 140; return; }
    const tags = it.def.tags;
    const base = { item: it.def.id, cat: it.def.cat, tags, x: it.x, y: it.y };
    // a patient who wished for exactly this gets it first (even if they happen to stand by the nest or a bin)
    const wisher0 = this.nearestNpc(bx, by, 50, (n) => n.beh === 'patient' && n.wishes.some((wi) => (wi[0] === '#' ? tags.includes(wi.slice(1)) : wi === it.def.id)));
    if (wisher0 && wisher0.giveWish(it)) return;
    // receptacles
    let rec = null, rd = 1e9;
    for (const p of this.props) {
      if (!p.def.recept) continue;
      const d = this.distToProp(p, bx, by);
      const lim = p.def.recept === 'nest' ? 6 : 16;
      if (d < lim && d < rd) { rd = d; rec = p; }
    }
    if (rec) { this.dropInto(it, rec, g, base); return; }
    // a patient who wished for exactly this gets priority
    const wisher = this.nearestNpc(bx, by, 60, (n) => n.beh === 'patient' && n.wishes.some((wi) => (wi[0] === '#' ? tags.includes(wi.slice(1)) : wi === it.def.id)));
    if (wisher && wisher.giveWish(it)) return;
    // give to an NPC
    const n = this.nearestNpc(bx, by, 40, (n) => n.state !== 'slipped');
    if (n) {
      if (n.beh === 'patient') {
        if (n.giveWish(it)) return;
        this.say(n, n.currentWish() ? 'Oh, not that one, but thank you!' : 'Ha! For me? You keep it, goose.', 2);
        n.laugh();
      } else if (n.beh === 'dog') {
        n.take(it); n.happy = 2; n.setEmote('♥', 1.5); CG.Audio.play('bark');
      } else if (n.isStaff() || n.beh === 'visitor') {
        const own = n.caresAbout(it);
        if (own === 'item' || own === 'sharp') { n.take(it); n.carryBack = it; this.say(n, 'Oh! ...Thank you?', 1.8); n.calm = 3; if (n.state === 'chase') n.endChase(false); n.setState('return'); n.goTo(it.home.x, it.home.y); }
        else { this.say(n, n.beh === 'visitor' ? 'Aww, a gift!' : 'Is this... a bribe?', 1.8); }
      }
      this.emit('give', Object.assign({ role: n.role.id, key: 'give:' + it.uid + ':' + n.seed }, base));
      this.emit('drop', base);
      return;
    }
    this.emit('drop', base);
  };
  W.dropInto = function (it, p, g, base) {
    const kind = p.def.recept, A = CG.Audio;
    const ev = Object.assign({ prop: p.def.id }, base);
    switch (kind) {
      case 'nest': {
        it.x = U.clamp(it.x, p.x + 12, p.x + p.w - 12); it.y = U.clamp(it.y, p.y + 14, p.y + p.h - 8); it.z = 4; it.vx = it.vy = 0; it.nested = true;
        this.nestCount++;
        A.play('chime');
        this.emit('nest', { item: it.def.id, cat: it.def.cat, tags: it.def.tags, val: it.def.val, x: it.x, y: it.y, key: 'nest:' + it.uid });
        break;
      }
      case 'fountain': case 'tank': {
        it.state = 'float'; it.x = U.clamp(it.x, p.x + 10, p.x + p.w - 10); it.y = U.clamp(it.y, p.y + 10, p.y + p.h - 10); it.z = 0; it.vx = it.vy = 0;
        if (it.def.tags.includes('metal') || it.def.heavy) it.state = 'sunk';
        A.play('splash'); this.burst(it.x, it.y, 6, 10, ['#9fd3f0', '#ffffff'], { kind: 'drop', max: 90 });
        this.wetArea(p.cx, p.y + p.h + 6, 0.35, 0, 1);
        break;
      }
      case 'tube': {
        const dests = this.tubeDests(p);
        const dest = dests.length ? dests[(p.state.dest || 0) % dests.length] : null;
        if (!dest) { A.play('error'); break; }
        it.state = 'tube'; it.tubeT = 1.1; it.dest = dest; it.x = p.cx; it.y = p.cy; it.z = 0;
        p.state.t = 0.6; A.play('whoosh');
        this.emit('tube', { item: it.def.id, from: this.map.rooms[p.room].id, to: this.map.rooms[dest.room].id, x: p.cx, y: p.cy, key: 'tube' });
        break;
      }
      case 'shredder': {
        if (it.def.tags.includes('paper') || it.def.tags.includes('fabric')) {
          it.state = 'gone'; p.state.t = 1.2; A.play('copier');
          this.burst(p.cx, p.y + p.h, 10, 18, FX_COLORS.paper, { kind: 'paper', max: 110 });
          this.emit('shred', { item: it.def.id, x: p.cx, y: p.cy, key: 'shred' });
        } else { A.play('error'); it.vx = 0; it.vy = 90; it.vz = 120; this.floater(p.cx, p.y - 20, 'JAMMED', '#ff9b9b'); }
        break;
      }
      case 'urn': {
        it.state = 'sunk'; it.x = p.cx; it.y = p.cy; A.play('splash');
        this.wetArea(p.cx, p.y + p.h + 8, 0.6, PUDDLE.coffee, 1);
        this.emit('spill', { item: it.def.id, prop: p.def.id, x: p.cx, y: p.cy, key: 'spill:' + p.uid });
        break;
      }
      case 'washer': case 'centrifuge': {
        it.state = 'inside'; it.inside = p; it.x = p.cx; it.y = p.cy; it.insideT = 4;
        p.state.on = true; p.state.t = 4; p.state.spin = 4; A.play('spin');
        break;
      }
      case 'box': {
        it.state = 'gone'; A.play('drop', { pitch: 0.5 });
        this.floater(p.cx, p.y - 24, 'Suggestion noted', '#bfe3ff');
        break;
      }
    }
    this.emit('drop', ev);
  };

  // tube stations connect to the other stations of their network (same link group, or same kind)
  W.tubeDests = function (p) {
    const net = (q) => (q.link || q.def.id);
    const all = this.props.filter((q) => q.def.recept === 'tube' && net(q) === net(p));
    const i = all.indexOf(p);
    // rotate so the default destination is the next station in the ring
    const ring = all.slice(i + 1).concat(all.slice(0, i));
    return ring.filter((q) => q.room !== p.room).concat(ring.filter((q) => q.room === p.room));
  };
  W.tubeLabel = function (p) { const d = this.tubeDests(p); return d.length ? this.map.rooms[d[(p.state.dest || 0) % d.length].room].label : ''; };

  // ---------------- using held tools ----------------
  W.gooseUse = function (g) {
    const it = g.held;
    if (!it) { // with nothing held, use interacts with whatever is in front
      const near = this.findNear(g);
      if (near && near.kind === 'prop') this.interactProp(near.obj, g);
      else if (near && near.kind === 'dyn' && g.drag !== near.obj) this.grabDyn(g, near.obj);
      return;
    }
    const tool = it.def.tool;
    if (!tool) { this.floater(g.x, g.y - 50, it.def.name + ': no tool use', '#ddd'); CG.Audio.play('step'); g.useCool = 0.4; return; }
    g.useCool = 0.35;
    const [bx, by] = g.beak(26);
    const A = CG.Audio, def = it.def;
    const ev = { tool, item: def.id, x: bx, y: by, key: 'tool:' + tool };
    let ok = true;
    switch (tool) {
      case 'cut': ok = this.toolCut(g, it, bx, by); break;
      case 'bonk': this.toolBonk(g, bx, by); break;
      case 'mop': A.play('water'); this.wetArea(bx, by, 0.55, PUDDLE.water, 0); this.wetArea(bx + Math.cos(g.a + 1.5) * 20, by + Math.sin(g.a + 1.5) * 20, 0.4, PUDDLE.water, 0); break;
      case 'spray': {
        A.play('spray');
        for (let i = 0; i < 12; i++) { const a = g.a + rnd(-0.35, 0.35), sp = rnd(120, 220); this.particles.push({ kind: 'drop', x: bx, y: by, z: 22, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 40, life: 0.5, t: 0, color: '#9fd3f0', size: 2 }); }
        this.wetArea(bx + Math.cos(g.a) * 36, by + Math.sin(g.a) * 36, 0.35, PUDDLE.water, 0);
        this.coneHit(g, 70, 0.6, (n) => { if (n.beh === 'patient') n.laugh(); else n.startle([g.x, g.y], false); });
        break;
      }
      case 'squirt': {
        if ((it.uses || 0) >= 8) { this.floater(g.x, g.y - 50, 'Empty!', '#ddd'); A.play('error'); ok = false; break; }
        it.uses = (it.uses || 0) + 1; A.play('squeak', { pitch: 0.6 });
        this.wetArea(bx, by, 0.7, ITEM_PUDDLE[def.id] !== undefined ? ITEM_PUDDLE[def.id] : PUDDLE.gel, 0);
        this.burst(bx, by, 16, 5, ['#d7f2ff', '#ffffff'], { kind: 'drop', max: 50 });
        this.emit('spill', { item: def.id, x: bx, y: by, key: 'spill' });
        break;
      }
      case 'spill': {
        if (it.empty) { this.floater(g.x, g.y - 50, 'Already empty', '#ddd'); ok = false; break; }
        it.empty = true; A.play('splash');
        const k = ITEM_PUDDLE[def.id] !== undefined ? ITEM_PUDDLE[def.id] : PUDDLE.juice;
        this.wetArea(bx, by, 0.8, k, 1);
        this.burst(bx, by, 18, 10, [['#a0522d', '#f4a6c0', '#ffd8a8', '#f5e6a8'][k - 3] || '#9fd3f0'], { kind: 'drop', max: 80 });
        this.emit('spill', { item: def.id, x: bx, y: by, key: 'spill' });
        break;
      }
      case 'beep': A.play('beep'); it.beep = 8; this.hearSound(bx, by, 300, 'beep'); this.floater(bx, by - 30, 'BEEP BEEP', '#9fe29f'); break;
      case 'amplify': {
        const R = 280;
        A.play(def.id === 'pot_lid' ? 'clang' : 'honkBig', { v: 1.4 }); A.play('honkBig');
        this.particles.push({ kind: 'ring', x: bx, y: by - g.headH(), r: 10, life: 0.7, t: 0, big: true, mega: true });
        this.shake = Math.max(this.shake, 0.6);
        for (const n of this.npcs) {
          if (U.dist(n.x, n.y, g.x, g.y) > R) continue;
          if (n.beh === 'patient') n.laugh(); else { n.startleCool = 0; n.startle([g.x, g.y], true); }
        }
        this.emit('page', { x: g.x, y: g.y, key: 'page' });
        this.hearSound(g.x, g.y, R * 1.4, 'honk');
        break;
      }
      case 'foam': {
        if ((it.uses || 0) >= 6) { this.floater(g.x, g.y - 50, 'Empty!', '#ddd'); A.play('error'); ok = false; break; }
        it.uses = (it.uses || 0) + 1; A.play('foam');
        for (let i = 0; i < 18; i++) { const a = g.a + rnd(-0.5, 0.5), sp = rnd(60, 180); this.particles.push({ kind: 'foam', x: bx, y: by, z: 16, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 20, life: 1.4, t: 0, color: '#ffffff', size: rnd(4, 8) }); }
        this.wetArea(bx + Math.cos(g.a) * 30, by + Math.sin(g.a) * 30, 0.7, PUDDLE.foam, 1);
        this.coneHit(g, 90, 0.7, (n) => { if (n.beh === 'patient') n.laugh(); else n.startle([g.x, g.y], true); });
        break;
      }
      case 'inflate': {
        if ((it.uses || 0) >= 5) { this.floater(g.x, g.y - 50, 'Out of gloves', '#ddd'); ok = false; break; }
        it.uses = (it.uses || 0) + 1; A.play('squeak', { pitch: 1.4 });
        this.spawnItem('glove_balloon', bx, by, { vz: 160, z: 10, vx: Math.cos(g.a) * 40, vy: Math.sin(g.a) * 40 });
        break;
      }
      case 'scatter': {
        if ((it.uses || 0) >= 4) { this.floater(g.x, g.y - 50, 'All scattered', '#ddd'); ok = false; break; }
        it.uses = (it.uses || 0) + 1; A.play('confetti', { v: 0.5 });
        const cols = def.id === 'confetti_bag' ? ['#e06666', '#6fa8dc', '#f6d55c', '#93c47d', '#c27ba0'] : def.id === 'playing_cards' ? ['#ffffff', '#e06666'] : ['#f1d38b', '#e8c98a'];
        this.burst(bx, by, 16, 22, cols, { kind: def.id === 'playing_cards' ? 'card' : 'confetti', max: 160, stay: true });
        for (let i = 0; i < 6; i++) this.decal('scatter', bx + rnd(-30, 30), by + rnd(-24, 24), { color: cols[i % cols.length] });
        this.hearSound(bx, by, 160, 'mess');
        for (const n of this.npcs) if (n.beh === 'patient' && U.dist(n.x, n.y, bx, by) < 120) n.laugh();
        break;
      }
      case 'ring': {
        A.play('bell'); this.floater(bx, by - 30, 'DING!', '#ffe08a');
        let k = 0;
        for (const n of this.npcs) if (n.isStaff() && U.dist(n.x, n.y, bx, by) < 260 && k < 2) { k++; this.say(n, n.role.id === 'receptionist' ? 'Be right with you!' : 'Coming!', 1.5); n.investigate(bx, by, 'bell'); }
        break;
      }
      case 'eat': {
        A.play('pick', { pitch: 0.5 }); this.floater(g.x, g.y - 50, 'Nom.', '#ffe08a');
        it.def = CG.ITEMS.banana_peel || it.def; this.discovered.add('banana_peel');
        break;
      }
      case 'release': {
        g.held = null; it.holder = null; it.state = 'fly'; it.x = bx; it.y = by; it.z = g.headH(); it.vz = 50; it.vx = rnd(-15, 15); it.vy = -10;
        A.play('zip', { pitch: 1.4 });
        for (const n of this.npcs) if ((n.beh === 'patient' || n.beh === 'visitor') && U.dist(n.x, n.y, bx, by) < 160) n.cheer();
        this.emit('release', { item: def.id, x: bx, y: by, key: 'release' });
        break;
      }
      case 'confetti': {
        if (it.empty) { this.floater(g.x, g.y - 50, 'Already popped', '#ddd'); ok = false; break; }
        it.empty = true; A.play('confetti'); A.play('pop');
        this.burst(bx, by, 24, 40, ['#e06666', '#6fa8dc', '#f6d55c', '#93c47d', '#c27ba0', '#ffffff'], { kind: 'confetti', max: 180, up: 1.6, stay: true });
        for (const n of this.npcs) {
          const d = U.dist(n.x, n.y, bx, by); if (d > 130) continue;
          if (n.beh === 'patient' || n.beh === 'visitor') n.cheer(); else n.startle([bx, by], false);
        }
        break;
      }
      case 'light': {
        g.lightOn = !g.lightOn; A.play('beep', { v: 0.4 }); this.floater(g.x, g.y - 50, g.lightOn ? 'Light on' : 'Light off', '#fff8b0');
        break;
      }
      default: ok = false;
    }
    if (ok) this.emit('tool', ev);
  };
  W.coneHit = function (g, range, spread, fn) {
    for (const n of this.npcs) {
      const d = U.dist(n.x, n.y, g.x, g.y); if (d > range) continue;
      const a = Math.atan2(n.y - g.y, n.x - g.x); if (Math.abs(U.angDiff(g.a, a)) > spread) continue;
      fn(n);
    }
  };
  W.toolCut = function (g, it, bx, by) {
    const A = CG.Audio;
    let tgt = null, bd = 34;
    for (const p of this.props) {
      if (!p.def.cut || p.state.cut) continue;
      const d = this.distToProp(p, bx, by); if (d < bd) { bd = d; tgt = p; }
    }
    A.play('snip');
    if (!tgt) { this.floater(bx, by - 30, 'snip snip', '#ddd'); return true; }
    const p = tgt, kind = p.def.cut;
    p.state.cut = true;
    const ev = { prop: p.def.id, x: p.cx, y: p.cy, key: 'cut:' + p.uid };
    switch (kind) {
      case 'pop': {
        A.play('pop'); A.play('pop', { pitch: 1.3 });
        for (let i = 0; i < 5; i++) this.particles.push({ kind: 'balloon', x: p.cx + rnd(-10, 10), y: p.cy, z: 40 + i * 4, vx: rnd(-20, 20), vy: -5, vz: rnd(30, 60), life: 4, t: 0, color: ['#e06666', '#6fa8dc', '#f6d55c', '#93c47d', '#c27ba0'][i], size: 8 });
        for (const n of this.npcs) { const d = U.dist(n.x, n.y, p.cx, p.cy); if (d < 110) { if (n.beh === 'patient' || n.beh === 'visitor') n.cheer(); else n.startle([p.cx, p.cy], false); } }
        this.emit('pop', { x: p.cx, y: p.cy, key: 'pop' });
        break;
      }
      case 'ribbon': {
        this.burst(p.cx, p.cy, 10, 30, ['#cc0000', '#f6d55c', '#ffffff'], { kind: 'confetti', up: 1.5, stay: true });
        A.play('cheer');
        for (const n of this.npcs) if ((n.beh === 'patient' || n.beh === 'visitor') && U.dist(n.x, n.y, p.cx, p.cy) < 220) n.cheer();
        for (const n of this.npcs) if (n.isStaff() && U.dist(n.x, n.y, p.cx, p.cy) < 220) this.say(n, n.role.id === 'executive' ? 'That was for the CEREMONY!' : 'Did the goose just open the wing?', 2.2);
        this.setPropSolid(p, false);
        break;
      }
      case 'tape': this.setPropSolid(p, false); this.burst(p.cx, p.cy, 6, 8, ['#f1c232', '#222'], {}); break;
      case 'box': case 'bag': {
        A.play(kind === 'box' ? 'thud' : 'zip');
        const pool = CG.VEND[p.def.vend] || [];
        const [fx, fy] = this.propFront(p);
        for (let i = 0; i < 3 && pool.length; i++) this.spawnItem(pool[(Math.random() * pool.length) | 0], fx + rnd(-10, 10), fy + rnd(-4, 6), { z: 20, vz: 150, vx: rnd(-60, 60), vy: rnd(10, 60) });
        this.burst(p.cx, p.cy, 18, 10, kind === 'box' ? ['#d9b98c', '#b08f62'] : ['#ffffff', '#e3e9ee'], {});
        break;
      }
    }
    this.emit('cut', ev);
    return true;
  };
  W.toolBonk = function (g, bx, by) {
    const A = CG.Audio;
    const n = this.nearestNpc(bx, by, 34, (n) => n.state !== 'slipped');
    if (n) {
      n.bonk();
      if (n.beh === 'patient') this.say(n, 'Reflexes are great! Ha!', 1.8);
      this.emit('bonk', { target: 'npc', role: n.role.id, x: n.x, y: n.y, key: 'bonk:' + n.seed });
      return;
    }
    for (const d of this.dyns) {
      if (d.broken || U.dist(bx, by, d.x, d.y) > d.r + 14) continue;
      A.play('boing'); d.wobble = 1;
      if (d.def.brk && Math.random() < 0.5) this.breakDyn(d, g.a);
      else if (d.def.topple && !d.toppled) this.toppleDyn(d, g.a, 'bonk');
      else { d.vx += Math.cos(g.a) * 80 / d.mass; d.vy += Math.sin(g.a) * 80 / d.mass; }
      this.emit('bonk', { target: d.def.id, x: d.x, y: d.y, key: 'bonk:' + d.uid });
      return;
    }
    for (const p of this.props) {
      if (p.def.kind === 'floor' || this.distToProp(p, bx, by) > 14) continue;
      A.play('clang', { v: 0.6 }); p.state.wobble = 1;
      if (p.def.interact === 'alarm') this.carAlarm(p);
      if (p.def.interact === 'vend' && p.state.stock > 0 && Math.random() < 0.5) {
        const pool = CG.VEND[p.def.vend] || []; const [fx, fy] = this.propFront(p);
        if (pool.length) { p.state.stock--; A.play('vend'); const id = pool[(Math.random() * pool.length) | 0]; this.spawnItem(id, fx, fy, { z: 16, vz: 110, vx: rnd(-30, 30), vy: 40 }); this.floater(p.cx, p.y - 30, 'CLUNK! Free ' + ((CG.ITEMS[id] || {}).name || 'snack'), '#9fe29f'); }
      }
      this.emit('bonk', { target: p.def.id, x: p.cx, y: p.cy, key: 'bonk:' + p.uid });
      if (p.def.interact === 'piano' || p.def.interact === 'bell' || p.def.interact === 'aquarium') this.interactProp(p, g);
      return;
    }
    A.play('boing', { v: 0.4 });
  };

  // ---------------- props ----------------
  W.interactProp = function (p, g) {
    const A = CG.Audio, d = p.def, st = p.state;
    if (d.recept === 'tube' && !d.interact) {
      const dests = this.tubeDests(p); if (!dests.length) return;
      st.dest = ((st.dest || 0) + 1) % dests.length;
      A.play('beep', { pitch: 1.3 }); this.floater(p.cx, p.y - 30, '→ ' + this.map.rooms[dests[st.dest].room].label, '#bfe3ff');
      this.emit('use', { prop: d.id, x: p.cx, y: p.cy, key: 'use:' + p.uid });
      return;
    }
    if (p.def.cut && !p.def.interact) {
      this.floater(p.cx, p.y - 20, p.state.cut ? 'Already cut' : 'Needs something sharp…', '#ddd'); return;
    }
    const use = () => this.emit('use', { prop: d.id, x: p.cx, y: p.cy, key: 'use:' + p.uid });
    const [fx, fy] = this.propFront(p);
    st.uses++;
    switch (d.interact) {
      case 'faucet': st.on = !st.on; A.play(st.on ? 'water' : 'drop'); if (st.on) { st.onT = 0; use(); } break;
      case 'vend': {
        if (st.stock <= 0) { A.play('error'); this.floater(p.cx, p.y - 30, 'SOLD OUT', '#ff9b9b'); return; }
        const pool = CG.VEND[d.vend] || [];
        if (!pool.length) return;
        st.stock--; A.play('vend');
        const id = pool[(st.uses - 1) % pool.length];
        this.spawnItem(id, fx, fy, { z: 16, vz: 90, vx: rnd(-20, 20), vy: 30 });
        this.floater(p.cx, p.y - 30, (CG.ITEMS[id] || {}).name || id, '#bfe3ff');
        use(); break;
      }
      case 'piano': {
        const notes = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
        A.play('piano', { f: notes[(Math.random() * notes.length) | 0] });
        this.particles.push({ kind: 'note', x: p.cx + rnd(-10, 10), y: p.y - d.z, z: 0, vx: rnd(-10, 10), vy: -30, vz: 0, life: 1.4, t: 0, color: '#3b302b' });
        st.notes = (st.notes || 0) + 1;
        if (st.notes % 4 === 0) { for (const n of this.npcs) if ((n.beh === 'patient' || n.beh === 'visitor') && U.dist(n.x, n.y, p.cx, p.cy) < 200) n.laugh(); }
        if (st.notes % 3 === 0) this.hearSound(p.cx, p.cy, 220, 'music');
        for (const n of this.npcs) if (n.role.id === 'librarian' && U.dist(n.x, n.y, p.cx, p.cy) < 260) this.say(n, 'SHHHH!', 1.2);
        use(); break;
      }
      case 'copier': st.on = true; st.t = 6; A.play('copier'); use(); break;
      case 'tv': st.on = !st.on; A.play(st.on ? 'static' : 'beep'); if (st.on) use(); break;
      case 'light': case 'light_box': {
        st.on = !st.on; A.play('beep', { v: 0.3, pitch: 0.5 });
        if (d.interact === 'light') this.setLights(p, st.on);
        if (st.on) use();
        break;
      }
      case 'whiteboard': A.play('scribble'); this.floater(p.cx, p.y - 20, 'HONK', '#ff6b6b'); use(); break;
      case 'phone': st.on = true; st.t = 8; A.play('ring'); this.hearSound(p.cx, p.cy, 300, 'phone'); use(); break;
      case 'steam': {
        A.play('steam'); st.t = 1.4;
        for (let i = 0; i < 16; i++) this.particles.push({ kind: 'steam', x: fx + rnd(-10, 10), y: fy - 4, z: 10, vx: rnd(-30, 30), vy: rnd(-10, 20), vz: rnd(30, 70), life: 1.6, t: 0, size: rnd(6, 12) });
        for (const n of this.npcs) if (U.dist(n.x, n.y, fx, fy) < 80) { if (n.beh === 'patient') n.laugh(); else n.startle([fx, fy], true); }
        use(); break;
      }
      case 'spin': st.on = true; st.t = 5; st.spin = 5; A.play('spin'); this.hearSound(p.cx, p.cy, 180, 'machine'); use(); break;
      case 'aquarium': st.t = 3; A.play('splash', { v: 0.3 }); for (const n of this.npcs) if (n.beh === 'patient' && U.dist(n.x, n.y, p.cx, p.cy) < 160) n.laugh(); use(); break;
      case 'bell': {
        A.play('bell'); st.t = 1.5;
        for (const n of this.npcs) if ((n.beh === 'patient' || n.beh === 'visitor') && U.dist(n.x, n.y, p.cx, p.cy) < 260) n.cheer();
        this.burst(p.cx, p.y - 10, 30, 14, ['#f6d55c', '#ffffff', '#f4a6c0'], { kind: 'confetti', max: 90, stay: true });
        use(); break;
      }
      case 'pa': this.doPage(p, g); break;
      case 'squirt': {
        A.play('squeak', { pitch: 0.6 }); this.wetArea(fx, fy, 0.6, PUDDLE.gel, 0);
        this.emit('spill', { prop: d.id, x: fx, y: fy, key: 'spill' });
        use(); break;
      }
      case 'confetti': {
        if (st.t > 0) { A.play('error'); return; }
        st.t = 8; A.play('confetti');
        this.burst(p.cx, p.y - 10, 30, 50, ['#e06666', '#6fa8dc', '#f6d55c', '#93c47d', '#c27ba0'], { kind: 'confetti', up: 2, max: 200, stay: true });
        for (const n of this.npcs) { const dd = U.dist(n.x, n.y, p.cx, p.cy); if (dd > 200) continue; if (n.beh === 'patient' || n.beh === 'visitor') n.cheer(); else n.startle([p.cx, p.cy], false); }
        use(); break;
      }
      case 'curtain': st.on = !st.on; this.setPropSolid(p, !st.on); A.play('zip', { v: 0.5 }); if (st.on) use(); break;
      case 'scale': {
        const lbs = (9 + (g.held ? Math.round(g.held.def.heavy ? 12 : 1) : 0) + Math.random()).toFixed(1);
        A.play('beep'); this.floater(p.cx, p.y - 24, `GOOSE: ${lbs} lb`, '#9fe29f'); use(); break;
      }
      case 'barrier': st.on = !st.on; A.play('beep', { pitch: 0.7 }); if (st.on) use(); break;
      case 'scatter': {
        st.on = true; A.play('confetti', { v: 0.4 });
        const cols = d.id === 'art_table' ? ['#e06666', '#6fa8dc', '#f6d55c', '#93c47d'] : ['#c9a46e', '#e8c98a', '#6fa8dc', '#e06666'];
        this.burst(p.cx, p.cy, 14, 20, cols, { kind: 'confetti', max: 120, stay: true });
        for (let i = 0; i < 8; i++) this.decal('scatter', p.cx + rnd(-40, 40), p.y + p.h + rnd(0, 30), { color: cols[i % cols.length], src: p.uid });
        for (const n of this.npcs) if (n.beh === 'patient' && U.dist(n.x, n.y, p.cx, p.cy) < 140) n.laugh();
        use(); break;
      }
      case 'splash': {
        A.play('splash');
        this.burst(p.cx, p.cy, 10, 18, ['#9fd3f0', '#ffffff'], { kind: 'drop', max: 120 });
        this.wetArea(g.x, g.y, 0.45, PUDDLE.water, 1);
        for (const n of this.npcs) { const dd = U.dist(n.x, n.y, p.cx, p.cy); if (dd > 100) continue; if (n.beh === 'patient') n.laugh(); else n.startle([p.cx, p.cy], false); }
        use(); break;
      }
      case 'alarm': this.carAlarm(p); break;
      case 'sprinkler': st.on = !st.on; st.t = st.on ? 9 : 0; A.play(st.on ? 'spray' : 'drop'); if (st.on) { st.onT = 0; use(); } break;
      case 'walkway': {
        A.play('beep', { pitch: 0.8 });
        if (!st.on && !st.rev) { st.rev = true; st.dir = -(st.dir || 1); this.floater(p.cx, p.y - 16, 'REVERSE!', '#f1c232'); use(); } // only reversing counts for tasks
        else if (!st.on) { st.on = true; this.floater(p.cx, p.y - 16, 'EMERGENCY STOP', '#ff9b9b'); }
        else { st.on = false; st.rev = false; this.floater(p.cx, p.y - 16, 'Walkway restarted', '#9fe29f'); }
        break;
      }
      case 'elevator': {
        if (!this.exitOpen) { A.play('error'); this.floater(p.cx, p.y - 30, 'Finish the Care Plan first!', '#ff9b9b'); }
        else this.finish(true);
        break;
      }
      default: break;
    }
  };
  W.carAlarm = function (p) {
    const st = p.state, A = CG.Audio;
    if (st.on) return;
    st.on = true; st.t = 7; st.onT = 0;
    A.play('alarm', { v: U.clamp(1.2 - U.dist(p.cx, p.cy, this.goose.x, this.goose.y) / 700, 0.15, 1) }); this.shake = Math.max(this.shake, 0.6);
    this.floater(p.cx, p.y - 30, 'WEEOO WEEOO!', '#ff6b6b');
    this.hearSound(p.cx, p.cy, 420, 'alarm');
    for (const n of this.npcs) { const dd = U.dist(n.x, n.y, p.cx, p.cy); if (dd > 140) continue; if (n.beh === 'patient') n.laugh(); else n.startle([p.cx, p.cy], true); }
    this.emit('alarm', { prop: p.def.id, x: p.cx, y: p.cy, key: 'alarm:' + p.uid });
    this.emit('use', { prop: p.def.id, x: p.cx, y: p.cy, key: 'use:' + p.uid });
  };
  W.doPage = function (p, g) {
    const A = CG.Audio;
    if (p.state.t > 0) return;
    p.state.t = 3;
    A.play('page'); setTimeout(() => A.play('honkBig', { v: 0.8 }), 450);
    this.floater(p.cx, p.y - 40, '📢 "HONK HONK. CODE GOOSE."', '#ffe08a');
    this.emit('page', { x: p.cx, y: p.cy, key: 'page' });
    this.emit('use', { prop: p.def.id, x: p.cx, y: p.cy, key: 'use:' + p.uid });
    for (const n of this.npcs) {
      if (n.beh === 'patient') { if (Math.random() < 0.6) n.laugh(); continue; }
      if (n.isStaff()) { if (Math.random() < 0.4) this.say(n, ['Was that... the overhead page?', 'Did someone just honk on the PA?', 'Code... Goose?'][(Math.random() * 3) | 0], 2.2); if (U.dist(n.x, n.y, p.cx, p.cy) < 400 && Math.random() < 0.5) n.investigate(p.cx, p.cy + 20, 'page'); }
    }
  };

  // ---------------- honk / flap / steps ----------------
  W.onHonk = function (x, y, R, big, g) {
    for (const n of this.npcs) {
      const d = U.dist(n.x, n.y, x, y);
      if (d > R) continue;
      if (d > R * 0.5 && !CG.Path.los(this.map, x, y, n.x, n.y)) continue;
      if (n.beh === 'patient') { n.laugh(); continue; }
      if (n.state === 'seated' && n.beh === 'visitor') { n.startle([x, y], big); continue; }
      const st = n.startle([x, y], big);
      if (!st && n.isStaff() && n.state !== 'chase') { n.a = Math.atan2(y - n.y, x - n.x); }
    }
    this.hearSound(x, y, R * 1.7, 'honk');
    // honking into a PA / speakerphone / podium
    for (const p of this.props) if (p.def.interact === 'pa' && this.distToProp(p, x, y) < 46) { this.doPage(p, g); break; }
    for (const p of this.props) if (p.def.interact === 'aquarium' && this.distToProp(p, x, y) < 60) p.state.t = 2;
    if (big) for (const p of this.props) if (p.def.interact === 'alarm' && this.distToProp(p, x, y) < 40) this.carAlarm(p);
    // big honks knock over very light things
    if (big) for (const d of this.dyns) if (!d.broken && !d.toppled && d.def.topple && d.mass <= 0.35 && U.dist(d.x, d.y, x, y) < 50) this.toppleDyn(d, Math.atan2(d.y - y, d.x - x), 'honk');
  };
  W.gooseFlap = function (g) {
    CG.Audio.play('whoosh', { v: 0.5 });
    this.burst(g.x, g.y, 14, 4, ['#ffffff', '#eeeeee'], { kind: 'feather', min: 20, max: 70, life: 1.5 });
    for (const d of this.dyns) {
      if (d.broken || d.stuck) continue;
      const dist = U.dist(d.x, d.y, g.x, g.y) - d.r;
      if (dist > 26) continue;
      const a = Math.atan2(d.y - g.y, d.x - g.x);
      if (d.def.spill && d.def.push && !d.toppled) { this.toppleDyn(d, a, 'flap'); continue; }
      if (d.def.topple && !d.toppled) { this.toppleDyn(d, a, 'flap'); continue; }
      if (d.def.brk) { this.breakDyn(d, a); continue; }
      d.vx += Math.cos(a) * 120 / d.mass; d.vy += Math.sin(a) * 120 / d.mass;
    }
    for (const it of this.items) if (it.state === 'floor' && !it.nested && U.dist(it.x, it.y, g.x, g.y) < 40) { const a = Math.atan2(it.y - g.y, it.x - g.x); it.vx += Math.cos(a) * 120; it.vy += Math.sin(a) * 120; it.vz = 80; }
  };
  W.onGooseStep = function (g) {
    for (const it of this.items) {
      if (it.state !== 'floor' || it.def.id !== 'bubble_wrap') continue;
      if (U.dist2(it.x, it.y, g.x, g.y) < 16 * 16) this.popWrap(it);
    }
  };
  W.popWrap = function (it) {
    if ((it.pops || 0) >= 8 || this.time - (it.popT || -9) < 0.25) return;
    it.pops = (it.pops || 0) + 1; it.popT = this.time;
    CG.Audio.play('pop');
    this.emit('pop', { x: it.x, y: it.y, key: 'pop' });
    for (const n of this.npcs) if (n.isStaff() && U.dist(n.x, n.y, it.x, it.y) < 70 && Math.random() < 0.4) n.startle([it.x, it.y], false);
  };

  // ---------------- dynamic objects ----------------
  W.toppleDyn = function (d, ang, why) {
    if (d.toppled || d.broken) return;
    const A = CG.Audio;
    if (d.def.spill) {
      // spilling things (mop bucket)
      d.toppled = true; d.angle = ang; A.play('splash');
      this.wetArea(d.x + Math.cos(ang) * 18, d.y + Math.sin(ang) * 18, 0.9, PUDDLE.water, 1);
      this.emit('spill', { prop: d.def.id, x: d.x, y: d.y, key: 'spill:' + d.uid });
      this.emit('break', { prop: d.def.id, tags: d.def.tags, val: d.def.val || 30, x: d.x, y: d.y, src: 'dyn' + d.uid, key: 'break:' + d.uid + ':' + (d.restoredT || 0) });
      return;
    }
    d.toppled = true; d.angle = ang; d.toppleT = 0;
    A.play('thud');
    if (d.def.fx) this.burst(d.x, d.y, 10, 10, FX_COLORS[d.def.fx] || ['#fff'], { kind: d.def.fx === 'paper' ? 'paper' : 'bit', stay: true });
    if (d.def.fx === 'paper') for (let i = 0; i < 4; i++) this.decal('paper', d.x + rnd(-24, 24), d.y + rnd(-16, 16));
    this.emit('break', { prop: d.def.id, tags: d.def.tags, val: d.def.val || 15, x: d.x, y: d.y, src: 'dyn' + d.uid, key: 'break:' + d.uid + ':' + (d.restoredT || 0) });
    this.hearSound(d.x, d.y, 180, 'crash');
  };
  W.breakDyn = function (d, ang) {
    if (d.broken) return;
    const A = CG.Audio;
    if (d.def.topple && !d.def.brk) { this.toppleDyn(d, ang || 0, 'break'); return; }
    d.broken = true; d.vx = d.vy = 0;
    if (d.dragBy) { d.dragBy.drag = null; d.dragBy = null; }
    const fx = d.def.fx || 'ceramic';
    A.play(fx === 'glass' ? 'glass' : fx === 'splat' ? 'splash' : 'crash');
    this.shake = Math.max(this.shake, 0.35);
    this.burst(d.x, d.y, 12, 16, FX_COLORS[fx] || FX_COLORS.ceramic, { stay: true });
    this.decal(fx === 'splat' ? 'splat' : 'shards', d.x, d.y, { color: (FX_COLORS[fx] || ['#ddd'])[0], r: d.r + 4 });
    if (d.def.spill) { this.wetArea(d.x, d.y, 0.8, d.def.id === 'coffee_pot' ? PUDDLE.coffee : d.def.id === 'cider_tower' ? PUDDLE.cider : PUDDLE.water, 1); this.emit('spill', { prop: d.def.id, x: d.x, y: d.y, key: 'spill:' + d.uid }); }
    if (d.def.light) { /* a lamp going out */ }
    this.emit('break', { prop: d.def.id, tags: d.def.tags, val: d.def.val || 30, x: d.x, y: d.y, key: 'break:' + d.uid });
    this.hearSound(d.x, d.y, 240, 'crash');
    for (const n of this.npcs) if (n.beh === 'patient' && U.dist(n.x, n.y, d.x, d.y) < 150 && Math.random() < 0.5) n.laugh();
  };
  W.mriCenter = function () {
    if (this._mri === undefined) { const p = this.props.find((q) => q.def.id === 'mri'); this._mri = p || null; }
    return this._mri;
  };
  W.updateDyns = function (dt) {
    const g = this.goose, mri = this.mriCenter();
    for (const d of this.dyns) {
      if (d.broken) continue;
      d.wobble = Math.max(0, (d.wobble || 0) - dt * 2);
      if (d.stuck) {
        d.x = U.lerp(d.x, d.stuckX, 0.2); d.y = U.lerp(d.y, d.stuckY, 0.2);
        d.stuckT = (d.stuckT || 0) + dt;
        const mri = this.mriCenter();
        if (d.stuckT > 30 && mri) { const [fx, fy] = this.propFront(mri); d.stuck = false; d.stuckT = 0; d.magnetImmune = this.time + 1e9; d.x = fx + rnd(-30, 30); d.y = fy + d.r + 6; this.resolve(d, d.r, 'dyn'); }
        continue;
      }
      // MRI magnet
      if (mri && d.def.tags.includes('metal') && !(d.magnetImmune > this.time)) {
        const dist = U.dist(d.x, d.y, mri.cx, mri.cy);
        if (dist < 7 * T && this.map.roomAtPx(d.x, d.y) === this.map.rooms[mri.room]) {
          const f = 900 / Math.max(30, dist);
          d.vx += (mri.cx - d.x) / dist * f * dt * 60 / d.mass; d.vy += (mri.cy - d.y) / dist * f * dt * 60 / d.mass;
          if (this.distToProp(mri, d.x, d.y) < d.r + 5) this.magnetize(d, mri, 'dyn');
        }
      }
      // goose contact
      const gd = U.dist(g.x, g.y, d.x, d.y), m = g.r + d.r;
      if (gd < m && gd > 0.01 && g.drag !== d) {
        const ux = (d.x - g.x) / gd, uy = (d.y - g.y) / gd;
        const gs = Math.hypot(g.vx, g.vy);
        if ((d.def.topple || d.def.brk) && !d.def.push && gs > 105 && !d.toppled) { this.breakDyn(d, Math.atan2(uy, ux)); continue; }
        if (d.def.topple && d.def.push && gs > 150 && !d.toppled) this.toppleDyn(d, Math.atan2(uy, ux), 'ram');
        if (d.def.push || d.toppled) {
          const push = (m - gd);
          d.x += ux * push * 0.7; d.y += uy * push * 0.7; g.x -= ux * push * 0.3; g.y -= uy * push * 0.3;
          d.vx += ux * gs * 0.25 / d.mass; d.vy += uy * gs * 0.25 / d.mass;
        } else { g.x -= ux * (m - gd); g.y -= uy * (m - gd); }
      }
      // integrate
      const fr = d.toppled ? 6 : d.def.push ? 2.6 : 8;
      d.vx -= d.vx * Math.min(1, fr * dt); d.vy -= d.vy * Math.min(1, fr * dt);
      const sp = Math.hypot(d.vx, d.vy);
      if (sp > 2) {
        const hit = this.moveCircle(d, d.vx * dt, d.vy * dt, d.r, 'dyn');
        if (hit) {
          if (sp > 170 && (d.def.brk || d.def.topple)) { this.breakDyn(d, Math.atan2(d.vy, d.vx)); continue; }
          if (sp > 120) CG.Audio.play('thud', { v: Math.min(1, sp / 300) });
          d.vx *= -0.3; d.vy *= -0.3;
        }
        if (d.def.push) d.angle += U.angDiff(d.angle, Math.atan2(d.vy, d.vx)) * Math.min(1, dt * 4);
      }
      // NPC contact
      for (const n of this.npcs) {
        const nd = U.dist(n.x, n.y, d.x, d.y), mm = n.r + d.r;
        if (nd >= mm || nd < 0.01) continue;
        const ux = (n.x - d.x) / nd, uy = (n.y - d.y) / nd;
        if (sp > 130 && n.beh !== 'patient' && n.state !== 'seated') { n.startle([d.x, d.y], true); if (n.beh !== 'dog' && Math.random() < 0.35) n.slip('bump'); }
        if (n.seat || n.state === 'seated' || n.beh === 'patient') { d.x -= ux * (mm - nd); d.y -= uy * (mm - nd); d.vx *= 0.3; d.vy *= 0.3; }
        else { n.x += ux * (mm - nd) * 0.6; n.y += uy * (mm - nd) * 0.6; d.x -= ux * (mm - nd) * 0.4; d.y -= uy * (mm - nd) * 0.4; this.resolve(n, n.r, 'npc'); }
      }
      // zone change → push events
      const room = this.map.roomAtPx(d.x, d.y);
      if (room && room.idx !== d.zone) {
        d.zone = room.idx;
        if (d.dragBy || (sp > 30 && U.dist(g.x, g.y, d.x, d.y) < 160)) this.emit('push', { prop: d.def.id, zone: room.id, x: d.x, y: d.y, key: 'push:' + d.uid + ':' + room.idx });
      }
      // staff stand toppled things back up
      if (d.toppled && !d.fixer && d.def.topple && !d.def.spill && this.time - (d.toppleAt || (d.toppleAt = this.time)) > 6) {
        const n = this.nearestNpc(d.x, d.y, 6 * T, (n) => n.isStaff() && n.role.fixer && (n.state === 'idle' || n.state === 'walk'));
        if (n) n.fixDynamic(d);
        d.toppleAt = this.time;
      }
      if (!d.toppled) d.toppleAt = 0;
    }
    // dyn ↔ dyn
    for (let i = 0; i < this.dyns.length; i++) {
      const a = this.dyns[i]; if (a.broken) continue;
      for (let j = i + 1; j < this.dyns.length; j++) {
        const b = this.dyns[j]; if (b.broken) continue;
        const d = U.dist(a.x, a.y, b.x, b.y), m = a.r + b.r;
        if (d >= m || d < 0.01) continue;
        const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
        const rel = Math.hypot(a.vx - b.vx, a.vy - b.vy);
        if (rel > 120) {
          if (b.def.brk || b.def.topple && !b.toppled) { (b.def.brk ? this.breakDyn(b, Math.atan2(uy, ux)) : this.toppleDyn(b, Math.atan2(uy, ux), 'hit')); }
          if (a.def.brk && rel > 180) this.breakDyn(a, Math.atan2(-uy, -ux));
        }
        const push = (m - d) / 2, ta = a.mass / (a.mass + b.mass);
        a.x -= ux * push * (1 - ta) * 2; a.y -= uy * push * (1 - ta) * 2; b.x += ux * push * ta * 2; b.y += uy * push * ta * 2;
        const avx = (a.vx * a.mass + b.vx * b.mass) / (a.mass + b.mass), avy = (a.vy * a.mass + b.vy * b.mass) / (a.mass + b.mass);
        a.vx = U.lerp(a.vx, avx, 0.5); a.vy = U.lerp(a.vy, avy, 0.5); b.vx = U.lerp(b.vx, avx, 0.5); b.vy = U.lerp(b.vy, avy, 0.5);
      }
    }
  };
  W.magnetize = function (obj, mri, kind) {
    if (obj.stuck) return;
    obj.stuck = true;
    const k = (mri.stuckN = (mri.stuckN || 0) + 1);
    const ang = k * 2.4;
    obj.stuckX = mri.cx + Math.cos(ang) * mri.w * 0.25; obj.stuckY = mri.cy + Math.sin(ang) * mri.h * 0.18;
    CG.Audio.play('clang'); CG.Audio.play('magnet');
    this.shake = Math.max(this.shake, 0.5);
    if (kind === 'dyn') { obj.vx = obj.vy = 0; if (obj.dragBy) { obj.dragBy.drag = null; obj.dragBy = null; } this.emit('magnet', { prop: obj.def.id, x: obj.x, y: obj.y, key: 'magnet:' + obj.uid }); }
    else { obj.state = 'stuck'; this.emit('magnet', { item: obj.def.id, x: obj.x, y: obj.y, key: 'magnet:' + obj.uid }); }
    for (const n of this.npcs) if (n.role.id === 'mri_tech' && U.dist(n.x, n.y, mri.cx, mri.cy) < 400) { this.say(n, ['NOOOO! The magnet!', 'That is going to cost SO much to quench!', 'Not again!'][(Math.random() * 3) | 0], 2.4); n.setEmote('‼', 1.5); }
  };

  // ---------------- items ----------------
  W.itemNeeded = function (id) {
    const has = (v) => v === id || (Array.isArray(v) && v.includes(id));
    const def = CG.ITEMS[id] || {};
    for (const t of this.tasks.list) {
      if (t.done || !t.m) continue;
      if (has(t.m.item) || has(t.m.holds)) return true;
      // tasks that need a kind of item rather than a named one: a blade to cut, something to bonk with, a banana to peel
      if (t.ev === 'cut' && def.tool === 'cut') return true;
      if (t.ev === 'bonk' && def.tool === 'bonk') return true;
      if (t.ev === 'slip' && t.m.cause === 'banana' && (id === 'banana' || id === 'banana_peel')) return true;
    }
    for (const n of this.npcs) if (n.beh === 'patient' && n.wishes.includes(id)) return true;
    if ((id === 'keycard' || id === 'key_ring') && this.doors.length) return true;
    return false;
  };
  W.updateRespawns = function () {
    const q = this.respawnQ; if (!q || !q.length) return;
    for (let i = q.length - 1; i >= 0; i--) {
      if (this.time < q[i].t) continue;
      const r = q.splice(i, 1)[0];
      if (this.items.some((it) => it.def.id === r.id && !['gone', 'sunk', 'fly'].includes(it.state))) continue; // another copy is still around
      const it = this.spawnItem(r.id, r.x, r.y, { home: true, z: 30, vz: 60 });
      if (it) this.floater(r.x, r.y - 30, 'A spare ' + it.def.name.toLowerCase() + ' turned up', '#bfe3ff');
    }
  };
  W.updateItems = function (dt) {
    this.updateRespawns();
    const mri = this.mriCenter(), g = this.goose;
    const items = this.items;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      // a needed item that leaves play (shredded, sunk, floated away) comes back as a spare, so a floor can't soft-lock
      if ((it.state === 'gone' || it.state === 'sunk') && !it.respawnQueued && !it.wished && it.home && it.home.room >= 0 && this.itemNeeded(it.def.id)) {
        it.respawnQueued = true; (this.respawnQ = this.respawnQ || []).push({ id: it.def.id, x: it.home.x, y: it.home.y, t: this.time + 12 });
      }
      if (it.state === 'gone') { items.splice(i, 1); continue; }
      if (it.beep > 0) {
        it.beep -= dt; it.beepAcc = (it.beepAcc || 0) + dt;
        if (it.beepAcc > 1.2) { it.beepAcc = 0; CG.Audio.play('beep', { v: 0.6 }); const bx = it.holder ? it.holder.x : it.x, by = it.holder ? it.holder.y : it.y; this.hearSound(bx, by, 240, 'beep'); }
      }
      // metal items near the MRI
      if (mri && it.def.tags.includes('metal') && it.state !== 'stuck' && !it.nested && !(it.magnetImmune > this.time)) {
        const hx = it.holder ? it.holder.x : it.x, hy = it.holder ? it.holder.y : it.y;
        const dist = U.dist(hx, hy, mri.cx, mri.cy);
        if (dist < 5.5 * T && this.map.roomAtPx(hx, hy) === this.map.rooms[mri.room] && (it.state === 'floor' || it.holder === g || it.holder && it.holder.beh)) {
          if (it.holder === g) { g.held = null; it.holder = null; it.state = 'floor'; CG.Audio.play('zip'); this.floater(g.x, g.y - 50, 'YOINK', '#bfe3ff'); }
          else if (it.holder) { it.holder.held = null; if (it.holder.carryBack === it) it.holder.carryBack = null; it.holder = null; it.state = 'floor'; }
          const f = 700 / Math.max(20, dist);
          it.vx += (mri.cx - it.x) / dist * f * dt * 60; it.vy += (mri.cy - it.y) / dist * f * dt * 60; it.z = Math.max(it.z, 12);
          if (this.distToProp(mri, it.x, it.y) < 12) { this.magnetize(it, mri, 'item'); continue; }
        }
      }
      if (it.state === 'stuck') {
        it.x = U.lerp(it.x, it.stuckX, 0.3); it.y = U.lerp(it.y, it.stuckY, 0.3); it.z = 26;
        // after a while the techs prise it off the magnet and it clatters to the floor in front of the scanner
        it.stuckT = (it.stuckT || 0) + dt;
        if (it.stuckT > 25 && mri) { const [fx, fy] = this.propFront(mri); it.state = 'floor'; it.stuck = false; it.stuckT = 0; it.magnetImmune = this.time + 1e9; it.x = fx + rnd(-30, 30); it.y = fy + 14; it.z = 20; it.vz = 0; this.floater(it.x, it.y - 30, 'clatter…', '#ddd'); }
        continue;
      }
      if (it.holder) continue;
      switch (it.state) {
        case 'floor': {
          if (it.z > 0 || it.vz) { it.vz -= 700 * dt; it.z += it.vz * dt; if (it.z <= 0) { it.z = 0; it.vz = Math.abs(it.vz) > 80 ? -it.vz * 0.35 : 0; if (it.vz) CG.Audio.play('drop', { v: 0.3 }); } }
          if (it.vx || it.vy) {
            const fr = it.z > 0 ? 0.5 : 6; it.vx -= it.vx * Math.min(1, fr * dt); it.vy -= it.vy * Math.min(1, fr * dt);
            if (Math.abs(it.vx) + Math.abs(it.vy) < 3) { it.vx = it.vy = 0; }
            else this.moveCircle(it, it.vx * dt, it.vy * dt, 5, 'dyn');
          }
          if (it.def.id === 'bubble_wrap') for (const n of this.npcs) if (n.moving > 10 && U.dist2(n.x, n.y, it.x, it.y) < 14 * 14) this.popWrap(it);
          // NPC dog picks up stuff the goose left lying around? no — leave it.
          break;
        }
        case 'float': it.bob += dt; it.z = Math.sin(it.bob * 2) * 2; break;
        case 'sunk': it.z = -4; break;
        case 'fly': it.z += it.vz * dt; it.vz = Math.min(it.vz + 30 * dt, 90); it.x += it.vx * dt; it.y += it.vy * dt; if (it.z > 520) it.state = 'gone'; break;
        case 'tube': {
          it.tubeT -= dt;
          if (it.tubeT <= 0) {
            const p = it.dest; const [fx, fy] = this.propFront(p);
            it.state = 'floor'; it.x = fx; it.y = fy; it.z = 24; it.vz = 120; it.vx = 0; it.vy = 60;
            p.state.t = 0.6; CG.Audio.play('whoosh', { v: 0.6 }); this.floater(p.cx, p.y - 30, 'FWOOMP', '#bfe3ff');
          }
          break;
        }
        case 'inside': {
          it.insideT -= dt;
          if (it.insideT <= 0) { const p = it.inside; const [fx, fy] = this.propFront(p); it.state = 'floor'; it.x = fx; it.y = fy; it.z = 16; it.vz = 100; it.vy = 40; it.inside = null; this.floater(p.cx, p.y - 30, 'Spotless!', '#bfe3ff'); }
          break;
        }
      }
    }
  };

  // ---------------- props over time ----------------
  W.updateProps = function (dt) {
    const g = this.goose;
    for (const p of this.props) {
      const st = p.state, d = p.def;
      if (d.interact === 'walkway' && !st.on) {
        const v = 75 * (st.dir || 1) * dt;
        const inside = (o) => o.x > p.x && o.x < p.x + p.w && o.y > p.y && o.y < p.y + p.h;
        if (inside(g)) this.moveCircle(g, v, 0, g.r, 'goose');
        for (const n of this.npcs) if (inside(n) && n.state !== 'seated') this.moveCircle(n, v, 0, n.r, 'npc');
        for (const it of this.items) if (it.state === 'floor' && !it.holder && inside(it)) it.x += v;
      }
      if (d.interact === 'alarm' && !st.on) {
        // bumping into a car (fast goose, or anything pushed into it) sets the alarm off
        st.bumpCheck = (st.bumpCheck || 0) - dt;
        if (st.bumpCheck <= 0) {
          st.bumpCheck = 0.1;
          const sp = Math.max(Math.hypot(g.vx || 0, g.vy || 0), g.impactSp || 0); // speed just before the bump
          if (sp > 80 && this.distToProp(p, g.x, g.y) < g.r + 4) this.carAlarm(p);
          else for (const dd of this.dyns) if (dd.dragBy && sp > 50 && this.distToProp(p, dd.x, dd.y) < dd.r + 4) { this.carAlarm(p); break; }
        }
      }
      if (st.t > 0) { st.t -= dt; if (st.t <= 0) { st.t = 0; if (d.interact === 'spin' || d.interact === 'copier' || d.interact === 'phone') st.on = false; } }
      st.wobble = Math.max(0, (st.wobble || 0) - dt * 2);
      if (!st.on) continue;
      st.onT += dt;
      if (d.interact === 'faucet') {
        const [fx, fy] = this.propFront(p);
        st.acc = (st.acc || 0) + dt;
        if (st.acc > 0.4) { st.acc = 0; const k = d.id === 'coffee_urn' ? 3 : d.id === 'soda_fountain' ? 4 : 0; this.wetArea(fx, fy, 0.18, k, st.onT > 6 ? 1 : 0); if (Math.random() < 0.3) CG.Audio.play('water', { v: 0.25 }); }
        if (Math.random() < dt * 12) this.particles.push({ kind: 'drop', x: fx + rnd(-4, 4), y: fy - 6, z: 14, vx: rnd(-10, 10), vy: rnd(0, 20), vz: 0, life: 0.4, t: 0, color: '#9fd3f0', size: 2 });
      }
      if (d.interact === 'copier' && Math.random() < dt * 3) { const [fx, fy] = this.propFront(p); this.decal('paper', fx + rnd(-26, 26), fy + rnd(-4, 22), { src: p.uid }); this.particles.push({ kind: 'paper', x: p.cx, y: p.cy, z: 26, vx: rnd(-50, 50), vy: rnd(10, 60), vz: rnd(60, 140), life: 1, t: 0, color: '#ffffff', size: 4 }); }
      if (d.interact === 'phone' && Math.random() < dt * 2) CG.Audio.play('ring', { v: 0.4 });
      if (d.interact === 'alarm') { st.acc = (st.acc || 0) + dt; if (st.acc > 1.4) { st.acc = 0; CG.Audio.play('alarm', { v: U.clamp(0.8 - U.dist(p.cx, p.cy, this.goose.x, this.goose.y) / 800, 0.05, 0.6) }); this.hearSound(p.cx, p.cy, 300, 'alarm'); } if (st.t <= 0) st.on = false; }
      if (d.interact === 'sprinkler') {
        st.acc = (st.acc || 0) + dt;
        const R = 70;
        if (st.acc > 0.5) {
          st.acc = 0; const a = st.onT * 3;
          this.wetArea(p.cx + Math.cos(a) * R * 0.6, p.cy + Math.sin(a) * R * 0.5, 0.25, PUDDLE.water, 0);
          for (const n of this.npcs) { if (U.dist(n.x, n.y, p.cx, p.cy) > R) continue; if (n.beh === 'patient') n.laugh(); else if (!['startled', 'slipped', 'chase'].includes(n.state) && n.startle([p.cx, p.cy], false)) { this.emit('soak', { role: n.role.id, x: n.x, y: n.y, key: 'soak:' + n.seed }); } }
        }
        if (Math.random() < dt * 20) { const a = Math.random() * U.TAU, r = Math.random() * R; this.particles.push({ kind: 'drop', x: p.cx + Math.cos(a) * r, y: p.cy + Math.sin(a) * r * 0.7, z: 20, vx: 0, vy: 0, vz: -20, life: 0.5, t: 0, color: '#bfe3ff', size: 2 }); }
        if (st.t <= 0) st.on = false;
      }
      // fix assignment
      if (FIXABLE.has(d.interact) && !st.fixer && st.onT > 3) {
        st.fixCheck = (st.fixCheck || 0) - dt;
        if (st.fixCheck <= 0) {
          st.fixCheck = 1.5;
          let best = null, bd = 14 * T;
          for (const n of this.npcs) {
            if (!n.isStaff() || !n.role.fixer || !['idle', 'walk', 'return'].includes(n.state)) continue;
            const dd = U.dist(n.x, n.y, p.cx, p.cy); if (dd < bd && (n.zones.has(p.room) || dd < 6 * T)) { bd = dd; best = n; }
          }
          if (best) best.fix(p);
        }
      }
    }
  };

  // ---------------- doors ----------------
  W.updateDoors = function (dt) {
    const g = this.goose;
    for (const d of this.doors) {
      let want = false;
      for (const n of this.npcs) { if (Math.abs(n.x - d.cx) < 44 + (d.x2 - d.x) / 2 && Math.abs(n.y - d.cy) < 44 + (d.y2 - d.y) / 2) { want = true; break; } }
      const gNear = Math.abs(g.x - d.cx) < 50 + (d.x2 - d.x) / 2 && Math.abs(g.y - d.cy) < 50 + (d.y2 - d.y) / 2;
      if (gNear && g.held && g.held.def.tags.includes('key')) { want = true; if (!d.keyed) { d.keyed = true; CG.Audio.play('beep', { pitch: 1.2 }); this.floater(d.cx, d.cy - 30, 'ACCESS GRANTED', '#9fe29f'); } }
      // never crush the goose
      if (g.x + g.r > d.x && g.x - g.r < d.x2 && g.y + g.r > d.y && g.y - g.r < d.y2 && d.open > 0.3) want = true;
      const prev = d.open;
      d.open = U.approach(d.open, want ? 1 : 0, dt * 3.5);
      if (prev < 0.05 && d.open >= 0.05) CG.Audio.play('zip', { v: 0.25, pitch: 0.6 });
      if (!gNear) d.keyed = false;
    }
  };

  // ---------------- fx bookkeeping ----------------
  W.updateFx = function (dt) {
    const ps = this.particles;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i]; p.t += dt;
      if (p.t >= p.life) {
        if (p.stay && (p.kind === 'confetti' || p.kind === 'bit' || p.kind === 'paper' || p.kind === 'card')) this.decal('fleck', p.x, p.y, { color: p.color, r: p.size, kind2: p.kind });
        ps.splice(i, 1); continue;
      }
      if (p.kind === 'ring') { p.r += dt * (p.mega ? 520 : p.big ? 300 : 200); continue; }
      if (p.kind === 'heart' || p.kind === 'note') { p.y += p.vy * dt; p.x += (p.vx || 0) * dt + Math.sin(p.t * 6) * 0.3; continue; }
      if (p.kind === 'balloon') { p.z += p.vz * dt; p.x += p.vx * dt; continue; }
      if (p.kind === 'steam') { p.z += p.vz * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.size += dt * 8; continue; }
      if (p.kind === 'feather') { p.vz = Math.max(p.vz - 200 * dt, -25); }
      else if (p.kind === 'confetti' || p.kind === 'paper' || p.kind === 'card') { p.vz = Math.max(p.vz - 400 * dt, -60); p.vx *= 1 - dt * 1.5; p.vy *= 1 - dt * 1.5; }
      else if (p.kind === 'foam') { p.vz -= 200 * dt; p.vx *= 1 - dt * 3; p.vy *= 1 - dt * 3; p.size += dt * 3; }
      else p.vz -= 650 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rot = (p.rot || 0) + (p.vr || 0) * dt;
      if (p.z <= 0) { p.z = 0; p.vz = 0; p.vx *= 0.6; p.vy *= 0.6; if (p.kind === 'bit' || p.kind === 'confetti' || p.kind === 'card' || p.kind === 'paper') p.vr = 0; }
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) { const f = this.floaters[i]; f.t += dt; if (f.t > 1.5) this.floaters.splice(i, 1); }
    for (let i = this.toasts.length - 1; i >= 0; i--) { const f = this.toasts[i]; f.t += dt; if (f.t > (f.kind === 'clear' ? 7 : 4.5)) this.toasts.splice(i, 1); }
    if (this.roomBanner) { this.roomBanner.t += dt; if (this.roomBanner.t > 2.5) this.roomBanner = null; }
  };
})();
