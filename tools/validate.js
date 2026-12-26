#!/usr/bin/env node
/* Headless level validator.
 * usage: node tools/validate.js [levelFile.js ...] [--dump id] [--quiet]
 * With no files, loads every js/levels/*.js.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const ctx = { console, Math, Date, JSON, Object, Array, Set, Map, Uint8Array, Int16Array, Float32Array, Uint16Array, Error, String, Number, parseInt, parseFloat, isFinite };
ctx.globalThis = ctx; ctx.window = ctx;
vm.createContext(ctx);
const load = (f) => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
['js/util.js', 'js/data/items.js', 'js/data/props.js', 'js/data/roles.js', 'js/map.js', 'js/tasks.js'].forEach(load);

const args = process.argv.slice(2);
const dumpIdx = args.indexOf('--dump');
const dumpId = dumpIdx >= 0 ? args[dumpIdx + 1] : null;
const quiet = args.includes('--quiet');
let files = args.filter((a, i) => !a.startsWith('--') && (dumpIdx < 0 || i !== dumpIdx + 1));
if (!files.length) files = fs.readdirSync(path.join(root, 'js/levels')).filter((f) => f.endsWith('.js')).sort().map((f) => 'js/levels/' + f);
for (const f of files) {
  try { load(f.startsWith('js/') ? f : path.relative(root, path.resolve(f))); }
  catch (e) { console.error(`LOAD ERROR in ${f}: ${e.message}`); process.exitCode = 1; }
}
const CG = ctx.CG;
let bad = 0, total = 0;
const nums = {};
for (const spec of CG.LEVELS) {
  total++;
  const errs = [], warns = [];
  let map, pop;
  try {
    map = CG.buildMap(spec);
    pop = CG.populate(map, spec);
    errs.push(...pop.errors);
    const v = CG.validateLevel(spec, map, pop);
    errs.push(...v.errs); warns.push(...v.warns);
    // every room reachable
    const [reach] = CG.connectivity(map, map.startIdx);
    void reach;
    for (const r of map.rooms) if (r.area && !r.cells.some((i) => map.walkTile(i))) errs.push(`room ${r.id} fully blocked`);
    if (spec.order !== undefined) { if (nums['o' + spec.order]) errs.push(`duplicate level order ${spec.order} (also ${nums['o' + spec.order]})`); nums['o' + spec.order] = spec.id; }
    if (map.W > 90 || map.H > 70) warns.push(`map is large (${map.W}x${map.H})`);
  } catch (e) { errs.push('EXCEPTION ' + e.stack); }
  if (errs.length) bad++;
  if (!quiet || errs.length) {
    const st = errs.length ? 'FAIL' : 'ok  ';
    console.log(`${st} #${String(spec.num).padStart(2)} ${spec.id.padEnd(18)} ${map ? map.W + 'x' + map.H : ''} rooms:${map ? map.rooms.length : '?'} props:${pop ? pop.props.length + pop.dyns.length : '?'} items:${pop ? pop.items.length : '?'} npcs:${pop ? pop.npcs.length : '?'} tasks:${(spec.tasks || []).length}`);
    for (const e of errs) console.log('     ERROR: ' + e);
    if (!quiet) for (const w of warns) console.log('     warn:  ' + w);
  }
  if (dumpId === spec.id && map) console.log(CG.dumpMap(map, pop));
}
console.log(`\n${total - bad}/${total} levels valid.`);
if (bad) process.exitCode = 1;
