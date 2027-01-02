# Project history

What the owner asked for, in order, and what was built in response. Newest at the bottom.

## 1. The original brief

> Build a version of a goose-chaos game set entirely in a cancer center and its attached clinics. Goal is
> chaos. Browser only, keep high scores. Plan the whole game first: at least 50 floor plans, how the goose
> is drawn and navigates, characters it can interact with, instruments to cause chaos, break things, get
> scalpels, and an inventory of things you'd find in a cancer center and its clinics. Then build it, no shortcuts.

Built as an **original** game, *CODE GOOSE — On the Loose at Featherstone Memorial Cancer Center* (first called *Mischief at Halcyon Pines Cancer Institute*; renamed in section 8), with its own goose,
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

## 8. The phone version redone, and a new name

> The mobile version works, but the controls (grab, run and the rest) take up so much of the screen that I
> can't see what's going on. Look at how other people handle screen space in phone games. The goose feels too
> far away. And change the name of the hospital: don't say "mischief".

**What others do.** Apple's [game-controls guidance](https://developer.apple.com/design/human-interface-guidelines/game-controls)
says to show and hide virtual controls to match the moment, to fold functions into one control (walk and
sprint on one stick), to put the stick wherever the thumb lands, and to keep frequent controls at least
44×44 pt. Epic's [mobile guidance for Fortnite](https://dev.epicgames.com/documentation/fortnite/designing-for-mobile-in-fortnite)
says no more than five or six controls on screen at once, HUDs that expand and collapse, primary actions in
the bottom corners, and contextual actions rather than a button for everything. Writing on camera design
([Scroll Back](https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers))
recommends showing more of the way ahead than behind, moved gently. Players already know
[pinch to zoom](https://www.gamedeveloper.com/game-platforms/designing-better-controls-for-the-touchscreen-experience).

**What changed.** Measured on an iPhone 13 held sideways, the old view was zoomed to 0.74 and the goose
could be hidden under the USE button. Now:

- The camera is about 1.7× closer on phones (zoom 1.16 to 1.5 by screen), leans toward where the goose is
  heading, and can be pinched or set with a slider. Desktop is unchanged.
- Seven permanent buttons plus a fixed joystick and four top buttons became four small see-through buttons
  and one ⏸. RUN folded into the stick; USE appears only with a tool and says what the tool does; GRAB says
  what it will do; holding HONK is the big honk; the Care Plan strip and the little map are their own buttons.
- The HUD is one slim row. Controls and HUD together cover 8 to 13% of a phone screen, and the middle is clear.
- While this was being built the owner added: *"just make sure that text or popups or controls don't get right
  in the middle of gameplay."* So on a phone nothing pops up over the floor at all. News (a task done, the
  floor's name, a tip) takes the place of the task strip in the top row for a moment, one item at a time, with
  the how-to hint in brackets dropped and the points kept whole. The stick tip sits in the bottom-left corner,
  "turn sideways" is a small chip under the top row, the held item's name shows for 2.5 s and then only the
  GRAB button carries it, and the room banner is off on every touch screen (the little map names the room).
  On desktop the room banner moved up from 38% to 24% of the screen, and steps below the toasts if several are
  up. `regress.js clear-middle` fails if anything enters the middle 40% of a phone or tablet screen.
- The "bottom-middle buttons" setting from section 4 went away with the old layout (old saves ignore it).

**The name.** The hospital is now **Featherstone Memorial Cancer Center** and the tagline is "On the Loose
at". The name lives in one place, `CG.HOSPITAL` in `js/util.js` (plus the `<title>` and description in
`index.html`), so it is a one-line change next time. A search found no real cancer center by that name.

**Five review rounds** followed, as asked. What they found and fixed:

1. *Whole suite.* Clean, after the old tests were rewritten for the new layout.
2. *Independent code review.* The open Care Plan faded to a ghost when the goose headed right, and lay over
   the steering side so a thumb on it did nothing: on a phone it now stays solid, and a touch on it folds it
   and carries on as the steering thumb. Two thumbs landing together counted as a pinch and killed the stick:
   a pinch now needs the fingers to really spread and a non-steering finger to move, and the stick is handed
   back when a pinch ends. On desktop the "BEING CHASED!" label had slipped under the toasts. Smaller: the
   score pill wrapped at 10,000 points, the stick ring flashed in the corner on release, GRAB said "HONK" at
   a microphone, and the rotate hint never showed if a floor began in landscape.
3. *Screen sizes.* 35 sizes from 280 px wide to a 12.9" iPad, each in its busiest state. Toasts ran under
   the little map on an upright iPad, the map covered the score on a 280 px phone, and a 480×320 screen
   pushed a toast off the edge. The room banner and rotate hint also sat on top of the toasts in portrait.
4. *Random play.* A script mashes fingers, pauses, rotates, changes settings and restarts floors, then checks
   nothing is stuck. It turned up no stuck input, and prompted a safety net: a new first finger always
   reclaims the stick, so a lost "finger up" can never leave it dead.
5. *Second independent review, of the touch code.* A resting thumb that drifted could still turn two thumbs
   into a pinch; a third finger could re-pair a pinch and make the zoom jump; the full map did not close if it
   was opened while steering; the rotate hint replayed after pause, rotate, resume; a pinch cut short by a
   pause was not saved; the HONK button hopped 8 px during a big honk (a class name clashed with the menus');
   a quick tap straight after a big honk was big too; and switching touch controls on in Options showed no
   stick hint. All fixed, each with a test. The pinch rule that came out of it is in `CLAUDE.md`.

Then the "nothing in the middle" pass above, and the whole suite once more on the finished code.

