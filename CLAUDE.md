# Working notes for Code Goose

Read this first. Then `docs/DESIGN.md` (the design), `docs/AUTHORING.md` (floors) and `docs/HISTORY.md`
(what was asked for and why things are the way they are).

## Ground rules (never break these)

- **Original game.** Its own goose (white, blue wristband), characters, art (all procedural canvas
  drawing) and music (generative WebAudio). It must never become a recreation of any existing game:
  no borrowed names, characters, art, music, levels or look.
- **Tone.** The chaos lands on staff and their stuff. Patients are never mocked, chased, slipped, startled
  or soaked; they only laugh, cheer or receive gifts. Scalpels and other sharps cut *objects* (props with
  `cut`), never people. Keep any new item, task or line of dialogue inside these rules.
- **Credits stay.** "Made with <3 in Pasadena" and "Vik Dhillon" appear on the title screen, the results
  sign-off and the credits page (`js/ui.js`), plus `<meta name="author">` in `index.html`. The owner asked
  for these; keep them.
- **Browser only, no build.** Classic `<script>` tags and one global, `window.CG`. No modules, bundler,
  framework or runtime dependency, so the game runs from `file://` and on any static host. ES2022 is fine.
- **The bottom-right corner belongs to the host.** Netlify injects a "Powered by Netlify" badge there
  (about 175×42 px, 16 px in) that code cannot hide. No HUD element may sit under it on any device;
  `tools/regress.js` (`hud-badge`, `key-guide`) checks this with a stand-in badge.

## Layout

```
index.html          page shell; script order matters (see below)
css/style.css       all styling: menus, HUD, touch controls, phone media queries
js/util.js          CG.U: math, seeded RNG (U.rand), colour, vector-shape DSL; T=32 tile, WALLH=26
js/data/items.js    CG.ITEMS (155) and CG.TOOLS (16 tool verbs); icons drawn with the shape DSL
js/data/props.js    CG.PROPS (209) and decor recipes
js/data/roles.js    CG.ROLES (51): staff, patients, visitors, a therapy dog; lines and behaviour flags
js/map.js           ASCII layout DSL to a tile map: rooms, walls, doors, seeded populate; CG.addLevel
js/path.js          A*, path smoothing, line of sight
js/tasks.js         CG.TASK_EVENTS (30 event types), matching, distinct counting, static task validator
js/audio.js         WebAudio SFX and generative music (no samples)
js/input.js         keyboard, gamepad, pointer-event touch controls, input latch
js/levels/w0..w9    the 62 floors, one file per wing (order field sets the campaign number)
js/world.js         World: one floor's entities, physics helpers, events, scoring, respawns
js/objects.js       grab/drop/use, tools, props, dynamic objects, doors, MRI, car alarms, particles
js/goose.js         the goose: movement, actions, procedural 3/4 drawing
js/npc.js           NPC perception and state machine (idle, investigate, chase, retrieve, fix, tidy…)
js/render.js        camera, 3/4 walls, y-sorted entities, lighting, minimap and full map
js/save.js          localStorage save (key codegoose_save_v1), settings, boards
js/ui.js            DOM UI: menus, floor select, briefing, HUD, pause/options, results, scores, ledger
js/main.js          boot, game states, fixed 60 Hz loop, campaign and Goose Rush, touch detection
tools/              dev checks (see Verify); tools/package.json holds the only dependencies
docs/               DESIGN.md, AUTHORING.md, HISTORY.md
netlify.toml, _headers   static deploy config (publish ".", no build command)
```

Script order: util, data, map, path, tasks, audio, input, levels, world, objects, goose, npc, render,
save, ui, main. `objects.js` extends `World.prototype` (as `W`), so it loads after `world.js`.

## How the game works (the parts that bite)

- **Fixed timestep.** `main.js` steps `world.update(1/60)` up to 6 times a frame; the renderer draws once.
  Game logic must use `dt`, never frame counts or `Date.now()`.
- **Events drive tasks.** Gameplay calls `world.emit(type, payload)`. Tasks match on payload fields listed
  in `CG.TASK_EVENTS[type]` (`m: { prop: 'car' }`, `tag` checks `payload.tags`). A new event type must be
  added to `TASK_EVENTS`, or the validator rejects tasks that use it.
- **Distinct counting.** For `use, alarm, magnet, nest, bonk, slip, steal, break` with `n > 1`, only
  distinct `payload.src ?? payload.key` count (or `payload[t.uniq]`), so mashing one prop can't finish
  "do X 3 times". Give every emit a stable `key`/`src`.
- **Scoring.** Chaos uses a combo (actions within 2.5 s, up to ×4) and anti-farm decay per key; joy decays
  per key too. Results add task, clear and time bonuses; stars follow from clear, bonus tasks and target.
- **Needed items respawn.** If an item an unfinished task still needs is destroyed or sunk, a spare appears at
  its home after 12 s (`W.itemNeeded`, `W.updateRespawns`). "Needs" covers named items (`m.item`, `m.holds`),
  patient wishes, keys on floors with badge doors, and kinds of item: any blade for `cut` tasks, any bonker
  for `bonk` tasks, bananas and peels for banana-slip tasks. Add a rule there for any new task that needs a
  kind of item, or a player who loses the last one can never clear the floor.
- **Save data.** `CG.Save.load()` survives corrupt JSON and wrong types. Floor ids are save keys: renaming
  an id orphans its scores. Add a field with a default in `blank()` rather than changing the shape, and
  bump the key only with a migration.
- **No locks.** Every floor is open (`Save.unlocked()` always returns true), the results screen always offers
  the next floor, `#floor=<id>` opens any floor, and Goose Rush picks from all floors.

## Walking (the gait)

Characters step rather than slide (`NPC.gait()` and `drawBody` in `js/npc.js`). `walk` is the stride phase in
cycles; `follow()` advances it by distance moved over `strideD()` (32 px a cycle walking, 44 running, 22 for the
dog, times the role's scale), so cadence follows speed. Each foot is planted for 60% of the cycle (42% running,
which leaves a flight phase), sliding back under the body at about ground speed, then swings forward with
a lift. Knees bend toward the walking direction, the body bobs and sways, arms swing opposite the legs (bent when
running), and chasers lean forward. `gaitK` eases the stride in and out so legs settle when someone stops.
The dog trots in diagonal pairs; the goose's swinging foot lifts and tips its toes. `regress.js gait` checks that
a planted foot slides under 30% of the distance (it's about 20% walking and 12% running) and that legs settle.
To tune the look, change the stride (`S`), lift and `strideD` together, or the feet start skating again.

## HUD and controls (what the owner asked for)

- **Care Plan** (`.hud-plan`): a slim strip by default (progress plus the next task). Tab or 📋 shows the
  full list, which folds back after 12 s.
- **Peek fade**: the score panel, Care Plan, held-item box, key guide and minimap fade when the goose walks
  behind them (`UI.updatePeek`; the minimap alpha is in `render.js`). The camera can scroll a little past the map edges
  (`padT`/`padB` in `updateCamera`) so the goose isn't pinned under the panels.
- **Key guide** (`.hud-keys`, keyboard only): one line in "Action: Key" form, e.g. `Run: Shift · Grab/drag: E ·
  Honk: Space · Big honk: Q+Space · Use: F · Sneak: C · Flap: Q · Plan: Tab · Map: M · Options: Enter`.
  It changes with the goose (holding: `Drop: E · Cut: F`; dragging: `Let go: E`). On narrow windows it hides
  keys from the end until it fits, and the first four always stay. Settings toggle: `keyline`.
- **Touch action buttons** sit bottom-middle by default (`btnPos: 'center'`, body class `btn-center`), with a
  bottom-right option in Options. In portrait there's no room in the middle, so they sit at the right, raised
  above the badge. The joystick floats on the left part of the screen.
- **Touch detection** (`main.js`): `touchFirst()` is coarse pointer, or touch with no fine pointer. Phones and
  tablets get touch controls at once. A touchscreen laptop gets them only after a real touch, and they go away
  when arrows/WASD are used. Settings `touch`: auto / on / off.
- **Minimap** sits bottom-right on desktop, lifted above the badge; on touch it sits top-right under the
  top buttons. Click or tap it, or press M, for the full map. Enter opens Options (sound, full map, toggles).
- Short landscape phones hide the big room banner (the minimap header already names the room).

## Changing things

- **New floor**: follow `docs/AUTHORING.md`, then `node tools/validate.js js/levels/<file>.js` and
  `node tools/taskbot.js --only <id>`. Floor numbers come from `order`, so you don't renumber by hand.
- **New item/prop/role**: add it to the catalogue in `js/data/`, check the tone rules, and use it in a
  floor so validate exercises it. Icons and drawings are procedural; there are no image files.
- **New HUD element**: check desktop, phone landscape and portrait, and the badge corner. Add a check to
  `tools/regress.js`, then run `regress.js` and `mobile.js`.
- **Fixed a bug?** Add a test for it to `tools/regress.js` (each test asserts; the run exits 1 on failure).

## Verify before shipping

From `tools/` (first time: `npm install && npx playwright install chromium`; Playwright 1.63, Node 22 used):

```bash
for f in ../js/*.js ../js/*/*.js; do node --check "$f" || echo "BAD $f"; done
```

```bash
npm test
```

`npm test` runs validate, regress, mobile, smoke and taskbot (taskbot takes a few minutes). Last full results:
62/62 floors valid; 11/11 regression tests; every mobile device case; 62/62 smoke floors with 0 errors;
taskbot opened the elevator on 62/62 floors with 0/374 required and 0/125 bonus tasks failed; ESLint
0 errors and 7 unused-variable warnings. Taskbot fails the run on any required-task miss, closed elevator
or page error; bonus misses are only reported. NPCs wander at random, so a bot step can miss on one run:
rerun that floor with `--only <id>` before treating it as a game bug, and check the mechanic directly.

Test gotchas: Playwright's `hasTouch: true` also reports `pointer: coarse`, so the touchscreen-laptop path
is emulated by overriding `matchMedia` (see `touch-laptop` in regress.js). Screenshots for your own checks
belong in a scratch folder; `shots/` is git-ignored.

## Deploy

The repo root is the site. Netlify: import this repo, leave the build command empty (`netlify.toml`
publishes `.`), or drag a folder of `index.html`, `css/`, `js/`, `netlify.toml` and `_headers` onto
Netlify Drop. Pushing to the connected branch redeploys.

## Known issues and loose ends

- Menus don't support gamepad navigation (gameplay does).
- The skywalk moving-walkway "REVERSE!" floater can show an extra time after a stop/restart cycle (cosmetic).
- 7 ESLint unused-variable warnings (harmless).
- The Netlify badge can be turned off only in Netlify's project settings (locked on newer free teams).
