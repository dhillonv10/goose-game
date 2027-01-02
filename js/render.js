/* CODE GOOSE — renderer: camera, floors, 3/4 walls, y-sorted entities, lighting, effects, minimap. */
(function () {
  'use strict';
  const CG = window.CG;
  const U = CG.U, T = U.T, WH = U.WALLH;
  const { WALL, VOID, DOOR, FLOOR } = CG.TILE;
  const WING_WALL = {
    'Main Pavilion': '#efe6d6', 'Infusion Center': '#dfeee3', 'Radiation Oncology': '#dde6f2', 'Imaging': '#e4e0f0',
    'Surgical Pavilion': '#d9efec', 'Hematology & BMT': '#f2e0e0', 'Specialty Clinics': '#f3ead6', 'Research & Support': '#e3e6ea',
    'Ground Floor & Grounds': '#efe3cf', 'The Skywalks': '#e6edf2',
  };
  const PUDDLE_COL = ['rgba(120,190,235,A)', 'rgba(190,235,255,A)', 'rgba(255,255,255,A)', 'rgba(140,90,50,A)', 'rgba(240,150,190,A)', 'rgba(235,205,120,A)'];

  class Renderer {
    constructor(canvas) {
      this.c = canvas; this.ctx = canvas.getContext('2d');
      this.light = document.createElement('canvas'); this.lctx = this.light.getContext('2d');
      this.cam = { x: 0, y: 0, z: 2 }; this.world = null; this.showMap = false;
      this.resize();
    }
    resize() {
      const dpr = Math.min(this.dprCap || 2, window.devicePixelRatio || 1);
      const w = this.c.clientWidth || window.innerWidth, h = this.c.clientHeight || window.innerHeight;
      this.cw = w; this.ch = h; this.dpr = dpr;
      this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
      this.light.width = Math.ceil(w / 2); this.light.height = Math.ceil(h / 2);
      this.applyZoom();
      // safe-area insets (notches, home bars)
      if (!this.probe) { this.probe = document.createElement('div'); this.probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.appendChild(this.probe); }
      const cs = getComputedStyle(this.probe);
      this.safe = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
    }
    // How close the camera sits. With a mouse and keyboard: about 25 tiles across. On touch screens the goose is
    // held at arm's length, so the view is much closer (about 8.6 tiles across the short side of a phone) and a
    // bigger screen simply shows more floor. The player's zoom (Options, or a pinch) multiplies either.
    applyZoom() {
      const w = this.cw, h = this.ch, m = Math.min(w, h);
      let z = U.clamp(Math.min(w / (25 * T), h / (14.5 * T)), m < 500 ? 0.62 : 0.9, 2.4);
      this.close = !!(CG.Input && CG.Input.usingTouch);
      if (this.close) z = Math.max(z, U.clamp(m / (8.6 * T), 1.15, 1.5));
      this.cam.z = U.clamp(z * (CG.Input && CG.Input.zoom ? CG.Input.zoom() : 1), 0.5, 3);
    }
    // back at the menus: drop the last floor's canvases
    clearWorld() {
      const free = (c) => { if (c && c.width) { c.width = 0; c.height = 0; } };
      free(this.floor); free(this.mini); for (const k in this.wallCache || {}) free(this.wallCache[k]);
      this.floor = null; this.mini = null; this.wallCache = {}; this.world = null;
    }
    setWorld(world) {
      this.world = world;
      const map = world.map;
      this.wallCol = WING_WALL[world.spec.wing] || '#efe6d6';
      // release the previous floor's big canvases promptly (iOS Safari counts canvas memory strictly)
      const free = (c) => { if (c && c.width) { c.width = 0; c.height = 0; } };
      if (this.floor) free(this.floor); if (this.mini) free(this.mini);
      for (const k in this.wallCache || {}) free(this.wallCache[k]);
      this.wallCache = {}; this.itemCache = this.itemCache || {};
      this.buildFloor(world);
      this.buildMinimap(world);
      const g = world.goose; this.cam.x = g.x; this.cam.y = g.y; this.lead = { x: 0, y: 0 };
    }

    // ---------------- what you see outside the building ----------------
    drawBackdrop(c, world, PW, PH) {
      const kind = world.spec.backdrop; if (!kind) return;
      const rng = U.rng(world.spec.id.length * 131 + 7);
      if (kind === 'city') {
        // four storeys up: rooftops, a street grid and treetops far below
        const g = c.createLinearGradient(0, 0, 0, PH); g.addColorStop(0, '#8fb7d6'); g.addColorStop(1, '#b9cfe0'); c.fillStyle = g; c.fillRect(0, 0, PW, PH);
        c.fillStyle = '#9aa7b2'; for (let x = 0; x < PW; x += 96) c.fillRect(x + 40, 0, 16, PH);
        for (let y = 0; y < PH; y += 96) c.fillRect(0, y + 40, PW, 16);
        for (let k = 0; k < (PW * PH) / 5000; k++) {
          const x = rng() * PW, y = rng() * PH, w = 24 + rng() * 56, h = 20 + rng() * 44;
          const col = ['#c9c1b4', '#b5bcc4', '#d8cfc0', '#a9b4a0', '#c2b4a3'][(rng() * 5) | 0];
          c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x + 5, y + 5, w, h);
          c.fillStyle = col; c.fillRect(x, y, w, h);
          c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x, y, w, 3);
          if (rng() < 0.5) { c.fillStyle = '#8e969d'; c.fillRect(x + w * 0.3, y + h * 0.3, 10, 8); }
          if (rng() < 0.35) U.ellipse(c, x - 10, y + h, 9, 8, '#6a9a5a');
        }
      } else if (kind === 'grounds') {
        // the hospital grounds: lawn, trees, a perimeter road
        c.fillStyle = '#8cb874'; c.fillRect(0, 0, PW, PH);
        for (let k = 0; k < (PW * PH) / 600; k++) { c.fillStyle = rng() < 0.5 ? '#82ad6a' : '#97c27e'; c.fillRect(rng() * PW, rng() * PH, 2, 3); }
        c.fillStyle = '#7e8286'; c.fillRect(0, PH - 26, PW, 26); c.fillStyle = 'rgba(241,194,50,0.8)'; for (let x = 0; x < PW; x += 40) c.fillRect(x, PH - 14, 20, 2);
        for (let k = 0; k < (PW * PH) / 9000; k++) { const x = rng() * PW, y = rng() * (PH - 40); U.ellipse(c, x + 4, y + 6, 14, 6, 'rgba(0,0,0,0.15)'); U.ellipse(c, x, y, 13, 12, rng() < 0.5 ? '#4f8c40' : '#5f9e4f', 1, 1); }
      }
    }

    // ---------------- prerendered floor ----------------
    buildFloor(world) {
      const map = world.map, W = map.W, H = map.H;
      const fc = document.createElement('canvas'); fc.width = W * T; fc.height = H * T;
      const c = fc.getContext('2d');
      c.fillStyle = '#2a2622'; c.fillRect(0, 0, fc.width, fc.height);
      this.drawBackdrop(c, world, fc.width, fc.height);
      const floorOf = (i) => {
        let ri = map.roomAt[i];
        if (ri < 0) { const x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const j = (y + dy) * W + x + dx; if (map.inb(x + dx, y + dy) && map.roomAt[j] >= 0 && map.tiles[j] === FLOOR) { ri = map.roomAt[j]; break; } } }
        const r = ri >= 0 ? map.rooms[ri] : null;
        return [r, (r && CG.FLOORS[r.type]) || ['#ddd6c8', '#d3cbbc', 'lino']];
      };
      for (let i = 0; i < W * H; i++) {
        const t = map.tiles[i]; if (t !== FLOOR && t !== DOOR) continue;
        const x = (i % W) * T, y = ((i / W) | 0) * T;
        const [r, [base, alt, pat]] = floorOf(i);
        const rng = U.rng(i * 7919 + 17);
        c.fillStyle = base; c.fillRect(x, y, T, T);
        const tx = i % W, ty = (i / W) | 0;
        switch (pat) {
          case 'tile': if ((tx + ty) % 2) { c.fillStyle = alt; c.fillRect(x, y, T, T); } c.strokeStyle = 'rgba(0,0,0,0.08)'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1); break;
          case 'lino': c.fillStyle = alt; for (let k = 0; k < 5; k++) c.fillRect(x + rng() * T, y + rng() * T, 2, 2); c.fillStyle = 'rgba(0,0,0,0.05)'; c.fillRect(x, y + T - 1, T, 1); c.fillRect(x + T - 1, y, 1, T); break;
          case 'terrazzo': for (let k = 0; k < 9; k++) { c.fillStyle = k % 3 ? alt : U.shade(base, -0.18); c.fillRect(x + rng() * T, y + rng() * T, 1 + rng() * 2.5, 1 + rng() * 2); } break;
          case 'carpet': c.fillStyle = alt; for (let k = 0; k < 14; k++) c.fillRect(x + rng() * T, y + rng() * T, 1, 1); c.strokeStyle = 'rgba(0,0,0,0.035)'; c.beginPath(); for (let k = -T; k < T; k += 6) { c.moveTo(x + k, y); c.lineTo(x + k + T, y + T); } c.stroke(); break;
          case 'wood': { const ph = (ty % 2) * 16; c.fillStyle = alt; c.fillRect(x, y + 15, T, 2); c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(x + ((ph + 8) % T), y, 1, 15); c.fillRect(x + ((ph + 24) % T), y + 17, 1, 15); c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(x, y + 3, T, 2); break; }
          case 'grass': for (let k = 0; k < 10; k++) { c.strokeStyle = k % 2 ? alt : U.shade(base, -0.15); c.lineWidth = 1; const gx = x + rng() * T, gy = y + rng() * T; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + rng() * 2 - 1, gy - 3); c.stroke(); } if (rng() < 0.06) U.ellipse(c, x + rng() * T, y + rng() * T, 1.6, 1.6, ['#fff', '#f6d55c', '#f4a6c0'][(rng() * 3) | 0]); break;
          case 'paver': { c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, 15, 15); c.strokeRect(x + 16.5, y + 0.5, 15, 15); c.strokeRect(x + 8.5, y + 16.5, 15, 15); c.strokeRect(x - 7.5, y + 16.5, 15, 15); c.strokeRect(x + 24.5, y + 16.5, 15, 15); if (rng() < 0.3) { c.fillStyle = alt; c.fillRect(x + 1, y + 1, 14, 14); } break; }
          case 'lot': {
            c.fillStyle = alt; for (let k = 0; k < 12; k++) c.fillRect(x + rng() * T, y + rng() * T, 1.5, 1.5);
            // painted bays every 2 tiles, aisles every 5 rows
            if (ty % 5 !== 2 && tx % 2 === 0) { c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(x, y + 2, 2, T - 4); }
            if (ty % 5 === 2 && tx % 4 === 1) { c.fillStyle = 'rgba(241,194,50,0.7)'; c.fillRect(x + 4, y + 15, 18, 2); }
            if (r && r.cells && rng() < 0.015) { c.fillStyle = 'rgba(30,30,30,0.25)'; c.beginPath(); c.ellipse(x + 16, y + 16, 7, 4, 0, 0, U.TAU); c.fill(); }
            break;
          }
          case 'skywalk': {
            c.fillStyle = alt; if ((tx + ty) % 2) c.fillRect(x, y, T, T);
            c.fillStyle = 'rgba(70,120,170,0.18)'; c.fillRect(x, y + 13, T, 6);
            c.strokeStyle = 'rgba(0,0,0,0.06)'; c.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
            break;
          }
          case 'asphalt': c.fillStyle = alt; for (let k = 0; k < 12; k++) c.fillRect(x + rng() * T, y + rng() * T, 1.5, 1.5); if (r && r.type === 'garage' && tx % 3 === 0) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x, y + 6, 2, 20); } break;
          default: break;
        }
        // contact shadow under north walls
        if (ty > 0 && map.tiles[i - W] === WALL) { const gr = c.createLinearGradient(0, y, 0, y + 10); gr.addColorStop(0, 'rgba(40,30,20,0.22)'); gr.addColorStop(1, 'rgba(40,30,20,0)'); c.fillStyle = gr; c.fillRect(x, y, T, 10); }
        if (tx > 0 && map.tiles[i - 1] === WALL) { c.fillStyle = 'rgba(40,30,20,0.08)'; c.fillRect(x, y, 4, T); }
        if (t === DOOR) { c.fillStyle = 'rgba(0,0,0,0.07)'; c.fillRect(x, y, T, T); }
        if (r && r.restricted && t === FLOOR) {
          // hatched "restricted" band near doors
          let nearDoor = false; for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (map.tile(tx + dx, ty + dy) === DOOR) nearDoor = true;
          if (nearDoor) { c.save(); c.beginPath(); c.rect(x, y, T, T); c.clip(); c.strokeStyle = 'rgba(220,60,40,0.35)'; c.lineWidth = 3; for (let k = -T; k < T * 2; k += 9) { c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + k - T, y + T); c.stroke(); } c.restore(); }
        }
      }
      // room labels painted on the floor
      c.textAlign = 'left'; c.textBaseline = 'top';
      for (const r of map.rooms) {
        if (!r.area) continue;
        // find the first floor cell in reading order at least 1 tile from the north wall
        let best = null;
        for (const i of r.cells) { const x = i % W, y = (i / W) | 0; if (y < r.minY + 1) continue; if (map.propAt[i] >= 0) continue; best = i; break; }
        if (best === null) best = r.cells[0];
        const x = (best % W) * T + 4, y = ((best / W) | 0) * T + 4;
        c.font = 'bold 9px "Trebuchet MS", Arial, sans-serif';
        c.fillStyle = 'rgba(40,30,25,0.28)';
        c.fillText(r.label.toUpperCase(), x, y);
        if (r.restricted) { c.fillStyle = 'rgba(200,50,40,0.45)'; c.fillText('STAFF ONLY', x, y + 11); }
      }
      this.floor = fc;
    }
    buildMinimap(world) {
      const map = world.map, W = map.W, H = map.H, s = 3;
      const m = document.createElement('canvas'); m.width = W * s; m.height = H * s;
      const c = m.getContext('2d');
      for (let i = 0; i < W * H; i++) {
        const t = map.tiles[i]; const x = (i % W) * s, y = ((i / W) | 0) * s;
        if (t === WALL) { c.fillStyle = '#4a4038'; c.fillRect(x, y, s, s); }
        else if (t === FLOOR || t === DOOR) {
          const r = map.roomAt[i] >= 0 ? map.rooms[map.roomAt[i]] : null;
          const f = (r && CG.FLOORS[r.type]) || ['#ddd6c8'];
          c.fillStyle = t === DOOR ? '#fff' : r && r.restricted ? U.shade(f[0], -0.12) : f[0]; c.fillRect(x, y, s, s);
          if (map.solidProp[i]) { c.fillStyle = 'rgba(60,50,40,0.35)'; c.fillRect(x, y, s, s); }
        }
      }
      this.mini = m; this.miniS = s;
    }

    // ---------------- camera ----------------
    updateCamera(dt) {
      const w = this.world, g = w.goose, z = this.cam.z;
      const vw = this.cw / z, vh = this.ch / z;
      // Look ahead. Up close (touch) the view leans well toward where the goose is heading, up to 18% of the
      // screen at a run, and it eases over slowly so a quick turn doesn't swing the whole floor about.
      const L = this.lead || (this.lead = { x: 0, y: 0 }), close = this.close;
      const sp = Math.hypot(g.vx, g.vy), n = Math.min(1, sp / 190) / (sp || 1);
      // (the camera trails a moving target by speed / FOLLOW, so that much is added back: the lead is a true 18%)
      const FOLLOW = 6;
      const lx = close ? g.vx * n * vw * 0.18 + g.vx / FOLLOW : g.vx * 0.25, ly = close ? g.vy * n * vh * 0.18 + g.vy / FOLLOW : g.vy * 0.2;
      const r = close ? Math.min(1, dt * (sp > 24 ? 2.2 : 1.1)) : 1;
      L.x += (lx - L.x) * r; L.y += (ly - L.y) * r;
      let tx = g.x + L.x, ty = g.y - 12 + L.y;
      const mw = w.map.W * T, mh = w.map.H * T;
      // the camera may drift a little past the edges, so the goose is never pinned under the HUD
      // (on touch: the slim top row, the host badge along the bottom and the buttons in the right thumb corner)
      const padT = (close ? 44 : 70) / z, padB = (close ? 64 : 50) / z, padR = close ? Math.min(170, this.cw * 0.22) / z : 0;
      tx = mw + padR <= vw ? (mw + padR) / 2 : U.clamp(tx, vw / 2, mw - vw / 2 + padR);
      ty = mh + WH <= vh ? mh / 2 : U.clamp(ty, vh / 2 - WH - padT, mh - vh / 2 + padB);
      const k = Math.min(1, dt * FOLLOW);
      this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
    }

    // ---------------- main draw ----------------
    draw(dt, t) {
      const w = this.world; if (!w) return;
      const ctx = this.ctx, z = this.cam.z, dpr = this.dpr;
      this.updateCamera(dt);
      const sh = dt > 0 && w.shake > 0 ? w.shake * 6 : 0; // no jitter behind menus
      const cx = this.cam.x + (sh ? (Math.random() - 0.5) * sh : 0), cy = this.cam.y + (sh ? (Math.random() - 0.5) * sh : 0);
      const vw = this.cw / z, vh = this.ch / z;
      const x0 = cx - vw / 2, y0 = cy - vh / 2;
      this.view = { x0, y0, x1: x0 + vw, y1: y0 + vh };
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#2a2622'; ctx.fillRect(0, 0, this.c.width, this.c.height);
      ctx.setTransform(z * dpr, 0, 0, z * dpr, -x0 * z * dpr, -y0 * z * dpr);
      ctx.imageSmoothingEnabled = true;
      // floor
      const sx = Math.max(0, Math.floor(x0)), sy = Math.max(0, Math.floor(y0));
      const sw = Math.min(this.floor.width - sx, Math.ceil(vw) + 2), shh = Math.min(this.floor.height - sy, Math.ceil(vh) + 2);
      if (sw > 0 && shh > 0) ctx.drawImage(this.floor, sx, sy, sw, shh, sx, sy, sw, shh);
      const map = w.map;
      const tx0 = Math.max(0, Math.floor(x0 / T) - 1), ty0 = Math.max(0, Math.floor(y0 / T) - 1);
      const tx1 = Math.min(map.W - 1, Math.ceil((x0 + vw) / T) + 1), ty1 = Math.min(map.H - 1, Math.ceil((y0 + vh + WH) / T) + 1);
      const inView = (x, y, m) => x > x0 - m && x < x0 + vw + m && y > y0 - m && y < y0 + vh + m + 60;
      // floor props
      for (const p of w.props) if (p.def.kind === 'floor' && inView(p.cx, p.cy, 140)) { if (p.def.draw) p.def.draw(ctx, p.x, p.y, p.w, p.h, p, t, w); }
      // puddles
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
        const i = ty * map.W + tx, v = w.wet[i]; if (v < 0.04) continue;
        const k = w.wetKind[i] || 0, a = Math.min(0.75, v * 0.75);
        const r = U.rng(i);
        ctx.fillStyle = PUDDLE_COL[k].replace('A', a.toFixed(2));
        ctx.beginPath(); ctx.ellipse(tx * T + 16 + (r() - 0.5) * 6, ty * T + 16 + (r() - 0.5) * 6, 12 + v * 8, 9 + v * 6, r() * 3, 0, U.TAU); ctx.fill();
        if (v > 0.3) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(tx * T + 11, ty * T + 12, 4, 2, -0.4, 0, U.TAU); ctx.fill(); }
      }
      // trails
      if (w.trailSegs.length) {
        ctx.lineCap = 'round'; ctx.lineWidth = 4;
        for (const s of w.trailSegs) { if (!inView(s[0], s[1], 40)) continue; ctx.strokeStyle = s[4]; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke(); }
        ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.12)';
        for (const s of w.trailSegs) { if (!inView(s[0], s[1], 40)) continue; ctx.beginPath(); ctx.moveTo(s[0], s[1] + 2); ctx.lineTo(s[2], s[3] + 2); ctx.stroke(); }
      }
      // decals
      for (const d of w.decals) { if (inView(d.x, d.y, 30)) this.drawDecal(ctx, d); }
      // crouch: show staff sight cones
      if (w.goose.crouch) this.drawCones(ctx, w);
      // ---------- y-sorted pass ----------
      const list = [];
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
        const i = ty * map.W + tx;
        if (map.tiles[i] === WALL) list.push({ k: ty * T + T, f: 0, tx, ty, i });
      }
      for (const d of w.doors) if (inView(d.cx, d.cy, 80)) list.push({ k: d.y2 - 0.5, f: 5, d });
      for (const p of w.props) {
        if (p.def.kind === 'floor' || !inView(p.cx, p.cy, 120)) continue;
        list.push({ k: p.def.kind === 'wall' ? p.y + 0.5 : p.y + p.h - 0.5, f: 1, p });
      }
      for (const d of w.dyns) if (!d.broken && inView(d.x, d.y, 60)) list.push({ k: d.toppled ? d.y - 6 : d.y, f: 2, d });
      for (const it of w.items) if (!it.holder && it.state !== 'gone' && it.state !== 'tube' && it.state !== 'inside' && inView(it.x, it.y, 40)) list.push({ k: it.state === 'fly' ? it.y + 1000 : it.y, f: 3, it });
      for (const n of w.npcs) if (inView(n.x, n.y, 60)) list.push({ k: n.seat ? n.seat.y + n.seat.h + 0.2 : n.wheelchair ? n.y + 2 : n.y, f: 4, n });
      list.push({ k: w.goose.y, f: 6 });
      list.sort((a, b) => a.k - b.k);
      for (const e of list) {
        switch (e.f) {
          case 0: this.drawWall(ctx, map, e.tx, e.ty, e.i); break;
          case 1: this.drawProp(ctx, e.p, t, w); break;
          case 2: this.drawDyn(ctx, e.d, t); break;
          case 3: this.drawItem(ctx, e.it, t, w); break;
          case 4: e.n.draw(ctx, t); break;
          case 5: this.drawDoor(ctx, e.d, t); break;
          case 6: w.goose.draw(ctx, t); break;
        }
      }
      // particles
      this.drawParticles(ctx, w, t);
      // darkness
      this.drawDarkness(ctx, w, t, x0, y0, vw, vh, tx0, ty0, tx1, ty1);
      // overlays in world space
      this.drawHint(ctx, w, t);
      for (const n of w.npcs) if (inView(n.x, n.y, 100)) this.drawNpcOverlay(ctx, n, t);
      for (const f of w.floaters) { if (!inView(f.x, f.y, 60)) continue; const a = 1 - f.t / 1.5; ctx.globalAlpha = Math.max(0, a); this.outlinedText(ctx, f.text, f.x, f.y - f.t * 28, f.color, 11); ctx.globalAlpha = 1; }
      // screen-space
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.drawPointers(ctx, w, t);
      this.drawMinimap(ctx, w, t);
      if (this.showMap) this.drawBigMap(ctx, w, t);
    }

    // ---------------- walls & doors ----------------
    // walls are drawn from cached sprites: one per (style, front face, open edges, variation)
    drawWall(ctx, map, tx, ty, i) {
      const style = map.wallStyle[i];
      const below = ty + 1 < map.H ? map.tiles[i + map.W] : VOID;
      const front = below !== WALL;
      const en = !map.isWallTile(tx, ty - 1), ew = !map.isWallTile(tx - 1, ty), ee = !map.isWallTile(tx + 1, ty);
      if (style !== 1) { this.drawWallRaw(ctx, tx * T, ty * T, style, front, en, ew, ee, i); return; }
      const vari = i % 6;
      const key = style + (front ? 'f' : 'b') + (en ? 1 : 0) + (ew ? 1 : 0) + (ee ? 1 : 0) + vari;
      let spr = this.wallCache[key];
      if (!spr) {
        const RS = 2, PAD = 2;
        spr = document.createElement('canvas'); spr.width = (T + PAD * 2) * RS; spr.height = (T + WH + PAD * 2) * RS;
        const c = spr.getContext('2d'); c.scale(RS, RS); c.translate(PAD, WH + PAD);
        this.drawWallRaw(c, 0, 0, style, front, en, ew, ee, vari * 977 + 13);
        this.wallCache[key] = spr;
      }
      ctx.drawImage(spr, tx * T - 2, ty * T - WH - 2, T + 4, T + WH + 4);
    }
    drawWallRaw(ctx, x, y, style, front, en, ew, ee, seed) {
      let top, face, base;
      if (style === 1) { top = '#5f9e4f'; face = '#4a7f3c'; base = '#3b6e30'; }
      else if (style === 2) { top = '#a9a9a9'; face = '#8e8e8e'; base = '#6e6e6e'; }
      else if (style === 3) { top = '#9aa3ab'; face = null; base = '#6d7884'; }
      else if (style === 4) { top = '#c7d3dc'; face = 'rgba(150,200,235,0.55)'; base = '#7d8c99'; }
      else { top = U.shade(this.wallCol, -0.32); face = this.wallCol; base = U.shade(this.wallCol, -0.25); }
      if (style === 3) { // rooftop railing
        ctx.fillStyle = '#7f8a94'; ctx.fillRect(x, y - 6, T, 3);
        for (let k = 2; k < T; k += 8) ctx.fillRect(x + k, y - 6, 2, T * 0.5 + 6);
        ctx.fillRect(x, y + T * 0.5, T, 2);
        return;
      }
      ctx.fillStyle = top; ctx.fillRect(x, y - WH, T, T);
      if (style === 1) { const r = U.rng(seed); for (let k = 0; k < 4; k++) U.ellipse(ctx, x + 4 + r() * 24, y - WH + 4 + r() * 24, 5, 4, '#6fb35d'); }
      // top outline where the neighbour isn't wall
      ctx.strokeStyle = 'rgba(40,30,25,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath();
      if (en) { ctx.moveTo(x, y - WH + 0.5); ctx.lineTo(x + T, y - WH + 0.5); }
      if (ew) { ctx.moveTo(x + 0.5, y - WH); ctx.lineTo(x + 0.5, y + T - WH); }
      if (ee) { ctx.moveTo(x + T - 0.5, y - WH); ctx.lineTo(x + T - 0.5, y + T - WH); }
      ctx.stroke();
      if (front) {
        ctx.fillStyle = face; ctx.fillRect(x, y + T - WH, T, WH);
        if (style === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, y + T - WH, T, 2);
          ctx.fillStyle = U.shade(this.wallCol, -0.12); ctx.fillRect(x, y + T - WH + 12, T, 2);
        } else if (style === 4) {
          // glass curtain wall with mullions and a sky reflection
          ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(x + 4, y + T - WH); ctx.lineTo(x + 12, y + T - WH); ctx.lineTo(x + 2, y + T - 4); ctx.lineTo(x, y + T - 4); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#7d8c99'; ctx.fillRect(x + T - 2, y + T - WH, 2, WH); ctx.fillRect(x, y + T - WH, T, 2);
        } else if (style === 1) { const r = U.rng(seed + 3); for (let k = 0; k < 3; k++) U.ellipse(ctx, x + 4 + r() * 24, y + T - WH + 6 + r() * 14, 4, 3, '#3f7334'); }
        else { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x + T - 1, y + T - WH, 1, WH); }
        ctx.fillStyle = base; ctx.fillRect(x, y + T - 4, T, 4);
        ctx.strokeStyle = 'rgba(40,30,25,0.55)'; ctx.beginPath(); ctx.moveTo(x, y + T - 0.5); ctx.lineTo(x + T, y + T - 0.5); ctx.stroke();
      }
    }
    drawDoor(ctx, d, t) {
      const open = d.open;
      if (!d.vertical) {
        const w = d.x2 - d.x, y = d.y + T - WH;
        ctx.fillStyle = '#6d7884'; ctx.fillRect(d.x - 2, y - 6, w + 4, 6);
        const pw = (w / 2) * (1 - open * 0.92);
        ctx.fillStyle = 'rgba(170,215,240,0.85)'; ctx.strokeStyle = U.OUT; ctx.lineWidth = 1;
        ctx.fillRect(d.x, y, pw, WH); ctx.strokeRect(d.x + 0.5, y + 0.5, pw - 1, WH - 1);
        ctx.fillRect(d.x2 - pw, y, pw, WH); ctx.strokeRect(d.x2 - pw + 0.5, y + 0.5, pw - 1, WH - 1);
        U.ellipse(ctx, d.x - 6, y + 8, 2.5, 2.5, open > 0.5 ? '#7CFC00' : '#e04040', 1, 0.8);
        if (open < 0.2) { ctx.fillStyle = '#3b302b'; ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('BADGE', d.cx, y + 15); }
      } else {
        const h = d.y2 - d.y, x = d.cx;
        const ph = (h / 2) * (1 - open * 0.92);
        ctx.fillStyle = 'rgba(170,215,240,0.85)'; ctx.strokeStyle = U.OUT; ctx.lineWidth = 1;
        ctx.fillRect(x - 3, d.y - WH, 6, ph + WH * 0.5); ctx.strokeRect(x - 3, d.y - WH, 6, ph + WH * 0.5);
        ctx.fillRect(x - 3, d.y2 - ph - WH * 0.5, 6, ph + WH * 0.5); ctx.strokeRect(x - 3, d.y2 - ph - WH * 0.5, 6, ph + WH * 0.5);
        U.ellipse(ctx, x + 8, d.y - WH + 4, 2.5, 2.5, open > 0.5 ? '#7CFC00' : '#e04040', 1, 0.8);
      }
    }

    // ---------------- props, dyns, items ----------------
    drawProp(ctx, p, t, w) {
      const d = p.def;
      const wob = p.state.wobble ? Math.sin(t * 40) * p.state.wobble * 1.5 : 0;
      if (wob) { ctx.save(); ctx.translate(wob, 0); }
      if (d.kind === 'wall') {
        if (d.draw) d.draw(ctx, p.x, p.y - WH, p.w, p.h, p, t, w);
        else { ctx.save(); ctx.translate(p.x, p.y - WH); if (d.detail) U.shape(ctx, d.detail, 1); ctx.restore(); }
      } else CG.Draw.static(ctx, p, t, w);
      // state overlays
      const st = p.state;
      if (st.on && (d.interact === 'spin' || st.spin > 0)) { ctx.strokeStyle = 'rgba(80,80,80,0.6)'; ctx.lineWidth = 1.5; for (let k = 0; k < 3; k++) { const a = t * 14 + k * 2.1; ctx.beginPath(); ctx.arc(p.cx, p.y + p.h / 2 - d.z, 8, a, a + 1.2); ctx.stroke(); } }
      if (st.on && d.interact === 'faucet') { ctx.strokeStyle = 'rgba(150,210,245,0.9)'; ctx.lineWidth = 2; const [fx, fy] = w.propFront(p); ctx.beginPath(); ctx.moveTo(p.cx, p.y + p.h - d.z); ctx.quadraticCurveTo(p.cx, fy - 8, fx, fy - 2); ctx.stroke(); }
      if (st.on && d.interact === 'tv' && d.kind !== 'wall') { for (let i = 0; i < 12; i++) { ctx.fillStyle = Math.random() > 0.5 ? '#ddd' : '#555'; ctx.fillRect(p.x + 3 + Math.random() * 24, p.y - d.z - 16 + Math.random() * 13, 3, 2); } }
      if (st.on && d.interact === 'copier' && Math.sin(t * 20) > 0) { ctx.fillStyle = '#9fe29f'; ctx.fillRect(p.x + 46, p.y - d.z + 6, 8, 4); }
      if (st.on && d.interact === 'curtain') { /* drawn open */ }
      if (st.t > 0 && d.interact === 'steam') { /* particles handle */ }
      if (d.recept === 'tube' && U.dist(w.goose.x, w.goose.y, p.cx, p.cy) < 90) this.outlinedText(ctx, '→ ' + w.tubeLabel(p), p.cx, p.y - d.z - 18, '#bfe3ff', 9);
      if (d.interact === 'phone' && st.on) this.outlinedText(ctx, '☎', p.cx, p.y - WH - 8 + Math.sin(t * 30) * 1.5, '#ffe08a', 12);
      if (wob) ctx.restore();
    }
    drawDyn(ctx, d, t) {
      const x = d.x, y = d.y;
      U.ellipse(ctx, x, y + 1, d.r + 2, (d.r + 2) * 0.45, 'rgba(20,15,10,0.22)');
      ctx.save(); ctx.translate(x, y);
      if (d.toppled) { const dir = Math.cos(d.angle) >= 0 ? 1 : -1; ctx.rotate(dir * Math.PI / 2 * 0.95); ctx.translate(0, d.r * 0.3); }
      else if (d.wobble) ctx.rotate(Math.sin(t * 30) * 0.12 * d.wobble);
      if (d.dragBy) ctx.rotate(Math.sin(t * 18) * 0.03);
      U.shape(ctx, d.def.icon || [['c', 0, -d.r, d.r, '#ccc', 1]], 1.2);
      ctx.restore();
    }
    drawItem(ctx, it, t, w) {
      const def = it.def;
      let x = it.x, y = it.y, z = it.z;
      if (it.state === 'float') { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y + 2, 10 + Math.sin(t * 3) * 2, 4, 0, 0, U.TAU); ctx.stroke(); }
      else if (it.state === 'fly') { ctx.strokeStyle = '#888'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x, y - z + 10); ctx.quadraticCurveTo(x + Math.sin(t * 3) * 6, y - z + 20, x - 2, y - z + 30); ctx.stroke(); }
      else U.ellipse(ctx, x, y + 2, 7, 3, 'rgba(20,15,10,' + Math.max(0.05, 0.22 - z * 0.004) + ')');
      if (it.state === 'sunk') ctx.globalAlpha = 0.45;
      // patients' wished items sparkle when visible to the player
      const wanted = w.npcs.some((n) => n.beh === 'patient' && n.wishShow > 0.5 && n.currentWish() && (n.currentWish() === def.id || n.currentWish()[0] === '#' && def.tags.includes(n.currentWish().slice(1))));
      const bob = it.state === 'floor' && z <= 0 ? Math.sin(t * 2 + it.bob) * 0.8 : 0;
      ctx.save(); ctx.translate(x, y - z - 7 + bob); ctx.scale(0.8, 0.8);
      if (wanted) { const ga = ctx.globalAlpha; ctx.globalAlpha = Math.max(ga, 0.5 + Math.sin(t * 6) * 0.3); U.ellipse(ctx, 0, 0, 15, 15, 'rgba(255,180,210,0.35)'); ctx.globalAlpha = ga; }
      this.blitIcon(ctx, def);
      ctx.restore();
      ctx.globalAlpha = 1;
      if (it.beep > 0 && Math.sin(t * 12) > 0) this.outlinedText(ctx, '•))', x + 10, y - z - 16, '#9fe29f', 8);
    }
    // item icons are vector shapes; render each once to a bitmap and blit it
    blitIcon(ctx, def) {
      let spr = this.itemCache[def.id];
      if (!spr) {
        const RS = 2, W0 = 56, H0 = 60, OX = 28, OY = 44;
        spr = document.createElement('canvas'); spr.width = W0 * RS; spr.height = H0 * RS;
        const c = spr.getContext('2d'); c.scale(RS, RS); c.translate(OX, OY);
        U.shape(c, def.icon, 1.4);
        spr.ox = OX; spr.oy = OY; spr.w0 = W0; spr.h0 = H0;
        this.itemCache[def.id] = spr;
      }
      ctx.drawImage(spr, -spr.ox, -spr.oy, spr.w0, spr.h0);
    }
    drawDecal(ctx, d) {
      const r = U.rng(d.seed);
      switch (d.kind) {
        case 'shards': for (let k = 0; k < 7; k++) { ctx.fillStyle = k % 2 ? d.color : 'rgba(255,255,255,0.7)'; const a = r() * U.TAU, rr = r() * d.r; const sx = d.x + Math.cos(a) * rr, sy = d.y + Math.sin(a) * rr * 0.6; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 3 + r() * 3, sy + 1); ctx.lineTo(sx + 1, sy + 3); ctx.closePath(); ctx.fill(); } break;
        case 'splat': ctx.fillStyle = 'rgba(244,166,192,0.8)'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(d.x + (r() - 0.5) * 16, d.y + (r() - 0.5) * 10, 4 + r() * 6, 3 + r() * 4, 0, 0, U.TAU); ctx.fill(); } break;
        case 'paper': ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(r() * 3); ctx.fillStyle = '#fbfaf4'; ctx.fillRect(-5, -4, 10, 8); ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.strokeRect(-5, -4, 10, 8); ctx.fillStyle = '#bbb'; ctx.fillRect(-3, -2, 6, 1); ctx.fillRect(-3, 0, 5, 1); ctx.restore(); break;
        case 'scatter': ctx.fillStyle = d.color; ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(r() * 3); ctx.fillRect(-2.5, -1.5, 5, 3); ctx.restore(); break;
        case 'fleck': ctx.fillStyle = d.color; if (d.kind2 === 'card') { ctx.fillRect(d.x - 2.5, d.y - 3.5, 5, 7); ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.strokeRect(d.x - 2.5, d.y - 3.5, 5, 7); } else ctx.fillRect(d.x - d.r / 2, d.y - d.r / 4, d.r, d.r / 2); break;
      }
    }
    drawParticles(ctx, w, t) {
      for (const p of w.particles) {
        const a = 1 - p.t / p.life;
        switch (p.kind) {
          case 'ring': ctx.strokeStyle = `rgba(255,255,255,${(a * 0.9).toFixed(2)})`; ctx.lineWidth = p.mega ? 4 : 2.5; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.7, 0, 0, U.TAU); ctx.stroke(); ctx.strokeStyle = `rgba(59,48,43,${(a * 0.4).toFixed(2)})`; ctx.lineWidth = 1; ctx.stroke(); break;
          case 'heart': ctx.globalAlpha = a; this.outlinedText(ctx, '♥', p.x, p.y, '#ff6b9b', 13); ctx.globalAlpha = 1; break;
          case 'note': ctx.globalAlpha = a; this.outlinedText(ctx, '♪', p.x, p.y, '#ffffff', 13); ctx.globalAlpha = 1; break;
          case 'steam': ctx.fillStyle = `rgba(255,255,255,${(a * 0.5).toFixed(2)})`; ctx.beginPath(); ctx.arc(p.x, p.y - p.z, p.size, 0, U.TAU); ctx.fill(); break;
          case 'foam': ctx.fillStyle = `rgba(255,255,255,${Math.min(1, a * 1.5).toFixed(2)})`; ctx.beginPath(); ctx.arc(p.x, p.y - p.z, p.size, 0, U.TAU); ctx.fill(); ctx.strokeStyle = 'rgba(200,200,210,0.5)'; ctx.lineWidth = 0.6; ctx.stroke(); break;
          case 'balloon': ctx.globalAlpha = Math.min(1, a * 2); U.ellipse(ctx, p.x, p.y - p.z, 6, 8, p.color, 1, 1); ctx.strokeStyle = '#999'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(p.x, p.y - p.z + 8); ctx.lineTo(p.x + 2, p.y - p.z + 22); ctx.stroke(); ctx.globalAlpha = 1; break;
          case 'feather': ctx.globalAlpha = a; ctx.save(); ctx.translate(p.x, p.y - p.z); ctx.rotate(Math.sin(p.t * 5) * 0.8); U.ellipse(ctx, 0, 0, 3.5, 1.5, '#ffffff', 'rgba(0,0,0,0.25)', 0.5); ctx.restore(); ctx.globalAlpha = 1; break;
          case 'drop': ctx.fillStyle = p.color || '#9fd3f0'; ctx.fillRect(p.x - 1, p.y - p.z - 1, p.size || 2, p.size || 2); break;
          default: // bit, confetti, paper, card
            ctx.save(); ctx.translate(p.x, p.y - p.z); ctx.rotate(p.rot || 0);
            ctx.fillStyle = p.color || '#fff';
            if (p.kind === 'card') { ctx.fillRect(-2.5, -3.5, 5, 7); ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.5; ctx.strokeRect(-2.5, -3.5, 5, 7); }
            else if (p.kind === 'paper') { ctx.fillRect(-4, -3, 8, 6); ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 0.5; ctx.strokeRect(-4, -3, 8, 6); }
            else ctx.fillRect(-(p.size || 3) / 2, -(p.size || 3) / 4, p.size || 3, (p.size || 3) / 2);
            ctx.restore();
        }
      }
    }
    drawCones(ctx, w) {
      const g = w.goose;
      for (const n of w.npcs) {
        if (!n.isStaff() || n.state === 'slipped' || n.state === 'startled') continue;
        if (U.dist(n.x, n.y, g.x, g.y) > 360) continue;
        const R = n.role.sight * T * 0.55 * (w.roomDark(w.roomOf(n.x, n.y)) ? 0.5 : 1);
        const gr = ctx.createRadialGradient(n.x, n.y, 4, n.x, n.y, R);
        const c = n.state === 'chase' ? '230,70,60' : '255,230,120';
        gr.addColorStop(0, `rgba(${c},0.22)`); gr.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.arc(n.x, n.y, R, n.a - 1.3, n.a + 1.3); ctx.closePath(); ctx.fill();
      }
    }
    drawDarkness(ctx, w, t, x0, y0, vw, vh, tx0, ty0, tx1, ty1) {
      const map = w.map;
      const global = w.dark;
      let any = global;
      if (!any) for (const r of map.rooms) if (w.roomDark(r)) { any = true; break; }
      if (!any) return;
      const L = this.light, lc = this.lctx, s = L.width / vw;
      lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, L.width, L.height);
      lc.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
      if (global) { lc.fillStyle = 'rgba(12,14,40,0.5)'; lc.fillRect(x0, y0, vw, vh); }
      lc.fillStyle = 'rgba(8,8,24,0.72)';
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
        const i = ty * map.W + tx; const ri = map.roomAt[i];
        if (ri >= 0 && w.roomDark(map.rooms[ri])) lc.fillRect(tx * T, ty * T - (map.tiles[i - map.W] === WALL ? WH : 0), T, T + 1 + (map.tiles[i - map.W] === WALL ? WH : 0));
      }
      lc.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, k) => { const gr = lc.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${k})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); lc.fillStyle = gr; lc.beginPath(); lc.arc(x, y, r, 0, U.TAU); lc.fill(); };
      const g = w.goose;
      hole(g.x, g.y - 10, 46, 0.55);
      if (g.lightOn) { const lx = g.x + Math.cos(g.a) * 60, ly = g.y + Math.sin(g.a) * 60; hole(lx, ly, 120, 1); }
      for (const p of w.props) if (p.def.light && !(p.def.interact === 'tv' && false)) { if (p.def.interact === 'light_box' && p.state.on) continue; hole(p.cx, p.def.kind === 'wall' ? p.y - 6 : p.y - p.def.z, p.def.light * 1.3, 0.8); }
      for (const d of w.dyns) if (d.def.light && !d.broken && !d.toppled) hole(d.x, d.y - 30, d.def.light * 1.4, 0.9);
      for (const n of w.npcs) if ((n.look.acc || []).includes('flashlight')) hole(n.x + Math.cos(n.a) * 50, n.y + Math.sin(n.a) * 50, 80, 0.9);
      if (w.exitProp && w.exitOpen) hole(w.exitProp.cx, w.exitProp.y, 90, 0.9);
      lc.globalCompositeOperation = 'source-over';
      ctx.drawImage(L, 0, 0, L.width, L.height, x0, y0, vw, vh);
    }

    // ---------------- overlays ----------------
    outlinedText(ctx, text, x, y, color, size) {
      ctx.font = `bold ${size || 11}px "Trebuchet MS", Arial, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,30,25,0.85)'; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y);
      ctx.fillStyle = color || '#fff'; ctx.fillText(text, x, y);
    }
    bubble(ctx, text, x, y, opts) {
      opts = opts || {};
      ctx.font = 'bold 9px "Trebuchet MS", Arial, sans-serif';
      const words = String(text).split(' '); const lines = []; let line = '';
      for (const wd of words) { const tst = line ? line + ' ' + wd : wd; if (ctx.measureText(tst).width > 120 && line) { lines.push(line); line = wd; } else line = tst; }
      if (line) lines.push(line);
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 10, h = lines.length * 11 + 6;
      const bx = x - w / 2, by = y - h - 6;
      U.rr(ctx, bx, by, w, h, 5, opts.fill || '#ffffff', 1, 1);
      ctx.fillStyle = opts.fill || '#ffffff'; ctx.beginPath(); ctx.moveTo(x - 4, by + h - 0.5); ctx.lineTo(x, by + h + 5); ctx.lineTo(x + 4, by + h - 0.5); ctx.fill();
      ctx.strokeStyle = U.OUT; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 4, by + h); ctx.lineTo(x, by + h + 5); ctx.lineTo(x + 4, by + h); ctx.stroke();
      ctx.fillStyle = '#2b2522'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      lines.forEach((l, k) => ctx.fillText(l, x, by + 4 + k * 11));
    }
    drawNpcOverlay(ctx, n, t) {
      const s = n.role.scale || 1;
      const top = n.y - (n.beh === 'dog' ? 30 : n.pose === 'lie' && n.seat ? 24 : n.wheelchair || n.pose === 'sit' ? 46 : 54) * s;
      const ax = n.pose === 'lie' && n.seat ? n.seat.x + 16 : n.x;
      if (n.say) this.bubble(ctx, n.say, ax, top - 2);
      else if (n.emote) this.outlinedText(ctx, n.emote, ax, top - 6 - Math.abs(Math.sin(t * 8)) * 2, n.emote === '!' || n.emote === '‼' ? '#ff5a4a' : n.emote === '♥' ? '#ff8fb8' : '#ffe08a', 15);
      else if (n.state === 'chase') this.outlinedText(ctx, '!', ax, top - 6, '#ff5a4a', 15);
      // patient wish thought-bubble
      if (n.beh === 'patient' && n.wishShow > 0.05 && n.wishes.length && !n.say) {
        const wi = n.currentWish();
        const a = n.wishShow; ctx.globalAlpha = a;
        const bx = ax + 16, by = top - 14;
        U.ellipse(ctx, ax + 6, top + 2, 2, 2, '#fff', 1, 0.8); U.ellipse(ctx, ax + 10, top - 4, 3, 3, '#fff', 1, 0.8);
        U.ellipse(ctx, bx, by - 6, 15, 13, '#fff', 1, 1);
        if (wi[0] === '#') this.outlinedText(ctx, wi.slice(1) === 'comfort' ? '☁' : wi.slice(1) === 'drink' ? '🥤' : '?', bx, by - 6, '#ff8fb8', 12);
        else { const def = CG.ITEMS[wi]; if (def) { ctx.save(); ctx.translate(bx, by - 6); ctx.scale(0.75, 0.75); U.shape(ctx, def.icon, 1.4); ctx.restore(); } }
        ctx.globalAlpha = 1;
      }
    }
    drawHint(ctx, w, t) {
      const g = w.goose;
      const near = g.held || g.drag ? null : w.findNear(g);
      w.hint = near;
      if (!near) return;
      let x, y;
      const o = near.obj;
      if (near.kind === 'item') { x = o.x; y = o.y - o.z - 22; }
      else if (near.kind === 'npcItem') { x = o.x; y = o.y - 62; }
      else if (near.kind === 'prop') { x = o.cx; y = (o.def.kind === 'wall' ? o.y - WH : o.y - o.def.z) - 12; }
      else { x = o.x; y = o.y - o.r * 2 - 22; }
      const b = Math.sin(t * 6) * 2;
      ctx.fillStyle = '#ffe08a'; ctx.strokeStyle = U.OUT; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x - 5, y - 6 + b); ctx.lineTo(x + 5, y - 6 + b); ctx.lineTo(x, y + b); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    drawPointers(ctx, w, t) {
      const z = this.cam.z, v = this.view;
      const targets = [];
      if (w.exitOpen && w.exitProp) targets.push([w.exitProp.cx, w.exitProp.y, '#7CFC00', 'EXIT']);
      if (w.goose.held && w.nestProp && !w.goose.held.def.tags.includes('disguise')) targets.push([w.nestProp.cx, w.nestProp.cy, '#f1d38b', 'NEST']);
      for (const [x, y, col, label] of targets) {
        if (x > v.x0 + 20 && x < v.x1 - 20 && y > v.y0 + 20 && y < v.y1 - 20) continue;
        const sx = (x - v.x0) * z, sy = (y - v.y0) * z;
        const cx = this.cw / 2, cy = this.ch / 2;
        const a = Math.atan2(sy - cy, sx - cx);
        const m = 34;
        const k = Math.min((this.cw / 2 - m) / Math.max(1e-3, Math.abs(Math.cos(a))), (this.ch / 2 - m) / Math.max(1e-3, Math.abs(Math.sin(a))));
        const px = cx + Math.cos(a) * k, py = cy + Math.sin(a) * k;
        ctx.save(); ctx.translate(px, py); ctx.rotate(a);
        ctx.fillStyle = col; ctx.strokeStyle = U.OUT; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -10); ctx.lineTo(-4, 0); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
        this.outlinedText(ctx, label, px - Math.cos(a) * 22, py - Math.sin(a) * 22, col, 10);
      }
    }
    drawMinimap(ctx, w, t) {
      this.miniRect = null;
      if (!CG.Save.data.settings.minimap || this.showMap) return;
      const m = this.mini, map = w.map, touch = CG.Input.usingTouch;
      let maxW = Math.min(230, this.cw * (this.cw < 700 ? 0.3 : 0.24)), maxH = Math.min(150, this.ch * 0.26);
      // touch: a small map in the top row, just left of the pause button (phones), so the play area stays clear
      const sa = this.safe || { r: 0, b: 0, t: 0, l: 0 };
      if (touch) {
        // (a tablet gets a bigger one when it is wide enough to keep the toasts clear of it; a very narrow
        // phone gets whatever fits between the score pill and the pause button)
        const big = Math.min(this.cw, this.ch) >= 600 && this.cw >= 860;
        maxW = Math.max(40, Math.min(big ? 190 : 128, this.cw * 0.3, this.cw - 224 - sa.l - sa.r)); maxH = Math.min(big ? 120 : 76, this.ch * 0.2);
      }
      const k = Math.min(maxW / m.width, maxH / m.height, 1.4);
      const mw = Math.round(m.width * k), mh = Math.round(m.height * k);
      // bottom-right on desktop, lifted clear of the very corner (hosts like Netlify put a badge there)
      const x = this.cw - mw - (touch ? 60 : 14) - sa.r;
      const y = touch ? 24 + sa.t : this.ch - mh - 30 - 58 - sa.b;
      // fade right down while the goose walks behind it
      const gz = this.cam.z, gsx = (w.goose.x - this.view.x0) * gz, gsy = (w.goose.y - 16 - this.view.y0) * gz, pd = 26 * gz;
      const fade = gsx > x - 6 - pd && gsx < x + mw + 6 + pd && gsy > y - 18 - pd && gsy < y + mh + 6 + pd ? 0.18 : 1;
      ctx.save();
      ctx.globalAlpha = (touch ? 0.86 : 0.93) * fade;
      U.rr(ctx, x - 6, y - 18, mw + 12, mh + 24, 8, 'rgba(30,25,20,0.72)', 'rgba(255,240,210,0.5)', 1.5);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(m, x, y, mw, mh); ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = fade;
      const s = this.miniS * k / T;
      for (const r of map.rooms) if (w.roomDark(r)) { ctx.fillStyle = 'rgba(10,10,30,0.45)'; ctx.fillRect(x + r.minX * T * s, y + r.minY * T * s, (r.maxX - r.minX + 1) * T * s, (r.maxY - r.minY + 1) * T * s); }
      // the room you're in gets a soft highlight
      const gr = w.goose.room;
      if (gr) { ctx.strokeStyle = 'rgba(255,224,138,0.9)'; ctx.lineWidth = 1.5; ctx.strokeRect(x + gr.minX * T * s + 0.5, y + gr.minY * T * s + 0.5, (gr.maxX - gr.minX + 1) * T * s - 1, (gr.maxY - gr.minY + 1) * T * s - 1); }
      if (w.nestProp) { ctx.fillStyle = '#c9a46e'; ctx.strokeStyle = '#3b302b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x + w.nestProp.cx * s, y + w.nestProp.cy * s, 3.5, 0, U.TAU); ctx.fill(); ctx.stroke(); }
      if (w.exitProp) { ctx.fillStyle = w.exitOpen ? (Math.sin(t * 6) > 0 ? '#7CFC00' : '#3a7a00') : '#e06666'; ctx.fillRect(x + w.exitProp.x * s, y + w.exitProp.y * s - 2, Math.max(4, w.exitProp.w * s), 4); }
      for (const n of w.npcs) { ctx.fillStyle = n.beh === 'patient' ? '#ff8fb8' : n.state === 'chase' ? '#ff3b2f' : n.beh === 'guard' ? '#1c2b4a' : n.beh === 'dog' ? '#d9a066' : n.beh === 'visitor' ? '#76a5af' : '#3d85c6'; ctx.fillRect(x + n.x * s - 1.5, y + n.y * s - 1.5, 3, 3); }
      const g = w.goose, pulse = 3 + Math.sin(t * 5) * 0.8;
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x + g.x * s, y + g.y * s, pulse, 0, U.TAU); ctx.fill(); ctx.stroke();
      const v = this.view; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.strokeRect(x + Math.max(0, v.x0) * s, y + Math.max(0, v.y0) * s, Math.min(mw, (v.x1 - v.x0) * s), Math.min(mh, (v.y1 - v.y0) * s));
      // header: where am I
      ctx.font = 'bold 10px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffe08a';
      let label = gr ? gr.label : w.spec.name; const maxTw = mw - (touch ? 46 : 34);
      while (label.length > 4 && ctx.measureText(label).width > maxTw) label = label.slice(0, -2);
      if (label !== (gr ? gr.label : w.spec.name)) label += '…';
      ctx.fillText('📍 ' + label, x - 1, y - 9);
      ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillText(touch ? 'tap' : 'M', x + mw + 1, y - 9);
      ctx.restore();
      this.miniRect = { x: x - 6, y: y - 18, w: mw + 12, h: mh + 24 };
    }
    drawBigMap(ctx, w, t) {
      const m = this.mini, map = w.map;
      ctx.fillStyle = 'rgba(20,16,12,0.82)'; ctx.fillRect(0, 0, this.cw, this.ch);
      const k = Math.min((this.cw - 60) / m.width, (this.ch - 110) / m.height);
      const mw = m.width * k, mh = m.height * k, x = (this.cw - mw) / 2, y = (this.ch - mh) / 2 + 16;
      ctx.imageSmoothingEnabled = false; ctx.drawImage(m, x, y, mw, mh); ctx.imageSmoothingEnabled = true;
      const s = this.miniS * k / T;
      this.outlinedText(ctx, w.spec.name + '  —  floor ' + w.spec.num + ' of ' + CG.LEVELS.length, this.cw / 2, y - 22, '#ffe08a', 16);
      for (const r of map.rooms) {
        if (!r.area) continue;
        if (w.roomDark(r)) { ctx.fillStyle = 'rgba(10,10,30,0.4)'; ctx.fillRect(x + r.minX * T * s, y + r.minY * T * s, (r.maxX - r.minX + 1) * T * s, (r.maxY - r.minY + 1) * T * s); }
        this.outlinedText(ctx, r.label, x + r.cx * s, y + r.cy * s, r.restricted ? '#ffb3a8' : '#ffffff', Math.max(8, Math.min(12, 10 * k / 3)));
      }
      if (w.nestProp) this.outlinedText(ctx, '🪺 NEST', x + w.nestProp.cx * s, y + w.nestProp.cy * s + 14, '#f1d38b', 10);
      if (w.exitProp) this.outlinedText(ctx, w.exitOpen ? '▲ ELEVATOR (OPEN)' : '▲ ELEVATOR', x + w.exitProp.cx * s, y + w.exitProp.y * s + 10, w.exitOpen ? '#7CFC00' : '#ff9b9b', 10);
      for (const n of w.npcs) { ctx.fillStyle = n.beh === 'patient' ? '#ff8fb8' : n.state === 'chase' ? '#ff3b2f' : '#6fb3ff'; ctx.beginPath(); ctx.arc(x + n.x * s, y + n.y * s, 3, 0, U.TAU); ctx.fill(); }
      const g = w.goose; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.arc(x + g.x * s, y + g.y * s, 5, 0, U.TAU); ctx.fill(); ctx.stroke();
      this.outlinedText(ctx, 'You are the white dot.   Pink: patients   Blue: staff   Red: chasing you      ' + (CG.Input.usingTouch ? '(tap to close)' : '(M to close)'), this.cw / 2, y + mh + 22, '#ddd', 11);
    }
  }
  CG.Renderer = Renderer;
})();
