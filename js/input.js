/* CODE GOOSE — input: keyboard, gamepad, touch */
(function () {
  'use strict';
  const CG = window.CG;
  const BIND = {
    up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
    run: ['ShiftLeft', 'ShiftRight'], honk: ['Space'], grab: ['KeyE', 'KeyJ'], use: ['KeyF', 'KeyK'],
    crouch: ['KeyC', 'ControlLeft', 'ControlRight'], flap: ['KeyQ', 'KeyL'], plan: ['Tab'], map: ['KeyM'],
    pause: ['Escape', 'KeyP'], options: ['Enter', 'NumpadEnter'],
  };
  const I = (CG.Input = { keys: {}, prev: {}, virt: {}, latch: {}, toggles: {}, axis: { x: 0, y: 0 }, touchAxis: { x: 0, y: 0 }, touchRun: false, pad: null, usingTouch: false, enabled: true });
  const codeTo = {};
  for (const a in BIND) for (const c of BIND[a]) (codeTo[c] = codeTo[c] || []).push(a);

  window.addEventListener('keydown', (e) => {
    // typing into a text box (name entry) must not move the goose; sliders/checkboxes don't block keys
    if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || (e.target.tagName === 'INPUT' && !['range', 'checkbox'].includes(e.target.type)))) return;
    // Enter/Space on a focused menu button just clicks it; it must not also count as a game key
    if (e.target && e.target.tagName === 'BUTTON' && ['Enter', 'NumpadEnter', 'Space'].includes(e.code)) { if (CG.Audio) CG.Audio.init(); return; }
    if (codeTo[e.code]) { if (!CG.Main || CG.Main.state === 'play' || e.code === 'Tab' && CG.Main.state === 'play') e.preventDefault(); for (const a of codeTo[e.code]) { I.keys[a] = true; if (!e.repeat) I.latch[a] = true; } }
    if (CG.Audio) CG.Audio.init();
  });
  window.addEventListener('keyup', (e) => { if (codeTo[e.code]) for (const a of codeTo[e.code]) I.keys[a] = false; });
  window.addEventListener('blur', () => { I.keys = {}; I.virt = {}; I.latch = {}; I.once = {}; I.touchAxis = { x: 0, y: 0 }; I.touchRun = false; if (I.touchOff) I.touchOff(); if (I.stickHome) I.stickHome(); });

  const padState = {};
  function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && Array.from(pads).find((x) => x && x.connected);
    for (const k in padState) padState[k] = false;
    I.padAxis = { x: 0, y: 0 };
    if (!p) return;
    const dz = (v) => (Math.abs(v) < 0.2 ? 0 : v);
    I.padAxis = { x: dz(p.axes[0] || 0), y: dz(p.axes[1] || 0) };
    const b = (i) => p.buttons[i] && p.buttons[i].pressed;
    padState.grab = b(0); padState.honk = b(1); padState.use = b(2); padState.flap = b(3);
    padState.crouch = b(4) || b(6); padState.run = b(5) || b(7); padState.pause = b(9); padState.plan = b(8);
    padState.up = b(12); padState.down = b(13); padState.left = b(14); padState.right = b(15);
  }

  I.down = (a) => !!(I.keys[a] || I.virt[a] || I.latch[a] || padState[a] || I.toggles[a] || (a === 'run' && I.touchRun && CG.Save && CG.Save.data.settings.autoRun));
  I.hit = (a) => I.down(a) && !I.prev[a];
  I.update = () => {
    pollPad();
    let x = 0, y = 0;
    if (I.down('left')) x -= 1; if (I.down('right')) x += 1; if (I.down('up')) y -= 1; if (I.down('down')) y += 1;
    if (I.padAxis && (I.padAxis.x || I.padAxis.y)) { x = I.padAxis.x; y = I.padAxis.y; }
    if (I.touchAxis.x || I.touchAxis.y) { x = I.touchAxis.x; y = I.touchAxis.y; }
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    I.axis.x = x; I.axis.y = y;
  };
  // a press shorter than one frame still counts once (latch), then clears
  I.endFrame = () => { for (const a in BIND) I.prev[a] = I.down(a); I.latch = {}; };

  // ---------- touch controls ----------
  // Built to stay out of the way on a phone:
  //  - the stick is invisible until a thumb lands anywhere on the left side, and pushing it all the way runs
  //  - a few small, see-through buttons sit in the right thumb corner, above the host's corner badge
  //  - GRAB names what it would do, USE only appears with a tool in the beak, holding HONK is a big honk
  //  - two fingers landing together pinch the camera closer or further away
  const WING = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15.5C5.5 8 11.5 4 20.5 3.5c.4 5.6-1.6 9.6-5.6 12 1.2.3 2.3.3 3.6 0-2.3 3.3-5.8 4.7-10 4.1-2.1-.3-3.9-1.5-5.5-4.1z" fill="#fff" stroke="#3b302b" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.5 15.5c3.2-1.4 6-4 8.2-7.8M6.2 13c2.6-1.2 5-3.2 7-6.2" fill="none" stroke="#3b302b" stroke-width="1.3" stroke-linecap="round"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4.5" height="14" rx="1.2"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.2"/></svg>';
  const ZMIN = 0.6, ZMAX = 1.4;
  const playing = () => !!(CG.Main && CG.Main.state === 'play' && !(CG.Main.renderer && CG.Main.renderer.showMap));
  I.once = {}; I.stickUsed = false;
  I.setupTouch = (root) => {
    if (document.getElementById('touch')) return;
    const wrap = document.createElement('div'); wrap.id = 'touch';
    wrap.innerHTML = `
      <div class="tzone" id="tzone"></div>
      <div class="stick" id="stick"><div class="knob" id="knob"></div></div>
      <div class="tip" id="ttip"></div>
      <div class="tbtns" id="tbtns">
        <button data-a="honk" class="tb big honk" aria-label="Honk. Hold for a big honk"><i>📣</i><span>HONK</span></button>
        <button data-a="grab" class="tb big grab" aria-label="Grab"><i>✋</i><span>GRAB</span></button>
        <button data-a="use" class="tb use off" aria-label="Use item"><i>✨</i><span>USE</span></button>
        <button data-a="flap" class="tb flap" aria-label="Flap">${WING}<span>FLAP</span></button>
        <button data-a="crouch" class="tb crouch toggle" aria-label="Sneak"><i>🤫</i><span>SNEAK</span></button>
        <button data-a="run" class="tb run toggle off" aria-label="Run"><i>💨</i><span>RUN</span></button>
      </div>
      <div class="ttop">
        <button data-a="pause" class="tb s" aria-label="Pause">${PAUSE}</button>
      </div>`;
    root.appendChild(wrap);
    const zone = wrap.querySelector('#tzone'), stick = wrap.querySelector('#stick'), knob = wrap.querySelector('#knob');
    const btn = {}; wrap.querySelectorAll('.tb').forEach((b) => { btn[b.dataset.a] = b; });
    let pid = null, ptype = '', cx = 0, cy = 0, pinch = null, holdT = 0, bigT = 0, teachT = 0;
    const held = {};
    const R = 46, HALF = 58;
    const place = (x, y) => { cx = x; cy = y; stick.style.left = (x - HALF) + 'px'; stick.style.top = (y - HALF) + 'px'; stick.style.bottom = 'auto'; };
    // (the ring stays where the thumb was and fades there; only the first-floor hint shows it at its home spot)
    const unplace = () => { stick.style.left = ''; stick.style.top = ''; stick.style.bottom = ''; };
    const home = () => { if (wrap.classList.contains('teach')) unplace(); knob.style.transform = ''; stick.classList.remove('live'); };
    const letGo = () => { pid = null; I.touchAxis = { x: 0, y: 0 }; I.touchRun = false; home(); };
    const move = (x, y) => {
      let dx = x - cx, dy = y - cy; const m = Math.hypot(dx, dy);
      if (m > R) { dx = dx / m * R; dy = dy / m * R; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      const ax = dx / R, ay = dy / R, mag = Math.hypot(ax, ay);
      I.touchAxis = mag < 0.12 ? { x: 0, y: 0 } : { x: ax, y: ay };
      I.touchRun = mag > 0.93;
      if (mag > 0.5 && !I.stickUsed) { I.stickUsed = true; wrap.classList.remove('teach'); }
    };
    const down = (e) => {
      // a first finger landing while an older one still counts as down means its release never arrived
      // (a browser gesture took it, or the page lost focus): drop the old one rather than leave the stick dead
      const Rn = CG.Main && CG.Main.renderer; if (Rn && Rn.showMap) { e.preventDefault(); Rn.showMap = false; return; } // a tap anywhere closes the full map
      if (pid !== null && e.isPrimary && e.pointerType === ptype) I.stickHome();
      if (pid !== null || (pinch && pinch.on)) return;
      e.preventDefault();
      if (CG.UI && CG.UI.foldPlan) CG.UI.foldPlan(); // off to do something: the open task list folds away
      take(e.pointerId, e.pointerType, e.clientX, e.clientY);
      CG.Audio && CG.Audio.init();
    };
    const take = (id, type, x, y) => {
      pid = id; ptype = type;
      try { zone.setPointerCapture(pid); } catch (err) { /* ignore */ }
      place(x, y); stick.classList.add('live'); move(x, y);
    };
    // a touch that began on something lying over the steering area (the open task list) becomes the stick's
    I.stickStart = (e) => { if (playing() && e.clientX <= zone.getBoundingClientRect().right) down(e); };
    const mv = (e) => { if (e.pointerId === pid) { e.preventDefault(); move(e.clientX, e.clientY); } };
    const up = (e) => { if (e.pointerId === pid) letGo(); };
    I.stickHome = () => { if (pid !== null) { try { zone.releasePointerCapture(pid); } catch (err) { /* ignore */ } } letGo(); };
    zone.addEventListener('pointerdown', down); zone.addEventListener('pointermove', mv);
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up); zone.addEventListener('lostpointercapture', up);

    // Pinch to zoom. Two fingers that land together, away from the buttons, might be a pinch (a "maybe"). It
    // becomes one only when the gap between them has changed a fair way AND a finger that is not steering has
    // really travelled. Until then the stick carries on, so a second thumb that lands with the first, rests
    // there or drifts a little never stops the goose or changes the view. The pinch belongs to those two fingers
    // and ends when either lifts; other fingers are not part of it.
    const pts = new Map();
    const nearUI = (x, y) => { // in the corner where the buttons sit, on the pause button, or on the little map
      const by = (q, m) => x > q.left - m && x < q.right + m && y > q.top - m && y < q.bottom + m;
      const box = { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9 };
      for (const k in btn) {
        const q = btn[k].getBoundingClientRect(); if (!q.width) continue;
        if (k === 'pause') { if (by(q, 14)) return true; continue; }
        box.left = Math.min(box.left, q.left); box.top = Math.min(box.top, q.top); box.right = Math.max(box.right, q.right); box.bottom = Math.max(box.bottom, q.bottom);
      }
      if (by(box, 20)) return true;
      const m = CG.Main && CG.Main.renderer && CG.Main.renderer.miniRect;
      return !!m && x > m.x && x < m.x + m.w && y > m.y && y < m.y + m.h;
    };
    const endPinch = () => { if (pinch && pinch.moved) CG.Save.save(); pinch = null; };
    const went = (q) => Math.hypot(q.x - q.x0, q.y - q.y0);
    const pDown = (e) => {
      if (e.pointerType !== 'touch') return;
      if (e.isPrimary) { pts.clear(); endPinch(); } // the first finger of a new gesture: anything left over is stale
      if (!playing() || (e.target && e.target.closest && e.target.closest('.tb, .hud-plan')) || nearUI(e.clientX, e.clientY)) return;
      const p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, zone: e.target === zone };
      // its partner, if there is one: the finger that landed a moment ago and has not gone anywhere yet
      let o = null;
      if (!pinch) for (const q of pts.values()) if (p.t - q.t <= 300 && went(q) <= 16 && (!o || q.t > o.t)) o = q;
      pts.set(p.id, p);
      if (o) pinch = { a: o.id, b: p.id, t: p.t, d0: Math.max(40, Math.hypot(p.x - o.x, p.y - o.y)), z0: I.zoom(), on: false, moved: false };
    };
    const pMove = (e) => {
      const p = pts.get(e.pointerId); if (!p) return;
      p.x = e.clientX; p.y = e.clientY;
      if (!pinch || !playing()) return;
      const a = pts.get(pinch.a), b = pts.get(pinch.b); if (!a || !b) return;
      const d = Math.max(40, Math.hypot(a.x - b.x, a.y - b.y));
      if (!pinch.on) {
        const steer = a.id === pid ? a : b.id === pid ? b : null, other = steer === a ? b : a;
        if (steer) {
          // One of the two is the steering thumb, which moves anyway: only the other finger can say "pinch", by
          // travelling itself, and soon. A thumb that stays put while the first steers was never one.
          if (e.timeStamp - pinch.t > 700 || (went(steer) > 40 && went(other) < 12)) { pinch = null; return; }
          if (went(other) < 24) return;
        } else if (Math.max(went(a), went(b)) < 12) return;
        if (Math.abs(d - pinch.d0) < 24) return;
        pinch.on = true; pinch.d0 = d; // (the zoom starts from here, so nothing jumps)
        if (steer) I.stickHome(); // from here on it is a pinch: the stick lets go
        return;
      }
      const z = CG.U.clamp(pinch.z0 * d / pinch.d0, ZMIN, ZMAX);
      if (Math.abs(z - I.zoom()) < 0.004) return;
      CG.Save.data.settings.zoom = z; pinch.moved = true;
      if (CG.Main.renderer) CG.Main.renderer.applyZoom();
    };
    const pUp = (e) => {
      if (!pts.delete(e.pointerId) || !pinch || (e.pointerId !== pinch.a && e.pointerId !== pinch.b)) return;
      const was = pinch; endPinch();
      // one finger of the pinch lifted and the other is still resting on the steering side: it gets the stick
      // (centred under it, so the goose stays put until that thumb moves)
      const q = pts.get(was.a) || pts.get(was.b);
      if (was.on && q && q.zone && pid === null && e.type === 'pointerup' && playing()) take(q.id, 'touch', q.x, q.y);
    };
    window.addEventListener('pointerdown', pDown, true); window.addEventListener('pointermove', pMove, true);
    window.addEventListener('pointerup', pUp, true); window.addEventListener('pointercancel', pUp, true);
    I.pinchOff = () => {
      window.removeEventListener('pointerdown', pDown, true); window.removeEventListener('pointermove', pMove, true);
      window.removeEventListener('pointerup', pUp, true); window.removeEventListener('pointercancel', pUp, true);
    };

    const buzz = (ms) => { if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (err) { /* ignore */ } } };
    // keep HONK held for a big honk: the wings go out and the honk lands (Q + Space on a keyboard)
    const bigHonk = () => {
      if (!held.honk || !playing()) return;
      I.virt.flap = true; I.once.bighonk = true; btn.honk.classList.add('bigh'); buzz(16);
      // (wings fold again before the next honk is possible, so a quick tap afterwards is an ordinary honk)
      clearTimeout(bigT); bigT = setTimeout(() => { I.virt.flap = !!held.flap; btn.honk.classList.remove('bigh'); }, 260);
    };
    wrap.querySelectorAll('.tb').forEach((b) => {
      const a = b.dataset.a, toggle = b.classList.contains('toggle');
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation(); CG.Audio && CG.Audio.init();
        if (toggle) { I.toggles[a] = !I.toggles[a]; b.classList.toggle('lit', I.toggles[a]); buzz(8); return; }
        held[a] = true; I.virt[a] = true; I.latch[a] = true; b.classList.add('on'); buzz(6);
        try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        if (a === 'honk') { clearTimeout(holdT); holdT = setTimeout(bigHonk, 380); }
      });
      const rel = (e) => {
        e.preventDefault(); if (toggle) return;
        held[a] = false; I.virt[a] = false; b.classList.remove('on');
        if (a === 'honk') clearTimeout(holdT);
      };
      b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('lostpointercapture', rel);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    // change what a button shows: { label, icon (html), hot (something to do right now), off (hidden) }
    I.setBtn = (a, o) => {
      const b = btn[a]; if (!b) return;
      if (o.label !== undefined) b.querySelector('span').textContent = o.label;
      if (o.icon !== undefined) b.querySelector('i').innerHTML = o.icon;
      if (o.hot !== undefined) b.classList.toggle('hot', !!o.hot);
      if (o.off !== undefined && b.classList.contains('off') !== !!o.off) {
        b.classList.toggle('off', !!o.off);
        if (o.off) { held[a] = false; I.virt[a] = false; I.toggles[a] = false; b.classList.remove('on', 'lit'); } // a hidden button can't stay pressed
      }
    };
    // first floor of a visit: show where the (otherwise invisible) stick lives until it has been used
    I.teach = () => {
      clearTimeout(teachT); if (I.stickUsed) return;
      if (pid === null) unplace();
      const run = !CG.Save || CG.Save.data.settings.autoRun;
      wrap.querySelector('#ttip').textContent = 'Drag anywhere on this side to waddle' + (run ? ' · push far to run' : '');
      wrap.classList.add('teach'); teachT = setTimeout(() => wrap.classList.remove('teach'), 9000);
    };
    I.touchOff = () => {
      clearTimeout(holdT); clearTimeout(bigT); endPinch(); pts.clear();
      for (const k in held) held[k] = false;
      btn.honk.classList.remove('bigh');
    };
    I.touchState = () => ({ stick: pid !== null, pinch: !!pinch, fingers: pts.size, held: Object.keys(held).filter((k) => held[k]) }); // for the tests
    I.usingTouch = true;
    document.body.classList.add('touch');
  };
  // the camera zoom the player chose (1 = the standard distance for this screen)
  I.zoom = () => { const z = CG.Save ? CG.Save.data.settings.zoom : 1; return typeof z === 'number' && Number.isFinite(z) ? CG.U.clamp(z, ZMIN, ZMAX) : 1; };
  I.ZMIN = ZMIN; I.ZMAX = ZMAX;
  // keepToggles: pausing keeps RUN/SNEAK as they were; a new floor starts with both off
  I.resetTouch = (keepToggles) => {
    I.touchAxis = { x: 0, y: 0 }; I.touchRun = false; I.virt = {}; I.once = {};
    if (!keepToggles) I.toggles = {};
    document.querySelectorAll('#touch .tb').forEach((b) => { b.classList.remove('on'); if (!keepToggles) b.classList.remove('lit'); });
    if (I.touchOff) I.touchOff();
    if (I.stickHome) I.stickHome();
  };
  I.teardownTouch = () => {
    if (I.touchOff) I.touchOff();
    if (I.pinchOff) I.pinchOff();
    const t = document.getElementById('touch'); if (t) t.remove();
    I.usingTouch = false; I.touchAxis = { x: 0, y: 0 }; I.touchRun = false; I.virt = {}; I.toggles = {}; I.once = {};
    I.stickHome = I.stickStart = I.setBtn = I.teach = I.touchOff = I.pinchOff = I.touchState = null;
    document.body.classList.remove('touch');
  };
  I.showTouch = (on) => { const t = document.getElementById('touch'); if (t) t.style.display = on ? '' : 'none'; };
})();
