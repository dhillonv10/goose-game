/* CODE GOOSE — map builder.
 * Layout chars are 4x4 tile cells. Grid lines between cells become 1-tile walls where the
 * neighbouring rooms differ; doors are carved into shared walls.
 * populate() furnishes the map deterministically and guarantees connectivity.
 */
(function () {
  'use strict';
  const CG = (typeof window !== 'undefined' ? window : globalThis).CG;
  const U = CG.U, T = U.T;
  const VOID = 0, WALL = 1, FLOOR = 2, DOOR = 3;
  CG.TILE = { VOID, WALL, FLOOR, DOOR };
  const S = 4;
  const OUTDOOR = new Set(['garden', 'garage', 'roof', 'dock', 'plaza', 'gala', 'lot', 'healing']);
  CG.OUTDOOR = OUTDOOR;

  CG.LEVELS = CG.LEVELS || [];
  CG.LEVEL_BY_ID = CG.LEVEL_BY_ID || {};
  CG.addLevel = (spec) => {
    if (CG.LEVEL_BY_ID[spec.id]) throw new Error('Duplicate level id ' + spec.id);
    if (spec.order === undefined) spec.order = spec.num || 999;
    CG.LEVELS.push(spec); CG.LEVEL_BY_ID[spec.id] = spec;
    // campaign order comes from `order`; floor numbers are always 1..N in that order
    CG.LEVELS.sort((a, b) => a.order - b.order);
    CG.LEVELS.forEach((l, i) => { l.num = i + 1; });
  };

  function buildMap(spec) {
    const L = spec.layout;
    const rows = L.length, cols = Math.max(...L.map((r) => r.length));
    const W = cols * S + 1, H = rows * S + 1;
    const cell = (cx, cy) => (cx < 0 || cy < 0 || cx >= cols || cy >= rows ? '.' : (L[cy][cx] || '.'));
    const tiles = new Uint8Array(W * H);
    const roomAt = new Int16Array(W * H).fill(-1);
    const rooms = [], byChar = {}, byId = {};
    const errors = [];
    for (const ch of Object.keys(spec.legend)) {
      const d = spec.legend[ch];
      const r = { idx: rooms.length, ch, id: d[0], type: d[1], label: d[2] || d[0], flags: d[3] || '', cells: [], minX: 1e9, minY: 1e9, maxX: -1, maxY: -1 };
      r.restricted = r.flags.includes('r'); r.dark = r.flags.includes('d'); r.nodecor = r.flags.includes('n');
      r.outdoor = OUTDOOR.has(r.type);
      if (!CG.DECOR[r.type]) errors.push(`room ${r.id}: unknown room type "${r.type}"`);
      if (byId[r.id]) errors.push(`duplicate room id ${r.id}`);
      rooms.push(r); byChar[ch] = r; byId[r.id] = r;
    }
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const ch = cell(x, y);
      if (ch !== '.' && !byChar[ch]) { errors.push(`layout char "${ch}" has no legend entry`); byChar[ch] = rooms[0]; }
    }
    const R = (ch) => byChar[ch].idx;
    const pairTiles = {};
    const addPair = (a, b, i) => {
      if (a === '.' || b === '.' || a === b) return;
      const k = a < b ? a + b : b + a;
      (pairTiles[k] = pairTiles[k] || []).push(i);
    };
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const i = ty * W + tx;
      const onX = tx % S === 0, onY = ty % S === 0;
      const cx = Math.floor(tx / S), cy = Math.floor(ty / S);
      if (!onX && !onY) {
        const ch = cell(cx, cy);
        if (ch === '.') tiles[i] = VOID; else { tiles[i] = FLOOR; roomAt[i] = R(ch); }
      } else if (onX !== onY) {
        const a = onX ? cell(cx - 1, cy) : cell(cx, cy - 1), b = cell(cx, cy);
        if (a === b) { if (a === '.') tiles[i] = VOID; else { tiles[i] = FLOOR; roomAt[i] = R(a); } }
        else { tiles[i] = WALL; addPair(a, b, i); }
      } else {
        const tl = cell(cx - 1, cy - 1), tr = cell(cx, cy - 1), bl = cell(cx - 1, cy), br = cell(cx, cy);
        if (tl === tr && tr === bl && bl === br) { if (tl === '.') tiles[i] = VOID; else { tiles[i] = FLOOR; roomAt[i] = R(tl); } }
        else {
          tiles[i] = WALL;
          if (tl === tr && bl === br) addPair(tl, bl, i);
          else if (tl === bl && tr === br) addPair(tl, tr, i);
        }
      }
    }
    // doors
    const doorSpec = spec.doors || {};
    const rule = (k) => doorSpec[k] || doorSpec[k[1] + k[0]] || 'door';
    for (const k of Object.keys(doorSpec)) {
      const kk = k[0] < k[1] ? k : k[1] + k[0];
      if (!pairTiles[kk]) errors.push(`doors: rooms ${k} do not share a wall`);
      if (!['door', 'open', 'wide', 'locked', 'none'].includes(doorSpec[k])) errors.push(`doors: bad rule ${doorSpec[k]} for ${k}`);
    }
    const doors = [];
    for (const k of Object.keys(pairTiles)) {
      const rl = rule(k);
      if (rl === 'none') continue;
      const list = pairTiles[k];
      if (rl === 'open') { for (const i of list) { tiles[i] = FLOOR; roomAt[i] = R(k[0]); } continue; }
      const set = new Set(list), seen = new Set(), runs = [];
      for (const i of list) {
        if (seen.has(i)) continue;
        const run = [], st = [i]; seen.add(i);
        while (st.length) { const j = st.pop(); run.push(j); for (const n of [j - 1, j + 1, j - W, j + W]) if (set.has(n) && !seen.has(n)) { seen.add(n); st.push(n); } }
        run.sort((a, b) => a - b); runs.push(run);
      }
      runs.sort((a, b) => b.length - a.length);
      const run = runs[0];
      if (run.length < 2) continue;
      const carve = (centre, width) => {
        const tl = [];
        let s = Math.max(0, Math.min(run.length - width, Math.round(centre - width / 2)));
        for (let j = s; j < s + width && j < run.length; j++) tl.push(run[j]);
        for (const i of tl) tiles[i] = DOOR;
        const vertical = tl.length > 1 ? (tl[1] - tl[0]) === W : (tiles[tl[0] - 1] === WALL || tiles[tl[0] + 1] === WALL) === false;
        doors.push({ tiles: tl, pair: k, locked: rl === 'locked', vertical, rooms: [R(k[0]), R(k[1])] });
      };
      if (rl === 'wide') carve(run.length / 2, Math.max(2, Math.floor(run.length * 0.6)));
      else if (run.length >= 15 && rl !== 'locked') { carve(run.length * 0.25, 2); carve(run.length * 0.75, 2); }
      else carve(run.length / 2, 2);
    }
    for (let i = 0; i < W * H; i++) if (tiles[i] === FLOOR && roomAt[i] >= 0) {
      const r = rooms[roomAt[i]], x = i % W, y = (i / W) | 0;
      r.cells.push(i);
      if (x < r.minX) r.minX = x; if (y < r.minY) r.minY = y; if (x > r.maxX) r.maxX = x; if (y > r.maxY) r.maxY = y;
    }
    for (const r of rooms) {
      r.area = r.cells.length;
      r.cx = ((r.minX + r.maxX + 1) / 2) * T; r.cy = ((r.minY + r.maxY + 1) / 2) * T;
      if (!r.area) errors.push(`room ${r.id} (${r.ch}) has no floor (not used in layout?)`);
    }
    // wall styles
    const wallStyle = new Uint8Array(W * H); // 0 interior 1 hedge 2 concrete 3 railing 4 glass
    for (let i = 0; i < W * H; i++) if (tiles[i] === WALL) {
      const x = i % W, y = (i / W) | 0;
      let indoor = false, out = null;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ri = roomAt[ny * W + nx]; if (ri < 0) continue;
        const r = rooms[ri]; if (r.outdoor) out = r.type; else indoor = true;
      }
      wallStyle[i] = indoor || !out ? 0 : (out === 'garden' || out === 'plaza' || out === 'gala' || out === 'healing') ? 1 : (out === 'roof' ? 3 : 2);
      // glass skywalk walls: walls that only touch skywalk rooms (and the outside)
      let sky = false, other = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ri = roomAt[ny * W + nx]; if (ri < 0) continue;
        if (rooms[ri].type === 'skywalk') sky = true; else other = true;
      }
      if (sky && !other) wallStyle[i] = 4;
    }
    const map = {
      W, H, tiles, roomAt, rooms, byId, doors, wallStyle, errors,
      propAt: new Int16Array(W * H).fill(-1), solidProp: new Uint8Array(W * H), reserved: new Uint8Array(W * H),
      dynAt: new Uint8Array(W * H),
    };
    map.inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    map.tile = (x, y) => (map.inb(x, y) ? tiles[y * W + x] : VOID);
    map.walkTile = (i) => (tiles[i] === FLOOR || tiles[i] === DOOR) && !map.solidProp[i];
    // static solidity for physics (walls, void, solid props). Doors are handled by entities.
    map.solidAt = (x, y) => { if (!map.inb(x, y)) return true; const i = y * W + x; const t = tiles[i]; return t === WALL || t === VOID || map.solidProp[i] === 1; };
    map.roomAtPx = (px, py) => { const x = Math.floor(px / T), y = Math.floor(py / T); if (!map.inb(x, y)) return null; const ri = roomAt[y * W + x]; return ri >= 0 ? rooms[ri] : null; };
    map.isWallTile = (x, y) => map.tile(x, y) === WALL;
    return map;
  }
  CG.buildMap = buildMap;

  // flood fill walkable tiles; returns [reachableCount, totalWalkable]
  function connectivity(map, start) {
    const { W, H } = map; let total = 0;
    for (let i = 0; i < W * H; i++) if (map.walkTile(i)) total++;
    if (start < 0 || !map.walkTile(start)) return [0, total];
    const seen = new Uint8Array(W * H); const st = [start]; seen[start] = 1; let n = 0;
    while (st.length) {
      const i = st.pop(); n++;
      const x = i % W;
      if (x > 0 && !seen[i - 1] && map.walkTile(i - 1)) { seen[i - 1] = 1; st.push(i - 1); }
      if (x < W - 1 && !seen[i + 1] && map.walkTile(i + 1)) { seen[i + 1] = 1; st.push(i + 1); }
      if (i - W >= 0 && !seen[i - W] && map.walkTile(i - W)) { seen[i - W] = 1; st.push(i - W); }
      if (i + W < W * H && !seen[i + W] && map.walkTile(i + W)) { seen[i + W] = 1; st.push(i + W); }
    }
    return [n, total];
  }
  CG.connectivity = connectivity;

  const SEAT_ALIAS = { bed: 'hospital_bed', recliner: 'recliner', chair: 'chair', bench: 'bench', sofa: 'sofa', exam: 'exam_table' };

  /* Furnish a map. Returns placements; entities are created by the World. */
  function populate(map, spec, seed) {
    const rng = U.rng(seed || U.hash(spec.id));
    const { W, H, tiles, roomAt } = map;
    const errors = map.errors.slice();
    const out = { props: [], dyns: [], items: [], npcs: [], errors, warnings: [] };
    const room = (id) => { const r = map.byId[id]; if (!r) errors.push(`unknown room "${id}"`); return r; };

    // reserve door tiles and their surroundings
    for (const d of map.doors) for (const i of d.tiles) {
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (map.inb(x + dx, y + dy)) map.reserved[(y + dy) * W + x + dx] = 1;
    }
    // reserve openings ('open' doors) too: wall-line floor tiles of size... handled implicitly.

    let ignoreReserved = false;
    const isFree = (i, r) => tiles[i] === FLOOR && roomAt[i] === r.idx && map.propAt[i] < 0 && !map.dynAt[i] && (ignoreReserved || !map.reserved[i]);
    const wallN = (x, y, w) => { for (let k = 0; k < w; k++) if (map.tile(x + k, y - 1) !== WALL) return false; return true; };
    const wallS = (x, y, w, h) => { for (let k = 0; k < w; k++) if (map.tile(x + k, y + h) !== WALL) return false; return true; };
    const wallW = (x, y, h) => { for (let k = 0; k < h; k++) if (map.tile(x - 1, y + k) !== WALL) return false; return true; };
    const wallE = (x, y, w, h) => { for (let k = 0; k < h; k++) if (map.tile(x + w, y + k) !== WALL) return false; return true; };

    function candidates(r, w, h, rule) {
      const res = [], north = [];
      for (let y = r.minY; y <= r.maxY - h + 1; y++) for (let x = r.minX; x <= r.maxX - w + 1; x++) {
        let ok = true;
        for (let dy = 0; dy < h && ok; dy++) for (let dx = 0; dx < w && ok; dx++) if (!isFree((y + dy) * W + x + dx, r)) ok = false;
        if (!ok) continue;
        if (rule === 'north') { if (wallN(x, y, w)) res.push([x, y]); continue; }
        if (rule === 'wall') {
          if (wallN(x, y, w)) north.push([x, y]);
          else if (wallS(x, y, w, h) || wallW(x, y, h) || wallE(x, y, w, h)) res.push([x, y]);
          continue;
        }
        if (rule === 'center') {
          let ring = true;
          for (let yy = y - 1; yy <= y + h && ring; yy++) for (let xx = x - 1; xx <= x + w && ring; xx++) {
            const ii = yy * W + xx; if (!map.inb(xx, yy) || tiles[ii] !== FLOOR || roomAt[ii] !== r.idx || map.propAt[ii] >= 0) ring = false;
          }
          if (ring) res.push([x, y]);
          continue;
        }
        res.push([x, y]);
      }
      rng.shuffle(res); rng.shuffle(north);
      return rule === 'wall' ? north.concat(res) : res;
    }

    let startIdx = -1;
    function tryPlace(def, r, rule, opts, critical) {
      opts = opts || {};
      if (def.kind === 'dyn') return placeDyn(def, r, rule, opts, critical);
      const w = def.w, h = def.h;
      let cands;
      if (opts.at) {
        const x = r.minX + opts.at[0], y = r.minY + opts.at[1];
        cands = [[x, y]];
      } else cands = candidates(r, w, h, rule || def.place);
      if (!opts.at && rule === 'wall' && cands.length === 0) cands = candidates(r, w, h, 'any');
      for (let c = 0; c < cands.length && c < 60; c++) {
        const [x, y] = cands[c];
        const cells = [];
        let ok = true;
        for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
          const ii = (y + dy) * W + x + dx;
          if (!map.inb(x + dx, y + dy) || tiles[ii] !== FLOOR || roomAt[ii] !== r.idx || map.propAt[ii] >= 0) ok = false;
          cells.push(ii);
        }
        if (!ok) continue;
        const pi = out.props.length;
        for (const ii of cells) { map.propAt[ii] = pi; if (def.solid) map.solidProp[ii] = 1; }
        if (def.solid && startIdx >= 0) {
          const [n, tot] = connectivity(map, startIdx);
          if (n < tot) { for (const ii of cells) { map.propAt[ii] = -1; map.solidProp[ii] = 0; } continue; }
        }
        const p = { def, tx: x, ty: y, room: r.idx, opts, seed: rng.int(0, 9999), seatsUsed: [] };
        out.props.push(p);
        return p;
      }
      if (critical) errors.push(`could not place ${def.id} in room ${r.id}`);
      return null;
    }
    function placeDyn(def, r, rule, opts, critical) {
      const cells = r.cells.filter((i) => isFree(i, r) && !map.dynAt[i]);
      rng.shuffle(cells);
      const wallAdj = (i) => { const x = i % W, y = (i / W) | 0; return map.tile(x - 1, y) === WALL || map.tile(x + 1, y) === WALL || map.tile(x, y - 1) === WALL || map.tile(x, y + 1) === WALL; };
      rule = rule || def.place;
      let pick = null;
      if (opts.at) { const ii = (r.minY + opts.at[1]) * W + r.minX + opts.at[0]; if (tiles[ii] === FLOOR) pick = ii; }
      if (pick === null) for (const i of cells) { if (rule === 'wall' && !wallAdj(i)) continue; if (rule === 'center' && wallAdj(i)) continue; pick = i; break; }
      if (pick === null && cells.length) pick = cells[0];
      if (pick === null) { if (critical) errors.push(`could not place ${def.id} in room ${r.id}`); return null; }
      map.dynAt[pick] = 1;
      const d = { def, x: (pick % W) * T + T / 2, y: ((pick / W) | 0) * T + T / 2, room: r.idx, opts, seed: rng.int(0, 9999) };
      out.dyns.push(d);
      return d;
    }

    // ---- start position ----
    const startRoom = room(spec.start) || map.rooms[0];
    if (startRoom && startRoom.cells.length) {
      const cx = (startRoom.minX + startRoom.maxX) / 2, cy = (startRoom.minY + startRoom.maxY) / 2;
      let best = -1, bd = 1e9;
      for (const i of startRoom.cells) { const x = i % W, y = (i / W) | 0; const d = (x - cx) ** 2 + (y - cy) ** 2 + (map.reserved[i] ? 50 : 0); if (d < bd) { bd = d; best = i; } }
      startIdx = best;
      const sx = best % W, sy = (best / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (map.inb(sx + dx, sy + dy)) map.reserved[(sy + dy) * W + sx + dx] = 1;
      out.start = { x: sx * T + T / 2, y: sy * T + T / 2 };
    } else errors.push('no start room');
    map.startIdx = startIdx;

    // ---- exit elevator ----
    const exitRoom = room(spec.exit || spec.start);
    if (exitRoom) {
      let p = tryPlace(CG.PROPS.elevator, exitRoom, 'north', {}, false);
      if (!p) { ignoreReserved = true; p = tryPlace(CG.PROPS.elevator, exitRoom, 'north', {}, true); ignoreReserved = false; }
      if (p) { out.exit = p; for (let k = 0; k < 2; k++) { const ii = p.ty * W + p.tx + k; map.reserved[ii] = 1; if (map.inb(p.tx + k, p.ty + 1)) map.reserved[ii + W] = 1; } }
    }
    // ---- nest ----
    const nestRoom = room(spec.nest || spec.start);
    if (nestRoom) {
      const saved = []; // temporarily unreserve start area so the nest can sit near the start
      const p = tryPlace(CG.PROPS.nest, nestRoom, 'any', {}, true);
      if (p) out.nest = p;
      void saved;
    }
    // ---- key props ----
    for (const kp of spec.props || []) {
      const [id, rid, opts] = kp;
      const def = CG.PROPS[id];
      if (!def) { errors.push(`unknown prop "${id}"`); continue; }
      const r = room(rid); if (!r) continue;
      const n = (opts && opts.n) || 1;
      for (let k = 0; k < n; k++) {
        const p = tryPlace(def, r, (opts && opts.place) || def.place, opts || {}, true);
        if (p) p.key = true;
      }
    }
    // ---- NPC stations and patient seats ----
    const npcSpecs = (spec.npcs || []).map(normNpc);
    for (const ns of npcSpecs) {
      const role = CG.ROLES[ns.role];
      if (!role) { errors.push(`unknown role "${ns.role}"`); continue; }
      const r = room(ns.home); if (!r) continue;
      for (const z of ns.patrol) room(z);
      if (role.station && role.stationary) {
        const has = out.props.some((p) => p.room === r.idx && role.station.includes(p.def.id));
        if (!has) tryPlace(CG.PROPS[role.station[0]], r, 'wall', {}, true);
      }
      if (role.behavior === 'patient' && ns.seat && ns.seat !== 'wheelchair' && ns.seat !== 'walk' && ns.seat !== 'stand') {
        const pid = SEAT_ALIAS[ns.seat] || ns.seat;
        const def = CG.PROPS[pid];
        if (!def || !def.seats) { errors.push(`bad seat "${ns.seat}" for patient in ${ns.home}`); continue; }
        const freeSeat = out.props.some((p) => p.room === r.idx && p.def.id === pid && p.seatsUsed.length + (p.reservedSeats || 0) < p.def.seats.length);
        if (!freeSeat) tryPlace(def, r, def.place === 'center' ? 'center' : 'wall', {}, true);
        const p = out.props.find((p) => p.room === r.idx && p.def.id === pid && p.seatsUsed.length + (p.reservedSeats || 0) < p.def.seats.length);
        if (p) p.reservedSeats = (p.reservedSeats || 0) + 1;
      }
    }
    // ---- decor ----
    if (spec.decor !== false) {
      for (const r of map.rooms) {
        if (r.nodecor || !r.area) continue;
        const recipe = CG.DECOR[r.type] || [];
        for (const [pid, cnt, rl] of recipe) {
          const def = CG.PROPS[pid]; if (!def) { errors.push('decor: unknown prop ' + pid); continue; }
          let n = typeof cnt === 'function' ? cnt(r.area) : cnt;
          if (def.kind === 'wall' && out.props.some((p) => p.room === r.idx && p.def.id === pid)) n = Math.max(0, n - 1);
          for (let k = 0; k < n; k++) tryPlace(def, r, rl || def.place, {}, false);
        }
      }
    }
    // ---- items ----
    const nearFurniture = (i) => { const x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + dy) * W + x + dx; if (map.solidProp[j] || tiles[j] === WALL) return true; } return false; };
    const itemTaken = new Set();
    for (const it of spec.items || []) {
      const [id, rid, cnt] = it;
      const def = CG.ITEMS[id];
      if (!def) { errors.push(`unknown item "${id}"`); continue; }
      const r = room(rid); if (!r) continue;
      for (let k = 0; k < (cnt || 1); k++) {
        let cells = r.cells.filter((i) => map.walkTile(i) && map.propAt[i] < 0 && !itemTaken.has(i) && !map.dynAt[i]);
        if (!cells.length) cells = r.cells.filter((i) => map.walkTile(i) && map.propAt[i] < 0 && !itemTaken.has(i));
        if (!cells.length) { errors.push(`no space for item ${id} in ${rid}`); break; }
        const pref = cells.filter((i) => nearFurniture(i) && !map.reserved[i]);
        const pool = pref.length && rng() < 0.8 ? pref : cells;
        const i = rng.pick(pool); itemTaken.add(i);
        out.items.push({ def, x: (i % W) * T + T / 2 + rng.range(-6, 6), y: ((i / W) | 0) * T + T / 2 + rng.range(-6, 6), room: r.idx });
      }
    }
    // ---- NPCs ----
    const npcTaken = new Set();
    for (const ns of npcSpecs) {
      const role = CG.ROLES[ns.role]; if (!role) continue;
      const r = map.byId[ns.home]; if (!r) continue;
      const n = { spec: ns, role, room: r.idx, x: 0, y: 0, seat: null };
      if (role.behavior === 'patient' && ns.seat && ns.seat !== 'wheelchair' && ns.seat !== 'walk' && ns.seat !== 'stand') {
        const pid = SEAT_ALIAS[ns.seat] || ns.seat;
        const p = out.props.find((p) => p.room === r.idx && p.def.id === pid && p.seatsUsed.length < p.def.seats.length);
        if (p) {
          const si = p.def.seats.findIndex((s, k) => !p.seatsUsed.includes(k));
          p.seatsUsed.push(si);
          const s = p.def.seats[si];
          n.x = p.tx * T + s[0]; n.y = p.ty * T + s[1]; n.seat = { prop: p, pose: p.def.seatPose || 'sit' };
          out.npcs.push(n); continue;
        }
      }
      let spot = -1;
      if (role.stationary && role.station) {
        const st = out.props.find((p) => p.room === r.idx && role.station.includes(p.def.id) && !p.manned);
        if (st) {
          st.manned = true;
          const opts = [];
          for (let dx = 0; dx < st.def.w; dx++) opts.push((st.ty + st.def.h) * W + st.tx + dx, (st.ty - 1) * W + st.tx + dx);
          for (let dy = 0; dy < st.def.h; dy++) opts.push((st.ty + dy) * W + st.tx - 1, (st.ty + dy) * W + st.tx + st.def.w);
          spot = opts.find((i) => map.walkTile(i) && roomAt[i] === r.idx && !npcTaken.has(i) && !map.dynAt[i]) ?? -1;
          if (spot >= 0) n.station = st;
        }
      }
      if (spot < 0) {
        const cells = r.cells.filter((i) => map.walkTile(i) && !npcTaken.has(i) && !map.reserved[i] && !map.dynAt[i]);
        const pool = cells.length ? cells : r.cells.filter((i) => map.walkTile(i));
        spot = pool.length ? rng.pick(pool) : -1;
      }
      if (spot < 0) { errors.push(`no space for npc ${ns.role} in ${ns.home}`); continue; }
      npcTaken.add(spot);
      n.x = (spot % W) * T + T / 2; n.y = ((spot / W) | 0) * T + T / 2;
      out.npcs.push(n);
    }
    // final connectivity check
    const [reach, tot] = connectivity(map, startIdx);
    if (reach < tot) errors.push(`map not fully connected: ${reach}/${tot} tiles reachable`);
    // all rooms reachable (by at least one tile)
    return out;
  }
  CG.populate = populate;

  function normNpc(n) {
    if (!Array.isArray(n)) return Object.assign({ patrol: [], holds: null, opts: {} }, n, { opts: n.opts || n });
    const [role, home, patrol, holds, opts] = n;
    const o = opts || {};
    return { role, home, patrol: patrol || [], holds: holds || null, opts: o, wish: o.wish || null, seat: o.seat || null };
  }
  CG.normNpc = normNpc;

  // ASCII dump for debugging / validator
  CG.dumpMap = (map, pop) => {
    const lines = [];
    for (let y = 0; y < map.H; y++) {
      let s = '';
      for (let x = 0; x < map.W; x++) {
        const i = y * map.W + x; const t = map.tiles[i];
        if (pop && pop.start && Math.floor(pop.start.x / T) === x && Math.floor(pop.start.y / T) === y) { s += '@'; continue; }
        if (t === VOID) s += ' '; else if (t === WALL) s += '#'; else if (t === DOOR) s += map.doors.some((d) => d.locked && d.tiles.includes(i)) ? 'L' : '+';
        else if (map.solidProp[i]) s += 'o'; else if (map.propAt[i] >= 0) s += ','; else s += '.';
      }
      lines.push(s);
    }
    return lines.join('\n');
  };
})();
