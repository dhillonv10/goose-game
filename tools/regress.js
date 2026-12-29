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

test('hud-badge', 'on every device the action buttons and minimap stay clear of the host badge, and HUD panels fade when the goose is under them', async (b) => {
  const cases = [['desktop', { viewport: { width: 1450, height: 848 } }], ['iPhone 13 landscape', devices['iPhone 13 landscape']], ['iPhone SE landscape', devices['iPhone SE landscape']], ['iPad landscape', devices['iPad (gen 7) landscape']], ['iPhone 13 portrait', devices['iPhone 13']]];
  for (const [name, dev] of cases) {
    const { ctx, page, errors } = await open(b, { ...dev });
    const info = await page.evaluate(() => {
      CG.Main.start('gr-lot'); const w = CG.Main.world, g = w.goose, R = CG.Main.renderer;
      const r = w.map.rooms.filter((r) => r.cells.length).sort((a, b) => (a.minX + a.minY) - (b.minX + b.minY))[0];
      g.x = (r.minX + 1.5) * 32; g.y = (r.minY + 1.5) * 32; R.cam.x = g.x; R.cam.y = g.y;
      for (let i = 0; i < 90; i++) { w.update(1 / 60); R.draw(1 / 60, i / 60); CG.UI.updateHud(w, 1 / 60); }
      return { peek: document.querySelectorAll('#hud .panel.peek').length, touch: CG.Input.usingTouch };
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
    ok(info.peek > 0, `${name}: no HUD panel faded with the goose in the top-left corner`);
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
