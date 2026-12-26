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
  window.addEventListener('blur', () => { I.keys = {}; I.virt = {}; I.latch = {}; I.touchAxis = { x: 0, y: 0 }; I.touchRun = false; });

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
  // Pointer events (multi-touch). The left 45% of the screen is a floating joystick: put a thumb down
  // anywhere there and drag. Push the stick all the way to run (setting). Buttons sit on the right.
  I.setupTouch = (root) => {
    if (document.getElementById('touch')) return;
    const wrap = document.createElement('div'); wrap.id = 'touch';
    wrap.innerHTML = `
      <div class="tzone" id="tzone"></div>
      <div class="stick" id="stick"><div class="knob" id="knob"></div></div>
      <div class="tbtns">
        <button data-a="honk" class="tb big honk" aria-label="Honk"><i>📣</i><span>HONK</span></button>
        <button data-a="grab" class="tb big grab" aria-label="Grab"><i>✋</i><span>GRAB</span></button>
        <button data-a="use" class="tb use" aria-label="Use item"><i>✨</i><span>USE</span></button>
        <button data-a="flap" class="tb flap" aria-label="Flap"><i>🪽</i><span>FLAP</span></button>
        <button data-a="crouch" class="tb crouch toggle" aria-label="Sneak"><i>🤫</i><span>SNEAK</span></button>
        <button data-a="run" class="tb run toggle" aria-label="Run"><i>💨</i><span>RUN</span></button>
      </div>
      <div class="ttop">
        <button data-a="plan" class="tb s" aria-label="Care plan">📋</button>
        <button data-a="map" class="tb s" aria-label="Map">🗺️</button>
        <button data-a="options" class="tb s" aria-label="Options">⚙️</button>
        <button data-a="pause" class="tb s" aria-label="Pause">⏸</button>
      </div>`;
    root.appendChild(wrap);
    const zone = wrap.querySelector('#tzone'), stick = wrap.querySelector('#stick'), knob = wrap.querySelector('#knob');
    let pid = null, cx = 0, cy = 0;
    const R = 52;
    const place = (x, y) => { cx = x; cy = y; stick.style.left = (x - 70) + 'px'; stick.style.top = (y - 70) + 'px'; stick.style.bottom = 'auto'; };
    const home = () => { stick.style.left = ''; stick.style.top = ''; stick.style.bottom = ''; knob.style.transform = ''; stick.classList.remove('live'); };
    const move = (x, y) => {
      let dx = x - cx, dy = y - cy; const m = Math.hypot(dx, dy);
      if (m > R) { dx = dx / m * R; dy = dy / m * R; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      const ax = dx / R, ay = dy / R, mag = Math.hypot(ax, ay);
      I.touchAxis = mag < 0.12 ? { x: 0, y: 0 } : { x: ax, y: ay };
      I.touchRun = mag > 0.93;
    };
    const down = (e) => {
      if (pid !== null) return;
      e.preventDefault();
      const R = CG.Main && CG.Main.renderer; if (R && R.showMap) { R.showMap = false; return; } // a tap anywhere closes the full map
      pid = e.pointerId;
      try { zone.setPointerCapture(pid); } catch (err) { /* ignore */ }
      place(e.clientX, e.clientY); stick.classList.add('live'); move(e.clientX, e.clientY);
      CG.Audio && CG.Audio.init();
    };
    const mv = (e) => { if (e.pointerId === pid) { e.preventDefault(); move(e.clientX, e.clientY); } };
    const up = (e) => { if (e.pointerId !== pid) return; pid = null; I.touchAxis = { x: 0, y: 0 }; I.touchRun = false; home(); };
    I.stickHome = () => { if (pid !== null) { try { zone.releasePointerCapture(pid); } catch (err) { /* ignore */ } } pid = null; home(); };
    zone.addEventListener('pointerdown', down); zone.addEventListener('pointermove', mv);
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up); zone.addEventListener('lostpointercapture', up);
    wrap.querySelectorAll('.tb').forEach((b) => {
      const a = b.dataset.a, toggle = b.classList.contains('toggle');
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation(); CG.Audio && CG.Audio.init();
        if (toggle) { I.toggles[a] = !I.toggles[a]; b.classList.toggle('lit', I.toggles[a]); if (navigator.vibrate) navigator.vibrate(8); return; }
        I.virt[a] = true; I.latch[a] = true; b.classList.add('on'); if (navigator.vibrate) navigator.vibrate(6);
        try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      });
      const rel = (e) => { e.preventDefault(); if (!toggle) { I.virt[a] = false; b.classList.remove('on'); } };
      b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('lostpointercapture', rel);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    I.usingTouch = true;
    document.body.classList.add('touch');
  };
  // keepToggles: pausing keeps RUN/SNEAK as they were; a new floor starts with both off
  I.resetTouch = (keepToggles) => {
    I.touchAxis = { x: 0, y: 0 }; I.touchRun = false; I.virt = {};
    if (!keepToggles) I.toggles = {};
    document.querySelectorAll('#touch .tb').forEach((b) => { b.classList.remove('on'); if (!keepToggles) b.classList.remove('lit'); });
    if (I.stickHome) I.stickHome();
  };
  I.teardownTouch = () => {
    const t = document.getElementById('touch'); if (t) t.remove();
    I.usingTouch = false; I.touchAxis = { x: 0, y: 0 }; I.touchRun = false; I.virt = {}; I.toggles = {}; I.stickHome = null;
    document.body.classList.remove('touch');
  };
  I.showTouch = (on) => { const t = document.getElementById('touch'); if (t) t.style.display = on ? '' : 'none'; };
})();
