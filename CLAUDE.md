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
- **The hospital is fictional.** Featherstone Memorial Cancer Center; tagline "On the Loose at". The name
  lives in `CG.HOSPITAL` (`js/util.js`) plus the `<title>` and description in `index.html`. Never name a real
  hospital. The owner asked that the word "mischief" not be used.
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
js/util.js          CG.U: math, seeded RNG (U.rand), colour, vector-shape DSL; T=32 tile, WALLH=26; CG.HOSPITAL
js/data/items.js    CG.ITEMS (155) and CG.TOOLS (16 tool verbs); icons drawn with the shape DSL
js/data/props.js    CG.PROPS (209) and decor recipes
js/data/roles.js    CG.ROLES (51): staff, patients, visitors, a therapy dog; lines and behaviour flags
js/map.js           ASCII layout DSL to a tile map: rooms, walls, doors, seeded populate; CG.addLevel
js/path.js          A*, path smoothing, line of sight
js/tasks.js         CG.TASK_EVENTS (30 event types), matching, distinct counting, static task validator
js/audio.js         WebAudio SFX and generative music (no samples)
js/input.js         keyboard, gamepad, pointer-event touch controls (stick, buttons, pinch), input latch
js/levels/w0..w9    the 62 floors, one file per wing (order field sets the campaign number)
js/world.js         World: one floor's entities, physics helpers, events, scoring, respawns
js/objects.js       grab/drop/use, tools, props, dynamic objects, doors, MRI, car alarms, particles
js/goose.js         the goose: movement, actions, procedural 3/4 drawing
js/npc.js           NPC perception and state machine (idle, investigate, chase, retrieve, fix, tidy…)
js/render.js        camera (zoom, look-ahead), 3/4 walls, y-sorted entities, lighting, minimap and full map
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
- **Save data.** `CG.Save.load()` survives corrupt JSON and wrong types (settings include `autoRun`, `keyline`,
  `zoom` and `touch`; read `zoom` through `CG.Input.zoom()`, which clamps it). Floor ids are save keys: renaming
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

- **Care Plan** (`.hud-plan`): a slim strip by default (progress plus the next task). Tab, or a click or tap
  on the strip, shows the full list, which folds back after 12 s.
- **Peek fade**: the score panel, Care Plan, held-item box, key guide and minimap fade when the goose walks
  behind them (`UI.updatePeek`; the minimap alpha is in `render.js`). The camera can scroll a little past the map edges
  (`padT`/`padB` in `updateCamera`) so the goose isn't pinned under the panels.
- **Key guide** (`.hud-keys`, keyboard only): one line in "Action: Key" form, e.g. `Run: Shift · Grab/drag: E ·
  Honk: Space · Big honk: Q+Space · Use: F · Sneak: C · Flap: Q · Plan: Tab · Map: M · Options: Enter`.
  It changes with the goose (holding: `Drop: E · Cut: F`; dragging: `Let go: E`). On narrow windows it hides
  keys from the end until it fits, and the first four always stay. Settings toggle: `keyline`.
- **Touch detection** (`main.js`): `touchFirst()` is coarse pointer, or touch with no fine pointer. Phones and
  tablets get touch controls at once. A touchscreen laptop gets them only after a real touch, and they go away
  when arrows/WASD are used. Settings `touch`: auto / on / off. `touchChanged()` re-applies zoom and HUD state.
- **Minimap** sits bottom-right on desktop, lifted above the badge; on touch it is small and sits in the top
  row, left of ⏸. Click or tap it, or press M, for the full map. Enter opens Options (sound, full map, toggles).

## Phones and tablets (the owner asked for less on screen and a closer goose)

The rule: the screen belongs to the floor. Controls plus HUD stay under 15% of the screen, and no text, popup
or control may sit in the middle of it, even for a moment (the owner asked for this twice). `regress.js
phone-layout`, `clear-middle` and `mobile.js` measure both; `clear-middle` fails if anything the page draws
over the floor enters the middle 40% of the screen. Keep to that when adding anything.

- **Camera** (`Renderer.applyZoom`, `updateCamera`): with touch controls up, zoom is about 8.6 tiles across the
  short side of the screen (1.15 to 1.5), times the player's `settings.zoom` (0.6 to 1.4; pinch or the Options
  slider). The view leans up to 18% toward where the goose is heading and eases over (2.2/s moving, 1.1/s
  stopped). Desktop keeps its old zoom and small look-ahead. `padT/padB/padR` let the camera run past the map
  edges so the goose is never pinned under the top row, the badge or the buttons.
- **Buttons** (`I.setupTouch`, `.tbtns` in the CSS): HONK and GRAB 60 px, FLAP and SNEAK 46 px, see-through,
  in the right thumb corner above the badge. `UI.updateTouch` relabels GRAB with what it would do (DROP, SNATCH,
  KNOCK, or a prop verb from `BTN_VERB`) and lights it when there is something to do. USE appears only while a
  tool is held, with the tool's verb. RUN appears only when `autoRun` is off; otherwise a full push of the stick
  runs. Holding HONK 380 ms is the big honk (`I.once.bighonk`, consumed in `goose.js`). One ⏸ at top right.
- **Stick**: invisible until a thumb lands on the left 58% of the screen (50% in portrait); a ghost ring and a
  one-line tip, both in the bottom-left corner, teach it on the first floor. A new first finger always
  reclaims the stick (a lost pointer-up can't leave it dead).
- **Pinch** (`pDown/pMove/pUp` in `input.js`): two fingers landing within 300 ms, away from the buttons, ⏸,
  the plan and the minimap, are a *maybe*-pinch tied to those two fingers. It becomes a pinch only when their
  spacing has changed by 24 px and a finger has really moved: if one of them is the steering thumb, the
  *other* must travel 24 px within 700 ms (and the maybe is dropped if the steering thumb moves 40 px while
  the other has moved under 12); if neither steers, either must move 12 px. So two thumbs landing together,
  or a resting thumb that drifts, never stop the goose. The pinch ends when either finger lifts; a finger
  left on the steering side gets the stick back, and the zoom is saved on every way out (`endPinch`).
- **HUD**: one slim row (score pill, Care Plan strip, minimap, ⏸). The chase warning, the hint (one line) and
  the held item's name (shown for 2.5 s after a pick-up, then `.stale`; the GRAB button keeps the icon) live
  in one flex column under the row, `.hud-mid` (`display: contents` on desktop). All touch HUD rules are
  written `body.touch #hud …` so they beat `#hud .panel`.
- **News on touch**: there are no pop-up toasts. `World.toast` queues them (a toast that arrives while
  another is up starts with a negative age and waits 2.4 s a turn), and `UI.updateHud` shows the current one
  in place of the Care Plan strip (`.hud-plan.news`, coloured by kind) with any "(how to…)" bracket dropped
  and the points kept whole. Desktop still shows toasts as a stack at the top.
- **Small landscape phones** (under 660 px wide): USE and RUN stack in the button corner rather than reaching
  toward the middle. Windows under 280 px tall get one row of buttons.
- **Care Plan on touch**: tap the strip for the whole list. The open list lies over the steering side, so it
  stays solid (no peek fade), and a touch on it, or a thumb landing anywhere on the steering side, folds it
  and carries on as the stick (`UI.foldPlan`, `I.stickStart`).
- The room banner is off on every touch screen (the minimap header names the room). On desktop it sits at
  24% of the height and steps below the toasts when several are up. "Turn sideways for a bigger view" is a
  small chip in the `.hud-mid` column and shows once a visit, the first time a floor is up in portrait.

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
62/62 floors valid; 16/16 regression tests; every mobile device case; 62/62 smoke floors with 0 errors;
taskbot opened the elevator on 62/62 floors with 0/374 required and 0/125 bonus tasks failed; ESLint
0 errors and 7 unused-variable warnings. Taskbot fails the run on any required-task miss, closed elevator
or page error; bonus misses are only reported. NPCs wander at random, so a bot step can miss on one run:
rerun that floor with `--only <id>` before treating it as a game bug, and check the mechanic directly.

Test gotchas: Playwright's `hasTouch: true` also reports `pointer: coarse`, so the touchscreen-laptop path
is emulated by overriding `matchMedia` (see `touch-laptop` in regress.js). Multi-touch goes through the DevTools
protocol (`touchPad` in regress.js): `touchStart`/`touchMove` list every finger that is down, `touchEnd` with an
empty list lifts them all, and `touchEnd` with a list lifts only the fingers it names (a `touchMove` that leaves
a finger out does *not* lift it). `CG.Input.touchState()` reports the stick, pinch and held buttons for tests. Screenshots for your own checks
belong in a scratch folder; `shots/` is git-ignored.

## Deploy

The repo root is the site. Netlify: import this repo, leave the build command empty (`netlify.toml`
publishes `.`), or drag a folder of `index.html`, `css/`, `js/`, `netlify.toml` and `_headers` onto
Netlify Drop. Pushing to the connected branch redeploys.

## Known issues and loose ends

- Menus don't support gamepad navigation (gameplay does).
- The skywalk moving-walkway "REVERSE!" floater can show an extra time after a stop/restart cycle (cosmetic).
- 7 ESLint unused-variable warnings (harmless).
- In a window under about 220 px tall (640×200 in the size sweep) the open task list is clipped at the bottom.
- On the narrowest landscape phones (568 px wide) a few of the longest task lines lose their last words to an
  ellipsis when they show as news in the strip.
- The Netlify badge can be turned off only in Netlify's project settings (locked on newer free teams).
