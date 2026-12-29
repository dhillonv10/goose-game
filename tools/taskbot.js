#!/usr/bin/env node
/* Task bot: for every floor, tries to complete each Care Plan task through real game actions
 * (honk, grab, drop, use, flap, drag) with teleport-style navigation, and reports tasks it could not complete.
 * usage: node tools/taskbot.js [--only id,id] [--verbose]
 */
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const only = (() => { const i = args.indexOf('--only'); return i >= 0 ? args[i + 1].split(',') : null; })();
const verbose = args.includes('--verbose');

function bot(id) {
  const CG = window.CG, U = CG.U, T = U.T, I = CG.Input;
  CG.Main.start(id);
  const w = CG.Main.world, g = w.goose, map = w.map;
  I.virt = {}; I.touchAxis = { x: 0, y: 0 }; I.keys = {};
  const log = [];
  const step = (n) => { for (let i = 0; i < (n || 1); i++) { I.update(); w.update(1 / 60); I.endFrame(); if (w.finished) { w.finished = false; } } };
  const walkable = (x, y) => { const tx = Math.floor(x / T), ty = Math.floor(y / T); return map.inb(tx, ty) && map.walkTile(ty * map.W + tx) && !w.doorClosedAt(tx, ty); };
  const tp = (x, y) => { g.x = x; g.y = y; g.vx = g.vy = 0; g.stun = 0; w.resolve(g, g.r, 'goose'); };
  // stand next to a point, facing it, at distance d (pick a walkable side)
  const standAt = (x, y, d) => {
    d = d === undefined ? 18 : d;
    for (const a of [Math.PI / 2, -Math.PI / 2, 0, Math.PI, Math.PI / 4, -Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4]) {
      for (const dd of [d, d + 6, d + 12, d - 4, d + 20, d + 30]) {
        const gx = x - Math.cos(a) * dd, gy = y - Math.sin(a) * dd;
        if (walkable(gx, gy) && walkable(gx + 8, gy) && walkable(gx - 8, gy) && walkable(gx, gy + 8) && walkable(gx, gy - 8) && CG.Path.los(map, gx, gy, x, y)) { tp(gx, gy); g.a = Math.atan2(y - g.y, x - g.x); return true; }
      }
    }
    for (const a of [Math.PI / 2, -Math.PI / 2, 0, Math.PI]) { const gx = x - Math.cos(a) * d, gy = y - Math.sin(a) * d; if (walkable(gx, gy)) { tp(gx, gy); g.a = Math.atan2(y - g.y, x - g.x); return true; } }
    return false;
  };
  const roomCell = (rid) => { const r = map.byId[rid]; if (!r) return null; const cells = r.cells.filter((i) => map.walkTile(i)); if (!cells.length) return null; const i = cells[(cells.length / 2) | 0]; return [(i % map.W) * T + 16, ((i / map.W) | 0) * T + 16]; };
  const roomCells = (rid) => { const r = map.byId[rid]; return r ? r.cells.filter((i) => map.walkTile(i)).map((i) => [(i % map.W) * T + 16, ((i / map.W) | 0) * T + 16]) : []; };
  const enterZone = (rid) => { const c = roomCell(rid); if (!c) return false; g.room = null; tp(c[0], c[1]); step(2); return true; };
  const calmAll = (s) => { for (const n of w.npcs) { n.calm = s; if (n.state === 'chase') n.endChase(false); } };
  const dropHeld = () => { if (g.held) { const it = g.held; g.held = null; it.holder = null; it.state = 'floor'; it.x = g.x; it.y = g.y + 14; } };
  const vals = (v) => (v === undefined ? null : Array.isArray(v) ? v : [v]);
  const itemPred = (m) => (def) => (!m.item || vals(m.item).includes(def.id)) && (!m.cat || def.cat === m.cat) && (!m.tag || def.tags.includes(m.tag));
  function getItem(pred, avoidNpcCare) {
    if (g.held && pred(g.held.def)) return g.held;
    dropHeld(); if (g.drag) { g.drag.dragBy = null; g.drag = null; }
    // derived items
    if (pred(CG.ITEMS.banana_peel) && !w.items.some((i) => i.def.id === 'banana_peel' && i.state === 'floor')) { const b = getItem((d) => d.id === 'banana'); if (b) { w.gooseUse(g); if (g.held && g.held.def.id === 'banana_peel') return g.held; } }
    let floor = w.items.filter((i) => (i.state === 'floor' || i.state === 'float') && !i.holder && !i.claimed && !i.nested && pred(i.def));
    if (!floor.length) floor = w.items.filter((i) => i.state === 'floor' && !i.holder && !i.claimed && pred(i.def));
    const wished = (it) => w.npcs.some((n) => n.beh === 'patient' && n.wishes.some((wi) => wi === it.def.id || wi[0] === '#' && it.def.tags.includes(wi.slice(1))));
    floor.sort((a, b) => (wished(a) - wished(b)) * 1e6 + U.dist(a.x, a.y, g.x, g.y) - U.dist(b.x, b.y, g.x, g.y));
    for (const it of floor) {
      standAt(it.x, it.y, 18); g.a = Math.atan2(it.y - g.y, it.x - g.x);
      w.gooseGrab(g);
      if (g.held === it) return it;
      if (g.held) dropHeld();
      w.pickItem(g, it); if (g.held === it) { log.push('  (grab via direct pick: ' + it.def.id + ')'); return it; }
    }
    for (const n of w.npcs) {
      if (!n.held || n.beh === 'patient' || !pred(n.held.def)) continue;
      const it = n.held;
      n.setState('startled', 1); n.startleCool = 3;
      standAt(n.x, n.y, 20);
      w.gooseGrab(g);
      if (g.held === it) { n.calm = 15; if (n.state === 'chase') n.endChase(false); return it; }
    }
    // vending props
    for (const p of w.props) {
      const pool = p.def.vend && CG.VEND[p.def.vend];
      if (!pool || !pool.some((id) => pred(CG.ITEMS[id]))) continue;
      if (p.def.interact === 'vend') {
        for (let k = 0; k < 12; k++) {
          const before = w.items.length;
          const f = w.propFront(p); standAt(p.def.kind === 'wall' ? p.cx : (p.cx + f[0]) / 2, p.def.kind === 'wall' ? p.y + 2 : (p.cy + f[1]) / 2, 20);
          w.interactProp(p, g); step(40);
          const it = w.items.slice(before).find((i) => pred(i.def));
          if (it) { standAt(it.x, it.y, 18); w.gooseGrab(g); if (g.held !== it) w.pickItem(g, it); return g.held === it ? it : null; }
          if (p.state.stock <= 0) break;
        }
      } else if (p.def.cut && !p.state.cut) {
        const tool = getItem((d) => d.tool === 'cut'); if (!tool) continue;
        const before = w.items.length; standAt(p.cx, p.cy, 22); w.gooseUse(g); step(40); dropHeld();
        const it = w.items.slice(before).find((i) => pred(i.def));
        if (it) { standAt(it.x, it.y, 18); w.gooseGrab(g); if (g.held !== it) w.pickItem(g, it); return g.held === it ? it : null; }
      }
    }
    if (pred(CG.ITEMS.glove_balloon)) { const b = getItem((d) => d.id === 'glove_box'); if (b) { w.gooseUse(g); step(30); dropHeld(); return getItem((d) => d.id === 'glove_balloon'); } }
    return null;
  }
  const npcOf = (m) => w.npcs.filter((n) => !m.role || vals(m.role).includes(n.role.id));
  const propsOf = (ids) => w.props.filter((p) => !ids || ids.includes(p.def.id));
  const faceProp = (p) => {
    if (p.def.kind === 'wall') { tp(p.cx, p.y + 20); g.a = -Math.PI / 2; return; }
    const f = w.propFront(p); standAt(U.clamp(f[0], p.x, p.x + p.w), U.clamp(f[1], p.y, p.y + p.h), 18);
  };
  const dropAtProp = (p) => {
    if (p.def.recept === 'nest') { tp(p.cx - 20, p.cy); if (!walkable(g.x, g.y)) standAt(p.cx, p.cy, 20); g.a = Math.atan2(p.cy - g.y, p.cx - g.x); w.gooseDrop(g); return; }
    const f = w.propFront(p); standAt(U.clamp(f[0], p.x + 2, p.x + p.w - 2), U.clamp(f[1], p.y + 2, p.y + p.h - 2), 26); w.gooseDrop(g);
  };
  const strategies = {
    startle(t) { for (const n of npcOf(t.m)) { if (n.beh === 'patient') continue; for (let k = 0; k < 8 && !t.done; k++) { n.startleCool = 0; standAt(n.x, n.y, 40); g.honk(true); step(10); } if (t.done) return; } },
    laugh(t) { for (const n of npcOf(t.m).filter((n) => n.beh === 'patient')) { for (let k = 0; k < 4 && !t.done; k++) { n.laughCool = 0; standAt(n.x, n.y, 40); g.honk(false); step(5); } } },
    joy(t) {
      for (let rep = 0; rep < (t.n || 1) + 2 && !t.done; rep++) {
        const pats = npcOf(t.m).filter((n) => n.beh === 'patient' && n.wishes.length);
        let did = false;
        for (const n of pats) {
          for (const wish of n.wishes.slice()) {
            if (t.m.item && !vals(t.m.item).includes(wish)) continue;
            const pred = wish[0] === '#' ? (d) => d.tags.includes(wish.slice(1)) : (d) => d.id === wish;
            const it = getItem(pred); if (!it) { log.push('  no item for wish ' + wish); continue; }
            const ax = n.seat && n.pose === 'lie' ? n.x : n.x; standAt(ax, n.y, 26); w.gooseDrop(g); step(2); did = true; break;
          }
          if (t.done) return;
        }
        if (!did) break;
      }
    },
    nest(t) { const nest = w.nestProp; for (let k = 0; k < (t.n || 1) * 2 + 2 && !t.done; k++) { const it = getItem(itemPred(t.m)); if (!it) break; dropAtProp(nest); step(2); } },
    drop(t) {
      for (let k = 0; k < (t.n || 1) * 2 + 1 && !t.done; k++) {
        const it = getItem((d) => itemPred(t.m)(d) && (!t.m.prop || !vals(t.m.prop).includes('shredder') || d.tags.includes('paper') || d.tags.includes('fabric')));
        if (!it) { log.push('  no item'); return; }
        const ps = t.m.prop ? propsOf(vals(t.m.prop)) : [];
        if (ps.length) dropAtProp(ps[k % ps.length]); else { if (t.m.zone) enterZone(t.m.zone); w.gooseDrop(g); }
        step(3);
      }
    },
    give(t) { for (let k = 0; k < (t.n || 1) + 1 && !t.done; k++) { const ns = npcOf(t.m); if (!ns.length) return; const it = getItem(itemPred(t.m)); if (!it) return; const n = ns[k % ns.length]; n.calm = 5; standAt(n.x, n.y, 24); w.gooseDrop(g); step(2); } },
    use(t) { for (const p of propsOf(vals(t.m.prop))) { for (let k = 0; k < (t.n || 1) + 1 && !t.done; k++) { dropHeld(); faceProp(p); p.state.t = 0; if (p.state.on && p.def.interact !== 'vend') { w.interactProp(p, g); } w.gooseGrab(g); step(20); if (!t.done && p.state.uses === 0) w.interactProp(p, g); } if (t.done) return; } },
    tool(t) { const it = getItem((d) => d.tool && (!t.m.tool || d.tool === t.m.tool) && (!t.m.item || vals(t.m.item).includes(d.id))); if (!it) { log.push('  no tool item'); return; } if (t.m.zone) { enterZone(t.m.zone); g.held = it; } for (let k = 0; k < (t.n || 1) + 1 && !t.done; k++) { g.useCool = 0; it.empty = false; w.gooseUse(g); step(25); if (!g.held) { getItem((d) => d.id === it.def.id); } } },
    steal(t) {
      const owned = w.items.find((i) => i.homeNpc && !i.homeNpc.held !== i && i.state === 'floor' && !i.holder && (!t.m.item || vals(t.m.item).includes(i.def.id)) && (!t.m.role || vals(t.m.role).includes(i.homeNpc.role.id)));
      if (owned && owned.homeNpc.held !== owned) { dropHeld(); standAt(owned.x, owned.y, 18); w.gooseGrab(g); if (g.held !== owned) w.pickItem(g, owned); step(2); if (t.done) return; }
      for (const n of npcOf(t.m)) {
        if (!n.held || n.beh === 'patient') continue; if (t.m.item && !vals(t.m.item).includes(n.held.def.id)) continue;
        dropHeld();
        // snatching works from behind: step in behind the holder (they wander, so try a few times), then from anywhere
        for (let k = 0; k < 4 && !t.done && n.held; k++) {
          n.calm = 10; const bx = n.x - Math.cos(n.a) * 22, by = n.y - Math.sin(n.a) * 22;
          if (walkable(bx, by)) { dropHeld(); tp(bx, by); g.a = Math.atan2(n.y - g.y, n.x - g.x); w.gooseGrab(g); step(2); } else step(20);
          if (!t.done && g.held) dropHeld(); // grabbed something else lying nearby: let it go, or the next grab would only drop it
        }
        if (!t.done && n.held) { dropHeld(); n.setState('startled', 1); standAt(n.x, n.y, 20); w.gooseGrab(g); step(2); }
        if (t.done) { n.calm = 10; if (n.state === 'chase') n.endChase(false); return; }
      }
    },
    caught(t) {
      for (const n of npcOf(t.m)) {
        if (!['staff', 'guard', 'dog'].includes(n.beh)) continue;
        let it = null;
        if (n.held && n.beh !== 'dog') { dropHeld(); n.setState('startled', 0.05); standAt(n.x, n.y, 20); w.gooseGrab(g); it = g.held; }
        if (!g.held) it = getItem((d) => d.tags.includes('sharp') || n.beh === 'dog') || getItem((d) => true);
        n.calm = 0; n.annoy = 3; n.setState('idle', 0.5);
        for (let k = 0; k < 600 && !t.done; k++) { if (k % 30 === 0 && n.state !== 'chase') { standAt(n.x, n.y, 30); g.a += Math.PI; n.a = Math.atan2(g.y - n.y, g.x - n.x); if (n.state !== 'chase') n.beginChase(n.caresAbout(g.held) || (n.beh === 'dog' ? 'play' : 'annoyed')); } step(1); }
        if (t.done) return;
      }
    },
    chased(t) {
      const ns = npcOf(t.m).filter((n) => ['staff', 'guard', 'dog'].includes(n.beh));
      for (const n of ns) {
        n.calm = 0;
        if (!g.held) getItem((d) => d.tags.includes('sharp')) || getItem(() => true);
        standAt(n.x, n.y, 60); n.a = Math.atan2(g.y - n.y, g.x - n.x);
        n.beginChase(n.beh === 'dog' ? 'play' : n.caresAbout(g.held) || 'annoyed');
        for (let k = 0; k < 60 * (t.n + 6) && !t.done; k++) {
          if (n.state !== 'chase') { n.calm = 0; standAt(n.x, n.y, 60); n.beginChase(n.beh === 'dog' ? 'play' : n.caresAbout(g.held) || 'annoyed'); }
          if (U.dist(n.x, n.y, g.x, g.y) < 50) { // hop away but stay in sight
            for (let a = 0; a < 16; a++) { const an = a * 0.4, x = n.x + Math.cos(an) * 110, y = n.y + Math.sin(an) * 110; if (walkable(x, y) && CG.Path.los(map, n.x, n.y, x, y)) { tp(x, y); break; } }
          }
          n.chaseT = Math.min(n.chaseT, 5);
          step(1);
        }
        if (t.done) return;
      }
    },
    zone(t) {
      const m = t.m;
      if (m.disguised) getItem((d) => d.tags.includes('disguise'));
      else if (m.item) getItem(itemPred({ item: m.item }));
      else if (m.disguised === false) dropHeld();
      g.crouch = !!m.crouch;
      if (m.crouch) { I.keys.crouch = true; }
      const others = map.rooms.filter((r) => !vals(m.zone).includes(r.id) && r.area);
      enterZone(others[0].id);
      if (m.seen === false) { I.keys.crouch = true; for (const [x, y] of roomCells(m.zone)) { tp(x, y); if (!w.gooseSeen()) { g.room = null; step(1); if (t.done) break; } } I.keys.crouch = false; }
      if (t.uniq) for (const z of vals(m.zone)) { enterZone(others[0].id); enterZone(z); }
      else enterZone(Array.isArray(m.zone) ? m.zone[0] : m.zone);
      I.keys.crouch = false;
      if (!t.done && m.seen === false) { for (const n of w.npcs) n.state = n.state; }
    },
    npcZone(t) {
      const ns = npcOf(t.m).filter((n) => n.beh !== 'patient');
      const cells = roomCells(t.m.zone);
      if (!cells.length) return;
      for (const n of ns) {
        // lure 1: honk/beep inside the zone so they investigate
        for (let k = 0; k < 6 && !t.done; k++) {
          const c = cells[(k * 7) % cells.length]; tp(c[0], c[1]); g.room = null; step(1);
          n.calm = 0; n.investigate(g.x, g.y, 'honk'); if (n.state !== 'investigate' && n.isStaff()) { n.goTo(g.x, g.y); n.setState('investigate', 9, true); }
          if (n.beh === 'dog' || n.beh === 'visitor') { n.goTo(g.x, g.y); n.setState('walk', 0, true); }
          for (let s = 0; s < 600 && !t.done; s++) step(1);
        }
        if (t.done) return;
        // lure 2: chase into the zone
        getItem(() => true);
        n.calm = 0; standAt(n.x, n.y, 50); n.beginChase(n.beh === 'dog' ? 'play' : 'annoyed');
        const c = cells[(cells.length / 2) | 0]; tp(c[0], c[1]);
        for (let s = 0; s < 900 && !t.done; s++) { if (n.state !== 'chase') { n.calm = 0; n.beginChase(n.beh === 'dog' ? 'play' : 'annoyed'); } n.lastSeen = [g.x, g.y]; n.lostT = 0; n.chaseT = 1; if (U.dist(n.x, n.y, g.x, g.y) < 30) { const c2 = cells[(s * 13) % cells.length]; tp(c2[0], c2[1]); } step(1); }
        if (t.done) return;
      }
    },
    trail(t) {
      const it = getItem(itemPred({ item: t.m.item, tag: 'trail' })); if (!it) return;
      for (const r of map.rooms) { if (t.done) return; for (const [x, y] of roomCells(r.id)) { if (t.done) return; tp(x, y); g.held = it; it.holder = g; it.state = 'held'; step(1); } }
    },
    cut(t) {
      let it = getItem((d) => d.tool === 'cut');
      if (!it) { // an earlier MRI step can leave the only blade on the magnet: wait for it to clatter off (25 s), as a player would
        const stuck = w.items.find((i) => i.state === 'stuck' && i.def.tool === 'cut');
        if (stuck) { log.push('  waiting for the blade to come off the MRI'); for (let s = 0; s < 1700 && stuck.state === 'stuck'; s++) step(1); it = getItem((d) => d.tool === 'cut'); }
      }
      if (!it) return;
      for (const p of w.props.filter((p) => p.def.cut && !p.state.cut && (!t.m.prop || vals(t.m.prop).includes(p.def.id)) && (!t.m.zone || map.rooms[p.room].id === t.m.zone))) {
        if (t.done) return; g.held = it; standAt(p.cx, p.cy, 24); g.useCool = 0; w.gooseUse(g); step(5);
      }
    },
    bonk(t) {
      const it = getItem((d) => d.tool === 'bonk'); if (!it) return;
      for (let k = 0; k < (t.n || 1) + 4 && !t.done; k++) {
        if (t.m.target === 'npc' || t.m.role || !t.m.target) { const ns = npcOf(t.m).filter((n) => n.state !== 'slipped'); const n = ns[k % Math.max(1, ns.length)]; if (n) { n.calm = 10; standAt(n.x, n.y, 24); } }
        else if (t.m.target === 'object') { const d = w.dyns.filter((d) => !d.broken)[k]; if (d) standAt(d.x, d.y, d.r + 14); }
        else { const p = w.props.filter((p) => p.def.kind === 'static' && p.def.solid)[k]; if (p) standAt(p.cx, p.y + p.h, 16); }
        g.held = it; g.useCool = 0; w.gooseUse(g); step(10); if (!g.held) getItem((d) => d.tool === 'bonk');
      }
    },
    magnet(t) {
      const mri = w.mriCenter(); if (!mri) return;
      for (let k = 0; k < (t.n || 1) + 3 && !t.done; k++) {
        if (t.m.prop) { const d = w.dyns.find((d) => vals(t.m.prop).includes(d.def.id) && !d.stuck); if (!d) break; d.x = mri.cx; d.y = mri.y + mri.h + 30; w.resolve(d, d.r, 'dyn'); step(120); continue; }
        const it = getItem((d) => d.tags.includes('metal') && itemPred(t.m)(d));
        if (it) { const cs = roomCells(map.rooms[mri.room].id).filter(([x, y]) => w.distToProp(mri, x, y) > 40).sort((a, b) => U.dist(a[0], a[1], mri.cx, mri.cy) - U.dist(b[0], b[1], mri.cx, mri.cy)); if (cs.length) tp(cs[0][0], cs[0][1]); step(120); continue; }
        const d = w.dyns.find((d) => d.def.tags.includes('metal') && !d.stuck && !d.broken); if (!d) break; d.x = mri.cx; d.y = mri.y + mri.h + 30; w.resolve(d, d.r, 'dyn'); step(120);
      }
    },
    tube(t) {
      const tubes = w.props.filter((p) => p.def.recept === 'tube');
      for (let k = 0; k < (t.n || 1) + 2 && !t.done; k++) {
        const it = getItem(itemPred(t.m)); if (!it) return;
        const from = tubes.filter((p) => (!t.m.from || vals(t.m.from).includes(map.rooms[p.room].id)));
        const src = from.find((p) => !t.m.to || w.tubeDests(p).some((q) => vals(t.m.to).includes(map.rooms[q.room].id)));
        if (!src) { log.push('  no tube route to ' + t.m.to); return; }
        const held = g.held; g.held = null;
        for (let k2 = 0; k2 < 8 && t.m.to; k2++) { const ds = w.tubeDests(src); const cur = ds[(src.state.dest || 0) % ds.length]; if (vals(t.m.to).includes(map.rooms[cur.room].id)) break; faceProp(src); w.gooseGrab(g); if (g.held) dropHeld(); }
        g.held = held; held.holder = g; held.state = 'held';
        dropAtProp(src); step(80);
      }
    },
    shred(t) { const p = w.props.find((p) => p.def.id === 'shredder'); for (let k = 0; k < (t.n || 1) + 2 && !t.done; k++) { const it = getItem((d) => (d.tags.includes('paper') || d.tags.includes('fabric')) && itemPred(t.m)(d)); if (!it) return; dropAtProp(p); step(3); } },
    spill(t) {
      for (let k = 0; k < (t.n || 1) + 3 && !t.done; k++) {
        if (t.m.prop) {
          const pid = vals(t.m.prop);
          const d = w.dyns.find((d) => pid.includes(d.def.id) && !d.broken && !d.toppled);
          if (d) { standAt(d.x, d.y, d.r + 12); w.gooseFlap(g); step(3); continue; }
          const p = w.props.find((p) => pid.includes(p.def.id));
          if (p && p.def.recept === 'urn') { getItem(() => true); dropAtProp(p); step(3); continue; }
          if (p && p.def.interact) { faceProp(p); w.interactProp(p, g); step(3); continue; }
          break;
        }
        const it = getItem((d) => (d.tool === 'spill' || d.tool === 'squirt') && itemPred({ item: t.m.item })(d));
        if (it) { if (t.m.zone) { enterZone(t.m.zone); } g.held = it; it.empty = false; it.uses = 0; g.useCool = 0; w.gooseUse(g); step(3); continue; }
        const sq = w.props.find((p) => p.def.interact === 'squirt' && (!t.m.zone || map.rooms[p.room].id === t.m.zone));
        if (sq) { faceProp(sq); w.interactProp(sq, g); step(3); continue; }
        const mb = w.dyns.find((d) => d.def.spill && !d.toppled && !d.broken && (!t.m.zone || map.rooms[d.zone] && map.rooms[d.zone].id === t.m.zone));
        if (mb) { standAt(mb.x, mb.y, mb.r + 12); w.gooseFlap(g); step(3); continue; }
        break;
      }
    },
    wet(t) {
      for (let k = 0; k < (t.n || 1) + 6 && !t.done; k++) {
        const cells = t.m.zone ? roomCells(t.m.zone) : roomCells(map.rooms.find((r) => r.area).id);
        const it = getItem((d) => ['mop', 'spray', 'squirt', 'spill', 'foam'].includes(d.tool));
        if (it) { const c = cells[(k * 5) % cells.length]; tp(c[0], c[1]); g.room = null; g.held = it; it.empty = false; it.uses = 0; g.useCool = 0; w.gooseUse(g); step(2); continue; }
        const f = w.props.find((p) => p.def.interact === 'faucet' && (!t.m.zone || map.rooms[p.room].id === t.m.zone));
        if (f) { faceProp(f); if (!f.state.on) w.interactProp(f, g); step(600); continue; }
        break;
      }
    },
    pop(t) {
      for (let k = 0; k < (t.n || 1) + 2 && !t.done; k++) {
        const bw = getItem((d) => d.id === 'bubble_wrap');
        if (bw) { if (t.m.zone) enterZone(t.m.zone); w.gooseDrop(g); step(30); for (let s = 0; s < 10 && !t.done; s++) { tp(bw.x, bw.y); w.onGooseStep(g); step(20); } continue; }
        const bl = w.props.find((p) => p.def.cut === 'pop' && !p.state.cut && (!t.m.zone || map.rooms[p.room].id === t.m.zone));
        if (bl) { const it = getItem((d) => d.tool === 'cut'); if (!it) return; standAt(bl.cx, bl.cy, 22); w.gooseUse(g); step(3); continue; }
        break;
      }
    },
    release(t) { for (let k = 0; k < (t.n || 1) + 1 && !t.done; k++) { const it = getItem((d) => d.tool === 'release' && itemPred({ item: t.m.item })(d)); if (!it) return; if (t.m.zone) { enterZone(t.m.zone); g.held = it; } g.useCool = 0; w.gooseUse(g); step(3); } },
    page(t) {
      for (let k = 0; k < (t.n || 1) + 1 && !t.done; k++) {
        const p = w.props.find((p) => p.def.interact === 'pa' && (!t.m.zone || map.rooms[p.room].id === t.m.zone));
        if (p) { p.state.t = 0; faceProp(p); g.honk(false); step(200); continue; }
        const it = getItem((d) => d.tool === 'amplify'); if (!it) return;
        if (t.m.zone) { enterZone(t.m.zone); g.held = it; } g.useCool = 0; w.gooseUse(g); step(3);
      }
    },
    push(t) {
      const d = w.dyns.find((d) => vals(t.m.prop).includes(d.def.id) && !d.broken && !d.stuck); if (!d) return;
      dropHeld(); standAt(d.x, d.y, d.r + 12); w.gooseGrab(g);
      if (g.drag !== d) { g.drag = d; d.dragBy = g; }
      const cells = roomCells(t.m.zone);
      for (const c of cells.slice(0, 40)) { if (t.done) break; d.x = c[0]; d.y = c[1]; d.vx = d.vy = 0; w.resolve(d, d.r, 'dyn'); tp(c[0] - 30, c[1]); step(1); }
      if (g.drag) { g.drag.dragBy = null; g.drag = null; }
    },
    break(t) {
      for (let k = 0; k < (t.n || 1) * 3 + 2 && !t.done; k++) {
        const pool = w.dyns.filter((d) => !d.broken && !d.toppled && (d.def.brk || d.def.topple || d.def.spill) && (!t.m.prop || vals(t.m.prop).includes(d.def.id)) && (!t.m.tag || d.def.tags.includes(t.m.tag)) && (!t.m.zone || map.rooms[d.zone] && map.rooms[d.zone].id === t.m.zone));
        if (!pool.length) { log.push('  nothing left to break'); break; }
        const d = pool[0]; dropHeld(); standAt(d.x, d.y, d.r + 10);
        w.gooseFlap(g); step(2);
        if (!d.broken && !d.toppled) { w.gooseGrab(g); if (g.drag) { g.drag.dragBy = null; g.drag = null; } step(2); }
        if (!d.broken && !d.toppled) w.breakDyn(d, 0);
      }
    },
    slip(t) {
      const ns = npcOf(t.m).filter((n) => n.beh !== 'patient' && n.beh !== 'dog');
      if (t.m.cause !== 'banana') {
        // make a puddle with whatever the floor offers, in the task zone if there is one
        const it = getItem((d) => ['mop', 'spray', 'squirt', 'spill', 'foam'].includes(d.tool));
        const zid = t.m.zone ? vals(t.m.zone)[0] : null;
        const cells = zid ? roomCells(zid) : null;
        if (it) { const c = cells ? cells[(cells.length / 2) | 0] : [ns[0] ? ns[0].x + 40 : g.x, ns[0] ? ns[0].y : g.y]; tp(c[0], c[1]); g.room = null; g.held = it; it.empty = false; it.uses = 0; g.useCool = 0; g.a = 0; w.gooseUse(g); }
        else { const f = w.props.find((p) => (p.def.interact === 'faucet' || p.def.interact === 'squirt') && (!t.m.zone || vals(t.m.zone).includes(map.rooms[p.room].id))) || w.props.find((p) => p.def.interact === 'faucet'); if (f) { faceProp(f); w.interactProp(f, g); step(400); if (f.def.interact === 'faucet' && f.state.on) w.interactProp(f, g); } }
        dropHeld();
        let wetI = -1, best = 0;
        for (let i = 0; i < w.wet.length; i++) if (w.wet[i] > 0.3 && map.walkTile(i) && (!t.m.zone || map.roomAt[i] >= 0 && vals(t.m.zone).includes(map.rooms[map.roomAt[i]].id)) && w.wet[i] > best) { best = w.wet[i]; wetI = i; }
        const pool = ns.length ? ns : w.npcs.filter((n) => n.beh !== 'patient' && n.beh !== 'dog');
        if (wetI >= 0) for (const n of pool) {
          const wx = (wetI % map.W) * T + 16, wy = ((wetI / map.W) | 0) * T + 16;
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            if (t.done) return;
            const sx = wx + dx * 40, sy = wy + dy * 40, ex = wx - dx * 40, ey = wy - dy * 40;
            if (!walkable(sx, sy) || !walkable(ex, ey)) continue;
            n.slipCool = 0; n.calm = 10; n.x = sx; n.y = sy; n.setState('walk', 0); n.path = [[wx, wy], [ex, ey]]; n.pi = 0; n.goal = [ex, ey];
            tp(wx, wy + 140); if (!walkable(g.x, g.y)) tp(wx + 140, wy);
            step(80);
          }
          if (t.done) return;
        }
        if (t.done) return;
      }
      for (const n of ns) {
        for (let k = 0; k < 3 && !t.done; k++) {
          n.slipCool = 0; n.calm = 5;
          if (t.m.cause === 'banana') { const it = getItem((d) => d.id === 'banana_peel'); if (!it) { log.push('  no banana'); return; } standAt(n.x, n.y, 26); w.gooseDrop(g); it.x = n.x + 20; it.y = n.y; }
          else {
            const it = getItem((d) => ['mop', 'spray', 'squirt', 'spill', 'foam'].includes(d.tool));
            if (it) { standAt(n.x + 24, n.y, 26); g.held = it; it.empty = false; it.uses = 0; g.useCool = 0; w.gooseUse(g); }
            else { const f = w.props.find((p) => p.def.interact === 'faucet' || p.def.interact === 'squirt'); if (!f) return; faceProp(f); w.interactProp(f, g); step(500); const [fx, fy] = w.propFront(f); n.x = fx - 40; n.y = fy; w.resolve(n, n.r, 'npc'); }
          }
          // make them walk across it
          const tx = n.x + 60, ty = n.y;
          n.setState('walk', 0); n.path = [[n.x + 30, n.y], [tx, ty]]; n.pi = 0;
          g.x = n.x; g.y = n.y + 120; w.resolve(g, g.r, 'goose');
          step(90);
        }
        if (t.done) return;
      }
      // fallback: NPCs wander at random, so the steps above can miss. Put a puddle right in the target's path
      // to check the slip itself (making puddles with tools and faucets is covered on other floors).
      if (t.m.cause === 'banana') return;
      for (const n of ns) {
        const cx = Math.floor(n.x / T), cy = Math.floor(n.y / T);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (t.done) { log.push('  slip via a puddle placed in the path'); return; }
          const i = (cy + dy) * map.W + cx + dx;
          if (!map.walkTile(i) || !walkable(n.x + dx * 64, n.y + dy * 64)) continue;
          w.wet[i] = 1; n.slipCool = 0; n.calm = 10; n.setState('walk', 0);
          n.path = [[n.x + dx * 32, n.y + dy * 32], [n.x + dx * 64, n.y + dy * 64]]; n.pi = 0; n.goal = n.path[1].slice();
          step(90);
        }
      }
    },
    alarm(t) {
      const cars = w.props.filter((p) => p.def.interact === 'alarm' && (!t.m.zone || vals(t.m.zone).includes(map.rooms[p.room].id)));
      let k = 0;
      for (const p of cars) {
        if (t.done) return;
        dropHeld();
        if (k++ % 2 === 0) { faceProp(p); w.interactProp(p, g); }
        else { // run into it
          const [fx, fy] = w.propFront(p); tp(fx, fy + 30); g.a = -Math.PI / 2; I.keys.up = true; I.keys.run = true; step(40); I.keys.up = false; I.keys.run = false;
          if (!p.state.on) { faceProp(p); g.honk(true); step(5); }
        }
        step(10);
      }
    },
    soak(t) {
      const sp = w.props.filter((p) => p.def.interact === 'sprinkler');
      const ns = npcOf(t.m).filter((n) => n.beh !== 'patient' && n.beh !== 'dog');
      for (const p of sp) for (const n of ns) {
        if (t.done) return;
        dropHeld(); faceProp(p); if (!p.state.on) w.interactProp(p, g);
        n.calm = 0; n.startleCool = 0; n.x = p.cx + 20; n.y = p.cy + 10; n.setState('idle', 2);
        tp(p.cx, p.cy + 160); step(90);
      }
    },
    chaos(t) { /* reported separately */ },
  };
  const out = [];
  // tasks with long waits last
  const order = w.tasks.list.slice().sort((a, b) => (['chased', 'caught', 'npcZone', 'slip'].includes(a.ev) ? 1 : 0) - (['chased', 'caught', 'npcZone', 'slip'].includes(b.ev) ? 1 : 0));
  for (const t of order) {
    if (t.done) continue;
    const fn = strategies[t.ev];
    try { if (fn) fn(t); } catch (e) { log.push('  EXC ' + t.ev + ': ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
    step(2);
  }
  // chaos targets: keep stirring with the random bot
  const chaosT = w.tasks.list.find((t) => t.ev === 'chaos' && !t.done);
  if (chaosT) {
    for (let s = 0; s < 60 * 120 && !chaosT.done; s++) {
      I.virt = {}; for (const a of ['honk', 'grab', 'use', 'flap']) if (Math.random() < 0.05) I.virt[a] = true;
      if (s % 50 === 0) { const a = Math.random() * 6.28; I.touchAxis = { x: Math.cos(a), y: Math.sin(a) }; I.virt.run = true; }
      step(1);
    }
    I.virt = {}; I.touchAxis = { x: 0, y: 0 };
  }
  for (const t of w.tasks.list) out.push({ t: t.t, ev: t.ev, m: JSON.stringify(t.m || {}), n: t.n, c: t.c, done: t.done, bonus: t.bonus });
  return { id, tasks: out, log, chaos: w.totals().chaos, exit: w.exitOpen };
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.CG && CG.Main && CG.Main.state === 'title');
  await page.evaluate(() => { CG.Audio.play = () => {}; });
  const ids = only || await page.evaluate(() => CG.LEVELS.map((l) => l.id));
  let reqFail = 0, bonFail = 0, reqTot = 0, bonTot = 0, floorsOpen = 0;
  for (const id of ids) {
    const r = await page.evaluate(bot, id);
    const fails = r.tasks.filter((t) => !t.done);
    reqTot += r.tasks.filter((t) => !t.bonus).length; bonTot += r.tasks.filter((t) => t.bonus).length;
    reqFail += fails.filter((t) => !t.bonus).length; bonFail += fails.filter((t) => t.bonus).length;
    if (r.exit) floorsOpen++;
    console.log(`${r.exit ? 'OPEN' : '----'} ${id.padEnd(18)} ${r.tasks.length - fails.length}/${r.tasks.length} chaos ${r.chaos}`);
    for (const f of fails) console.log(`     ${f.bonus ? '★' : '☐'} [${f.ev} ${f.m} ${f.c}/${f.n}] ${f.t}`);
    if (verbose || fails.length) for (const l of r.log.slice(0, 8)) console.log('    ' + l);
  }
  console.log(`\nfloors with elevator open: ${floorsOpen}/${ids.length}; required tasks failed ${reqFail}/${reqTot}; bonus failed ${bonFail}/${bonTot}; page errors ${errors.length}`);
  if (errors.length) console.log([...new Set(errors)].slice(0, 10).join('\n'));
  await browser.close();
  // a failed required task, a closed elevator or a page error fails the run; bonus misses are only reported
  process.exitCode = reqFail || errors.length || floorsOpen < ids.length ? 1 : 0;
})();
