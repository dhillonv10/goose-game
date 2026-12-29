# Project history

What the owner asked for, in order, and what was built in response. Newest at the bottom.

## 1. The original brief

> Build a version of a goose-chaos game set entirely in a cancer center and its attached clinics. Goal is
> chaos. Browser only, keep high scores. Plan the whole game first: at least 50 floor plans, how the goose
> is drawn and navigates, characters it can interact with, instruments to cause chaos, break things, get
> scalpels, and an inventory of things you'd find in a cancer center and its clinics. Then build it, no shortcuts.

Built as an **original** game, *CODE GOOSE — Mischief at Halcyon Pines Cancer Institute*, with its own goose,
characters, art and music. The design is in `docs/DESIGN.md` (pillars, controls, systems, NPCs, items, tasks,
scoring, the floor list and architecture). The tone was set here: chaos for the staff and their stuff,
comfort for the patients.

- An ASCII floor-plan DSL with seeded population, A* navigation, a procedural 3/4-view goose and NPCs.
- A catalogue of cancer-center items (scalpels, IV bags and tubing, warm blankets, lead aprons, specimen
  tubes and cups…), props (IV poles, infusion recliners, phlebotomy chairs, pneumatic tubes, the MRI…) and staff, patient
  and visitor roles.
- Event-driven Care Plan tasks, chaos/joy scoring with combos, per-floor top 5, Goose Rush, a Goose Ledger.
- Generative WebAudio music and SFX; localStorage saves.

## 2. Additions before launch

> 1. A small map in the bottom-right corner. 2. An options button; Enter shows options like sound control and
> the full map. 3. Super important: playable on a phone. 4. Test everything extensively. 5. Skywalks from one
> corner of the hospital to another. 6. Healing gardens on the ground floor and a parking lot to cause havoc in.
> 7. "Made with <3 in Pasadena" and "Vik Dhillon" somewhere in the game. 8. Fifteen rounds of bug checks
> through all the code once everything is in.

- Corner minimap (click or M for the full map) and an Options menu on Enter.
- Full touch support: a floating joystick, action buttons, top buttons, safe areas, adaptive resolution,
  portrait and landscape layouts, and `tools/mobile.js` to test devices.
- Wing 0, *Ground Floor & Grounds*: Visitor Parking Lot (car alarms, a draggable golf cart, valet),
  The Healing Gardens (sprinklers that soak staff and make patients laugh), Ground Floor Concourse.
- *The Skywalks*: four glass bridges with moving walkways, including the Grand Skywalk Loop joining the four
  corner towers. 62 floors in total, numbered by an `order` field.
- Credits on the title screen, results sign-off and credits page.
- Fifteen bug-check rounds with `tools/validate.js`, `smoke.js`, `taskbot.js` and `mobile.js`. Highlights of
  what was fixed: distinct counting for repeat tasks, NPC state leaks (fix/retrieve/mop), MRI items sticking
  forever (they now unstick after 25–30 s), car-alarm volume and head-on bumps, wished gifts landing in the
  nest instead of the patient, items dropped inside walls, respawns for needed items, a rush timeout bug, menu
  key handling (Enter/Esc, the name box catching movement keys), corrupt-save loading, storage-failure warnings,
  audio resume after the tab is hidden, and canvas memory on floor changes.

## 3. Hosting

> Where can I host this? GitHub Pages? Vercel? Netlify?

Any static host works since there is no build. Netlify was chosen: `netlify.toml` publishes `.` and
`_headers` adds `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy`. The first deploy was a
zip dragged onto Netlify Drop.

## 4. First feedback from the live site

> The task list at the top-left covers the screen, especially when the goose walks up there; we need a better
> solution. The "Powered by Netlify" thing at the bottom-right is annoying; can we move our controls to the
> bottom middle?

- The Care Plan became a slim strip (progress and next task); Tab/📋 opens the full list for 12 s.
- HUD panels and the minimap fade when the goose is behind them; the camera can scroll past the map edges a little.
- Touch action buttons moved to the bottom middle (with an Options setting for bottom-right); the desktop
  minimap was lifted above the badge; nothing sits under the badge on any tested device.
- Touchscreen laptops show touch controls only after a real touch and hide them during keyboard play.
- The badge itself is added by Netlify's servers and can't be hidden from code. It can be switched off under
  Project configuration → General → "Powered by Netlify" badge; free teams created on or after
  30 Oct 2026 need an upgrade to do that, and visitors can dismiss it.
  Sources: https://docs.netlify.com/manage/projects/powered-by-netlify-badge/ and
  https://www.netlify.com/changelog/2026-08-19-pre-launch-toolbar-and-powered-by-netlify-badge/

## 5. No locks, and a key guide

> Remove the locks on the campaign, let the user go anywhere. In gameplay, add a single line with the keys to
> press for actions, like grab/drag.

- Every floor is open from the start; the results screen always offers the next floor; the "unlock all"
  setting was removed.
- A one-line key guide along the bottom for keyboard players.

> In the key guide, don't use "WASD move" style; do it like "Run: Shift. Grab/drag: E. Honk: Space. Big honk: …"

- The guide reads `Run: Shift · Grab/drag: E · Honk: Space · Big honk: Q+Space · Use: F · Sneak: C · Flap: Q ·
  Plan: Tab · Map: M · Options: Enter`, changes with what the goose holds or drags, and drops keys from
  the end on narrow windows (the first four always stay).

## 6. Into this repository

> Save all our progress here: all features and data needed to evaluate and add new things in future.

The game, design docs, authoring guide, test tools, a new assertion-based regression suite
(`tools/regress.js`, one test per fix or requested behaviour), `tools/package.json`, lint config, deploy
config and these notes were committed. See `CLAUDE.md` for working notes and the known-issues list.
Taskbot also got two fixes so its results are reliable: it waits for a blade stuck to the MRI to clatter
off, and it falls back to a puddle in an NPC's path when a wandering NPC dodges its slip setup. All
125 bonus tasks now complete.

## 7. More natural walking

> The way the characters walk feels super unnatural. Make it a tiny bit more realistic: legs and feet moving
> naturally, not looking like they're dragging around.

Before, each person's legs were two rectangles that only stretched up and down, with no stride, no lift and
no knees, so everyone appeared to glide. Now each foot plants on the ground and then swings forward with a
lift, timed to the distance walked so the feet keep pace with the floor. Knees bend, the body bobs and
sways with each step, arms swing opposite the legs, chasing staff break into a run with a forward lean,
and legs ease back to standing when someone stops. The therapy dog trots on bending legs, and the goose's
swinging foot now lifts off the ground. A `gait` regression test guards it.

Testing turned up a real soft-lock: tasks that need a *kind* of item (a banana for "slip on a banana peel",
any blade for cut tasks, anything to bonk with) didn't protect those items, so a player who sank or binned
both bananas could never open the elevator. Those items now respawn like named ones. The taskbot's snatch
step also stands behind its target now (snatching only works from behind), which removed its last
intermittent misses.

