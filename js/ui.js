/* CODE GOOSE — DOM user interface: menus, floor select, briefing, HUD, pause, results, scores, ledger, settings. */
(function () {
  'use strict';
  const CG = window.CG;
  const U = CG.U, esc = U.esc;
  const $ = (s, r) => (r || document).querySelector(s);
  // what the GRAB button says beside a thing the goose can work (short enough for the button; never "HONK", which is the button next door)
  const BTN_VERB = { alarm: 'SET OFF', sprinkler: 'TURN ON', walkway: 'REVERSE', faucet: 'TURN', vend: 'VEND', piano: 'PLAY', copier: 'START', tv: 'FIDDLE', light: 'FLIP', light_box: 'FLIP', whiteboard: 'DOODLE', phone: 'RING', steam: 'VENT', spin: 'SPIN', aquarium: 'TAP', bell: 'RING', pa: 'USE MIC', squirt: 'SQUIRT', confetti: 'FIRE', curtain: 'TUG', scale: 'WEIGH', barrier: 'TOGGLE', scatter: 'SCATTER', splash: 'SPLASH', elevator: 'RIDE' };
  const TOOL_SHORT = { mop: 'MOP', amplify: 'MEGA', inflate: 'INFLATE', release: 'RELEASE', confetti: 'POP', light: 'LIGHT' }; // tool names that fit on a touch button
  const VERB = { alarm: 'Set off', sprinkler: 'Turn on', walkway: 'Reverse', faucet: 'Turn on/off', vend: 'Dispense from', piano: 'Play', copier: 'Start', tv: 'Fiddle with', light: 'Flip', light_box: 'Flip', whiteboard: 'Scribble on', phone: 'Ring', steam: 'Vent', spin: 'Start', aquarium: 'Tap', bell: 'Ring', pa: 'Honk into', squirt: 'Squirt', confetti: 'Fire', curtain: 'Tug', scale: 'Stand on', barrier: 'Toggle', scatter: 'Scatter', splash: 'Splash in', elevator: 'Take' };
  const STAR = (n, of) => { of = of || 3; n = Math.max(0, Math.min(of, n | 0)); return '★'.repeat(n) + '☆'.repeat(of - n); };

  // item icons drawn into small canvases (cached as data URLs)
  const iconCache = {};
  function iconURL(id, size) {
    const key = id + '@' + (size || 40);
    if (iconCache[key]) return iconCache[key];
    const def = CG.ITEMS[id]; const s = size || 40;
    const c = document.createElement('canvas'); c.width = c.height = s * 2;
    const x = c.getContext('2d'); x.scale(2, 2); x.translate(s / 2, s / 2); x.scale(s / 28, s / 28);
    if (def) U.shape(x, def.icon, 1.4);
    return (iconCache[key] = c.toDataURL());
  }
  CG.iconURL = iconURL;

  const UI = (CG.UI = {
    root: null, screen: null, hudEls: null, last: {},
    init(root) {
      this.root = root;
      root.innerHTML = `
        <div id="screen" class="screen hidden"></div>
        <div id="hud" class="hidden">
          <div class="hud-tl panel">
            <div class="hud-floor" id="hFloor"></div>
            <div class="hud-score"><span id="hScore">0</span><small> pts</small></div>
            <div class="hud-sub"><span class="chaos">Chaos <b id="hChaos">0</b></span> · <span class="joy">Joy <b id="hJoy">0</b></span> · <span id="hTime">0:00</span></div>
            <div class="combo" id="hCombo"><div class="bar"><i id="hComboBar"></i></div><span id="hComboTxt"></span></div>
          </div>
          <div class="hud-plan panel" id="hPlan"></div>
          <div class="hud-mid">
            <div class="hud-chase" id="hChase">BEING CHASED!</div>
            <div class="hud-held panel hidden" id="hHeld"></div>
            <div class="hud-hint empty" id="hHint"></div>
            <div class="hud-toasts" id="hToasts"></div>
            <div id="rotateHint">↻ Turn sideways for a bigger view</div>
          </div>
          <div class="hud-keys" id="hKeys"></div>
          <div class="hud-banner" id="hBanner"></div>
          <div class="hud-btns" id="hBtns"><button data-hud="map" title="Full map (M)">🗺️ Map <kbd>M</kbd></button><button data-hud="options" title="Options (Enter)">⚙️ Options <kbd>Enter</kbd></button></div>
        </div>`;
      this.screen = $('#screen', root);
      this.hud = $('#hud', root);
      this.h = {}; for (const id of ['hFloor', 'hScore', 'hChaos', 'hJoy', 'hTime', 'hCombo', 'hComboBar', 'hComboTxt', 'hPlan', 'hHeld', 'hHint', 'hKeys', 'hToasts', 'hBanner', 'hChase']) this.h[id] = $('#' + id, root);
      this.h.hPlan.addEventListener('click', () => { if (this.planTap) this.planTap = false; else this.togglePlan(); });
      // On a phone the open list lies over the steering side of the screen. A touch on it folds it and carries
      // straight on as the steering thumb, so the list is never in the way of a getaway.
      this.h.hPlan.addEventListener('pointerdown', (e) => {
        this.planTap = false;
        if (!CG.Input.usingTouch || !this.planOpen || e.pointerType === 'mouse') return;
        this.foldPlan(); this.planTap = true; // (the click that may follow this touch must not open it again)
        if (CG.Input.stickStart) CG.Input.stickStart(e);
      });
      for (const b of root.querySelectorAll('[data-hud]')) b.addEventListener('click', (e) => {
        e.stopPropagation(); if (CG.Main.state !== 'play') return;
        if (b.dataset.hud === 'options') CG.Main.act('options'); else CG.Main.renderer.showMap = !CG.Main.renderer.showMap;
        b.blur();
      });
    },
    show(html, cls, opts) {
      this.screen.className = 'screen ' + (cls || '');
      this.screen.innerHTML = html;
      this.screen.scrollTop = 0;
      for (const b of this.screen.querySelectorAll('[data-act]')) b.addEventListener('click', (e) => { e.stopPropagation(); CG.Audio.init(); CG.Audio.play('pick'); CG.Main.act(b.dataset.act, b.dataset.arg, b); });
      const first = this.screen.querySelector('button:not([disabled]), input');
      if (first && !(opts && opts.noFocus) && !('ontouchstart' in window)) first.focus({ preventScroll: true });
    },
    hide() { this.screen.className = 'screen hidden'; this.screen.innerHTML = ''; },
    showHud(on) { this.hud.classList.toggle('hidden', !on); this.last = {}; },

    // ---------------- screens ----------------
    title() {
      const d = CG.Save.data;
      const cleared = CG.Save.clearedCount();
      this.show(`
        <div class="title-wrap">
          <canvas id="titleGoose" width="360" height="240"></canvas>
          <h1 class="logo">CODE <span>GOOSE</span></h1>
          <div class="tag">${esc(CG.HOSPITAL.tag)} <b>${esc(CG.HOSPITAL.name)}</b></div>
          <div class="menu">
            <button data-act="select">${cleared ? 'Continue the Campaign' : 'Start the Campaign'}</button>
            <button data-act="rush">Goose Rush <small>3 random floors · 3 min each</small></button>
            <button data-act="scores">Hall of Honk <small>high scores</small></button>
            <button data-act="ledger">Goose Ledger <small>${Object.keys(d.ledger).length}/${CG.ITEM_ORDER.length} items found</small></button>
            <button data-act="howto">How to Play</button>
            <button data-act="settings">Settings</button>
            <button data-act="credits">Credits</button>
          </div>
          <div class="foot">${CG.LEVELS.length} floors · ${cleared} cleared · ${CG.Save.starsTotal()}/${CG.LEVELS.length * 3} ★ · campaign score ${U.fmt(CG.Save.campaignTotal())}</div>
          <div class="foot small">An original game. ${esc(CG.HOSPITAL.short)} is a fictional hospital. Staff get the chaos; patients only ever get joy.</div>
          <div class="credit">Made with <span class="heart">&lt;3</span> in Pasadena · by <b>Vik Dhillon</b></div>
        </div>`, 'title');
      const c = $('#titleGoose'); const ctx = c.getContext('2d');
      const loop = (ts) => {
        if (!document.body.contains(c)) return;
        const t = ts / 1000;
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);
        const honk = (t % 3) < 0.35;
        CG.drawGoosePortrait(ctx, 180, 190, 3.2, t, honk);
        if (honk) { ctx.font = 'bold 30px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#ffe08a'; ctx.strokeStyle = '#3b302b'; ctx.lineWidth = 5; ctx.textAlign = 'center'; ctx.strokeText('HONK!', 290, 60); ctx.fillText('HONK!', 290, 60); }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },
    select(focusWing) {
      const wings = [];
      for (const L of CG.LEVELS) { let w = wings.find((x) => x.name === L.wing); if (!w) wings.push((w = { name: L.wing, levels: [] })); w.levels.push(L); }
      const html = wings.map((w) => {
        const done = w.levels.filter((l) => CG.Save.level(l.id).done).length;
        return `<section class="wing"><h2>${esc(w.name)} <small>${done}/${w.levels.length} cleared</small></h2><div class="cards">` +
          w.levels.map((L) => {
            const s = CG.Save.level(L.id);
            return `<button class="card ${s.done ? 'done' : ''}" data-act="brief" data-arg="${L.id}">
              <span class="num">${L.num}</span><span class="nm">${esc(L.name)}</span>
              <span class="st">${STAR(s.stars)}</span><span class="bs">${s.best ? U.fmt(s.best) : 'new'}</span></button>`;
          }).join('') + '</div></section>';
      }).join('');
      this.show(`<div class="page"><div class="pagehead"><button data-act="title" class="back">◀ Back</button><h1>Choose a Floor</h1><div class="sp"></div></div>
        <p class="lead">Every floor is open. Waddle in anywhere you like; clearing a floor's Care Plan earns stars and a spot on its Top 5.</p>${html}</div>`, 'scroll');
      if (focusWing) { const el = [...this.screen.querySelectorAll('.wing h2')].find((h) => h.textContent.startsWith(focusWing)); if (el) el.scrollIntoView(); }
    },
    brief(L, opts) {
      opts = opts || {};
      const s = CG.Save.level(L.id), board = CG.Save.data.boards[L.id] || [];
      const tasks = L.tasks.map((t) => `<li class="${t.bonus ? 'bonus' : ''}">${t.bonus ? '★ ' : '☐ '}${esc(t.t)}${t.n > 1 ? ` <small>(×${t.n})</small>` : ''}</li>`).join('');
      this.show(`<div class="page brief">
        <div class="pagehead"><button data-act="${opts.rush ? 'title' : 'select'}" class="back">◀ ${opts.rush ? 'Quit' : 'Floors'}</button><h1>${opts.rush ? `Goose Rush ${opts.rush}/3 · ` : ''}Floor ${L.num}: ${esc(L.name)}</h1><div class="sp"></div></div>
        <div class="cols"><div class="clip">
          <div class="clip-top">CARE PLAN · ${esc(L.wing)}</div>
          <p class="blurb">${esc(L.blurb || '')}</p>
          <ul class="tasks">${tasks}</ul>
          <p class="small">Finish every ☐ task to open the elevator. ★ tasks are bonus. Par time ${U.fmtTime(L.par || 300)}${opts.rush ? ' · You have 3:00.' : ''}</p>
        </div>
        <div class="side">
          <div class="panel"><h3>Your best</h3><div class="big">${s.best ? U.fmt(s.best) : '—'}</div><div>${STAR(s.stars)} ${s.bestTime ? ' · ' + U.fmtTime(s.bestTime) : ''}</div></div>
          <div class="panel"><h3>Top 5 on this floor</h3>${this.boardHTML(board)}</div>
          <button class="go" data-act="start" data-arg="${L.id}">Waddle in ▶</button>
        </div></div></div>`, 'scroll');
    },
    // name entry on result screens: ignore keys still held from play (walking into the elevator), focus after a beat
    nameBox(act) {
      CG.Input.keys = {};
      const inp = $('#nameIn');
      if (!inp) { // no high score: focus the first button after a beat (a held Enter/Space from play won't click it)
        const scr = this.screen; setTimeout(() => { const b = scr && scr.querySelector('button'); if (b && document.body.contains(b) && !document.activeElement.matches('input,button')) b.focus({ preventScroll: true }); }, 350);
        return;
      }
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.repeat) { e.preventDefault(); return; } if (e.key === 'Enter') { e.preventDefault(); CG.Main.act(act); } });
      setTimeout(() => { if (document.body.contains(inp) && !('ontouchstart' in window)) { inp.focus({ preventScroll: true }); inp.select(); } }, 350);
    },
    boardHTML(board) {
      if (!board.length) return '<p class="small">No scores yet. Be the first goose.</p>';
      return '<ol class="board">' + board.map((r) => `<li><span>${esc(r.name)}</span><b>${U.fmt(r.score)}</b><small>${STAR(r.stars || 0)}</small></li>`).join('') + '</ol>';
    },
    options(w) {
      const s = CG.Save.data.settings;
      const sl = (k, label) => `<label class="sl">${label}<input type="range" min="0" max="1" step="0.05" value="${s[k]}" data-set="${k}"></label>`;
      const tg = (k, label) => `<label class="tg"><input type="checkbox" ${s[k] ? 'checked' : ''} data-set="${k}"> ${label}</label>`;
      const fsOk = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
      this.show(`<div class="modal options"><h1>Options</h1><p class="small sub">Floor ${w.spec.num}: ${esc(w.spec.name)}${CG.Input.usingTouch ? '' : ' · press <kbd>Enter</kbd> or <kbd>Esc</kbd> to go back'}</p>
        <div class="optgrid">
          <div class="panel"><h3>🔊 Sound</h3>${tg('muted', 'Mute everything')}${sl('master', 'Master volume')}${sl('music', 'Music volume')}${sl('sfx', 'Sound effects')}${tg('musicOn', 'Music on')}</div>
          <div class="panel"><h3>🗺️ Map &amp; view</h3>
            <button data-act="fullmap" class="wide">Show the full floor map${CG.Input.usingTouch ? '' : ' <small>(M)</small>'}</button>
            ${tg('minimap', 'Corner minimap')}${tg('hints', 'Interaction hints')}${CG.Input.usingTouch ? '' : tg('keyline', 'Key guide along the bottom')}${tg('shake', 'Screen shake')}
            ${CG.Input.usingTouch ? tg('autoRun', 'Run when the stick is pushed all the way') : ''}
            <label class="sl">Camera <small>far ↔ close</small><input type="range" min="${CG.Input.ZMIN}" max="${CG.Input.ZMAX}" step="0.05" value="${CG.Input.zoom()}" data-set="zoom"></label>
            ${fsOk ? '<button data-act="fullscreen" class="wide">Toggle fullscreen</button>' : ''}</div>
        </div>
        <div class="menu row">
          <button data-act="resume">▶ Resume</button>
          ${CG.Main.rush ? '' : '<button data-act="restart">Restart floor</button>'}
          <button data-act="howto-pause">Controls</button>
          <button data-act="quit">${CG.Main.rush ? 'Abandon Rush' : 'Quit to floors'}</button>
        </div><div class="small sig">Made with <span class="heart">&lt;3</span> in Pasadena · Vik Dhillon</div></div>`, 'dim scroll-mid', { noFocus: true });
      this.bindSettings();
    },
    bindSettings() {
      const s = CG.Save.data.settings;
      for (const el of this.screen.querySelectorAll('[data-set]')) {
        const fn = () => { const k = el.dataset.set; s[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? parseFloat(el.value) : el.value; CG.Save.save(); CG.Main.applySettings(); };
        el.addEventListener('input', fn); el.addEventListener('change', fn);
        el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); } });
      }
    },
    credits(back) {
      this.show(`<div class="page narrow"><div class="pagehead"><button data-act="${back || 'title'}" class="back">◀ Back</button><h1>Credits</h1><div class="sp"></div></div>
        <div class="panel center">
          <h2 class="logo small">CODE <span>GOOSE</span></h2>
          <p><b>${esc(CG.HOSPITAL.tag)} ${esc(CG.HOSPITAL.name)}</b></p>
          <p class="credit big-credit">Made with <span class="heart">&lt;3</span> in Pasadena</p>
          <p>Created by <b>Vik Dhillon</b></p>
          <p class="small">Game design, code, art and music are original and generated in the browser: no images, no samples, no build step.
          ${esc(CG.HOSPITAL.short)} and everyone in it are fictional. In this game the staff get the chaos and the patients only ever get joy.</p>
          <p class="small">${CG.LEVELS.length} floors across ${new Set(CG.LEVELS.map((l) => l.wing)).size} wings · ${CG.ITEM_ORDER.length} items · ${Object.keys(CG.PROPS).length} kinds of furniture and gadgets · ${Object.keys(CG.ROLES).length} characters</p>
        </div></div>`, 'scroll');
    },
    pause(w) {
      this.show(`<div class="modal"><h1>Paused</h1>
        <div class="clip small-clip"><div class="clip-top">CARE PLAN</div><ul class="tasks">${this.taskItems(w)}</ul></div>
        <div class="menu">
          <button data-act="resume">Resume</button>
          ${CG.Main.rush ? '' : '<button data-act="restart">Restart floor</button>'}
          <button data-act="options">Options${CG.Input.usingTouch ? ' <small>sound, camera, map</small>' : ' <small>(Enter)</small>'}</button>
          <button data-act="howto-pause">Controls</button>
          <button data-act="quit">${CG.Main.rush ? 'Abandon Goose Rush' : 'Quit to floor select'}</button>
        </div>${CG.Input.usingTouch ? '' : '<p class="small">Esc resumes · Enter opens Options</p>'}</div>`, 'dim', { noFocus: true });
    },
    taskItems(w) {
      return w.tasks.list.map((t) => `<li class="${t.done ? 'done' : ''} ${t.bonus ? 'bonus' : ''}">${t.done ? '✔' : t.bonus ? '★' : '☐'} ${esc(t.t)}${t.n > 1 && !t.done ? ` <small>${t.ev === 'chaos' ? U.fmt(t.c) + '/' + U.fmt(t.n) : t.c + '/' + t.n}</small>` : ''}</li>`).join('');
    },
    complete(w, res, info) {
      const tot = res;
      const qualifies = info.qualifies;
      const row = (k, v, cls) => `<tr class="${cls || ''}"><td>${k}</td><td>${typeof v === 'number' ? U.fmt(v) : v}</td></tr>`;
      this.show(`<div class="modal result">
        <h1>${w.cleared ? 'Floor Cleared!' : CG.Main.rush ? 'Time!' : 'Floor Abandoned'}</h1>
        <div class="stars">${STAR(tot.stars)}</div>
        <table class="score">
          ${row('Chaos', tot.chaos)}${row('Joy', tot.joy, 'joy')}${row('Care Plan tasks', tot.tasks)}
          ${row('Clear bonus', tot.clearBonus)}${row('Time bonus', tot.timeBonus)}${row('Best combo', '×' + (1 + Math.min(tot.bestCombo, 12) * 0.25).toFixed(2))}
          ${row('<b>Total</b>', '<b>' + U.fmt(tot.total) + '</b>', 'total')}
        </table>
        <p class="small">Time ${U.fmtTime(w.time)} · 3★ target ${U.fmt(tot.target)} with every bonus task · ${info.newBest ? '<b class="hi">New personal best!</b>' : 'Best ' + U.fmt(info.best)}</p>
        ${qualifies ? `<div class="entry"><label>Top 5! Your name: <input id="nameIn" maxlength="12" value="${esc(CG.Save.data.name || '')}" placeholder="GOOSE"></label><button data-act="saveName">Save score</button></div>` : ''}
        <div class="menu row">
          ${info.next ? `<button data-act="${info.rushNext ? 'rushNext' : 'brief'}" data-arg="${info.next}">${info.rushNext ? 'Next floor ▶' : 'Next floor ▶'}</button>` : ''}
          ${info.rushDone ? '<button data-act="rushEnd">See Rush results ▶</button>' : ''}
          ${CG.Main.rush ? '' : '<button data-act="restart">Try again</button><button data-act="select">Floor select</button>'}
        </div></div>`, 'dim', { noFocus: true });
      this.nameBox('saveName');
    },
    rushEnd(total, floors, qualifies, saved) {
      this.show(`<div class="modal result"><h1>Goose Rush Complete</h1>
        <div class="big">${U.fmt(total)}</div>
        <ul class="tasks">${floors.map((f) => `<li>${esc(f.name)} — <b>${U.fmt(f.score)}</b> ${STAR(f.stars)}</li>`).join('')}</ul>
        ${saved ? '<div class="entry"><b class="hi">Saved!</b></div>' : ''}${qualifies ? `<div class="entry"><label>Top 10! Your name: <input id="nameIn" maxlength="12" value="${esc(CG.Save.data.name || '')}" placeholder="GOOSE"></label><button data-act="saveRush">Save score</button></div>` : ''}
        <div class="panel"><h3>Goose Rush Top 10</h3>${this.rushBoard()}</div>
        <div class="menu row"><button data-act="rush">Rush again</button><button data-act="title">Title</button></div></div>`, 'dim', { noFocus: true });
      this.nameBox('saveRush');
    },
    rushBoard() {
      const b = CG.Save.data.rush;
      if (!b.length) return '<p class="small">No Rush scores yet.</p>';
      return '<ol class="board">' + b.map((r) => `<li><span>${esc(r.name)}</span><b>${U.fmt(r.score)}</b><small>${esc(r.date || '')}</small></li>`).join('') + '</ol>';
    },
    scores(sel) {
      const d = CG.Save.data;
      const id = sel || (CG.LEVELS[0] && CG.LEVELS[0].id);
      const opts = CG.LEVELS.map((L) => `<option value="${L.id}" ${L.id === id ? 'selected' : ''}>${L.num}. ${esc(L.name)}</option>`).join('');
      const rows = CG.LEVELS.map((L) => { const s = CG.Save.level(L.id); return `<tr><td>${L.num}</td><td>${esc(L.name)}</td><td>${s.best ? U.fmt(s.best) : '—'}</td><td>${STAR(s.stars)}</td><td>${s.bestTime ? U.fmtTime(s.bestTime) : '—'}</td></tr>`; }).join('');
      const st = d.stats;
      this.show(`<div class="page"><div class="pagehead"><button data-act="title" class="back">◀ Back</button><h1>Hall of Honk</h1><div class="sp"></div></div>
        <div class="cols3">
          <div class="panel"><h3>Campaign</h3><div class="big">${U.fmt(CG.Save.campaignTotal())}</div><p>${CG.Save.clearedCount()}/${CG.LEVELS.length} floors · ${CG.Save.starsTotal()}/${CG.LEVELS.length * 3} ★</p>
            <p class="small">Lifetime: ${U.fmt(st.honks)} honks · ${U.fmt(st.breaks)} things knocked over · ${U.fmt(st.slips)} slips · ${U.fmt(st.steals)} snatches · ${U.fmt(st.joys)} wishes granted · ${U.fmt(st.stashed)} stashed</p></div>
          <div class="panel"><h3>Floor Top 5</h3><select id="boardSel">${opts}</select><div id="boardOut">${this.boardHTML(d.boards[id] || [])}</div></div>
          <div class="panel"><h3>Goose Rush Top 10</h3>${this.rushBoard()}</div>
        </div>
        <div class="panel"><h3>Personal bests</h3><table class="list"><tr><th>#</th><th>Floor</th><th>Best</th><th>Stars</th><th>Fastest</th></tr>${rows}</table></div>
        <p class="small">Scores are kept in this browser only (localStorage).</p></div>`, 'scroll');
      $('#boardSel').addEventListener('change', (e) => { $('#boardOut').innerHTML = this.boardHTML(CG.Save.data.boards[e.target.value] || []); });
    },
    ledger() {
      const d = CG.Save.data;
      const html = CG.ITEM_CATS.map((cat) => {
        const items = CG.ITEM_ORDER.filter((id) => CG.ITEMS[id].cat === cat);
        return `<section><h2>${cat} <small>${items.filter((i) => d.ledger[i]).length}/${items.length}</small></h2><div class="items">` + items.map((id) => {
          const it = CG.ITEMS[id], got = d.ledger[id];
          return `<div class="item ${got ? '' : 'unk'}" title="${got ? esc(it.desc) : 'Not found yet'}"><img src="${iconURL(id, 40)}" alt=""><div><b>${got ? esc(it.name) : '???'}</b>${got && it.tool ? `<span class="tool">${esc(CG.TOOLS[it.tool])}</span>` : ''}<p>${got ? esc(it.desc) : 'Pick it up somewhere in ' + esc(CG.HOSPITAL.short) + '.'}</p></div></div>`;
        }).join('') + '</div></section>';
      }).join('');
      this.show(`<div class="page"><div class="pagehead"><button data-act="title" class="back">◀ Back</button><h1>Goose Ledger</h1><div class="sp"></div></div>
        <p class="lead">Every item you have ever carried in your beak. ${Object.keys(d.ledger).length} of ${CG.ITEM_ORDER.length} found.</p>${html}</div>`, 'scroll ledger');
    },
    howto(back) {
      this.show(`<div class="page"><div class="pagehead"><button data-act="${back || 'title'}" class="back">◀ Back</button><h1>How to Play</h1><div class="sp"></div></div>
        <div class="cols3">
          <div class="panel"><h3>Keyboard</h3><table class="keys">
            <tr><td>WASD / Arrows</td><td>Waddle</td></tr><tr><td>Shift</td><td>Run</td></tr><tr><td>C / Ctrl</td><td>Crouch (sneak, harder to see)</td></tr>
            <tr><td>Space</td><td>HONK</td></tr><tr><td>Q / L (hold)</td><td>Flap wings: knocks things over, honk is bigger</td></tr>
            <tr><td>E / J</td><td>Grab, drop, drag, peck, press buttons</td></tr><tr><td>F / K</td><td>Use the item in your beak</td></tr>
            <tr><td>Tab</td><td>Show/hide Care Plan</td></tr><tr><td>M</td><td>Full floor map</td></tr><tr><td>Enter</td><td>Options: sound, map, minimap</td></tr><tr><td>Esc / P</td><td>Pause</td></tr></table></div>
          <div class="panel"><h3>Gamepad and touch</h3><p>A grab · B honk · X use · Y flap · LB crouch · RB run · Start pause · Back care plan.</p><p><b>Phones and tablets:</b> put your thumb anywhere on the left side of the screen and drag to waddle; the stick appears under your thumb. Push it all the way to run. HONK and GRAB sit by your right thumb: GRAB lights up and names what it will do, and a third button appears when the thing in your beak can be used. Keep HONK held for a big honk. SNEAK is a toggle. Pinch with two fingers to bring the camera closer or further away. Tap the Care Plan for the full list, the little map for the full map, and ⏸ for Pause and Options. Turn the phone sideways for the best view.</p>
            <h3>Scoring</h3><p><b>Chaos</b> comes from startling staff, slips, snatches, breaking things, stashing loot in your nest and gadget mayhem. Quick chains build a <b>combo</b> up to ×4. Doing the same trick again is worth less each time.</p><p><b>Joy</b> comes from patients. Honk and they laugh. Bring them what's in their thought bubble and their day gets better.</p></div>
          <div class="panel"><h3>Tips</h3><ul>
            <li>Staff chase you if you carry their things or anything sharp. Drop it, or outrun them.</li>
            <li>Snatch items from behind, or while someone is startled, slipped or busy fixing something.</li>
            <li>Wet floors, sanitizer, gel and banana peels make staff slip. Patients never slip.</li>
            <li>Carry a keycard or key ring to open locked "BADGE" doors, or tailgate a staff member.</li>
            <li>Disguises (masks, caps, gowns, badges) let you stroll through Staff Only areas.</li>
            <li>Scalpels only cut things: ribbons, tape, boxes, balloon strings.</li>
            <li>Hold <b>C</b> to crouch and see staff sight cones.</li>
          </ul></div></div></div>`, 'scroll');
    },
    settings(back) {
      const s = CG.Save.data.settings;
      const sl = (k, label) => `<label class="sl">${label}<input type="range" min="0" max="1" step="0.05" value="${s[k]}" data-set="${k}"></label>`;
      const tg = (k, label) => `<label class="tg"><input type="checkbox" ${s[k] ? 'checked' : ''} data-set="${k}"> ${label}</label>`;
      this.show(`<div class="page narrow"><div class="pagehead"><button data-act="${back || 'title'}" class="back">◀ Back</button><h1>Settings</h1><div class="sp"></div></div>
        <div class="panel">${tg('muted', 'Mute everything')}${sl('master', 'Master volume')}${sl('sfx', 'Sound effects')}${sl('music', 'Music')}${tg('musicOn', 'Music on')}${tg('shake', 'Screen shake')}${tg('hints', 'Show interaction hints')}${tg('keyline', 'Key guide along the bottom (keyboard)')}${tg('minimap', 'Corner minimap')}${tg('autoRun', 'Touch: run when the stick is pushed all the way')}
          <label class="tg">Touch controls <select data-set="touch"><option value="auto" ${s.touch === 'auto' ? 'selected' : ''}>Auto</option><option value="on" ${s.touch === 'on' ? 'selected' : ''}>Always</option><option value="off" ${s.touch === 'off' ? 'selected' : ''}>Never</option></select></label>
          <label class="sl">Camera <small>far ↔ close</small><input type="range" min="${CG.Input.ZMIN}" max="${CG.Input.ZMAX}" step="0.05" value="${CG.Input.zoom()}" data-set="zoom"></label></div>
        <div class="panel"><h3>Progress</h3>
          <p><label>Name for high scores <input id="nameSet" maxlength="12" value="${esc(CG.Save.data.name || '')}"></label></p>
          <button data-act="resetData" class="danger">Erase all progress and scores</button>
          ${CG.Save.storageOk() ? '' : '<p class="hi">This browser blocked storage, so scores will not be kept after you close the page.</p>'}</div></div>`, 'scroll');
      this.bindSettings();
      const n = $('#nameSet'); n.addEventListener('keydown', (e) => e.stopPropagation()); n.addEventListener('input', () => { CG.Save.data.name = n.value.trim(); CG.Save.save(); });
    },
    rushIntro(floors) {
      this.show(`<div class="modal"><h1>Goose Rush</h1><p>Three random floors. Three minutes each. Every point counts toward one total.</p>
        <ul class="tasks">${floors.map((L, i) => `<li>${i + 1}. Floor ${L.num}: ${esc(L.name)} <small>${esc(L.wing)}</small></li>`).join('')}</ul>
        <div class="menu row"><button data-act="rushGo">Begin ▶</button><button data-act="title">Back</button></div></div>`, 'dim');
    },

    // ---------------- HUD ----------------
    togglePlan() { this.planOpen = !this.planOpen; this.planOpenT = performance.now(); this.last.plan = null; },
    foldPlan() { if (this.planOpen) { this.planOpen = false; this.last.plan = null; } },
    // HUD panels fade out of the way while the goose is behind them
    updatePeek(w) {
      const R = CG.Main.renderer; if (!R || !R.view) return;
      if (!this.peekEls) this.peekEls = ['.hud-tl', '.hud-plan', '.hud-held', '.hud-keys'].map((s) => this.root.querySelector(s)).concat(document.querySelector('#touch .tbtns')).filter(Boolean);
      if (!this.peekRects || this.peekRects.length !== this.peekEls.length || (this.peekT = (this.peekT || 0) + 1) > 12) {
        this.peekT = 0;
        this.peekRects = this.peekEls.map((e) => { const r = e.getBoundingClientRect(); return r.width > 0 ? r : null; });
      }
      const g = w.goose, z = R.cam.z, gx = (g.x - R.view.x0) * z, gy = (g.y - 16 - R.view.y0) * z, pad = 26 * z;
      this.peekEls.forEach((e, i) => {
        const r = this.peekRects[i];
        // (on a phone the whole list was opened on purpose, to be read: it stays solid until it folds again)
        const keep = e === this.h.hPlan && this.planOpen && CG.Input.usingTouch;
        const behind = !!r && !keep && gx > r.left - pad && gx < r.right + pad && gy > r.top - pad && gy < r.bottom + pad * 1.4;
        if (e.classList.contains('peek') !== behind) e.classList.toggle('peek', behind);
      });
    },
    // Touch buttons follow the goose: GRAB names what it would do right now (and lights up when there is something
    // to do), USE only shows up with a tool in the beak, RUN only when "push the stick to run" is switched off.
    updateTouch(w) {
      const I = CG.Input; if (!I.usingTouch || !I.setBtn) return;
      const g = w.goose, it = g.held, near = w.hint;
      let label = 'GRAB', icon = '✋', hot = false;
      if (g.drag) { label = 'LET GO'; hot = true; }
      else if (it) { label = 'DROP'; icon = `<img src="${iconURL(it.def.id, 36)}" alt="">`; hot = true; }
      else if (near) {
        const o = near.obj; hot = true;
        if (near.kind === 'npcItem') label = 'SNATCH';
        else if (near.kind === 'dyn') label = o.toppled ? 'SHOVE' : o.def.push ? 'DRAG' : o.def.topple ? 'KNOCK' : 'SMASH';
        else if (near.kind === 'prop') {
          if (o.def.recept === 'tube' && !o.def.interact) label = 'AIM';
          else if (o.def.cut) hot = false; // needs something sharp: pressing does nothing yet
          else label = BTN_VERB[o.def.interact] || 'USE';
        }
      }
      const tool = it && it.def.tool ? (TOOL_SHORT[it.def.tool] || String(CG.TOOLS[it.def.tool] || 'Use').toUpperCase()) : '';
      const run = !CG.Save.data.settings.autoRun;
      const key = label + '|' + (it ? it.def.id : '') + '|' + hot + '|' + tool + '|' + run;
      if (this.last.touch === key) return;
      this.last.touch = key;
      I.setBtn('grab', { label, icon, hot });
      I.setBtn('use', { off: !tool, label: tool || 'USE', hot: !!tool });
      I.setBtn('run', { off: !run });
    },
    updateHud(w, dt) {
      const h = this.h, L = this.last;
      const tot = w.totals();
      const set = (k, v) => { if (L[k] !== v) { L[k] = v; h[k].textContent = v; } };
      set('hFloor', `Floor ${w.spec.num} · ${w.spec.name}`);
      set('hScore', U.fmt(tot.total));
      const big = tot.total >= 10000; // (the phone's score pill drops "pts" to make room)
      if (L.big !== big) { L.big = big; h.hScore.parentNode.classList.toggle('big', big); }
      set('hChaos', U.fmt(tot.chaos)); set('hJoy', U.fmt(tot.joy));
      const tl = w.timeLimit ? Math.max(0, w.timeLimit - w.time) : w.time;
      set('hTime', (w.timeLimit ? '⏱ ' : '') + U.fmtTime(tl));
      const s = w.score, since = w.time - s.lastT;
      const comboOn = s.combo > 0 && since < 2.5;
      const op = comboOn ? '1' : '0.25', wd = (comboOn ? Math.round((1 - since / 2.5) * 100) : 0) + '%';
      if (h.hCombo.style.opacity !== op) h.hCombo.style.opacity = op;
      if (h.hComboBar.style.width !== wd) h.hComboBar.style.width = wd;
      set('hComboTxt', comboOn ? '×' + s.mult.toFixed(2) + ' combo' : 'combo');
      // care plan: a slim strip (next task) by default; Tab / tap shows the full list for a while
      if (this.planOpen && performance.now() - (this.planOpenT || 0) > 12000) { this.planOpen = false; this.last.plan = null; }
      this.updatePeek(w);
      // On a phone, news (a task done, the floor's name, a tip) takes the strip's place for a moment, one item at
      // a time, instead of popping up over the floor.
      let news = null;
      if (CG.Input.usingTouch && !this.planOpen) for (const t of w.toasts) if (t.t >= 0 && t.t < (t.kind === 'clear' ? 5 : 3)) news = t;
      const key = w.tasks.list.map((t) => (t.done ? 1 : 0) + ':' + t.c).join(',') + (this.planOpen ? 'o' : 'c') + (w.exitOpen ? 'x' : '') + (CG.Input.usingTouch ? 't' : 'k') + (news ? '|' + news.text : '');
      if (L.plan !== key) {
        L.plan = key;
        const req = w.tasks.required, done = req.filter((t) => t.done).length;
        const touch = CG.Input.usingTouch;
        h.hPlan.classList.toggle('news', !!news); h.hPlan.dataset.kind = news ? news.kind : '';
        const next = w.tasks.list.filter((t) => !t.done && !t.bonus).slice(0, 1);
        const list = this.planOpen ? w.tasks.list : next.length ? next : w.tasks.bonus.filter((t) => !t.done).slice(0, 1);
        const bonusLeft = w.tasks.bonus.filter((t) => !t.done).length;
        h.hPlan.classList.toggle('collapsed', !this.planOpen);
        // touch: one short line ("📋 2/5  ☐ next task"); tap it for the full list
        const head = touch && !this.planOpen ? `📋 ${done}/${req.length}` : `CARE PLAN ${done}/${req.length}`;
        if (news) {
          // "✔ Set off 3 car alarms (how to…)  +300" -> the text without the bracket, and the points in a column of their own
          // (a floor's name or a tip, kind 'info', is shown as it is: "Operating Room 4 (Robotic)" keeps its bracket)
          const m = /^(.*?)\s+(\+[\d,]+)$/.exec(news.text), txt = news.kind === 'info' ? news.text : (m ? m[1] : news.text).replace(/\s*\([^)]*\)/g, '').replace(/^★ Bonus: /, '★ ');
          h.hPlan.innerHTML = `<ul><li><span>${esc(txt)}</span>${m ? `<b>${m[2]}</b>` : ''}</li></ul>`;
        } else h.hPlan.innerHTML = `<div class="plan-h">${head} ${w.exitOpen ? `<b class="go">${touch && !this.planOpen ? 'EXIT OPEN' : 'ELEVATOR OPEN'}</b>` : ''}<small>${this.planOpen ? (touch ? 'tap: less' : 'Tab: less') : (touch ? 'tap: all' : 'Tab: all') + (bonusLeft ? ` · +${bonusLeft}★` : '')}</small></div><ul>` +
          list.map((t) => `<li class="${t.done ? 'done' : ''} ${t.bonus ? 'bonus' : ''}">${t.done ? '✔' : t.bonus ? '★' : '☐'} ${esc(t.t)}${t.n > 1 && !t.done ? ` <small>${t.ev === 'chaos' ? U.fmt(t.c) + '/' + U.fmt(t.n) : t.c + '/' + t.n}</small>` : ''}</li>`).join('') + '</ul>';
      }
      // held item
      const g = w.goose, it = g.held;
      const heldKey = it ? it.def.id + (it.empty ? 'e' : '') + (it.uses || 0) : g.drag ? 'drag:' + g.drag.def.id : '';
      if (L.held !== heldKey) {
        L.held = heldKey; this.heldAt = w.time;
        if (it) {
          const tool = it.def.tool ? CG.TOOLS[it.def.tool] : null;
          h.hHeld.innerHTML = `<img src="${iconURL(it.def.id, 36)}" alt=""><div><b>${esc(it.def.name)}</b><small>${esc(it.def.cat)}${it.def.tags.includes('disguise') ? ' · disguise' : ''}${it.def.tags.includes('key') ? ' · opens badge doors' : ''}${it.def.tags.includes('sharp') ? ' · staff chase sharps!' : ''}</small><div class="keys"><kbd>E</kbd> drop ${tool ? `· <kbd>F</kbd> ${esc(tool)}` : ''}</div></div>`;
          h.hHeld.classList.remove('hidden');
        } else if (g.drag) { h.hHeld.innerHTML = `<div><b>Dragging: ${esc(g.drag.def.name)}</b><div class="keys"><kbd>E</kbd> let go</div></div>`; h.hHeld.classList.remove('hidden'); }
        else h.hHeld.classList.add('hidden');
      }
      // (on a phone the chip only says what was just picked up, then goes: the GRAB button keeps showing the item)
      if (!(this.heldAt <= w.time)) this.heldAt = w.time;
      const stale = CG.Input.usingTouch && !!heldKey && w.time - this.heldAt > 2.5;
      if (L.heldStale !== stale) { L.heldStale = stale; h.hHeld.classList.toggle('stale', stale); }
      // interaction hint
      let hint = '';
      if (CG.Save.data.settings.hints && w.hint && !it && !g.drag) {
        const o = w.hint.obj;
        switch (w.hint.kind) {
          case 'item': hint = `<kbd>E</kbd> Grab ${esc(o.def.name)}`; break;
          case 'npcItem': hint = `<kbd>E</kbd> Snatch ${esc(o.held.def.name)} <small>(works from behind)</small>`; break;
          case 'prop': hint = o.def.recept === 'tube' && !o.def.interact ? `<kbd>E</kbd> Change destination <small>(now: ${esc(w.tubeLabel(o))}) · drop an item in to send it</small>` : o.def.cut ? `${esc(o.def.name)} <small>needs something sharp</small>` : `<kbd>E</kbd> ${VERB[o.def.interact] || 'Use'} ${esc(o.def.name)}`; break;
          case 'dyn': hint = `<kbd>E</kbd> ${o.toppled ? 'Shove' : o.def.push ? 'Drag' : o.def.topple ? 'Knock over' : 'Smash'} ${esc(o.def.name)}`; break;
        }
      }
      if (CG.Input.usingTouch && hint) hint = hint.replace(/<kbd>E<\/kbd>/g, '✋').replace(/<kbd>F<\/kbd>/g, '✨');
      if (L.hint !== hint) { L.hint = hint; h.hHint.innerHTML = hint; h.hHint.style.opacity = hint ? 1 : 0; h.hHint.classList.toggle('empty', !hint); }
      this.updateTouch(w);
      // one-line key guide along the bottom (keyboard players); it follows what the goose is doing
      const showKeys = CG.Save.data.settings.keyline !== false && !CG.Input.usingTouch;
      const keysKey = showKeys ? (it ? 'h:' + it.def.id : g.drag ? 'd' : 'n') + ':' + window.innerWidth : '';
      if (L.keys !== keysKey) {
        L.keys = keysKey;
        // "Action: Key", e.g. Run: Shift · Grab/drag: E · Honk: Space · Big honk: Q+Space
        const k = (what, key) => `<span>${what}: <kbd>${key}</kbd></span>`;
        const cap = (t) => { t = String(t || 'Use'); return t.charAt(0).toUpperCase() + t.slice(1); };
        const parts = [k('Run', 'Shift')];
        if (it) { parts.push(k('Drop', 'E')); if (it.def.tool) parts.push(k(esc(cap(CG.TOOLS[it.def.tool])), 'F')); }
        else if (g.drag) parts.push(k('Let go', 'E'));
        else parts.push(k('Grab/drag', 'E'));
        parts.push(k('Honk', 'Space'), k('Big honk', 'Q+Space'));
        if (!it && !g.drag) parts.push(k('Use', 'F'));
        parts.push(k('Sneak', 'C'), k('Flap', 'Q'), k('Plan', 'Tab'), k('Map', 'M'), k('Options', 'Enter'));
        const el = h.hKeys;
        el.innerHTML = showKeys ? parts.join('') : '';
        el.classList.toggle('hidden', !showKeys);
        document.body.classList.toggle('keys-on', showKeys);
        // one line only: drop the least important keys from the end until it fits (the first four always stay)
        if (showKeys) {
          if (!el.clientWidth) L.keys = null; // not laid out yet: try again next frame
          else for (let n = el.children.length - 1; n >= 4 && el.scrollWidth > el.clientWidth + 1; n--) el.children[n].style.display = 'none';
        }
      }
      // toasts (desktop; on a phone the task strip shows them, see above)
      const up = CG.Input.usingTouch ? [] : w.toasts.filter((t) => t.t >= 0);
      const tk = up.map((t) => t.text).join('|');
      let lay = false;
      if (L.toasts !== tk) { L.toasts = tk; lay = true; h.hToasts.innerHTML = up.map((t) => `<div class="toast ${t.kind}">${esc(t.text)}</div>`).join(''); }
      const bn = w.roomBanner ? w.roomBanner.text : '';
      if (L.banner !== bn) { L.banner = bn; lay = true; h.hBanner.textContent = bn; h.hBanner.classList.toggle('on', !!bn); }
      const ch = w.chasing ? 1 : 0;
      if (L.chase !== ch) { L.chase = ch; lay = true; h.hChase.classList.toggle('on', !!ch); }
      // the room's name flashes well above the goose, and below whatever toasts are up (never across them)
      if (lay && bn && !CG.Input.usingTouch) h.hBanner.style.top = Math.round(Math.max(window.innerHeight * 0.24, (up.length ? (ch ? 44 : 12) + h.hToasts.offsetHeight + 8 : 0) + h.hBanner.offsetHeight / 2)) + 'px';
    },
  });
})();
