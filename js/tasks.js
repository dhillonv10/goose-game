/* CODE GOOSE — task tracking and static task validation */
(function () {
  'use strict';
  const CG = (typeof window !== 'undefined' ? window : globalThis).CG;

  // event -> allowed match keys
  const EVENTS = (CG.TASK_EVENTS = {
    startle: ['role', 'zone'], slip: ['role', 'zone', 'cause'], break: ['prop', 'zone', 'tag'],
    drop: ['item', 'cat', 'zone', 'prop', 'tag'], nest: ['item', 'cat', 'tag'], give: ['item', 'role', 'zone', 'tag'],
    joy: ['role', 'item', 'zone'], laugh: ['role', 'zone'], use: ['prop', 'zone'], tool: ['tool', 'item', 'zone'],
    steal: ['item', 'role'], caught: ['role', 'item'], chased: ['role'], zone: ['zone', 'disguised', 'crouch', 'item', 'seen'],
    npcZone: ['role', 'zone', 'state'], trail: ['item'], cut: ['prop', 'zone'], bonk: ['target', 'role'],
    magnet: ['item', 'prop'], tube: ['item', 'from', 'to'], shred: ['item'], spill: ['zone', 'item', 'prop'],
    wet: ['zone'], pop: ['zone'], release: ['item', 'zone'], page: ['zone'], push: ['prop', 'zone'], chaos: [],
    alarm: ['prop', 'zone'], soak: ['role', 'zone'],
  });

  const DISTINCT = new Set(['use', 'alarm', 'magnet', 'nest', 'bonk', 'slip', 'steal', 'break']);

  function match(m, p) {
    if (!m) return true;
    for (const k in m) {
      const v = m[k];
      if (k === 'tag') { if (!(p.tags || []).includes(v)) return false; continue; }
      const pv = p[k];
      if (Array.isArray(v)) { if (!v.includes(pv)) return false; }
      else if (v !== pv) return false;
    }
    return true;
  }
  CG.taskMatch = match;

  class Tasks {
    constructor(world, specs) {
      this.w = world;
      this.list = (specs || []).map((s, i) => Object.assign({ i, n: 1, c: 0, done: false, bonus: false, m: {} }, s, { n: s.n || 1, c: 0, done: false }));
      this.recent = null;
    }
    get required() { return this.list.filter((t) => !t.bonus); }
    get bonus() { return this.list.filter((t) => t.bonus); }
    allRequiredDone() { return this.required.every((t) => t.done); }
    allBonusDone() { return this.bonus.every((t) => t.done); }
    onEvent(type, p, amount) {
      for (const t of this.list) {
        if (t.done || t.ev !== type) continue;
        if (!match(t.m, p)) continue;
        // "do X to N things" counts N different things (each event carries a key naming its object)
        if (t.n > 1 && (t.uniq || DISTINCT.has(type))) {
          const v = t.uniq ? p[t.uniq] : (p.src !== undefined ? p.src : p.key);
          if (v !== undefined) { t.seen = t.seen || new Set(); if (t.seen.has(v)) continue; t.seen.add(v); }
        }
        t.c = Math.min(t.n, t.c + (amount || 1));
        if (t.c >= t.n) { t.done = true; this.w.onTaskDone(t); }
        else this.w.onTaskProgress(t);
      }
    }
    tickChaos(chaos) {
      for (const t of this.list) {
        if (t.done || t.ev !== 'chaos') continue;
        t.c = Math.min(t.n, Math.floor(chaos));
        if (t.c >= t.n) { t.done = true; this.w.onTaskDone(t); }
      }
    }
  }
  CG.Tasks = Tasks;

  // ---------------- static validation ----------------
  CG.validateLevel = function (spec, map, pop) {
    const errs = [], warns = [];
    const E = (s) => errs.push(s), Wn = (s) => warns.push(s);
    for (const f of ['id', 'num', 'wing', 'name', 'layout', 'legend', 'start', 'tasks']) if (spec[f] === undefined) E(`missing field ${f}`);
    const rooms = new Set(map.rooms.map((r) => r.id));
    const npcs = (spec.npcs || []).map(CG.normNpc);
    const roles = new Set(npcs.map((n) => n.role));
    const propIds = new Set(pop.props.map((p) => p.def.id).concat(pop.dyns.map((d) => d.def.id)));
    const allProps = pop.props.map((p) => p.def).concat(pop.dyns.map((d) => d.def));
    const countProp = (id) => allProps.filter((d) => d.id === id).length;
    // item availability
    const items = new Set(pop.items.map((i) => i.def.id));
    for (const n of npcs) if (n.holds) { if (!CG.ITEMS[n.holds]) E(`npc ${n.role} holds unknown item ${n.holds}`); else items.add(n.holds); }
    for (const d of allProps) if (d.vend && (d.interact === 'vend' || d.cut)) for (const id of CG.VEND[d.vend] || []) items.add(id);
    if (items.has('banana')) items.add('banana_peel');
    if (items.has('glove_box')) items.add('glove_balloon');
    const itemDefs = [...items].map((i) => CG.ITEMS[i]).filter(Boolean);
    const hasTool = (t) => itemDefs.some((d) => d.tool === t);
    const hasTag = (t) => itemDefs.some((d) => d.tags.includes(t));
    const hasInteract = (t) => allProps.some((d) => d.interact === t);
    const slipSource = hasTool('mop') || hasTool('squirt') || hasTool('spill') || hasTool('foam') || items.has('banana_peel') || hasTool('spray') ||
      hasInteract('faucet') || hasInteract('squirt') || hasInteract('sprinkler') || allProps.some((d) => d.spill) || roles.has('janitor');
    const wetSource = hasTool('mop') || hasTool('squirt') || hasTool('spill') || hasTool('foam') || hasTool('spray') || hasInteract('faucet') || hasInteract('squirt') || hasInteract('sprinkler') || allProps.some((d) => d.spill);
    const breakables = allProps.filter((d) => d.brk || d.topple || d.spill && d.kind === 'dyn');
    const patients = npcs.filter((n) => CG.ROLES[n.role] && CG.ROLES[n.role].behavior === 'patient');
    const chasers = new Set(npcs.filter((n) => { const r = CG.ROLES[n.role]; return r && ['staff', 'guard', 'dog'].includes(r.behavior); }).map((n) => n.role));
    const tubes = pop.props.filter((p) => p.def.recept === 'tube');

    for (const n of npcs) {
      const r = CG.ROLES[n.role]; if (!r) continue;
      if (r.behavior === 'patient' && n.wish) for (const w of n.wish) {
        if (w[0] === '#') { if (!hasTag(w.slice(1))) E(`patient wish tag ${w} has no matching item available`); }
        else if (!CG.ITEMS[w]) E(`patient wish unknown item ${w}`);
        else if (!items.has(w)) E(`patient wish ${w} is not available on this floor`);
      }
    }
    // locked doors need a way through
    if (map.doors.some((d) => d.locked)) {
      if (!hasTag('key')) {
        // staff routes through locked doors are acceptable but warn
        Wn('locked door(s) but no keycard/key_ring item: goose must tailgate staff');
      }
    }
    if (!spec.tasks || spec.tasks.length < 3) E('needs at least 3 tasks');
    let req = 0;
    for (const t of spec.tasks || []) {
      const tag = `task "${t.t}"`;
      if (!t.t) E('task without text');
      if (!t.bonus) req++;
      const keys = EVENTS[t.ev];
      if (!keys) { E(`${tag}: unknown event ${t.ev}`); continue; }
      const m = t.m || {}, n = t.n || 1;
      for (const k in m) if (!keys.includes(k)) E(`${tag}: key "${k}" not valid for ${t.ev}`);
      const vals = (v) => (Array.isArray(v) ? v : [v]);
      if (m.role) for (const r of vals(m.role)) if (!roles.has(r)) E(`${tag}: role ${r} not on this floor`);
      for (const zk of ['zone', 'to', 'from']) if (m[zk]) for (const z of vals(m[zk])) if (!rooms.has(z)) E(`${tag}: room ${z} does not exist`);
      if (m.item) for (const it of vals(m.item)) { if (!CG.ITEMS[it]) E(`${tag}: unknown item ${it}`); else if (!items.has(it)) E(`${tag}: item ${it} not available on this floor`); }
      if (m.prop && !['drop'].includes(t.ev)) for (const p of vals(m.prop)) { if (!CG.PROPS[p]) E(`${tag}: unknown prop ${p}`); else if (!propIds.has(p)) E(`${tag}: prop ${p} not placed on this floor (add it to props)`); }
      if (m.prop && t.ev === 'drop') for (const p of vals(m.prop)) { if (!CG.PROPS[p]) E(`${tag}: unknown prop ${p}`); else if (!propIds.has(p)) E(`${tag}: prop ${p} not placed`); else if (!CG.PROPS[p].recept) E(`${tag}: prop ${p} is not a receptacle`); }
      if (m.cat && !CG.ITEM_CATS.includes(m.cat)) E(`${tag}: unknown category ${m.cat}`);
      if (m.tag && !hasTag(m.tag) && ['drop', 'nest', 'give'].includes(t.ev)) E(`${tag}: no item with tag ${m.tag}`);
      switch (t.ev) {
        case 'startle': if (m.role) for (const r of vals(m.role)) { const rd = CG.ROLES[r]; if (rd && (rd.behavior === 'patient')) E(`${tag}: patients cannot be startled (use laugh)`); } break;
        case 'slip': if (!slipSource) E(`${tag}: no slip source (mop, sanitizer, banana, sink, spill...)`); if (m.role) for (const r of vals(m.role)) { const rd = CG.ROLES[r]; if (rd && rd.behavior === 'patient') E(`${tag}: patients never slip`); } break;
        case 'break': {
          const pool = m.prop ? breakables.filter((d) => vals(m.prop).includes(d.id)) : breakables;
          if (pool.length < n) E(`${tag}: needs ${n} breakables but only ${pool.length} placed`);
          if (m.prop) for (const p of vals(m.prop)) if (CG.PROPS[p] && !(CG.PROPS[p].brk || CG.PROPS[p].topple || CG.PROPS[p].spill)) E(`${tag}: prop ${p} is not breakable`);
          break;
        }
        case 'nest': {
          if (!pop.nest) E(`${tag}: no nest`);
          if (!m.item && !m.cat && !m.tag && items.size < n) E(`${tag}: not enough items`);
          if (m.item && n > 1) { // nest tasks count different items: enough copies must exist (placed or from vending/props)
            const placed = pop.items.filter((i) => vals(m.item).includes(i.def.id)).length;
            const vendable = allProps.some((d) => d.vend && (CG.VEND[d.vend] || []).some((x) => vals(m.item).includes(x))) || allProps.some((d) => d.spawns && vals(m.item).some((x) => (d.spawns || []).includes(x)));
            if (placed < n && !vendable) Wn(`${tag}: needs ${n} different ${m.item} but only ${placed} placed`);
          }
          break;
        }
        case 'joy': { const wishes = patients.reduce((a, p) => a + ((p.wish || []).length), 0); if (wishes < n) E(`${tag}: needs ${n} wishes but patients only have ${wishes}`); if (m.role) for (const r of vals(m.role)) if (!patients.some((p) => p.role === r && (p.wish || []).length)) E(`${tag}: no ${r} with a wish`); break; }
        case 'laugh': if (!patients.length) E(`${tag}: no patients`); break;
        case 'give': break;
        case 'use': if (!m.prop) E(`${tag}: use needs m.prop`); else { for (const p of vals(m.prop)) if (CG.PROPS[p] && !CG.PROPS[p].interact) E(`${tag}: prop ${p} is not interactive`); const have = vals(m.prop).reduce((a, p) => a + countProp(p), 0); if (have < n) E(`${tag}: needs ${n} different ${m.prop} but only ${have} placed`); } break;
        case 'tool': if (m.tool && !hasTool(m.tool)) E(`${tag}: no item with tool ${m.tool}`); if (m.item && CG.ITEMS[m.item] && !CG.ITEMS[m.item].tool) E(`${tag}: item ${m.item} has no tool action`); break;
        case 'steal': { const holders = npcs.filter((x) => x.holds && (!m.role || vals(m.role).includes(x.role)) && (!m.item || vals(m.item).includes(x.holds))); if (!holders.length) E(`${tag}: no NPC holding a matching item`); break; }
        case 'caught': if (m.role && ![...vals(m.role)].every((r) => chasers.has(r))) E(`${tag}: role cannot catch`); break;
        case 'chased': if (m.role) { for (const r of vals(m.role)) if (!chasers.has(r)) E(`${tag}: ${r} never chases`); } else if (!chasers.size) E(`${tag}: nobody chases`); break;
        case 'zone': if (m.disguised && !hasTag('disguise')) E(`${tag}: no disguise item available`); if (!m.zone) E(`${tag}: zone task needs m.zone`); break;
        case 'npcZone': if (!m.role) Wn(`${tag}: npcZone without role`); break;
        case 'trail': if (!hasTag('trail')) E(`${tag}: no trail item`); break;
        case 'cut': {
          if (!hasTool('cut')) E(`${tag}: no cutting tool (scalpel / giant scissors)`);
          const targets = allProps.filter((d) => d.cut && (!m.prop || vals(m.prop).includes(d.id)));
          if (targets.length < n) E(`${tag}: needs ${n} cut targets, found ${targets.length}`);
          break;
        }
        case 'bonk': if (!hasTool('bonk')) E(`${tag}: no reflex hammer`); break;
        case 'magnet': if (!propIds.has('mri')) E(`${tag}: no MRI`); if (!hasTag('metal') && !allProps.some((d) => d.kind === 'dyn' && d.tags.includes('metal'))) E(`${tag}: nothing metal`); break;
        case 'tube': {
          if (tubes.length < 2) E(`${tag}: needs 2+ linked tube/chute stations`);
          if (m.to) for (const z of vals(m.to)) if (!tubes.some((p) => map.rooms[p.room].id === z)) E(`${tag}: no tube station in ${z}`);
          break;
        }
        case 'shred': if (!propIds.has('shredder')) E(`${tag}: no shredder`); if (!hasTag('paper')) E(`${tag}: no paper items`); break;
        case 'spill': case 'wet': if (!wetSource) E(`${tag}: nothing to make a puddle with`); break;
        case 'pop': if (!items.has('bubble_wrap') && !propIds.has('balloons')) E(`${tag}: nothing to pop`); if (propIds.has('balloons') && !items.has('bubble_wrap') && !hasTool('cut')) E(`${tag}: balloons need a scalpel to pop`); break;
        case 'release': if (!hasTool('release')) E(`${tag}: no balloon`); break;
        case 'page': if (!hasInteract('pa') && !hasTool('amplify')) E(`${tag}: no PA mic / podium / megaphone`); break;
        case 'push': if (!m.prop) E(`${tag}: push needs m.prop`); else for (const p of vals(m.prop)) if (CG.PROPS[p] && !CG.PROPS[p].push) E(`${tag}: ${p} is not pushable`); if (!m.zone) E(`${tag}: push needs m.zone`); break;
        case 'alarm': if (!hasInteract('alarm')) E(`${tag}: no car to set off`); else if (countProp('car') < n) E(`${tag}: needs ${n} cars`); break;
        case 'soak': if (!hasInteract('sprinkler')) E(`${tag}: no sprinkler`); if (m.role && !roles.has(m.role)) E(`${tag}: no ${m.role} on this floor`); break;
        case 'chaos': if (n < 100) Wn(`${tag}: chaos threshold very low`); break;
      }
    }
    if (req < 3) E('needs at least 3 required (non-bonus) tasks');
    if (!(spec.tasks || []).some((t) => t.bonus)) Wn('no bonus tasks');
    return { errs, warns };
  };
})();
