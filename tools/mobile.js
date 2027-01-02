#!/usr/bin/env node
/* Phone / tablet test: emulates real devices (touch, DPR, viewport, portrait + landscape),
 * plays through the menus with taps, drives the goose with a real multi-touch joystick drag
 * plus button presses, opens Options / the map, and checks for errors and layout overlaps.
 *   node tools/mobile.js [--shots dir]
 */
const path = require('path');
const fs = require('fs');
const { chromium, devices } = require('playwright');
const args = process.argv.slice(2);
const shots = (() => { const i = args.indexOf('--shots'); return i >= 0 ? args[i + 1] : null; })();
if (shots) fs.mkdirSync(shots, { recursive: true });
const url = 'file://' + path.resolve(__dirname, '..', 'index.html');

const CASES = [
  { name: 'iphone13-landscape', dev: devices['iPhone 13 landscape'] },
  { name: 'iphone13-portrait', dev: devices['iPhone 13'] },
  { name: 'pixel7-landscape', dev: devices['Pixel 7 landscape'] },
  { name: 'iphoneSE-landscape', dev: devices['iPhone SE landscape'] },
  { name: 'ipad-landscape', dev: devices['iPad (gen 7) landscape'] },
];

function overlap(a, b) { return a && b && a.width && b.width && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height; }

(async () => {
  const browser = await chromium.launch();
  let fails = 0;
  for (const c of CASES) {
    const ctx = await browser.newContext({ ...c.dev });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(url);
    await page.waitForFunction(() => window.CG && CG.Main && CG.Main.state === 'title');
    const out = { case: c.name, vp: c.dev.viewport };
    const snap = async (n) => { if (shots) await page.screenshot({ path: path.join(shots, `m_${c.name}_${n}.png`) }); };
    await snap('0title');
    // the title must show the credit
    out.credit = await page.evaluate(() => /Pasadena/.test(document.body.innerText) && /Vik Dhillon/.test(document.body.innerText));
    // tap through: Start the Campaign → first floor card → Start
    await page.tap('button[data-act="select"]');
    await page.waitForFunction(() => CG.Main.state === 'select');
    await snap('1select');
    out.selectScrolls = await page.evaluate(() => { const s = document.getElementById('screen'); return s.scrollHeight > s.clientHeight; });
    // scroll the floor list with a swipe (it must scroll on touch)
    const cdp = await ctx.newCDPSession(page);
    const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: p[2] === undefined ? i : p[2] })) });
    const vw = c.dev.viewport.width, vh = c.dev.viewport.height;
    if (out.selectScrolls) {
      const before = await page.evaluate(() => document.getElementById('screen').scrollTop);
      await touch('touchStart', [[vw / 2, vh * 0.8]]);
      for (let k = 1; k <= 8; k++) { await touch('touchMove', [[vw / 2, vh * 0.8 - k * 30]]); await page.waitForTimeout(16); }
      await touch('touchEnd', []);
      await page.waitForTimeout(300);
      out.swipeScrolled = (await page.evaluate(() => document.getElementById('screen').scrollTop)) > before;
      await page.evaluate(() => { document.getElementById('screen').scrollTop = 0; });
    }
    await page.tap('.card:not(.locked)');
    await page.waitForFunction(() => CG.Main.state === 'brief');
    await snap('2brief');
    await page.tap('button[data-act="start"]');
    await page.waitForFunction(() => CG.Main.state === 'play');
    await page.waitForTimeout(400);
    await snap('3play');
    // layout: touch controls visible, not overlapping the HUD score panel or each other
    const rects = await page.evaluate(() => {
      const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; };
      const btns = [...document.querySelectorAll('#touch .tb')].map((e) => { const b = e.getBoundingClientRect(); return { a: e.dataset.a, x: b.x, y: b.y, width: b.width, height: b.height }; });
      return { hud: r('.hud-tl'), plan: r('#hPlan'), ttop: r('#touch .ttop'), btns, vis: getComputedStyle(document.getElementById('touch')).display, mini: CG.Main.renderer.miniRect };
    });
    out.touchVisible = rects.vis !== 'none';
    const shown = rects.btns.filter((b) => b.width > 0);
    const area = shown.concat([rects.hud, rects.plan].filter(Boolean)).reduce((s, r) => s + r.width * r.height, 0);
    out.controlsPct = +(100 * area / (vw * vh)).toFixed(1);
    const mid = { x: vw * 0.25, y: vh * 0.2, width: vw * 0.5, height: vh * (vh > vw ? 0.5 : 0.6) }; // portrait: the thumb corner is a bigger share of a narrow screen
    out.inTheMiddle = shown.concat([rects.hud, rects.plan].filter(Boolean)).filter((r) => overlap(r, mid)).map((r) => r.a || 'hud');
    out.zoom = await page.evaluate(() => +CG.Main.renderer.cam.z.toFixed(2));
    out.btnsOnScreen = rects.btns.every((b) => b.x >= 0 && b.y >= 0 && b.x + b.width <= vw + 1 && b.y + b.height <= vh + 1);
    out.btnOverlap = []; for (let i = 0; i < rects.btns.length; i++) for (let j = i + 1; j < rects.btns.length; j++) if (overlap(rects.btns[i], rects.btns[j])) out.btnOverlap.push(rects.btns[i].a + '/' + rects.btns[j].a);
    out.hudVsButtons = rects.btns.filter((b) => overlap(b, rects.hud) || overlap(b, rects.plan)).map((b) => b.a);
    out.miniVsButtons = rects.mini ? rects.btns.filter((b) => overlap(b, { x: rects.mini.x, y: rects.mini.y, width: rects.mini.w, height: rects.mini.h })).map((b) => b.a).concat(overlap(rects.ttop, { x: rects.mini.x, y: rects.mini.y, width: rects.mini.w, height: rects.mini.h }) ? ['ttop'] : []) : 'no minimap';
    // joystick: put a thumb down on the left and drag right, hold, then all the way (run)
    const g0 = await page.evaluate(() => ({ x: CG.Main.world.goose.x, y: CG.Main.world.goose.y }));
    const sx = vw * 0.18, sy = vh * 0.7;
    await touch('touchStart', [[sx, sy, 1]]);
    for (let k = 1; k <= 6; k++) { await touch('touchMove', [[sx + k * 6, sy, 1]]); await page.waitForTimeout(16); }
    await page.waitForTimeout(700);
    const g1 = await page.evaluate(() => ({ x: CG.Main.world.goose.x, y: CG.Main.world.goose.y, run: CG.Input.down('run') }));
    // all the way = run
    await touch('touchMove', [[sx + 70, sy, 1]]);
    await page.waitForTimeout(300);
    const gRun = await page.evaluate(() => ({ run: CG.Input.down('run'), live: document.getElementById('stick').classList.contains('live') }));
    // second finger taps HONK while the stick is held (multi-touch), then lifts: the stick must keep steering
    const honk = rects.btns.find((b) => b.a === 'honk');
    const honks0 = await page.evaluate(() => CG.Main.world.stats.honks);
    await touch('touchStart', [[sx + 70, sy, 1], [honk.x + honk.width / 2, honk.y + honk.height / 2, 2]]);
    await page.waitForTimeout(80);
    await touch('touchEnd', [[honk.x + honk.width / 2, honk.y + honk.height / 2, 2]]); // (touchEnd lifts the fingers it names)
    await page.waitForTimeout(300);
    const g2 = await page.evaluate(() => ({ x: CG.Main.world.goose.x, ax: CG.Input.axis.x, honks: CG.Main.world.stats.honks, honkUp: !CG.Input.down('honk') }));
    await touch('touchEnd', []);
    await page.waitForTimeout(200);
    out.moved = Math.round(Math.hypot(g1.x - g0.x, g1.y - g0.y));
    out.ranWhenFull = gRun.run && !g1.run;
    out.stickShows = gRun.live;
    out.steersAfterHonk = g2.ax > 0.9 && g2.honkUp;
    out.honkedWhileMoving = g2.honks > honks0;
    out.stopsOnRelease = await page.evaluate(() => CG.Input.axis.x === 0 && CG.Input.axis.y === 0);
    // GRAB button
    const grab = rects.btns.find((b) => b.a === 'grab');
    await page.tap(`#touch .tb[data-a="grab"]`);
    // toggles
    await page.tap('#touch .tb[data-a="crouch"]');
    out.sneakToggle = await page.evaluate(() => CG.Main.world.goose.crouch || CG.Input.down('crouch'));
    await page.tap('#touch .tb[data-a="crouch"]');
    await snap('4moved');
    // tap the minimap → full map; tap again → close
    if (rects.mini) {
      await page.tap('canvas', { position: { x: rects.mini.x + rects.mini.w / 2, y: rects.mini.y + rects.mini.h / 2 } }).catch(() => page.mouse.click(rects.mini.x + rects.mini.w / 2, rects.mini.y + rects.mini.h / 2));
      await page.waitForTimeout(150);
      out.miniOpensMap = await page.evaluate(() => CG.Main.renderer.showMap);
      await snap('5map');
      await page.touchscreen.tap(vw / 2, vh / 2); // a tap anywhere closes it (the middle belongs to the stick's half or the canvas)
      await page.waitForTimeout(100);
      out.mapCloses = await page.evaluate(() => !CG.Main.renderer.showMap);
    }
    // ⏸ is the one menu button on touch: Pause, then Options from there
    await page.tap('#touch .tb[data-a="pause"]');
    await page.waitForTimeout(150);
    out.paused = await page.evaluate(() => CG.Main.state === 'pause');
    await page.tap('button[data-act="options"]');
    await page.waitForTimeout(150);
    out.options = await page.evaluate(() => CG.Main.state === 'options' && !!document.querySelector('.modal.options'));
    await snap('6options');
    out.optionsFits = await page.evaluate(() => { const m = document.querySelector('.modal.options'); const s = document.getElementById('screen'); return m && (m.getBoundingClientRect().height <= window.innerHeight || s.scrollHeight > s.clientHeight); });
    // volume slider responds
    await page.evaluate(() => { const r = document.querySelector('[data-set="music"]'); r.value = 0.2; r.dispatchEvent(new Event('input')); });
    out.sliderSaved = await page.evaluate(() => Math.abs(CG.Save.data.settings.music - 0.2) < 0.001);
    await page.tap('button[data-act="resume"]');
    await page.waitForTimeout(100);
    out.resumed = await page.evaluate(() => CG.Main.state === 'play');
    // finish the floor quickly (cheat) and enter a name on the results screen with the on-screen keyboard
    await page.evaluate(() => { const w = CG.Main.world; for (const t of w.tasks.list) if (!t.bonus) { t.c = t.n; t.done = true; } w.exitOpen = true; w.score.chaos += 500; w.finish(true); });
    await page.waitForFunction(() => CG.Main.state === 'complete', null, { timeout: 5000 }).catch(() => {});
    await snap('7complete');
    out.complete = await page.evaluate(() => CG.Main.state === 'complete');
    const hasName = await page.$('#nameIn');
    if (hasName) { await page.tap('#nameIn'); await page.keyboard.type('Goosey'); await page.tap('button[data-act="saveName"]'); await page.waitForTimeout(100); out.nameSaved = await page.evaluate(() => (CG.Save.data.boards[CG.Main.levelId] || []).some((r) => r.name === 'Goosey')); }
    out.errors = errs;
    const bad = !out.credit || !out.touchVisible || out.controlsPct > 14 || out.inTheMiddle.length || !out.btnsOnScreen || out.btnOverlap.length || out.hudVsButtons.length || (Array.isArray(out.miniVsButtons) && out.miniVsButtons.length) ||
      out.moved < 20 || !out.ranWhenFull || !out.stickShows || !out.steersAfterHonk || !out.honkedWhileMoving || !out.stopsOnRelease || !out.options || !out.resumed || !out.paused || !out.complete || errs.length || out.selectScrolls && !out.swipeScrolled ||
      (rects.mini && (!out.miniOpensMap || !out.mapCloses)) || !out.sliderSaved || !out.sneakToggle || hasName && !out.nameSaved;
    if (bad) fails++;
    console.log((bad ? 'FAIL ' : 'ok   ') + JSON.stringify(out));
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? `\n${fails} device case(s) failed` : '\nall device cases passed');
  process.exit(fails ? 1 : 0);
})();
