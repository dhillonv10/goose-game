#!/usr/bin/env node
/* Regression checks: one test per bug that was fixed or behaviour that was asked for, so a change
 * that breaks one of them fails loudly. Every check asserts; the run exits 1 on any failure.
 * usage: node tools/regress.js [--only name,name] [--list]
 */
'use strict';
const path = require('path');
const { chromium, devices } = require('playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const only = opt('--only', null);

const tests = [];
const test = (name, about, fn) => tests.push({ name, about, fn });
class Fail extends Error {}
const ok = (cond, msg) => { if (!cond) throw new Fail(msg); };
const eq = (got, want, msg) => ok(JSON.stringify(got) === JSON.stringify(want), `${msg}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);

async function open(browser, ctxOpts, opts = {}) {
  const ctx = await browser.newContext(ctxOpts || { viewport: { width: 1280, height: 760 } });
  if (opts.init) await ctx.addInitScript(opts.init);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => { errors.push('unexpected dialog: ' + d.message()); d.accept(); });
  await page.goto(URL + (opts.hash || ''));
  await page.waitForFunction(() => window.CG && CG.Main && CG.Main.state !== 'boot', null, { timeout: 15000 });
  return { ctx, page, errors, state: () => page.evaluate(() => CG.Main.state) };
}
const wait = (page, ms) => page.waitForTimeout(ms);
// a stand-in for the "Powered by Netlify" badge Netlify injects at the bottom-right (about 175×42, 16px in)
const addFakeBadge = (page) => page.evaluate(() => {
  const d = document.createElement('div'); d.id = 'fakebadge';
  d.style.cssText = 'position:fixed;right:16px;bottom:16px;width:175px;height:42px;z-index:99999;pointer-events:none;background:#223';
  document.body.appendChild(d);
});
const keyLine = (page) => page.evaluate(() => {
  const e = document.querySelector('.hud-keys'), r = e.getBoundingClientRect();
  const shown = [...e.children].filter((c) => c.style.display !== 'none').map((c) => c.innerText.replace(/\s+/g, ' ').trim());
  return { shown, left: r.left, right: r.right, top: r.top, bottom: r.bottom, fits: e.scrollWidth <= e.clientWidth + 1, visible: getComputedStyle(e).display !== 'none' && r.width > 0 };
});

// ---------------------------------------------------------------------------------------------
test('floors-open', 'every floor is playable from the start (no locks); results always offer the next floor', async (b) => {
  const { page, errors, state } = await open(b);
  await page.evaluate(() => CG.Main.act('select')); await wait(page, 150);
  const sel = await page.evaluate(() => ({ cards: document.querySelectorAll('.card').length, disabled: document.querySelectorAll('.card[disabled], .card.locked').length, lock: document.getElementById('screen').innerText.includes('🔒'), levels: CG.LEVELS.length }));
  eq(sel.cards, sel.levels, 'one card per floor'); eq(sel.disabled, 0, 'disabled cards'); eq(sel.lock, false, 'lock icons');
  ok(await page.evaluate(() => CG.LEVELS.every((L) => CG.Save.unlocked(L.num))), 'Save.unlocked() false for some floor');
  await page.evaluate(() => CG.Main.act('brief', CG.LEVELS[CG.LEVELS.length - 1].id)); await wait(page, 100);
  await page.click('[data-act="start"]'); await wait(page, 200);
  eq(await page.evaluate(() => [CG.Main.state, CG.Main.world.spec.id === CG.LEVELS[CG.LEVELS.length - 1].id]), ['play', true], 'start the last floor from select');
  // fail the first floor: the results still offer the next one
  await page.evaluate(() => CG.Main.start(CG.LEVELS[0].id)); await wait(page, 100);
  await page.evaluate(() => CG.Main.world.finish(false));
  await page.waitForFunction(() => CG.Main.state === 'complete', null, { timeout: 5000 });
  ok(await page.$(`[data-act="brief"][data-arg="${await page.evaluate(() => CG.LEVELS[1].id)}"]`), 'no "Next floor" button after an uncleared floor');
  eq(errors, [], 'page errors');
});

test('menus-keys', 'pause, controls, options and Enter/Esc flow; the name box never catches held movement keys', async (b) => {
  const { page, errors, state } = await open(b);
  await page.evaluate(() => CG.Main.start('pav-lobby')); await wait(page, 200);
  const log = [];
  const press = async (k) => { await page.keyboard.press(k); await wait(page, 150); log.push(await state()); };
  await press('Escape');
  await page.focus('[data-act="howto-pause"]'); await press('Enter');
  await press('Escape'); await press('Enter'); await press('Enter'); await press('Enter'); await press('Escape');
  eq(log, ['pause', 'pausehelp', 'pause', 'options', 'play', 'options', 'play'], 'state sequence');
  await page.keyboard.down('KeyW'); await page.evaluate(() => CG.Main.world.finish(true)); await wait(page, 1200); await page.keyboard.up('KeyW');
  eq(await state(), 'complete', 'state after finish');
  eq(await page.evaluate(() => { const i = document.getElementById('nameIn'); return i ? i.value : ''; }), '', 'name box text');
  eq(errors, [], 'page errors');
});

test('saves-links', 'corrupt saves boot to the title; #floor= links open any floor; the map closes behind results; Esc on results', async (b) => {
  const { page, errors, state } = await open(b);
  await page.evaluate(() => localStorage.setItem('codegoose_save_v1', JSON.stringify({ settings: { master: 'loud' }, boards: { 'gr-lot': [null, { name: 'x', score: 5, stars: 9 }] } })));
  await page.reload(); await wait(page, 500);
  await page.evaluate(() => CG.Main.act('scores')); await wait(page, 200);
  eq(await state(), 'scores', 'scores page with a bad board entry');
  for (const bad of ['{"ledger":null,"rush":{},"levels":5', '{"ledger":null,"rush":{},"levels":[]}']) {
    await page.evaluate((s) => localStorage.setItem('codegoose_save_v1', s), bad); await page.reload(); await wait(page, 600);
    eq(await state(), 'title', 'boot with corrupt save ' + bad);
  }
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL + '#floor=sky-loop'); await page.reload(); await wait(page, 600);
  eq(await page.evaluate(() => [CG.Main.state, CG.Main.world && CG.Main.world.spec.id]), ['play', 'sky-loop'], 'deep link');
  await page.evaluate(() => { CG.Main.renderer.showMap = true; CG.Main.world.finish(true); }); await wait(page, 300);
  eq(await page.evaluate(() => CG.Main.renderer.showMap), false, 'full map after finish');
  await page.keyboard.press('Escape'); await wait(page, 200);
  eq(await state(), 'select', 'Esc on results');
  eq(errors, [], 'page errors');
});

test('world-rules', 'distinct counting, fixer cleanup, input latch, joy decay', async (b) => {
  const { page, errors } = await open(b);
  const r = await page.evaluate(() => {
    const out = {}, step = (w, n) => { for (let i = 0; i < n; i++) w.update(1 / 60); };
    CG.Main.start('sky-loop'); let w = CG.Main.world;
    const wk = w.props.filter((p) => p.def.id === 'walkway');
    for (let i = 0; i < 3; i++) w.interactProp(wk[0], w.goose);
    const tk = w.tasks.list.find((t) => t.ev === 'use' && t.m && t.m.prop === 'walkway'); out.walkway = tk && tk.c;
    CG.Main.start('pav-lobby'); w = CG.Main.world;
    const n = w.npcs.find((n) => n.isStaff() && n.role.fixer), pr = w.props.find((p) => p.def.interact);
    n.fix(pr); n.startleCool = 0; n.role = Object.assign({}, n.role, { startle: 1 }); n.startle([n.x, n.y], true); out.fixerCleared = pr.state.fixer === null;
    CG.Input.latch = { options: true }; CG.Main.start('pav-lobby'); step(CG.Main.world, 1); out.afterStart = CG.Main.state;
    w = CG.Main.world; const j0 = w.score.joy; w.emit('laugh', { key: 'laugh:1', x: 0, y: 0 }); const j1 = w.score.joy - j0;
    w.emit('laugh', { key: 'laugh:1', x: 0, y: 0 }); w.emit('laugh', { key: 'laugh:1', x: 0, y: 0 }); out.joy1 = j1; out.joy3 = w.score.joy - j0;
    return out;
  });
  eq(r.walkway, 1, 'one walkway pressed 3 times counts once');
  ok(r.fixerCleared, 'startled fixer left the prop marked as being fixed');
  eq(r.afterStart, 'play', 'a latched Enter opened Options on level start');
  ok(r.joy1 > 0 && r.joy3 < 3 * r.joy1, `repeated joy should decay (first ${r.joy1}, three ${r.joy3})`);
  eq(errors, [], 'page errors');
});

test('rush', 'Goose Rush runs three floors to the end screen and saves a score; head-on car bumps set off alarms', async (b) => {
  const { page, errors, state } = await open(b);
  await page.evaluate(() => CG.Main.startRush());
  for (let k = 0; k < 20; k++) {
    const s = await state();
    if (s === 'rushIntro') await page.click('[data-act="rushGo"]');
    else if (s === 'play') await page.evaluate(() => { const w = CG.Main.world; w.score.chaos += 400; w.time = w.timeLimit - 0.05; });
    else if (s === 'complete') { const n = await page.$('[data-act="rushNext"]'); if (n) await n.click(); else await page.click('[data-act="rushEnd"]'); }
    else if (s === 'rushEnd') break;
    await wait(page, 400);
  }
  eq(await state(), 'rushEnd', 'rush end state');
  eq(await page.evaluate(() => CG.Main.rush.scores.length), 3, 'floors played');
  ok(await page.$('#nameIn'), 'no name box for a qualifying rush score');
  await page.fill('#nameIn', 'Tester'); await page.click('[data-act="saveRush"]'); await wait(page, 200);
  ok(await page.evaluate(() => document.getElementById('screen').innerText.includes('Saved!')), 'no "Saved!" message');
  eq(await page.evaluate(() => CG.Save.data.rush.length), 1, 'rush board entries');
  const car = await page.evaluate(() => {
    CG.Main.start('gr-lot'); const w = CG.Main.world, g = w.goose, I = CG.Input; let fired = 0, tries = 0;
    for (const c of w.props.filter((p) => p.def.id === 'car').slice(0, 10)) {
      tries++; c.state.on = false; g.x = c.cx; g.y = c.y + c.h + 60; g.vx = g.vy = 0;
      const orig = I.down; I.down = (a) => (a === 'run' ? true : orig.call(I, a));
      for (let i = 0; i < 90 && !c.state.on; i++) { I.axis = { x: 0, y: -1 }; w.update(1 / 60); }
      I.down = orig; if (c.state.on) fired++;
    }
    return { fired, tries };
  });
  ok(car.fired >= Math.ceil(car.tries * 0.6), `car alarms from head-on bumps: ${car.fired}/${car.tries}`);
  eq(errors, [], 'page errors');
});

test('items', 'needed items respawn (named ones, and bananas for peel slips), others do not; a wished gift goes to the patient even next to the nest', async (b) => {
  const { page, errors } = await open(b);
  const r = await page.evaluate(() => {
    CG.Main.start('rad-proton'); let w = CG.Main.world; const step = (n) => { for (let i = 0; i < n; i++) w.update(1 / 60); };
    const cape = w.items.find((i) => i.def.id === 'superhero_cape'); cape.state = 'gone'; step(60 * 14);
    const capes = w.items.filter((i) => i.def.id === 'superhero_cape').map((i) => i.state);
    const other = w.items.find((i) => !w.itemNeeded(i.def.id) && i.home.room >= 0), oid = other.def.id;
    const before = w.items.filter((i) => i.def.id === oid && i.state !== 'gone').length; other.state = 'gone'; step(60 * 14);
    const after = w.items.filter((i) => i.def.id === oid && i.state !== 'gone').length;
    CG.Main.start('rad-proton'); w = CG.Main.world; const g = w.goose;
    const c2 = w.items.find((i) => i.def.id === 'superhero_cape'), kid = w.npcs.find((n) => n.role.id === 'patient_child');
    g.x = c2.x - 20; g.y = c2.y; g.a = 0; w.pickItem(g, c2); g.x = kid.x - 25; g.y = kid.y; g.a = 0; w.gooseDrop(g);
    const joy = w.tasks.list.find((t) => t.ev === 'joy');
    // tasks that need a kind of item (a banana for a peel slip, a blade to cut) protect it too
    CG.Main.start('pav-cafe'); w = CG.Main.world;
    const bananas = () => w.items.filter((i) => ['banana', 'banana_peel'].includes(i.def.id) && !['gone', 'sunk'].includes(i.state)).length;
    for (const it of w.items.filter((i) => i.def.id === 'banana')) it.state = 'sunk';
    step(2); const bananasLost = bananas(); step(60 * 14);
    return { capes, before, after, holder: c2.holder && c2.holder.role.id, joy: joy && joy.c, bananasLost, bananasBack: bananas() };
  });
  ok(r.capes.includes('floor'), 'needed cape did not respawn: ' + r.capes);
  eq(r.after, r.before - 1, 'an item no task needs should stay gone');
  eq(r.holder, 'patient_child', 'cape holder'); eq(r.joy, 1, 'joy task count');
  eq([r.bananasLost, r.bananasBack], [0, 1], 'a spare banana after both are lost while a banana-slip task is open');
  eq(errors, [], 'page errors');
});

test('touch-laptop', 'a touchscreen laptop shows touch controls only after a touch and hides them on keyboard play', async (b) => {
  const init = () => {
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q === '(pointer: coarse)' ? { matches: false } : q === '(any-pointer: fine)' ? { matches: true } : mm(q));
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 10 });
  };
  const { page, errors } = await open(b, { viewport: { width: 1366, height: 768 } }, { init });
  await page.evaluate(() => CG.Main.start('gr-lot')); await wait(page, 200);
  const st = () => page.evaluate(() => { const t = document.getElementById('touch'); return CG.Input.usingTouch && !!t && getComputedStyle(t).display !== 'none'; });
  eq(await st(), false, 'touch UI before any touch');
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }))); await wait(page, 150);
  eq(await st(), true, 'touch UI after a touch');
  await page.keyboard.down('ArrowUp'); await wait(page, 200); await page.keyboard.up('ArrowUp');
  eq(await st(), false, 'touch UI after arrow keys');
  eq(errors, [], 'page errors');
});

test('care-plan', 'the Care Plan is a slim strip; Tab opens the full list, which folds back after 12 s', async (b) => {
  const { page, errors } = await open(b);
  await page.evaluate(() => CG.Main.start('gr-lot')); await wait(page, 150);
  const items = () => page.evaluate(() => document.querySelectorAll('#hPlan li').length);
  eq(await items(), 1, 'collapsed plan rows');
  await page.keyboard.press('Tab'); await wait(page, 120);
  const open_ = await items(); ok(open_ > 1, 'Tab did not open the full plan');
  eq(open_, await page.evaluate(() => CG.Main.world.tasks.list.length), 'full plan rows');
  await page.evaluate(() => { CG.UI.planOpenT = performance.now() - 13000; }); await wait(page, 150);
  eq(await items(), 1, 'plan rows after 12 s');
  // on a desktop the open list still fades when the goose walks behind it (only a phone keeps it solid)
  await page.keyboard.press('Tab'); await wait(page, 120);
  eq(await page.evaluate(() => { const w = CG.Main.world, g = w.goose, R = CG.Main.renderer, el = document.getElementById('hPlan'), r = el.getBoundingClientRect(); g.x = R.view.x0 + (r.left + r.width / 2) / R.cam.z; g.y = R.view.y0 + (r.top + r.height / 2) / R.cam.z + 16; CG.UI.peekRects = null; CG.UI.updatePeek(w); return [CG.UI.planOpen, el.classList.contains('peek')]; }), [true, true], 'desktop: open plan with the goose behind it');
  // the chase warning sits above the toasts, which step down to make room for it
  await page.evaluate(() => { const w = CG.Main.world; w.toasts.length = 0; w.toast('✔ Set off 3 car alarms  +150', 'task'); w.toast('★ Bonus: Get security to chase you for 5 seconds  +200', 'bonus'); w.toast('✔ Honk at the valet  +100', 'task'); document.getElementById('hChase').classList.add('on'); });
  await wait(page, 500);
  const chase = await page.evaluate(() => {
    const c = document.getElementById('hChase'), cr = c.getBoundingClientRect(), ts = [...document.querySelectorAll('#hToasts .toast')];
    const hit = ts.some((t) => { const r = t.getBoundingClientRect(); return r.left < cr.right && cr.left < r.right && r.top < cr.bottom && cr.top < r.bottom; });
    const zi = (e) => { const z = getComputedStyle(e).zIndex; return z === 'auto' ? 0 : +z; };
    return { n: ts.length, hit, over: zi(c) > zi(document.getElementById('hToasts')), top: Math.round(cr.top) };
  });
  ok(chase.n >= 2 && !chase.hit && chase.over && chase.top >= 0, 'the chase warning and the toasts: ' + JSON.stringify(chase));
  eq(errors, [], 'page errors');
});

test('key-guide', 'the key guide reads "Action: Key", follows the goose, keeps to one line and stays clear of the host badge', async (b) => {
  const { page, errors } = await open(b, { viewport: { width: 1450, height: 848 } });
  await page.evaluate(() => CG.Main.start('gr-lot')); await wait(page, 150);
  let k = await keyLine(page);
  eq(k.shown.slice(0, 5), ['Run: Shift', 'Grab/drag: E', 'Honk: Space', 'Big honk: Q+Space', 'Use: F'], 'free-walking line');
  await page.evaluate(() => { const w = CG.Main.world, g = w.goose; w.pickItem(g, w.spawnItem('scalpel', g.x, g.y)); }); await wait(page, 120);
  eq((await keyLine(page)).shown.slice(0, 3), ['Run: Shift', 'Drop: E', 'Cut: F'], 'holding a scalpel');
  await page.evaluate(() => { const w = CG.Main.world, g = w.goose; w.gooseDrop(g); const c = w.dyns.find((d) => d.def.id === 'golf_cart'); g.x = c.x; g.y = c.y - 30; g.a = Math.PI / 2; w.gooseGrab(g); }); await wait(page, 120);
  eq((await keyLine(page)).shown.slice(0, 2), ['Run: Shift', 'Let go: E'], 'dragging');
  await page.evaluate(() => { const w = CG.Main.world, g = w.goose; if (g.drag) { g.drag.dragBy = null; g.drag = null; } }); await addFakeBadge(page);
  for (const width of [1920, 1450, 1280, 1100, 900, 800, 700]) {
    await page.setViewportSize({ width, height: 800 }); await wait(page, 150);
    k = await keyLine(page);
    ok(k.fits, `key guide overflows at ${width}px`);
    eq(k.shown.slice(0, 4), ['Run: Shift', 'Grab/drag: E', 'Honk: Space', 'Big honk: Q+Space'], `first four keys at ${width}px`);
    const fb = await page.evaluate(() => document.getElementById('fakebadge').getBoundingClientRect().toJSON());
    ok(!(k.right > fb.left && k.bottom > fb.top), `key guide hits the host badge at ${width}px`);
  }
  eq(errors, [], 'page errors');
});

test('hud-badge', 'on every device the buttons and minimap stay clear of the host badge, and the goose is never hidden behind the HUD: whatever it walks under fades', async (b) => {
  const cases = [['desktop', { viewport: { width: 1450, height: 848 } }], ['iPhone 13 landscape', devices['iPhone 13 landscape']], ['iPhone SE landscape', devices['iPhone SE landscape']], ['iPad landscape', devices['iPad (gen 7) landscape']], ['iPhone 13 portrait', devices['iPhone 13']]];
  for (const [name, dev] of cases) {
    const { ctx, page, errors } = await open(b, { ...dev });
    // park the goose in each corner of the floor in turn and see what covers it
    const info = await page.evaluate(() => {
      CG.Main.start('gr-lot'); const w = CG.Main.world, g = w.goose, R = CG.Main.renderer, out = { touch: CG.Input.usingTouch, faded: 0, hidden: [] };
      const xs = w.map.rooms.filter((r) => r.cells.length), minX = Math.min(...xs.map((r) => r.minX)), maxX = Math.max(...xs.map((r) => r.maxX)), minY = Math.min(...xs.map((r) => r.minY)), maxY = Math.max(...xs.map((r) => r.maxY));
      for (const [corner, tx, ty] of [['top-left', minX + 1.5, minY + 1.5], ['top-right', maxX - 0.5, minY + 1.5], ['bottom-left', minX + 1.5, maxY - 0.5], ['bottom-right', maxX - 0.5, maxY - 0.5]]) {
        g.x = tx * 32; g.y = ty * 32; g.vx = g.vy = 0; R.cam.x = g.x; R.cam.y = g.y; R.lead = { x: 0, y: 0 };
        for (let i = 0; i < 90; i++) { g.x = tx * 32; g.y = ty * 32; g.vx = g.vy = 0; R.draw(1 / 60, i / 60); CG.UI.updateHud(w, 1 / 60); }
        const z = R.cam.z, gx = (g.x - R.view.x0) * z, gy = (g.y - R.view.y0) * z, body = { l: gx - 12 * z, r: gx + 12 * z, t: gy - 34 * z, b: gy };
        for (const e of [...document.querySelectorAll('#hud .panel:not(.hidden), #hud .hud-keys:not(.hidden), #touch .tbtns')]) {
          const q = e.getBoundingClientRect(); if (!q.width) continue;
          const under = body.l < q.right && q.left < body.r && body.t < q.bottom && q.top < body.b;
          if (e.classList.contains('peek')) out.faded++;
          if (under && !e.classList.contains('peek')) out.hidden.push(corner + ' under ' + (e.id || e.className));
        }
        const m = R.miniRect; // the minimap is drawn on the canvas and fades itself
        if (m && body.l < m.x + m.w && m.x < body.r && body.t < m.y + m.h && m.y < body.b) out.faded++;
      }
      return out;
    });
    await addFakeBadge(page); await wait(page, 250);
    const hits = await page.evaluate(() => {
      const fb = document.getElementById('fakebadge').getBoundingClientRect(), out = [];
      const over = (r) => r.width && r.right > fb.left && r.left < fb.right && r.bottom > fb.top && r.top < fb.bottom;
      for (const e of document.querySelectorAll('#touch .tb')) if (over(e.getBoundingClientRect())) out.push(e.dataset.a);
      const m = CG.Main.renderer.miniRect; if (m && m.x + m.w > fb.left && m.y + m.h > fb.top) out.push('minimap');
      return out;
    });
    eq(hits, [], `${name}: controls under the host badge`);
    eq(info.hidden, [], `${name}: the goose is covered by something that did not fade`);
    if (name === 'desktop') ok(info.faded > 0, 'desktop: no HUD panel faded with the goose in the corners (the big panels should)');
    eq(info.touch, name !== 'desktop', `${name}: touch controls`);
    eq(errors, [], `${name}: page errors`);
    await ctx.close();
  }
});

test('gait', 'people and the dog step instead of sliding: planted feet hold the ground, swinging feet lift, legs settle when they stop', async (b) => {
  const { page, errors } = await open(b);
  const r = await page.evaluate(() => {
    CG.Main.start('pav-lobby'); const w = CG.Main.world, out = {};
    const n = w.npcs.find((n) => n.beh === 'staff' && n.walker), s = n.role.scale || 1;
    for (const [label, state, speed] of [['walk', 'walk', 60], ['run', 'chase', 125]]) {
      n.state = state; n.a = 0; n.moving = speed; n.gaitK = 1; n.walk = 0;
      let x = 0, start = null, body = 0, drift = 0, lifted = 0; const stances = [];
      for (let i = 0; i < 600; i++) {
        const moved = speed / 60; x += moved; n.walk += moved / n.strideD();
        const ft = n.gait(s).feet[0], gx = x + ft.f;
        lifted = Math.max(lifted, ft.lift);
        if (ft.lift === 0) { if (start === null) { start = gx; body = x; } drift = Math.max(drift, Math.abs(gx - start)); }
        else if (start !== null) { stances.push(drift / (x - body)); start = null; drift = 0; }
      }
      out[label] = { slide: Math.max(...stances.slice(1)), lifted, stepsPerSec: 2 * speed / n.strideD() };
    }
    // stopping: the stride eases out
    n.state = 'idle'; n.moving = 0; n.gaitK = 1; for (let i = 0; i < 40; i++) n.update(1 / 60);
    out.settled = n.gaitK;
    // the dog's paws use the same phase
    out.dogStride = CG.NPC.prototype.strideD.call(Object.assign(Object.create(CG.NPC.prototype), { beh: 'dog', role: { scale: 1 }, state: 'walk', moving: 60 }));
    return out;
  });
  ok(r.walk.slide < 0.3, `walking: a planted foot slides ${(r.walk.slide * 100).toFixed(0)}% of the distance (want under 30%)`);
  ok(r.run.slide < 0.3, `running: a planted foot slides ${(r.run.slide * 100).toFixed(0)}% of the distance (want under 30%)`);
  ok(r.walk.lifted > 2 && r.run.lifted > r.walk.lifted, `swinging feet should lift, higher when running (${r.walk.lifted.toFixed(1)}, ${r.run.lifted.toFixed(1)})`);
  ok(r.walk.stepsPerSec > 2.5 && r.walk.stepsPerSec < 5, `walking cadence ${r.walk.stepsPerSec.toFixed(2)} steps/s`);
  ok(r.settled < 0.05, `legs should settle when stopped (stride still ${r.settled.toFixed(2)})`);
  ok(r.dogStride > 0 && r.dogStride < 32, 'dog stride length');
  eq(errors, [], 'page errors');
});

// real multi-touch through the DevTools protocol. touchStart and touchMove list every finger that is down;
// touchEnd with an empty list lifts them all, and touchEnd with a list lifts just the fingers it names.
const touchPad = async (ctx, page) => {
  const cdp = await ctx.newCDPSession(page);
  return (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ x: p[0], y: p[1], id: p[2] })) });
};
const PHONES = ['iPhone 13 landscape', 'iPhone SE landscape', 'Pixel 7 landscape', 'iPhone 13'];

test('phone-layout', 'on a phone the controls are few, small, see-through and out of the middle, and the buttons follow what the goose can do', async (b) => {
  for (const name of PHONES) {
    const dev = devices[name], vw = dev.viewport.width, vh = dev.viewport.height;
    const { ctx, page, errors } = await open(b, { ...dev }, { hash: '#floor=gr-lot' });
    await page.waitForFunction(() => CG.Main.state === 'play'); await wait(page, 250);
    const look = () => page.evaluate(() => {
      const rect = (e) => { const r = e.getBoundingClientRect(); return { a: e.dataset.a || '', label: e.querySelector('span') ? e.querySelector('span').textContent : '', hot: e.classList.contains('hot'), x: r.x, y: r.y, w: r.width, h: r.height, op: +getComputedStyle(e).opacity }; };
      return { btns: [...document.querySelectorAll('#touch .tbtns .tb')].map(rect).filter((r) => r.w > 0), top: [...document.querySelectorAll('#touch .ttop .tb')].map(rect),
        hud: ['.hud-tl', '#hPlan'].map((q) => rect(document.querySelector(q))), floorName: getComputedStyle(document.querySelector('.hud-floor')).display, stick: +getComputedStyle(document.getElementById('stick')).opacity };
    });
    let L = await look();
    eq(L.btns.map((r) => r.a), ['honk', 'grab', 'flap', 'crouch'], `${name}: buttons at rest`);
    ok(L.btns.every((r) => r.w >= 44 && r.h >= 44), `${name}: an action button is under 44px`);
    eq(L.top.map((r) => r.a), ['pause'], `${name}: top buttons`); ok(L.top[0].w >= 28, `${name}: pause button too small`);
    ok(L.btns.every((r) => r.op < 0.85), `${name}: idle buttons should be see-through (${L.btns.map((r) => r.op)})`);
    const all = L.btns.concat(L.top, L.hud), pct = 100 * all.reduce((t, r) => t + r.w * r.h, 0) / (vw * vh);
    ok(pct < 15, `${name}: controls and HUD cover ${pct.toFixed(1)}% of the screen (want under 15%)`);
    const mid = { x: vw * 0.25, y: vh * 0.2, w: vw * 0.5, h: vh * (vh > vw ? 0.5 : 0.6) };
    eq(all.filter((r) => r.x < mid.x + mid.w && mid.x < r.x + r.w && r.y < mid.y + mid.h && mid.y < r.y + r.h).map((r) => r.a || 'hud'), [], `${name}: things in the middle of the screen`);
    eq(L.floorName, 'none', `${name}: floor name in the score pill`);
    ok(L.hud.every((r) => r.h <= 34), `${name}: the top row should be slim (${L.hud.map((r) => Math.round(r.h))})`);
    // the stick: a ghost until it has been used once, then invisible until a thumb lands
    ok(L.stick > 0.3, `${name}: no stick hint on the first floor`);
    const touch = await touchPad(ctx, page);
    await touch('touchStart', [[vw * 0.2, vh * 0.6, 1]]); await touch('touchMove', [[vw * 0.2 + 40, vh * 0.6, 1]]); await wait(page, 120);
    const live = await page.evaluate(() => { const s = document.getElementById('stick'), r = s.getBoundingClientRect(); return { op: +getComputedStyle(s).opacity, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; });
    ok(live.op > 0.7 && Math.abs(live.cx - vw * 0.2) < 3 && Math.abs(live.cy - vh * 0.6) < 3, `${name}: the stick should appear under the thumb (${JSON.stringify(live)})`);
    await touch('touchEnd', []); await wait(page, 500);
    eq((await look()).stick, 0, `${name}: stick opacity at rest`);
    // GRAB lights up beside something; with a tool in the beak it becomes DROP and a third button appears
    await page.evaluate(() => { const w = CG.Main.world, g = w.goose; g.a = 0; w.spawnItem('scalpel', g.x + 22, g.y); }); await wait(page, 150);
    L = await look(); const grab = () => L.btns.find((r) => r.a === 'grab'), use = () => L.btns.find((r) => r.a === 'use');
    eq([grab().label, grab().hot, !!use()], ['GRAB', true, false], `${name}: beside an item`);
    await page.tap('#touch .tb[data-a="grab"]'); await wait(page, 150); L = await look();
    eq([grab().label, use() && use().label, use() && use().hot], ['DROP', 'CUT', true], `${name}: holding a scalpel`);
    // with every button showing, nothing overlaps, leaves the screen or sits under the host badge
    await page.evaluate(() => { CG.Save.data.settings.autoRun = false; }); await addFakeBadge(page); await wait(page, 150); L = await look();
    eq(L.btns.map((r) => r.a).sort(), ['crouch', 'flap', 'grab', 'honk', 'run', 'use'], `${name}: all six buttons`);
    const fb = await page.evaluate(() => document.getElementById('fakebadge').getBoundingClientRect().toJSON());
    const hit = (p, q) => p.x < q.x + q.w - 0.5 && q.x < p.x + p.w - 0.5 && p.y < q.y + q.h - 0.5 && q.y < p.y + p.h - 0.5;
    for (let i = 0; i < L.btns.length; i++) {
      const r = L.btns[i];
      ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= vw + 0.5 && r.y + r.h <= vh + 0.5, `${name}: ${r.a} is off the screen`);
      ok(!hit(r, { x: fb.x, y: fb.y, w: fb.width, h: fb.height }), `${name}: ${r.a} is under the host badge`);
      for (let j = i + 1; j < L.btns.length; j++) ok(!hit(r, L.btns[j]), `${name}: ${r.a} overlaps ${L.btns[j].a}`);
      for (const h of L.hud.concat(L.top)) ok(!hit(r, h), `${name}: ${r.a} overlaps the top row`);
    }
    // RUN is a toggle; switching "push the stick to run" back on hides it and must not leave the goose running
    await page.tap('#touch .tb[data-a="run"]'); await wait(page, 80);
    ok(await page.evaluate(() => CG.Input.down('run')), `${name}: RUN toggle`);
    await page.evaluate(() => { CG.Save.data.settings.autoRun = true; }); await wait(page, 150);
    eq(await page.evaluate(() => [CG.Input.down('run'), !!document.querySelector('#touch .tb.run.off')]), [false, true], `${name}: RUN after it is hidden`);
    // a big score (and the Rush clock) still fits the pill on one line
    const pill = await page.evaluate(() => { const w = CG.Main.world; w.score.chaos = 123456; w.timeLimit = 180; CG.UI.updateHud(w, 0); const p = document.querySelector('.hud-tl').getBoundingClientRect(), s = document.querySelector('.hud-score'), t = document.getElementById('hTime').getBoundingClientRect(); const r = [Math.round(p.height), s.getBoundingClientRect().height <= 20, t.right <= p.right, s.getBoundingClientRect().right <= t.left + 1, document.getElementById('hScore').textContent]; w.score.chaos = 0; w.timeLimit = 0; CG.UI.updateHud(w, 0); return r; });
    eq(pill.slice(0, 4), [30, true, true, true], `${name}: score pill with ${pill[4]} points and a countdown`);
    // dropping the tool hides the third button again
    await page.tap('#touch .tb[data-a="grab"]'); await wait(page, 150); L = await look();
    eq(!!use(), false, `${name}: USE after dropping`);
    eq(errors, [], `${name}: page errors`);
    await ctx.close();
  }
  {
    // what GRAB says beside each kind of thing the goose can work: a short word that fits, and never "HONK"
    const { ctx, page, errors } = await open(b, { ...devices['iPhone SE landscape'] }, { hash: '#floor=gr-lot' });
    await page.waitForFunction(() => CG.Main.state === 'play'); await wait(page, 200);
    const labels = await page.evaluate(() => {
      const w = CG.Main.world, kinds = [...new Set(Object.values(CG.PROPS).map((p) => p.interact).filter(Boolean))], out = {};
      const b = document.querySelector('#touch .tb[data-a="grab"]'), sp = b.querySelector('span');
      for (const k of kinds) { w.hint = { kind: 'prop', obj: { def: { interact: k } } }; CG.UI.last.touch = null; CG.UI.updateTouch(w); out[k] = [sp.textContent, sp.scrollWidth <= b.clientWidth, b.classList.contains('hot')]; }
      w.hint = null; return out;
    });
    const badLabels = Object.entries(labels).filter(([, v]) => !v[0] || v[0] === 'USE' || v[0] === 'HONK' || v[0].length > 7 || !v[1] || !v[2]).map(([k, v]) => `${k}: ${v}`);
    ok(Object.keys(labels).length >= 20, 'too few kinds of prop found: ' + Object.keys(labels).length); eq(badLabels, [], 'GRAB labels');
    // "turn your phone sideways" shows the first time a floor is up in portrait, even if the floor began in landscape
    const hint = () => page.evaluate(() => getComputedStyle(document.getElementById('rotateHint')).display !== 'none');
    eq(await hint(), false, 'rotate hint in landscape');
    await page.setViewportSize({ width: 320, height: 568 }); await wait(page, 500);
    eq(await hint(), true, 'rotate hint after turning to portrait');
    await wait(page, 4700);
    eq(await hint(), false, 'rotate hint a few seconds later');
    eq(errors, [], 'labels: page errors');
    await ctx.close();
  }
  {
    // ...and the same when the phone was turned while the game was paused
    const { ctx, page, errors } = await open(b, { ...devices['iPhone SE landscape'] }, { hash: '#floor=gr-lot' });
    await page.waitForFunction(() => CG.Main.state === 'play'); await wait(page, 200);
    const hint = () => page.evaluate(() => getComputedStyle(document.getElementById('rotateHint')).display !== 'none');
    await page.evaluate(() => CG.Main.pause()); await page.setViewportSize({ width: 320, height: 568 }); await wait(page, 400);
    eq(await hint(), false, 'rotate hint on the pause screen');
    await page.evaluate(() => CG.Main.resume()); await wait(page, 300);
    eq(await hint(), true, 'rotate hint after a turn during a pause');
    await wait(page, 4700); await page.evaluate(() => CG.Main.pause()); await wait(page, 100); await page.evaluate(() => CG.Main.resume()); await wait(page, 200);
    eq(await hint(), false, 'rotate hint after the next pause');
    // a ghost of the stick is shown again on resume until it has been used (touch controls may be new to the player)
    ok(await page.evaluate(() => document.getElementById('touch').classList.contains('teach')), 'no stick hint after resuming');
    eq(errors, [], 'rotate: page errors');
    await ctx.close();
  }
  // an older save (with the removed button-position setting) still boots, and the setting is simply ignored
  const { page, errors } = await open(b, { ...devices['iPhone 13 landscape'] }, { init: () => { try { if (!localStorage.getItem('codegoose_save_v1')) localStorage.setItem('codegoose_save_v1', JSON.stringify({ v: 1, settings: { btnPos: 'center', autoRun: true, zoom: 'far' } })); } catch (e) { /* ignore */ } } });
  eq(await page.evaluate(() => [CG.Main.state, CG.Save.data.settings.zoom, document.body.classList.contains('btn-center')]), ['title', 1, false], 'old save');
  eq(errors, [], 'old save: page errors');
});

test('clear-middle', 'on a phone no text, popup or control sits in the middle of the screen: news shows in the task strip one item at a time, tips sit on the edges, and the room banner is gone', async (b) => {
  // everything the page draws over the floor (the canvas's own little map included), as boxes
  const onScreen = () => {
    const R = CG.Main.renderer, out = [];
    const add = (name, r) => { if (r && r.width > 0 && r.height > 0) out.push({ name, x: r.left, y: r.top, w: r.width, h: r.height }); };
    const seen = (e) => { if (!e) return false; for (let n = e; n && n.nodeType === 1; n = n.parentNode) { const c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) return false; } return true; };
    for (const q of ['.hud-tl', '#hPlan', '#hChase', '#hHeld', '#hHint', '#hBanner', '#rotateHint', '#hKeys', '#ttip', '#stick']) { const e = document.querySelector(q); if (seen(e) && e.textContent + e.innerHTML !== '') add(q, e.getBoundingClientRect()); }
    document.querySelectorAll('#hToasts .toast, #touch .tb').forEach((e) => { if (seen(e)) add(e.dataset.a ? 'button ' + e.dataset.a : 'toast', e.getBoundingClientRect()); });
    if (R.miniRect) add('minimap', { left: R.miniRect.x, top: R.miniRect.y, width: R.miniRect.w, height: R.miniRect.h });
    // ...and, so that something added later is caught too, every element of the HUD and the touch layer that paints
    // anything (text of its own, a background, a border or a picture), whatever it is called
    const paint = [], alpha = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return 0; const p = m[1].split(/[,/ ]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
    document.querySelectorAll('#hud *, #touch *').forEach((e) => {
      if (e.classList.contains('tzone') || !seen(e)) return;
      const c = getComputedStyle(e), text = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!(text || alpha(c.backgroundColor) > 0.02 || (parseFloat(c.borderTopWidth) > 0 && alpha(c.borderTopColor) > 0.02) || e.tagName === 'IMG' || e.tagName === 'CANVAS')) return;
      const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) paint.push({ name: (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className ? '.' + String(e.className).trim().split(/\s+/).join('.') : '')), x: r.left, y: r.top, w: r.width, h: r.height });
    });
    return { els: out, paint, vw: innerWidth, vh: innerHeight };
  };
  // the middle: the stretch of screen the goose moves about in (it sits up to 18% off centre when it runs)
  const inMiddle = (S) => S.els.concat(S.paint).filter((r) => r.x < S.vw * 0.7 && r.x + r.w > S.vw * 0.3 && r.y < S.vh * 0.7 && r.y + r.h > S.vh * 0.3).map((r) => `${r.name} (${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.w)}x${Math.round(r.h)})`);
  // ...and no two of those boxes may lie on top of each other
  const clash = (S) => { const out = []; S.els.forEach((a, i) => S.els.slice(i + 1).forEach((c) => { if (a.x < c.x + c.w - 0.5 && c.x < a.x + a.w - 0.5 && a.y < c.y + c.h - 0.5 && c.y < a.y + a.h - 0.5) out.push(a.name + ' x ' + c.name); })); return out; };
  for (const name of PHONES.concat(['iPad (gen 7) landscape'])) {
    const dev = devices[name], upright = dev.viewport.height > dev.viewport.width;
    const { ctx, page, errors } = await open(b, { ...dev }, { hash: '#floor=gr-lot' });
    await page.waitForFunction(() => CG.Main.state === 'play'); await wait(page, 450);
    // 1. the first seconds of the first floor: floor name, stick hint and tip, "turn sideways" when upright
    let S = await page.evaluate(onScreen);
    eq(inMiddle(S), [], `${name}: in the middle at the start of a floor`); eq(clash(S), [], `${name}: overlapping at the start of a floor`);
    ok(S.els.some((r) => r.name === '#ttip') && S.els.some((r) => r.name === '#stick'), `${name}: the stick hint should be showing on the first floor`);
    ok(S.paint.length >= 8 && S.paint.some((r) => r.name === '#hPlan') && S.paint.some((r) => /^button/.test(r.name)), `${name}: the catch-all scan should see the HUD and the buttons: ${S.paint.map((r) => r.name).join(' ')}`);
    if (dev.viewport.height > dev.viewport.width) ok(S.els.some((r) => r.name === '#rotateHint'), `${name}: no "turn sideways" hint`);
    eq(await page.evaluate(() => document.getElementById('hPlan').innerText.replace(/\s+/g, ' ').trim()), 'Floor 1 · Visitor Parking Lot', `${name}: the strip should start with the floor's name`);
    // 2. the busiest moment: being chased, beside something, two long bits of news and a room change at once
    await page.evaluate(() => {
      const w = CG.Main.world, g = w.goose; CG.Input.stickUsed = true; document.getElementById('touch').classList.remove('teach');
      w.toasts.length = 0; w.toast('✔ Set off 3 car alarms (bump a car, or honk BIG right next to one)  +150', 'task'); w.toast('★ Bonus: Get security to chase you for 5 seconds  +200', 'bonus');
      w.roomBanner = { text: 'Radiation Oncology Waiting Room', t: 0 }; g.a = 0; w.spawnItem('pinecone', g.x + 22, g.y); // (nothing staff would come and take back)
    });
    await wait(page, 350); await page.evaluate(() => document.getElementById('hChase').classList.add('on')); await wait(page, 100);
    S = await page.evaluate(onScreen);
    eq(inMiddle(S), [], `${name}: in the middle at the busiest moment`); eq(clash(S), [], `${name}: overlapping at the busiest moment`);
    ok(S.els.some((r) => r.name === '#hChase') && S.els.some((r) => r.name === '#hHint'), `${name}: the chase warning and the hint should be up for this check`);
    eq(S.els.filter((r) => r.name === 'toast' || r.name === '#hBanner').map((r) => r.name), [], `${name}: loose toasts or a room banner on a phone`);
    // the news is in the strip: the first item now, whole points showing, then the second, then the plan again
    const strip = () => page.evaluate(() => { const p = document.getElementById('hPlan'), b = p.querySelector('b'), pr = p.getBoundingClientRect(); const sp = p.querySelector('li span'); return { text: p.innerText.replace(/\s+/g, ' ').trim(), news: p.classList.contains('news'), h: Math.round(pr.height), whole: !sp || sp.scrollHeight <= sp.clientHeight + 1, pts: !b || (b.getBoundingClientRect().right <= pr.right + 0.5 && b.scrollWidth <= b.clientWidth + 1) }; });
    let st = await strip();
    // (the strip keeps its 30 px; beside the little map on an upright phone it may grow to four short lines)
    const tall = (h) => (upright ? h >= 30 && h <= 62 : h === 30);
    ok(st.news && /^✔ Set off 3 car alarms/.test(st.text) && /\+150$/.test(st.text) && !/bump a car/.test(st.text) && st.pts && tall(st.h), `${name}: first news item in the strip: ${JSON.stringify(st)}`);
    await wait(page, 2300); st = await strip();
    ok(st.news && /^★ Get security to chase you for 5 seconds/.test(st.text) && /\+200$/.test(st.text) && st.pts && st.whole && tall(st.h), `${name}: second news item in the strip: ${JSON.stringify(st)}`);
    S = await page.evaluate(onScreen);
    eq(inMiddle(S), [], `${name}: in the middle during the second news item`); eq(clash(S), [], `${name}: overlapping during the second news item`);
    await wait(page, 3300); st = await strip();
    ok(!st.news && /^📋 0\/\d+ ☐ Set off 3 car alarms/.test(st.text), `${name}: the strip should go back to the plan: ${JSON.stringify(st)}`);
    // 3. something in the beak: its name shows for a moment, then only the button carries it
    await page.evaluate(() => document.getElementById('hChase').classList.remove('on'));
    // (with the RUN button switched on as well, so every button there can be is up: six of them)
    await page.evaluate(() => { CG.Save.data.settings.autoRun = false; });
    await page.tap('#touch .tb[data-a="grab"]'); await wait(page, 250);
    S = await page.evaluate(onScreen);
    eq(S.els.filter((r) => /^button/.test(r.name)).map((r) => r.name.slice(7)).sort(), ['crouch', 'flap', 'grab', 'honk', 'pause', 'run'], `${name}: HONK, GRAB, FLAP, SNEAK, RUN and ⏸ should be up (a pine cone is no tool, so no USE)`);
    ok(S.els.some((r) => r.name === '#hHeld'), `${name}: the held item should be named when it is picked up`); eq(inMiddle(S), [], `${name}: in the middle while holding something`); eq(clash(S), [], `${name}: overlapping while holding something`);
    await wait(page, 2800); S = await page.evaluate(onScreen);
    ok(!S.els.some((r) => r.name === '#hHeld'), `${name}: the held item's name should go away again`);
    ok(await page.evaluate(() => !!document.querySelector('#touch .tb[data-a="grab"] img')), `${name}: the GRAB button should still show the held item`);
    // 4. a tool in the beak: the USE button joins the others (all six and ⏸), and still nothing reaches the middle
    await page.evaluate(() => { const w = CG.Main.world, g = w.goose; if (g.held) w.gooseDrop(g, true); w.pickItem(g, w.spawnItem('scalpel', g.x, g.y)); }); await wait(page, 200);
    S = await page.evaluate(onScreen);
    eq(S.els.filter((r) => /^button/.test(r.name)).map((r) => r.name.slice(7)).sort(), ['crouch', 'flap', 'grab', 'honk', 'pause', 'run', 'use'], `${name}: every button should be up with a tool held`);
    eq(inMiddle(S), [], `${name}: in the middle with every button up`); eq(clash(S), [], `${name}: overlapping with every button up`);
    eq(errors, [], `${name}: page errors`);
    await ctx.close();
  }
  // a desktop still gets its toasts as before, all at once
  const { page, errors } = await open(b, { viewport: { width: 1280, height: 760 } }, { hash: '#floor=gr-lot' });
  await page.waitForFunction(() => CG.Main.state === 'play'); await wait(page, 200);
  eq(await page.evaluate(() => { const w = CG.Main.world; w.toasts.length = 0; w.toast('one  +10', 'task'); w.toast('two  +20', 'bonus'); CG.UI.updateHud(w, 0); return [w.toasts.map((t) => t.t), document.querySelectorAll('#hToasts .toast').length, document.getElementById('hPlan').classList.contains('news')]; }), [[0, 0], 2, false], 'desktop toasts');
  // and the room's name flashes above the goose and below the toasts, never across either
  const d = await page.evaluate(() => { const w = CG.Main.world; w.roomBanner = { text: 'Radiation Oncology Waiting Room', t: 0 }; CG.UI.updateHud(w, 0); const r = (id) => document.getElementById(id).getBoundingClientRect(); return { top: r('hBanner').top, bottom: r('hBanner').bottom, toasts: r('hToasts').bottom, vh: innerHeight }; });
  ok(d.bottom > d.top && d.top >= d.toasts && d.bottom < d.vh * 0.36, `desktop room banner should sit between the toasts and the goose: ${JSON.stringify(d)}`);
  const d5 = await page.evaluate(() => { const w = CG.Main.world; for (let i = 0; i < 3; i++) w.toast('✔ Set off 3 car alarms (bump a car, or honk BIG right next to one)  +150', 'task'); CG.UI.updateHud(w, 0); const r = (id) => document.getElementById(id).getBoundingClientRect(); return { top: r('hBanner').top, toasts: r('hToasts').bottom, n: document.querySelectorAll('#hToasts .toast').length }; });
  ok(d5.n === 5 && d5.top >= d5.toasts, `desktop room banner should move below a tall stack of toasts: ${JSON.stringify(d5)}`);
  eq(errors, [], 'desktop: page errors');
});

test('phone-camera', 'on a phone the goose is much closer and the view leans toward where it is heading; a desktop is unchanged; the zoom setting works', async (b) => {
  const T = 32, before = (w, h) => Math.max(Math.min(w, h) < 500 ? 0.62 : 0.9, Math.min(2.4, Math.min(w / (25 * T), h / (14.5 * T))));
  for (const name of PHONES) {
    const dev = devices[name], vw = dev.viewport.width, vh = dev.viewport.height;
    const { ctx, page, errors } = await open(b, { ...dev }, { hash: '#floor=gr-lot' });
    await page.waitForFunction(() => CG.Main.state === 'play'); await wait(page, 200);
    const z = await page.evaluate(() => CG.Main.renderer.cam.z), tiles = Math.min(vw, vh) / z / T;
    ok(z / before(vw, vh) > 1.5, `${name}: the camera should be at least 1.5x closer than before (${(z / before(vw, vh)).toFixed(2)}x)`);
    ok(tiles > 8 && tiles < 9.5, `${name}: ${tiles.toFixed(1)} tiles across the short side (want about 8.6)`);
    // run right in open space: the goose sits behind the middle so more of the way ahead shows; it recentres after stopping
    const lead = await page.evaluate(() => {
      const w = CG.Main.world, g = w.goose, R = CG.Main.renderer, mid = w.map.W * 32 / 2, out = {};
      const sx = () => (g.x - R.view.x0) * R.cam.z / R.cw;
      g.x = mid - 300; g.y = w.map.H * 16; R.cam.x = g.x; R.cam.y = g.y; R.lead = { x: 0, y: 0 };
      let worst = 0, prev = null;
      for (let i = 0; i < 150; i++) { g.vx = 190; g.vy = 0; g.x += 190 / 60; R.draw(1 / 60, i / 60); const s = sx(); if (prev !== null) worst = Math.max(worst, Math.abs(s - prev)); prev = s; }
      out.run = sx(); out.jerk = worst * R.cw;
      for (let i = 0; i < 40; i++) { g.vx = -190; g.x -= 190 / 60; R.draw(1 / 60, i / 60); }
      out.turn = sx();
      for (let i = 0; i < 300; i++) { g.vx = 0; R.draw(1 / 60, i / 60); }
      out.rest = sx(); out.finite = Number.isFinite(R.cam.x + R.cam.y + R.cam.z);
      return out;
    });
    ok(lead.run > 0.26 && lead.run < 0.42, `${name}: running right, the goose should sit left of the middle (at ${(lead.run * 100).toFixed(0)}% of the width)`);
    ok(lead.turn < 0.62, `${name}: a quick turn should not swing the view across at once (goose at ${(lead.turn * 100).toFixed(0)}%)`);
    ok(lead.jerk < 6, `${name}: the view jumped ${lead.jerk.toFixed(1)}px in one frame`);
    ok(Math.abs(lead.rest - 0.5) < 0.04 && lead.finite, `${name}: the goose should come back to the middle at rest (${(lead.rest * 100).toFixed(0)}%)`);
    eq(errors, [], `${name}: page errors`);
    await ctx.close();
  }
  // desktop: the same distance as before, and only the old small look-ahead
  const { page, errors } = await open(b, { viewport: { width: 1280, height: 760 } }, { hash: '#floor=gr-lot' });
  await page.waitForFunction(() => CG.Main.state === 'play'); await wait(page, 200);
  const z0 = await page.evaluate(() => CG.Main.renderer.cam.z);
  ok(Math.abs(z0 - before(1280, 760)) < 1e-9, `desktop zoom changed (${z0} vs ${before(1280, 760)})`);
  const dl = await page.evaluate(() => { const w = CG.Main.world, g = w.goose, R = CG.Main.renderer; g.x = w.map.W * 16 - 300; g.y = w.map.H * 16; R.cam.x = g.x; R.cam.y = g.y; for (let i = 0; i < 150; i++) { g.vx = 190; g.x += 190 / 60; R.draw(1 / 60, i / 60); } return (g.x - R.view.x0) * R.cam.z / R.cw; });
  ok(dl > 0.42 && dl <= 0.5, `desktop look-ahead changed (goose at ${(dl * 100).toFixed(0)}%)`);
  // the camera slider in Options: further and closer, saved, and junk values fall back
  await page.keyboard.press('Enter'); await wait(page, 150);
  ok(await page.$('[data-set="zoom"]'), 'no camera slider in Options');
  const set = (v) => page.evaluate((v) => { const r = document.querySelector('[data-set="zoom"]'); r.value = v; r.dispatchEvent(new Event('input')); return [CG.Main.renderer.cam.z, JSON.parse(localStorage.getItem('codegoose_save_v1')).settings.zoom]; }, v);
  const far = await set(0.6), near = await set(1.4);
  ok(Math.abs(far[0] - z0 * 0.6) < 1e-6 && far[1] === 0.6, `slider at 0.6: ${far}`); ok(Math.abs(near[0] - z0 * 1.4) < 1e-6 && near[1] === 1.4, `slider at 1.4: ${near}`);
  const junk = await page.evaluate(() => { const s = CG.Save.data.settings, R = CG.Main.renderer, out = []; for (const v of ['far', NaN, 99, -3, null, 1]) { s.zoom = v; R.applyZoom(); out.push(+(R.cam.z).toFixed(4)); } return out; });
  eq(junk, [z0, z0, z0 * 1.4, z0 * 0.6, z0, z0].map((v) => +v.toFixed(4)), 'junk zoom values');
  eq(errors, [], 'desktop: page errors');
});

test('touch-gestures', 'hold HONK for a big honk, pinch to zoom, and a second finger never takes over a steering thumb', async (b) => {
  const dev = devices['iPhone 13 landscape'], vw = dev.viewport.width, vh = dev.viewport.height;
  const { ctx, page, errors } = await open(b, { ...dev }, { hash: '#floor=gr-lot' });
  await page.waitForFunction(() => CG.Main.state === 'play'); await wait(page, 250);
  const touch = await touchPad(ctx, page);
  const at = (a) => page.evaluate((a) => { const r = document.querySelector(`#touch .tb[data-a="${a}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, a);
  await page.evaluate(() => { window.__big = 0; const w = CG.Main.world, o = w.onHonk; w.onHonk = function (x, y, rad, big) { if (big) window.__big++; return o.apply(this, arguments); }; });
  const counts = () => page.evaluate(() => [CG.Main.world.stats.honks, window.__big, CG.Input.down('flap')]);
  const honk = await at('honk');
  // a tap is one ordinary honk
  await touch('touchStart', [[honk[0], honk[1], 1]]); await wait(page, 90); await touch('touchEnd', []); await wait(page, 700);
  eq(await counts(), [1, 0, false], 'tap HONK');
  // held: the tap's honk, then a big one; the wings fold again afterwards
  await touch('touchStart', [[honk[0], honk[1], 1]]); await page.waitForFunction(() => window.__big === 1, null, { timeout: 3000 });
  eq(await at('honk'), honk, 'the HONK button should not move while it swells for a big honk');
  await wait(page, 150);
  eq((await counts()).slice(0, 2), [3, 1], 'hold HONK'); ok(await page.evaluate(() => CG.Main.world.goose.flapK > 0.3), 'wings should be out during a big honk');
  // the wings fold before another honk is possible, so a quick tap straight afterwards is an ordinary honk
  await page.waitForFunction(() => CG.Main.world.goose.honkCool <= 0);
  eq(await page.evaluate(() => CG.Input.down('flap')), false, 'wings still out when the next honk becomes possible');
  await touch('touchEnd', []); await wait(page, 600);
  eq(await counts(), [3, 1, false], 'after a held HONK');
  // pausing while HONK is held must not leave a big honk waiting for later
  await touch('touchStart', [[honk[0], honk[1], 1]]); await wait(page, 120); await page.evaluate(() => CG.Main.pause()); await wait(page, 500);
  await touch('touchEnd', []); await page.evaluate(() => CG.Main.resume()); await wait(page, 600);
  eq(await counts(), [4, 1, false], 'HONK held into a pause');
  // pinch: two fingers land together in the play area. Apart = closer, together = further; the choice is saved
  const z0 = await page.evaluate(() => CG.Main.renderer.cam.z), cx = vw * 0.45, cy = vh * 0.5;
  const pinch = async (from, to) => {
    await touch('touchStart', [[cx - from, cy, 5], [cx + from, cy, 6]]);
    for (let k = 1; k <= 8; k++) { const d = from + (to - from) * k / 8; await touch('touchMove', [[cx - d, cy, 5], [cx + d, cy, 6]]); await wait(page, 16); }
    await wait(page, 90); // let the last move land (touch moves are delivered with the next frame)
    const r = await page.evaluate(() => [CG.Main.renderer.cam.z, CG.Input.axis.x, CG.Input.axis.y]);
    await touch('touchEnd', []); await wait(page, 120); return r;
  };
  // (the first 24px each finger travels only decide that it is a pinch; the zoom starts from there, so nothing jumps)
  const ratio = (from, to) => { for (let k = 1; k <= 8; k++) { const go = Math.abs(to - from) * k / 8; if (go >= 24) return Math.max(40, 2 * to) / Math.max(40, 2 * (from + (to - from) * k / 8)); } return 1; };
  const out = await pinch(40, 110);
  ok(Math.abs(out[0] - z0 * 1.4) < 0.01, `pinch apart: ${out[0]} (want ${z0 * 1.4})`); eq(out.slice(1), [0, 0], 'the goose walked during a pinch');
  // (which finger's move arrives first decides the exact moment it starts, so there is a small range)
  const inn = await pinch(110, 60), most = z0 * 1.4 * ratio(110, 60), least = z0 * 1.4 * 60 / 110;
  ok(inn[0] < most + 0.02 && inn[0] > least + 0.05 && inn[0] < out[0] * 0.9, `pinch together: ${inn[0]} (want ${least + 0.05} to ${most})`);
  const tiny = await pinch(60, 66);
  ok(Math.abs(tiny[0] - inn[0]) < 1e-9, `two fingers that barely move should not zoom (${inn[0]} -> ${tiny[0]})`);
  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('codegoose_save_v1')).settings.zoom === CG.Save.data.settings.zoom && CG.Save.data.settings.zoom < 1), true, 'pinch zoom saved');
  ok((await pinch(150, 20))[0] >= z0 * 0.6 - 1e-6, 'pinch went past the far limit');
  // a pause in the middle of a pinch still keeps the zoom it had reached
  await page.evaluate(() => { CG.Save.data.settings.zoom = 1; CG.Save.save(); CG.Main.renderer.applyZoom(); });
  await touch('touchStart', [[cx - 40, cy, 5], [cx + 40, cy, 6]]);
  for (let k = 1; k <= 8; k++) { await touch('touchMove', [[cx - 40 - k * 8, cy, 5], [cx + 40 + k * 8, cy, 6]]); await wait(page, 16); }
  await wait(page, 90); await page.evaluate(() => CG.Main.pause()); await wait(page, 120);
  const kept = await page.evaluate(() => [CG.Save.data.settings.zoom, JSON.parse(localStorage.getItem('codegoose_save_v1')).settings.zoom, CG.Input.touchState().pinch]);
  ok(kept[0] > 1.1 && kept[1] === kept[0] && kept[2] === false, 'a pinch cut short by a pause: ' + kept);
  await touch('touchEnd', []); await page.evaluate(() => CG.Main.resume()); await wait(page, 200);
  await page.evaluate(() => { CG.Save.data.settings.zoom = 1; CG.Main.renderer.applyZoom(); });
  // a thumb that is already steering keeps steering when another finger touches the play area
  const sx = vw * 0.2, sy = vh * 0.6;
  await touch('touchStart', [[sx, sy, 1]]); await touch('touchMove', [[sx + 30, sy, 1]]); await wait(page, 450);
  await touch('touchStart', [[sx + 30, sy, 1], [vw * 0.7, vh * 0.3, 2]]);
  for (let k = 1; k <= 6; k++) { await touch('touchMove', [[sx + 30, sy, 1], [vw * 0.7 + k * 12, vh * 0.3, 2]]); await wait(page, 16); }
  eq(await page.evaluate(() => [CG.Input.axis.x > 0.5, CG.Save.data.settings.zoom]), [true, 1], 'second finger while steering');
  await touch('touchEnd', []); await wait(page, 150);
  // both thumbs landing at the same moment, one to steer and one resting on the floor beside the buttons:
  // that is not a pinch. The stick keeps working and the view stays put.
  await touch('touchStart', [[150, 200, 1]]); await wait(page, 60);
  await touch('touchStart', [[150, 200, 1], [500, 170, 2]]);
  for (let k = 1; k <= 6; k++) { await touch('touchMove', [[150 - k * 10, 200, 1], [500, 170, 2]]); await wait(page, 16); }
  await wait(page, 80);
  eq(await page.evaluate(() => [CG.Input.axis.x < -0.5, CG.Save.data.settings.zoom]), [true, 1], 'two thumbs at once');
  // ...and the resting thumb can drift about, then or later, without becoming a pinch
  await wait(page, 450);
  for (let k = 1; k <= 7; k++) { await touch('touchMove', [[90, 200, 1], [500 + k * 2, 170 + k, 2]]); await wait(page, 16); }
  for (let k = 1; k <= 6; k++) { await touch('touchMove', [[90, 200 + k * 5, 1], [514, 177, 2]]); await wait(page, 16); }
  await wait(page, 80);
  eq(await page.evaluate(() => { const t = CG.Input.touchState(); return [t.stick, t.pinch, CG.Input.axis.x < -0.5, CG.Save.data.settings.zoom]; }), [true, false, true, 1], 'a resting thumb that drifts');
  await touch('touchEnd', [[514, 177, 2]]); await wait(page, 100);
  eq(await page.evaluate(() => [CG.Input.axis.x < -0.5, CG.Save.data.settings.zoom, CG.Input.touchState().pinch, CG.Input.touchState().fingers]), [true, 1, false, 1], 'after the resting finger lifts');
  await touch('touchEnd', []); await wait(page, 150);
  // both thumbs landing together with the second one sliding a little straight away (a sloppy tap): still not a pinch
  await touch('touchStart', [[150, 200, 1], [500, 170, 2]]);
  for (let k = 1; k <= 6; k++) { await touch('touchMove', [[150 - k * 10, 200, 1], [500 + k * 3, 170, 2]]); await wait(page, 16); }
  await wait(page, 80);
  eq(await page.evaluate(() => [CG.Input.touchState().stick, CG.Input.axis.x < -0.5, CG.Save.data.settings.zoom]), [true, true, 1], 'two thumbs at once, the second sliding 18px');
  await touch('touchEnd', []); await wait(page, 150);
  // the full map closes on a tap on the steering side even while a thumb is steering
  await touch('touchStart', [[150, 200, 1]]); await touch('touchMove', [[190, 200, 1]]); await wait(page, 400);
  await page.evaluate(() => { CG.Main.renderer.showMap = true; });
  await touch('touchStart', [[190, 200, 1], [300, 120, 2]]); await wait(page, 60); await touch('touchEnd', [[300, 120, 2]]); await wait(page, 100);
  eq(await page.evaluate(() => [CG.Main.renderer.showMap, CG.Input.axis.x > 0.5]), [false, true], 'a tap closes the full map while steering');
  await touch('touchEnd', []); await wait(page, 150);
  // a real pinch on the steering side: when one finger lifts, the one still down takes the stick back
  await touch('touchStart', [[200, 170, 1], [300, 170, 2]]);
  for (let k = 1; k <= 6; k++) { await touch('touchMove', [[200 - k * 8, 170, 1], [300 + k * 8, 170, 2]]); await wait(page, 16); }
  await wait(page, 80);
  ok(await page.evaluate(() => CG.Save.data.settings.zoom > 1.1 && CG.Input.axis.x === 0 && !CG.Input.touchState().stick), 'a pinch on the steering side should zoom, not steer');
  // a third finger joining in is not part of the pinch: it cannot carry it on, or make the zoom jump
  await touch('touchStart', [[152, 170, 1], [348, 170, 2], [420, 110, 3]]); await wait(page, 60);
  const zPinch = await page.evaluate(() => CG.Save.data.settings.zoom);
  await touch('touchEnd', [[348, 170, 2]]); await wait(page, 80);
  eq(await page.evaluate(() => { const t = CG.Input.touchState(); return [t.stick, t.pinch, t.fingers]; }), [true, false, 2], 'the finger left down after a pinch should get the stick');
  for (let k = 1; k <= 5; k++) { await touch('touchMove', [[152, 170, 1], [420 - k * 12, 110, 3]]); await wait(page, 16); }
  await wait(page, 60);
  eq(await page.evaluate(() => [CG.Save.data.settings.zoom, CG.Input.touchState().pinch]), [zPinch, false], 'a third finger after the pinch ended');
  await touch('touchEnd', [[360, 110, 3]]); await wait(page, 60);
  await touch('touchMove', [[192, 170, 1]]); await wait(page, 100);
  ok(await page.evaluate(() => CG.Input.axis.x > 0.5), 'the finger left down after a pinch should steer');
  await touch('touchEnd', []); await wait(page, 150);
  eq(await page.evaluate(() => { const t = CG.Input.touchState(); CG.Save.data.settings.zoom = 1; CG.Main.renderer.applyZoom(); return [t.stick, t.pinch, t.fingers]; }), [false, false, 0], 'touch state after the pinch');
  // the ring fades out where the thumb was: it does not flash in the corner when the thumb lifts
  await touch('touchStart', [[260, 120, 1]]); await touch('touchMove', [[290, 120, 1]]); await wait(page, 80); await touch('touchEnd', []); await wait(page, 60);
  eq(await page.evaluate(() => { const r = document.getElementById('stick').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2), document.getElementById('stick').classList.contains('live')]; }), [260, 120, false], 'where the ring fades after a release');
  await wait(page, 400);
  // the whole Care Plan, opened on a phone, lies over the steering side. It stays solid (it was opened to be
  // read) even with the goose behind it; a touch on it folds it and carries straight on as the steering thumb.
  const planBox = () => page.evaluate(() => { const r = document.getElementById('hPlan').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.height]; });
  const strip = await planBox();
  await touch('touchStart', [[strip[0], strip[1], 1]]); await wait(page, 60); await touch('touchEnd', []); await wait(page, 250);
  const list = await planBox();
  eq(await page.evaluate(() => CG.UI.planOpen), true, 'a tap on the plan strip opens the list'); ok(list[2] > 100, 'the open list should be tall');
  const peeks = await page.evaluate(() => {
    const w = CG.Main.world, g = w.goose, R = CG.Main.renderer, U = CG.UI, el = document.getElementById('hPlan'), out = [];
    const behind = () => { const r = el.getBoundingClientRect(); g.x = R.view.x0 + (r.left + r.width / 2) / R.cam.z; g.y = R.view.y0 + (r.top + r.height / 2) / R.cam.z + 16; U.peekRects = null; U.updatePeek(w); return el.classList.contains('peek'); };
    out.push(behind()); U.foldPlan(); U.updateHud(w, 0); out.push(behind()); U.togglePlan(); U.updateHud(w, 0); out.push(behind());
    g.x = w.map.W * 16; g.y = w.map.H * 16; R.cam.x = g.x; R.cam.y = g.y; U.peekRects = null; U.updatePeek(w); return out;
  });
  eq(peeks, [false, true, false], 'goose behind the plan: open list, strip, open list again (only the strip fades)');
  await wait(page, 250);
  ok(list[0] < vw * 0.58, 'the open list should be on the steering side in this test');
  await touch('touchStart', [[list[0], list[1], 1]]); await wait(page, 40); await touch('touchMove', [[list[0] + 40, list[1], 1]]); await wait(page, 150);
  eq(await page.evaluate(() => [CG.UI.planOpen, CG.Input.axis.x > 0.5]), [false, true], 'a thumb on the open list: folded, and steering');
  await touch('touchEnd', []); await wait(page, 900);
  eq(await page.evaluate(() => [CG.UI.planOpen, CG.Input.axis.x]), [false, 0], 'the list stays folded after that thumb lifts');
  // and a thumb landing anywhere on the steering side folds an open list too
  await page.evaluate(() => CG.UI.togglePlan()); await wait(page, 150);
  await touch('touchStart', [[120, 300, 1]]); await wait(page, 120); await touch('touchEnd', []); await wait(page, 150);
  eq(await page.evaluate(() => CG.UI.planOpen), false, 'steering folds the open list');
  // a finger on a button is never part of a pinch
  const grab = await at('grab');
  await touch('touchStart', [[grab[0], grab[1], 1], [vw * 0.5, vh * 0.5, 2]]);
  for (let k = 1; k <= 6; k++) { await touch('touchMove', [[grab[0], grab[1], 1], [vw * 0.5 - k * 12, vh * 0.5, 2]]); await wait(page, 16); }
  eq(await page.evaluate(() => CG.Save.data.settings.zoom), 1, 'button + finger should not zoom');
  await touch('touchEnd', []); await wait(page, 150);
  // nothing zooms behind a menu
  await page.evaluate(() => CG.Main.pause()); await wait(page, 150);
  await touch('touchStart', [[cx - 40, cy, 5], [cx + 40, cy, 6]]); await touch('touchMove', [[cx - 90, cy, 5], [cx + 90, cy, 6]]); await touch('touchEnd', []); await wait(page, 100);
  eq(await page.evaluate(() => [CG.Main.state, CG.Save.data.settings.zoom]), ['pause', 1], 'pinch on the pause screen');
  eq(errors, [], 'page errors');
});

test('hospital-name', 'the hospital is Featherstone Memorial everywhere, the old name and tagline are gone, and the credits are still there', async (b) => {
  const { page, errors } = await open(b);
  const H = await page.evaluate(() => CG.HOSPITAL);
  eq([H.name, H.short, H.tag], ['Featherstone Memorial Cancer Center', 'Featherstone Memorial', 'On the Loose at'], 'CG.HOSPITAL');
  const text = () => page.evaluate(() => document.getElementById('screen').innerText.replace(/\s+/g, ' '));
  const old = /mischief|halcyon/i;
  let t = await text();
  ok(t.includes('On the Loose at Featherstone Memorial Cancer Center'), 'title screen tagline: ' + t.slice(0, 120));
  ok(/Made with <3 in Pasadena/.test(t) && /Vik Dhillon/.test(t), 'title screen credit');
  ok(!old.test(t), 'old name on the title screen');
  eq(await page.title(), 'Code Goose — On the Loose at Featherstone Memorial', 'page title');
  ok(!old.test(await page.evaluate(() => document.head.innerHTML)), 'old name in the page head');
  for (const act of ['credits', 'howto', 'ledger', 'settings']) {
    await page.evaluate((a) => CG.Main.act(a), act); await wait(page, 120); t = await text();
    ok(!old.test(t), `old name on the ${act} page`);
    if (act === 'credits') ok(t.includes('Featherstone Memorial') && /Pasadena/.test(t) && /Vik Dhillon/.test(t), 'credits page');
  }
  // nothing a character says, and no item or floor text, uses the old name
  const stray = await page.evaluate(() => { const bad = []; const walk = (o, path, depth) => { if (depth > 6 || !o) return; if (typeof o === 'string') { if (/mischief|halcyon/i.test(o)) bad.push(path + ': ' + o); } else if (typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k, depth + 1); }; walk(CG.ROLES, 'ROLES', 0); walk(CG.ITEMS, 'ITEMS', 0); walk(CG.PROPS, 'PROPS', 0); walk(CG.LEVELS, 'LEVELS', 0); return bad; });
  eq(stray, [], 'old name in game data');
  ok(await page.evaluate(() => JSON.stringify(CG.ROLES).includes('Welcome to Featherstone Memorial!')), 'the greeter should welcome people to the new hospital');
  eq(errors, [], 'page errors');
});

// ---------------------------------------------------------------------------------------------
(async () => {
  if (args.includes('--list')) { for (const t of tests) console.log(`${t.name.padEnd(14)} ${t.about}`); return; }
  const pick = only ? tests.filter((t) => only.split(',').includes(t.name)) : tests;
  const browser = await chromium.launch();
  let failed = 0;
  for (const t of pick) {
    const t0 = Date.now();
    try { await t.fn(browser); console.log(`PASS ${t.name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`); }
    catch (e) { failed++; console.log(`FAIL ${t.name}: ${e instanceof Fail ? e.message : e.stack}`); }
  }
  await browser.close();
  console.log(`\n${pick.length - failed}/${pick.length} regression tests passed`);
  process.exitCode = failed ? 1 : 0;
})();
