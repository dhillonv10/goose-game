/* CODE GOOSE — the goose: controls, physics, actions, procedural 3/4 rendering */
(function () {
  'use strict';
  const CG = window.CG;
  const U = CG.U, T = U.T;

  class Goose {
    constructor(w, x, y) {
      this.w = w; this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.r = 10;
      this.a = Math.PI / 2; this.ck = 0; this.flapK = 0; this.flapping = false; this.crouch = false;
      this.honkT = 0; this.honkCool = 0; this.peckT = 0; this.useCool = 0; this.walk = 0; this.stepAcc = 0;
      this.held = null; this.drag = null; this.stun = 0; this.room = null; this.lightOn = false;
      this.lastTrailTile = -1; this.lastTrailPt = null; this.speed = 0;
    }
    get disguised() { return !!(this.held && this.held.def.tags.includes('disguise')); }
    beak(d) { d = d === undefined ? 20 : d; return [this.x + Math.cos(this.a) * d, this.y + Math.sin(this.a) * d]; }
    knock(ang, power, stun) { this.vx = Math.cos(ang) * power; this.vy = Math.sin(ang) * power; this.stun = Math.max(this.stun, stun || 0.3); }

    update(dt) {
      const I = CG.Input, w = this.w;
      this.stun = Math.max(0, this.stun - dt);
      this.honkCool = Math.max(0, this.honkCool - dt); this.useCool = Math.max(0, this.useCool - dt);
      this.honkT = Math.max(0, this.honkT - dt); this.peckT = Math.max(0, this.peckT - dt);
      const crouch = I.down('crouch'), flap = I.down('flap'), run = I.down('run') && !crouch;
      this.crouch = crouch; this.ck = U.approach(this.ck, crouch ? 1 : 0, dt * 6);
      const wasFlap = this.flapping; this.flapping = flap; this.flapK = U.approach(this.flapK, flap ? 1 : 0, dt * 9);
      let max = crouch ? 68 : run ? 190 : 118;
      if (this.held && this.held.def.heavy) max *= 0.68;
      if (this.drag) max *= 0.6;
      if (this.stun > 0) max = 0;
      this.running = run && max > 150;
      const wet = w.wetAtPx(this.x, this.y) > 0.3;
      const acc = this.stun > 0 ? 3 : wet ? 2.4 : 14;
      this.vx += (I.axis.x * max - this.vx) * Math.min(1, dt * acc);
      this.vy += (I.axis.y * max - this.vy) * Math.min(1, dt * acc);
      const sp = (this.speed = Math.hypot(this.vx, this.vy));
      if (this.drag) {
        const d = this.drag; this.a = Math.atan2(d.y - this.y, d.x - this.x);
      } else if (sp > 8 && this.stun <= 0) {
        this.a += U.angDiff(this.a, Math.atan2(this.vy, this.vx)) * Math.min(1, dt * 14);
      }
      const ox = this.x, oy = this.y;
      if (sp > 80) { this.impactSp = sp; this.impactT = 0.2; } else if ((this.impactT -= dt) <= 0) this.impactSp = 0;
      if (w.moveCircle(this, this.vx * dt, this.vy * dt, this.r, 'goose') && dt > 0) {
        // pressed against a wall: keep only the speed we actually moved with (no phantom footsteps / ramming)
        const rvx = (this.x - ox) / dt, rvy = (this.y - oy) / dt;
        if (Math.abs(rvx) < Math.abs(this.vx)) this.vx = rvx;
        if (Math.abs(rvy) < Math.abs(this.vy)) this.vy = rvy;
        this.speed = Math.hypot(this.vx, this.vy);
      }
      this.walk += this.speed * dt * 0.045;
      this.stepAcc += this.speed * dt;
      if (this.stepAcc > 26) { this.stepAcc = 0; CG.Audio.play('step', { v: crouch ? 0.3 : 1 }); w.onGooseStep(this); }

      if (I.hit('honk') && this.honkCool <= 0) this.honk(flap);
      // touch: keeping HONK held is a big honk (it waits out the cooldown of the tap that started it)
      if (I.once && I.once.bighonk && this.honkCool <= 0) { I.once.bighonk = false; this.honk(true); }
      if (I.hit('grab')) { this.peckT = 0.22; w.gooseGrab(this); }
      if (I.hit('use') && this.useCool <= 0) w.gooseUse(this);
      if (flap && !wasFlap) w.gooseFlap(this);

      // dragging spring
      if (this.drag) {
        const d = this.drag, want = this.r + d.r + 6;
        const dist = U.dist(this.x, this.y, d.x, d.y);
        if (dist > want + 40 || d.broken) { this.drag.dragBy = null; this.drag = null; }
        else {
          const tx = this.x + Math.cos(this.a) * want, ty = this.y + Math.sin(this.a) * want;
          d.vx += (tx - d.x) * 14 * dt * 60 / Math.max(0.6, d.mass) * dt * 8;
          d.vy += (ty - d.y) * 14 * dt * 60 / Math.max(0.6, d.mass) * dt * 8;
          d.vx *= 0.8; d.vy *= 0.8;
        }
      }
      // carried item rides in the beak
      if (this.held) {
        const [bx, by] = this.beak(22); this.held.x = bx; this.held.y = by; this.held.z = this.headH() - 4;
        const tags = this.held.def.tags;
        if (tags.includes('trail')) this.layTrail(); else this.lastTrailPt = null;
      } else this.lastTrailPt = null;
      // room tracking → zone events
      const room = w.roomOf(this.x, this.y);
      if (room && room !== this.room) {
        this.room = room;
        w.emit('zone', { zone: room.id, disguised: this.disguised, crouch: this.crouch, item: this.held ? this.held.def.id : null, seen: w.gooseSeen(), x: this.x, y: this.y });
        w.roomBanner = { text: room.label, t: 0 };
      }
      // elevator
      const ex = w.exitProp;
      if (w.exitOpen && ex && this.x > ex.x + 4 && this.x < ex.x + ex.w - 4 && this.y < ex.y + T * 0.75) w.finish(true);
    }
    headH() { return 30 - this.ck * 14 + (this.honkT > 0 ? 3 : 0); }
    honk(big) {
      const w = this.w;
      this.honkT = 0.3; this.honkCool = 0.32; w.stats.honks++;
      CG.Audio.play(big ? 'honkBig' : 'honk');
      w.onHonk(this.x, this.y, big ? 170 : 118, big, this);
      w.particles.push({ kind: 'ring', x: this.beak(24)[0], y: this.beak(24)[1] - this.headH(), r: 6, life: 0.4, t: 0, big });
    }
    layTrail() {
      const w = this.w, tx = Math.floor(this.x / T), ty = Math.floor(this.y / T), i = ty * w.map.W + tx;
      const p = [this.x - Math.cos(this.a) * 12, this.y - Math.sin(this.a) * 12];
      if (!this.lastTrailPt) this.lastTrailPt = p;
      if (U.dist(p[0], p[1], this.lastTrailPt[0], this.lastTrailPt[1]) > 8) {
        const col = this.held.def.id === 'label_roll' ? '#fff3c4' : '#ffffff';
        w.trailSegs.push([this.lastTrailPt[0], this.lastTrailPt[1], p[0], p[1], col]);
        if (w.trailSegs.length > 3000) w.trailSegs.shift();
        this.lastTrailPt = p;
      }
      if (i !== this.lastTrailTile) {
        this.lastTrailTile = i;
        if (!w.trailGrid[i]) { w.trailGrid[i] = 1; w.emit('trail', { item: this.held.def.id, x: this.x, y: this.y, key: 'trail' }); }
      }
    }

    // ---------------- rendering ----------------
    draw(ctx, t) {
      ctx.save(); ctx.translate(this.x, this.y); ctx.scale(0.86, 0.86); ctx.translate(-this.x, -this.y);
      this.drawInner(ctx, t);
      ctx.restore();
    }
    drawInner(ctx, t) {
      const x = this.x, y = this.y, a = this.a;
      const ca = Math.cos(a), sa = Math.sin(a);
      const P = (lx, ly, h) => [x + lx * ca - ly * sa, y + (lx * sa + ly * ca) * 0.72 - h];
      const moving = Math.min(1, this.speed / 80);
      const ck = this.ck, fl = this.flapK;
      const bob = Math.sin(this.walk * U.TAU) * 1.2 * moving;
      const bodyH = 12 - ck * 3 + bob * 0.5;
      const honkX = this.honkT > 0 ? 4 : 0;
      const neckLen = 9 + ck * 7 + honkX + (this.peckT > 0 ? 6 : 0);
      const headH = this.headH() + bob - (this.peckT > 0 ? 10 : 0);
      // shadow
      U.ellipse(ctx, x, y + 1, 17 + fl * 8, 8, 'rgba(20,15,10,0.2)');
      // feet
      const sw = Math.sin(this.walk * U.TAU) * 6 * moving;
      for (const side of [-1, 1]) {
        const f = side * sw;
        // the foot swinging forward lifts off the ground and tips its toes down a little; the other stays planted
        const lift = Math.max(0, side * Math.cos(this.walk * U.TAU)) * 3.2 * moving;
        const [fx, fy] = P(f, side * 5, lift);
        const [kx, ky] = P(f * 0.5, side * 4, bodyH - 3);
        ctx.strokeStyle = '#e8891f'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy - 1); ctx.stroke();
        const toeL = 6 - lift * 0.45;
        const [t1x, t1y] = P(f + toeL, side * 5 - 3, lift * 0.6), [t2x, t2y] = P(f + toeL, side * 5 + 3, lift * 0.6);
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(t1x, t1y); ctx.lineTo(t2x, t2y); ctx.closePath();
        ctx.fillStyle = '#f29a2e'; ctx.fill(); ctx.strokeStyle = U.OUT; ctx.lineWidth = 1; ctx.stroke();
        if (side === 1) { ctx.fillStyle = '#3d85c6'; ctx.fillRect(kx - 2.5, ky + 2, 5, 3); } // hospital wristband
      }
      const drawBody = () => {
        ctx.save(); ctx.translate(x, y - bodyH); ctx.scale(1, 0.72); ctx.rotate(a);
        // tail
        ctx.beginPath(); ctx.moveTo(-13, -4); ctx.lineTo(-23, -2); ctx.lineTo(-22, 3); ctx.lineTo(-13, 5); ctx.closePath();
        ctx.fillStyle = '#d9d5cc'; ctx.fill(); ctx.strokeStyle = U.OUT; ctx.lineWidth = 1.5; ctx.stroke();
        // body
        ctx.beginPath(); ctx.ellipse(0, 0, 16, 11.5, 0, 0, U.TAU); ctx.fillStyle = '#fbfaf6'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(-3, 3, 11, 6, 0, 0, U.TAU); ctx.fillStyle = 'rgba(200,195,185,0.35)'; ctx.fill();
        // wings
        for (const side of [-1, 1]) {
          ctx.save(); ctx.translate(-1, side * 8); ctx.rotate(side * (0.12 + fl * 1.25 + (fl > 0 ? Math.sin(t * 30) * 0.15 * fl : 0)));
          ctx.beginPath(); ctx.ellipse(-5, side * (2 + fl * 6), 12 + fl * 4, 5 + fl, 0, 0, U.TAU);
          ctx.fillStyle = '#e7e3da'; ctx.fill(); ctx.strokeStyle = U.OUT; ctx.lineWidth = 1.3; ctx.stroke();
          ctx.strokeStyle = '#bdb7ab'; ctx.lineWidth = 1;
          for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-12 - fl * 3 + k * 4, side * (2 + fl * 6)); ctx.lineTo(-16 - fl * 4 + k * 4, side * (5 + fl * 8)); ctx.stroke(); }
          ctx.restore();
        }
        ctx.restore();
      };
      const drawNeckHead = () => {
        const [nx, ny] = P(9, 0, bodyH + 5);
        const [hx, hy] = P(12 + neckLen, 0, headH);
        const [mx, my] = P(16 + neckLen * 0.2, 0, (bodyH + headH) / 2 + 6 - ck * 4);
        ctx.lineCap = 'round';
        ctx.strokeStyle = U.OUT; ctx.lineWidth = 9.5; ctx.beginPath(); ctx.moveTo(nx, ny); ctx.quadraticCurveTo(mx, my, hx, hy); ctx.stroke();
        ctx.strokeStyle = '#fbfaf6'; ctx.lineWidth = 7; ctx.stroke();
        U.ellipse(ctx, hx, hy, 6.8, 6.2, '#fbfaf6', 1, 1.4);
        // beak
        const open = this.honkT > 0 ? 3.5 : 0;
        const [b1x, b1y] = P(12 + neckLen + 4, -3.4, headH + 0.5), [b2x, b2y] = P(12 + neckLen + 4, 3.4, headH + 0.5);
        const [tux, tuy] = P(12 + neckLen + 13, 0, headH + 1 + open * 0.4), [tlx, tly] = P(12 + neckLen + 11.5, 0, headH - 1 - open);
        ctx.fillStyle = '#f29a2e'; ctx.strokeStyle = U.OUT; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(b1x, b1y); ctx.lineTo(tux, tuy); ctx.lineTo(b2x, b2y); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (open) { ctx.fillStyle = '#d9781a'; ctx.beginPath(); ctx.moveTo(b1x, b1y + 1); ctx.lineTo(tlx, tly); ctx.lineTo(b2x, b2y + 1); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        // eyes
        for (const side of [-1, 1]) {
          const [ex, ey] = P(12 + neckLen + 1.5, side * 3.6, headH + 2);
          U.ellipse(ctx, ex, ey, 1.5, 1.6, '#1d1d1d');
          U.ellipse(ctx, ex + 0.5, ey - 0.6, 0.5, 0.5, '#fff');
        }
        // brow when honking (menacing)
        if (this.honkT > 0 || fl > 0.5) {
          ctx.strokeStyle = '#1d1d1d'; ctx.lineWidth = 1.2;
          for (const side of [-1, 1]) { const [e1x, e1y] = P(12 + neckLen, side * 2.5, headH + 4.5), [e2x, e2y] = P(12 + neckLen + 3, side * 4.5, headH + 3.2); ctx.beginPath(); ctx.moveTo(e1x, e1y); ctx.lineTo(e2x, e2y); ctx.stroke(); }
        }
        // held item at beak tip
        if (this.held) {
          const [ix, iy] = P(12 + neckLen + 13, 0, headH - 3);
          ctx.save(); ctx.translate(ix, iy); ctx.scale(0.8, 0.8); U.shape(ctx, this.held.def.icon, 1.4); ctx.restore();
        }
      };
      if (sa < -0.15) { drawNeckHead(); drawBody(); } else { drawBody(); drawNeckHead(); }
      if (this.stun > 0) {
        for (let k = 0; k < 3; k++) { const ang = t * 6 + k * 2.1; U.shape(ctx, [['t', '✶', x + Math.cos(ang) * 12, y - headH - 10 + Math.sin(ang) * 4, '#ffd34d', 9]]); }
      }
    }
  }
  CG.Goose = Goose;

  // a standalone goose portrait for menus
  CG.drawGoosePortrait = (ctx, x, y, s, t, honk) => {
    const fake = { w: null, x: 0, y: 0, a: 0.35 + Math.sin(t * 0.8) * 0.15, ck: 0, flapK: honk ? 0.6 : 0, honkT: honk ? 0.2 : 0, peckT: 0, walk: t * 2, speed: 40, stun: 0, held: null, headH: Goose.prototype.headH };
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    Goose.prototype.drawInner.call(fake, ctx, t);
    ctx.restore();
  };
})();
