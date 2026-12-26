/* CODE GOOSE — A* pathfinding, path smoothing and line-of-sight on the tile grid */
(function () {
  'use strict';
  const CG = (typeof window !== 'undefined' ? window : globalThis).CG;
  const U = CG.U, T = U.T;
  const { WALL, VOID } = CG.TILE;

  class Heap {
    constructor() { this.a = []; this.f = []; }
    push(n, f) { const a = this.a, fa = this.f; a.push(n); fa.push(f); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (fa[p] <= f) break; a[i] = a[p]; fa[i] = fa[p]; i = p; } a[i] = n; fa[i] = f; }
    pop() {
      const a = this.a, fa = this.f; const top = a[0]; const ln = a.pop(), lf = fa.pop();
      if (a.length) {
        let i = 0; const n = a.length;
        for (;;) { let l = 2 * i + 1, r = l + 1, m = i, mf = lf; if (l < n && fa[l] < mf) { m = l; mf = fa[l]; } if (r < n && fa[r] < mf) { m = r; mf = fa[r]; } if (m === i) break; a[i] = a[m]; fa[i] = fa[m]; i = m; }
        a[i] = ln; fa[i] = lf;
      }
      return top;
    }
    get size() { return this.a.length; }
  }

  const P = (CG.Path = {});
  let gScore = null, came = null, closed = null, stamp = null, curStamp = 0, lastN = 0;

  P.nearestWalk = (map, tx, ty, maxR) => {
    if (map.inb(tx, ty) && map.walkTile(ty * map.W + tx)) return [tx, ty];
    for (let r = 1; r <= (maxR || 4); r++)
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const x = tx + dx, y = ty + dy;
        if (map.inb(x, y) && map.walkTile(y * map.W + x)) return [x, y];
      }
    return null;
  };

  P.find = (map, sx, sy, gx, gy, maxNodes) => {
    const W = map.W, N = W * map.H;
    if (N !== lastN) { gScore = new Float32Array(N); came = new Int32Array(N); closed = new Uint32Array(N); stamp = new Uint32Array(N); lastN = N; curStamp = 0; }
    curStamp++;
    let s = P.nearestWalk(map, Math.floor(sx / T), Math.floor(sy / T), 2);
    let g = P.nearestWalk(map, Math.floor(gx / T), Math.floor(gy / T), 5);
    if (!s || !g) return null;
    const si = s[1] * W + s[0], gi = g[1] * W + g[0];
    if (si === gi) return [[gx, gy]];
    const heap = new Heap();
    const h = (i) => { const x = i % W, y = (i / W) | 0; const dx = Math.abs(x - g[0]), dy = Math.abs(y - g[1]); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    stamp[si] = curStamp; gScore[si] = 0; came[si] = -1; heap.push(si, h(si));
    let found = false, count = 0; maxNodes = maxNodes || 9000;
    const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    while (heap.size) {
      const cur = heap.pop();
      if (closed[cur] === curStamp) continue;
      closed[cur] = curStamp;
      if (cur === gi) { found = true; break; }
      if (++count > maxNodes) break;
      const cx = cur % W, cy = (cur / W) | 0;
      for (const [dx, dy, c] of DIRS) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= map.H) continue;
        const ni = ny * W + nx;
        if (!map.walkTile(ni) || closed[ni] === curStamp) continue;
        if (dx && dy && (!map.walkTile(cy * W + nx) || !map.walkTile(ny * W + cx))) continue;
        const ng = gScore[cur] + c + (map.wetAt ? map.wetAt(ni) * 0.0 : 0);
        if (stamp[ni] !== curStamp || ng < gScore[ni]) { stamp[ni] = curStamp; gScore[ni] = ng; came[ni] = cur; heap.push(ni, ng + h(ni)); }
      }
    }
    if (!found) return null;
    const pts = [];
    for (let i = gi; i !== -1; i = came[i]) pts.push([(i % W) * T + T / 2, ((i / W) | 0) * T + T / 2]);
    pts.reverse();
    pts[pts.length - 1] = [gx, gy];
    if (!P.clear(map, pts[pts.length - 1][0], pts[pts.length - 1][1], pts[pts.length - 1][0], pts[pts.length - 1][1], 8)) pts[pts.length - 1] = [g[0] * T + T / 2, g[1] * T + T / 2];
    return P.smooth(map, [[sx, sy]].concat(pts.slice(1)), 9);
  };

  // is a circle of radius r able to travel straight from (x0,y0) to (x1,y1)?
  P.clear = (map, x0, y0, x1, y1, r) => {
    const d = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(d / 6));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
        const tx = Math.floor((x + ox) / T), ty = Math.floor((y + oy) / T);
        if (!map.inb(tx, ty) || !map.walkTile(ty * map.W + tx)) return false;
      }
    }
    return true;
  };

  P.smooth = (map, pts, r) => {
    if (pts.length <= 2) return pts.slice(1);
    const out = [];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !P.clear(map, pts[i][0], pts[i][1], pts[j][0], pts[j][1], r)) j--;
      out.push(pts[j]); i = j;
    }
    return out;
  };

  // line of sight blocked by walls only
  P.los = (map, x0, y0, x1, y1) => {
    let tx = Math.floor(x0 / T), ty = Math.floor(y0 / T);
    const ex = Math.floor(x1 / T), ey = Math.floor(y1 / T);
    const dx = x1 - x0, dy = y1 - y0;
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const tdx = dx === 0 ? 1e9 : Math.abs(T / dx), tdy = dy === 0 ? 1e9 : Math.abs(T / dy);
    let tmx = dx === 0 ? 1e9 : ((sx > 0 ? (tx + 1) * T - x0 : x0 - tx * T) / Math.abs(dx));
    let tmy = dy === 0 ? 1e9 : ((sy > 0 ? (ty + 1) * T - y0 : y0 - ty * T) / Math.abs(dy));
    for (let n = 0; n < 200; n++) {
      if (tx === ex && ty === ey) return true;
      if (tmx < tmy) { tmx += tdx; tx += sx; } else { tmy += tdy; ty += sy; }
      const t = map.tile(tx, ty);
      if (t === WALL || t === VOID) return false;
    }
    return true;
  };
})();
