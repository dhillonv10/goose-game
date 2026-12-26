/* CODE GOOSE — persistent save data and high scores (localStorage, browser only). */
(function () {
  'use strict';
  const CG = window.CG;
  const KEY = 'codegoose_save_v1';
  const blank = () => ({
    v: 1, name: '', settings: { master: 0.8, sfx: 0.9, music: 0.55, musicOn: true, shake: true, touch: 'auto', hints: true, minimap: true, muted: false, autoRun: true, btnPos: 'center', keyline: true },
    levels: {}, // id -> { best, bestTime, stars, done, plays }
    boards: {}, // id -> [{ name, score, time, stars, date }]
    rush: [],   // [{ name, score, floors, date }]
    ledger: {}, // item id -> true (discovered)
    stats: { honks: 0, breaks: 0, slips: 0, steals: 0, joys: 0, stashed: 0, play: 0, clears: 0 },
  });
  let mem = null; let storageOk = true;
  function load() {
    if (mem) return mem;
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { storageOk = false; }
    let parsed = null;
    try { parsed = raw ? JSON.parse(raw) : null; } catch (e) { parsed = null; } // a corrupt save starts fresh (and gets overwritten)
    mem = Object.assign(blank(), parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {});
    const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    for (const k of ['levels', 'boards', 'ledger']) if (!obj(mem[k])) mem[k] = {};
    if (!Array.isArray(mem.rush)) mem.rush = [];
    for (const k in mem.boards) if (!Array.isArray(mem.boards[k])) delete mem.boards[k];
    for (const k in mem.levels) if (!obj(mem.levels[k])) delete mem.levels[k];
    if (typeof mem.name !== 'string') mem.name = '';
    if (!obj(mem.settings)) mem.settings = {};
    if (!obj(mem.stats)) mem.stats = {};
    const defs = blank().settings; // each setting keeps its default's type (a corrupt "loud" volume falls back)
    for (const k in mem.settings) if (k in defs && (typeof mem.settings[k] !== typeof defs[k] || (typeof defs[k] === 'number' && !Number.isFinite(mem.settings[k])))) delete mem.settings[k];
    const goodEntry = (r) => obj(r) && typeof r.name === 'string' && Number.isFinite(r.score);
    for (const k in mem.boards) mem.boards[k] = mem.boards[k].filter(goodEntry);
    mem.rush = mem.rush.filter(goodEntry);
    mem.settings = Object.assign(blank().settings, mem.settings || {});
    mem.stats = Object.assign(blank().stats, mem.stats || {});
    return mem;
  }
  let writeFailed = false;
  function save() { if (!storageOk) return; try { localStorage.setItem(KEY, JSON.stringify(mem)); writeFailed = false; } catch (e) { writeFailed = true; /* quota or private mode: keep playing, try again next save */ } }
  const S = (CG.Save = {
    get data() { return load(); },
    save,
    storageOk: () => storageOk && !writeFailed,
    level(id) { const d = load(); return d.levels[id] || { best: 0, bestTime: 0, stars: 0, done: false, plays: 0 }; },
    // every floor is open from the start: go anywhere
    unlocked() { return true; },
    qualifies(id, score) { const b = load().boards[id] || []; return score > 0 && (b.length < 5 || score > b[b.length - 1].score); },
    rushQualifies(score) { const b = load().rush; return score > 0 && (b.length < 10 || score > b[b.length - 1].score); },
    record(id, result, name) {
      const d = load();
      const L = d.levels[id] || { best: 0, bestTime: 0, stars: 0, done: false, plays: 0 };
      L.plays++;
      const newBest = result.total > L.best;
      if (newBest) L.best = result.total;
      if (result.cleared) { L.done = true; if (!L.bestTime || result.time < L.bestTime) L.bestTime = result.time; }
      L.stars = Math.max(L.stars, result.stars);
      d.levels[id] = L;
      let rank = -1;
      if (name !== null && S.qualifies(id, result.total)) {
        const b = d.boards[id] || [];
        const row = { name: (name || 'GOOSE').slice(0, 12), score: result.total, time: Math.round(result.time), stars: result.stars, date: new Date().toISOString().slice(0, 10) };
        b.push(row); b.sort((a, c) => c.score - a.score); d.boards[id] = b.slice(0, 5); rank = d.boards[id].indexOf(row);
      }
      save();
      return { newBest, rank };
    },
    recordRush(score, floors, name) {
      const d = load();
      const row = { name: (name || 'GOOSE').slice(0, 12), score, floors, date: new Date().toISOString().slice(0, 10) };
      d.rush.push(row); d.rush.sort((a, b) => b.score - a.score); d.rush = d.rush.slice(0, 10);
      save(); return d.rush.indexOf(row);
    },
    addStats(st, discovered) {
      const d = load();
      for (const k in st) d.stats[k] = (d.stats[k] || 0) + st[k];
      for (const id of discovered || []) d.ledger[id] = true;
      save();
    },
    campaignTotal() { const d = load(); let s = 0; for (const id in d.levels) s += d.levels[id].best || 0; return s; },
    starsTotal() { const d = load(); let s = 0; for (const id in d.levels) s += d.levels[id].stars || 0; return s; },
    clearedCount() { const d = load(); return Object.values(d.levels).filter((l) => l.done).length; },
    reset() { mem = blank(); save(); },
    exportJSON() { return JSON.stringify(load()); },
  });
})();
