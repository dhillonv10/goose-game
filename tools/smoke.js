#!/usr/bin/env node
/* Headless smoke test: loads the game in Chromium, plays every floor with a random-input bot,
 * and reports runtime errors. usage: node tools/smoke.js [--secs 20] [--shots dir] [--only id,id]
 */
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const secs = parseFloat(opt('--secs', '20'));
const shots = opt('--shots', null);
const only = opt('--only', null);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.CG && CG.Main && CG.Main.state === 'title');
  if (shots) await page.screenshot({ path: path.join(shots, '00_title.png') });
  const ids = await page.evaluate(() => CG.LEVELS.map((l) => l.id));
  const list = only ? only.split(',') : ids;
  const results = [];
  for (const id of list) {
    const before = errors.length;
    const r = await page.evaluate(({ id, secs }) => {
      const M = CG.Main, I = CG.Input;
      M.start(id);
      const w = M.world;
      const acts = ['honk', 'grab', 'use', 'flap', 'run', 'crouch'];
      let t = 0, dir = [1, 0], change = 0;
      const steps = Math.round(secs * 60);
      for (let s = 0; s < steps && !w.finished; s++) {
        change -= 1 / 60;
        if (change <= 0) { change = 0.4 + Math.random() * 1.2; const a = Math.random() * Math.PI * 2; dir = [Math.cos(a), Math.sin(a)]; }
        I.virt = {};
        for (const a of acts) if (Math.random() < (a === 'run' ? 0.5 : a === 'crouch' ? 0.05 : 0.04)) I.virt[a] = true;
        I.touchAxis = { x: dir[0], y: dir[1] };
        I.update();
        w.update(1 / 60);
        I.endFrame();
        if (s % 120 === 0) M.renderer.draw(1 / 60, s / 60);
      }
      I.virt = {}; I.touchAxis = { x: 0, y: 0 };
      M.renderer.draw(1 / 60, 1); CG.UI.updateHud(w, 1 / 60);
      const tot = w.totals();
      const res = { id, chaos: tot.chaos, joy: tot.joy, tasks: w.tasks.list.filter((t) => t.done).length + '/' + w.tasks.list.length, npcs: w.npcs.length, props: w.props.length, items: w.items.length, gx: Math.round(w.goose.x), gy: Math.round(w.goose.y), states: [...new Set(w.npcs.map((n) => n.state))].join(',') };
      return res;
    }, { id, secs });
    if (shots) await page.screenshot({ path: path.join(shots, id + '.png') });
    r.errors = errors.length - before;
    results.push(r);
    console.log(`${r.errors ? 'ERR ' : 'ok  '}${id.padEnd(18)} chaos ${String(r.chaos).padStart(5)} joy ${String(r.joy).padStart(4)} tasks ${r.tasks.padEnd(5)} npc ${r.npcs} props ${r.props} items ${r.items} [${r.states}]`);
    if (r.errors) console.log(errors.slice(before).slice(0, 3).join('\n'));
  }
  // quit to the menus and exercise every screen
  await page.evaluate(() => { CG.Main.finishLevel(); });
  for (const a of ['select', 'scores', 'ledger', 'howto', 'settings', 'title', 'rush']) {
    await page.evaluate((a) => CG.Main.act(a), a);
    if (shots) await page.screenshot({ path: path.join(shots, 'zz_' + a + '.png') });
  }
  await page.evaluate(() => CG.Main.act('brief', 'pav-lobby'));
  if (shots) await page.screenshot({ path: path.join(shots, 'zz_brief.png') });
  console.log(`\n${results.filter((r) => !r.errors).length}/${results.length} floors ran without errors; total errors ${errors.length}`);
  if (errors.length) console.log([...new Set(errors)].slice(0, 15).join('\n---\n'));
  await browser.close();
  process.exitCode = errors.length ? 1 : 0;
})();
