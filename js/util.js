/* CODE GOOSE — utilities: math, RNG, colour, vector-shape mini DSL */
(function () {
  'use strict';
  const CG = (typeof window !== 'undefined' ? window : globalThis).CG = (typeof window !== 'undefined' ? window : globalThis).CG || {};
  // The (fictional) hospital. Change the name here; index.html repeats it in <title> and the description.
  CG.HOSPITAL = { name: 'Featherstone Memorial Cancer Center', short: 'Featherstone Memorial', tag: 'On the Loose at' };
  const U = (CG.U = {});

  U.T = 32;            // tile size in world px
  U.WALLH = 26;        // wall height in px (3/4 view)
  U.OUT = '#3b302b';   // cartoon outline colour
  U.TAU = Math.PI * 2;

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  U.dist2 = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; };
  U.angDiff = (a, b) => {
    let d = (b - a) % U.TAU;
    if (d > Math.PI) d -= U.TAU;
    if (d < -Math.PI) d += U.TAU;
    return d;
  };
  U.approach = (v, t, s) => (v < t ? Math.min(t, v + s) : Math.max(t, v - s));
  U.ease = (t) => t * t * (3 - 2 * t);

  U.hash = (s) => {
    let h = 2166136261 >>> 0;
    s = String(s);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };

  U.rng = (seed) => {
    let a = (seed >>> 0) || 0x9e3779b9;
    const r = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    r.range = (lo, hi) => lo + r() * (hi - lo);
    r.pick = (arr) => arr[Math.floor(r() * arr.length)];
    r.chance = (p) => r() < p;
    r.shuffle = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
      return arr;
    };
    return r;
  };
  U.rand = U.rng((Date.now() ^ 0x5bd1e995) >>> 0);

  // ---- colour helpers ----
  const hexCache = {};
  U.hex2rgb = (hex) => {
    if (hexCache[hex]) return hexCache[hex];
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return (hexCache[hex] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  };
  U.shade = (hex, amt) => {
    if (!hex || hex[0] !== '#') return hex;
    const [r, g, b] = U.hex2rgb(hex);
    const f = (c) => Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt);
    return '#' + [f(r), f(g), f(b)].map((c) => U.clamp(c, 0, 255).toString(16).padStart(2, '0')).join('');
  };
  U.rgba = (hex, a) => { const [r, g, b] = U.hex2rgb(hex); return `rgba(${r},${g},${b},${a})`; };

  // ---- canvas helpers ----
  U.rrPath = (ctx, x, y, w, h, r) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  U.rr = (ctx, x, y, w, h, r, fill, stroke, lw) => {
    ctx.beginPath(); U.rrPath(ctx, x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke === 1 ? U.OUT : stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
  };
  U.ellipse = (ctx, x, y, rx, ry, fill, stroke, lw) => {
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, U.TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke === 1 ? U.OUT : stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
  };

  /*
   * Vector-shape mini DSL. Each entry:
   *  ['r',x,y,w,h,fill,stroke]          rect
   *  ['rr',x,y,w,h,r,fill,stroke]       rounded rect
   *  ['c',x,y,r,fill,stroke]            circle
   *  ['e',x,y,rx,ry,fill,stroke,rot]    ellipse
   *  ['p',[x,y,...],fill,stroke]        polygon
   *  ['l',x1,y1,x2,y2,color,width]      line
   *  ['pl',[x,y,...],color,width]       polyline
   *  ['a',x,y,r,a0,a1,color,width]      arc stroke
   *  ['t',text,x,y,color,size]          text
   * stroke: 1 = default outline colour, string = colour, falsy = none
   */
  U.shape = (ctx, list, lw) => {
    lw = lw || 1.4;
    for (let n = 0; n < list.length; n++) {
      const s = list[n];
      let fill = null, stroke = null;
      ctx.beginPath();
      switch (s[0]) {
        case 'r': ctx.rect(s[1], s[2], s[3], s[4]); fill = s[5]; stroke = s[6]; break;
        case 'rr': U.rrPath(ctx, s[1], s[2], s[3], s[4], s[5]); fill = s[6]; stroke = s[7]; break;
        case 'c': ctx.arc(s[1], s[2], Math.max(0.1, s[3]), 0, U.TAU); fill = s[4]; stroke = s[5]; break;
        case 'e': ctx.ellipse(s[1], s[2], Math.max(0.1, s[3]), Math.max(0.1, s[4]), s[7] || 0, 0, U.TAU); fill = s[5]; stroke = s[6]; break;
        case 'p': {
          const p = s[1];
          ctx.moveTo(p[0], p[1]);
          for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
          ctx.closePath(); fill = s[2]; stroke = s[3]; break;
        }
        case 'l':
          ctx.moveTo(s[1], s[2]); ctx.lineTo(s[3], s[4]);
          ctx.strokeStyle = s[5] === 1 ? U.OUT : s[5]; ctx.lineWidth = s[6] || lw; ctx.lineCap = 'round'; ctx.stroke();
          continue;
        case 'pl': {
          const p = s[1];
          ctx.moveTo(p[0], p[1]);
          for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
          ctx.strokeStyle = s[2] === 1 ? U.OUT : s[2]; ctx.lineWidth = s[3] || lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
          continue;
        }
        case 'a':
          ctx.arc(s[1], s[2], s[3], s[4], s[5]);
          ctx.strokeStyle = s[6] === 1 ? U.OUT : s[6]; ctx.lineWidth = s[7] || lw; ctx.lineCap = 'round'; ctx.stroke();
          continue;
        case 't':
          ctx.fillStyle = s[4] || '#222';
          ctx.font = `bold ${s[5] || 8}px "Trebuchet MS", Arial, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(s[1], s[2], s[3]);
          continue;
        default: continue;
      }
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke === 1 ? U.OUT : stroke; ctx.lineWidth = lw; ctx.stroke(); }
    }
  };

  U.fmt = (n) => Math.round(n).toLocaleString('en-US');
  U.fmtTime = (s) => {
    s = Math.max(0, Math.floor(s));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  U.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Line segment vs axis-aligned rect intersection (for LOS helpers)
  U.circleRect = (cx, cy, r, rx, ry, rw, rh) => {
    const nx = U.clamp(cx, rx, rx + rw), ny = U.clamp(cy, ry, ry + rh);
    const dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy < r * r;
  };
})();
