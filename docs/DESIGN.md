# CODE GOOSE — On the Loose at Featherstone Memorial Cancer Center

An original top-down sandbox stealth-comedy game for the browser. You are a goose loose in a
fictional comprehensive cancer center and its attached outpatient clinics. Your goal is **chaos**,
aimed at the *staff and their stuff* (clipboards, coffee, scalpels, copiers). The patients are always
on the goose's side: they laugh at honks, cheer when the bell rings, and light up when the goose
brings them a warm blanket or a ginger ale. Chaos for the building, comfort for the people.

Runs fully in the browser (no server, no build step). High scores and progress live in `localStorage`.

---

## 1. Design pillars

1. **Readable slapstick.** Every action has a clear, funny result: honk → people jump and drop
   things, wet floors → pratfalls, carts → crashes.
2. **To-do list gameplay.** Each floor has a "Care Plan" clipboard of chaos tasks plus bonus tasks.
   Finish the required tasks and the elevator opens to the next floor.
3. **Systems, not scripts.** Tasks are matched against generic world events (`startle`, `slip`,
   `break`, `drop`, `nest`, …), so many tasks can be solved in more than one way.
4. **Kind to patients.** Patients never chase you and are never the butt of the joke. Bringing them
   what they wish for earns **Joy** points, which score higher than chaos points.
5. **Score chasing.** Combos, time bonuses, three-star ratings, a per-floor top 5, and a "Goose Rush"
   arcade mode with its own top 10.

## 2. Controls

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Move | WASD / Arrows | Left stick | Drag on the left of the screen (a stick appears under the thumb) |
| Run | Shift (hold) | RB | Push the stick all the way (or a RUN toggle, if switched on in Options) |
| Honk | Space | B | HONK (hold it for a big honk) |
| Grab / drop / peck | E or J | A | GRAB (names what it will do) |
| Use held tool | F or K | X | A button that appears with the tool's verb |
| Spread wings (scarier honks, knock things over) | Q or L (hold) | Y | FLAP |
| Sneak (crouch) | C or Ctrl (hold) | LB | SNEAK (toggle) |
| Care Plan | Tab | Back | Tap the task strip |
| Floor map | M | — | Tap the little map |
| Camera distance | Options slider | — | Pinch |
| Pause | Esc / P | Start | ⏸ |

## 3. The goose

* Drawn procedurally in 3/4 top-down view: squashed elliptical body that rotates to face its heading,
  a bezier neck that stretches when honking and drops low when sneaking, flapping wings, paddling
  orange feet, and a blue hospital wristband on one leg.
* Physics: acceleration and friction, circle-vs-tile collision, sliding on wet floors, pushing loose
  objects, dragging heavy objects in its beak (it turns to face what it drags).
* Navigation: the goose is player-driven; NPCs use **A\*** on the tile grid with path smoothing,
  repathing during chases. Locked "Staff Only" doors open for staff (tailgate them) or for a goose
  carrying a keycard.
* It carries **one item in its beak**. Heavy items (lead apron, fire extinguisher, mop) slow it down.
  Carried items show on the HUD with their tool action.

## 4. World systems

* **Floor plans** are written as coarse ASCII layouts (1 character = a 4×4 tile block). The builder
  turns them into 1-tile walls, carves doors between rooms (or makes openings, locked doors or no
  door), then furnishes each room from a per-room-type decor recipe with a seeded RNG. Each placement
  is checked so that every walkable tile stays reachable.
* **Props**: about 170 prop types. Static furniture (extruded 3/4 boxes with detail art), wall-mounted
  props (TVs, light switches, phones, elevator doors), floor decals (rugs, nest, helipad),
  **pushables** (wheelchairs, gurneys, IV poles, carts, which you can ram into things) and
  **breakables** (vases, coffee pots, specimen racks, the gala cake).
* **Interactive props**: end-of-treatment bell, overhead PA mic, vending machines, ticket machines,
  blanket warmers, piano and xylophone, sinks, water coolers, ice and coffee machines (puddles!),
  copiers, TVs, light switches, phones (lure staff away), whiteboards, autoclaves (steam), centrifuges,
  aquariums, confetti cannons, kiosks.
* **Receptacles**: the goose's nest (bank stolen items for points), fountains and koi ponds,
  pneumatic tube stations and laundry chutes (move an item to a linked station elsewhere on the floor),
  shredders, coffee urns, washers, water phantoms and mask baths, suggestion boxes, centrifuges.
* **The MRI magnet** yanks metal items, even out of the goose's beak, along with metal wheelchairs.
* **Wet floors**: a per-tile wetness grid fed by mops, sinks, coolers, spilled drinks, sanitizer,
  ultrasound gel and extinguisher foam. Banana peels and bubble wrap also cause trouble.
* **Trails**: carrying a gauze roll, toilet paper, label roll or exam paper unrolls a trail.
* **Darkness**: some floors (night shift, reading room, uptake rooms) are dark. Light switches,
  flashlights and glowing monitors matter, and NPCs see less in the dark.

## 5. Characters (NPCs)

There are 40+ roles, each with an outfit, walking speed, chase speed, sight range, startle chance and
lines of dialogue. Behaviour families:

* **Staff** (nurses, oncologists, surgeons, therapists, pharmacists, techs, cooks, clerks…): follow
  routines between their home room and patrol rooms. They **tidy** misplaced items from their zones,
  **chase** a goose carrying their stuff, **shoo** it from restricted rooms, **fix** things the goose
  switched on, and **investigate** noises (pagers, desk bells, breaking glass). Honking startles them,
  so they jump and drop what they hold. They slip on wet floors.
* **Guards** (security): harder to startle, chase harder, and get annoyed when honked at.
* **Visitors**: wander and can be startled into dropping their coffee. They never chase.
* **Patients** (adults in recliners, beds or wheelchairs, and kids who walk around the peds clinic):
  never chase. They have **wishes**, shown in a thought bubble (ginger ale, warm blanket, puzzle book,
  teddy bear…). Granting one gives Joy. Honks make them laugh.
* **Therapy dog**: chases the goose for fun and makes it drop what it carries. A honk sends it off.

Disguises (stethoscope, scrub top, surgical cap, lab coat, hospital gown, hairnet…) stop staff from
shooing the goose out of restricted rooms. Nobody ignores a goose holding a scalpel.

## 6. Items (the inventory / "Goose Ledger")

About 125 items in 15 categories, all things you'd find in a cancer center and its clinics: surgical,
infusion, radiation, imaging, lab, pharmacy, office, comfort, food, cleaning, clinic, security,
celebration, garden, laundry and kitchen. Each item has art, a description, a point value, tags
(`metal`, `paper`, `sharp`, `drink`, `disguise`, `key`, `trail`…) and an optional **tool action**:

| Tool | Items | Effect |
|---|---|---|
| cut | scalpel, giant scissors | cut balloons, ribbons, caution tape, supply boxes, linen bags |
| bonk | reflex hammer | knee-jerk NPCs into dropping things, shake vending machines, smash breakables |
| mop / squirt | mop, hand sanitizer, ultrasound gel | make wet floors |
| spray | spray bottle, watering can | spritz people (startle) and wet the floor |
| foam | fire extinguisher | foam cone: startles people and makes slick floors |
| beep | pager, walkie-talkie | lure nearby staff to investigate |
| amplify | megaphone, pot lid | enormous honk |
| inflate | glove box | blow up a glove balloon |
| scatter | tongue depressors, confetti bag, playing cards | mess everywhere |
| ring | desk bell | summon staff |
| eat | banana | leaves a banana peel |
| spill | coffee, smoothie | puddle |
| release | balloons | float away |
| confetti | party popper | bang and confetti |
| light | flashlight | light the way on dark floors |
| passive | keycards (open doors), disguises, trail items | — |

The ledger records every item discovered and how many were stashed in the nest, across all runs.

## 7. Tasks

A task is `{t: text, ev: event, m: {match fields}, n: count, bonus?}`. Events:

`startle, slip, break, drop, nest, give, joy, laugh, use, tool, steal, caught, chased (per second),
zone, npcZone, trail, cut, bonk, magnet, tube, shred, spill, wet, pop, release, page, push, chaos`.

Examples: "Make the surgeon slip" → `{ev:'slip', m:{role:'surgeon'}}`. "Send the chart down the tube to
Pathology" → `{ev:'tube', m:{item:'chart_binder', to:'path'}}`. "Sneak into the OR in disguise" →
`{ev:'zone', m:{zone:'or', disguised:true}}`.

## 8. Scoring and high scores

* **Chaos** points for each event, multiplied by a **combo** (actions within 2.5 s of each other build
  the multiplier up to ×4). Repeating the same thing to the same target pays less.
* **Joy** points for patient wishes, laughs and bell cheers.
* +300 per required task, +500 per bonus task, +1000 for clearing the floor, and a time bonus under par.
* Stars: ★ floor cleared, ★★ all bonus tasks too, ★★★ score at or above the floor's target.
* **Per-floor top 5** and a **campaign total** (sum of your best scores).
* **Goose Rush**: three random floors (every floor is open), 3 minutes each, one cumulative score, and an
  all-time top 10.

## 9a. Additions: ground floor, skywalks, options, phones

**Ground Floor & Grounds (wing 0, floors 1–3).** *Visitor Parking Lot* (car alarms you set off by bumping a car,
pressing GRAB on it or honking BIG next to it; a draggable shuttle golf cart; cones; valet; security),
*The Healing Gardens* (meditation garden, rose arbor walk, butterfly garden, children's garden, fountain court,
sculpture lawn; lawn sprinklers that soak staff and make patients laugh; birdbaths) and the *Ground Floor Concourse*
(lot, drop-off circle, atrium healing garden, café, gift shop and the skywalk ramp, all on one map).

**The Skywalks (after the Main Pavilion, floors 12–15).** Glass bridges drawn with curtain-wall glass over a
city backdrop, with moving walkways (GRAB to reverse, again for an emergency stop), coffee carts, window seats and
telescopes: *North Skywalk* (Pavilion to Infusion), *South Skywalk & Sky Garden* (Imaging to Surgery),
*The Long Bridge Gallery* (Clinics to Research) and *The Grand Skywalk Loop*, a ring of four bridges joining the
four corner towers.

**Options (Enter).** Sound (mute, master, music, effects), full map, corner minimap, hints, shake, fullscreen,
resume/restart/quit. The minimap sits bottom-right on desktop, lifted clear of the host's badge, and top-right
on touch screens; click or tap it for the full map.

**HUD after launch feedback.** The Care Plan is a slim strip (progress + next task; Tab/📋 for the full list,
which folds back after 12 s). HUD panels and the minimap fade when the goose walks behind them. Keyboard
players get a one-line key guide ("Run: Shift · Grab/drag: E · Honk: Space · Big honk: Q+Space …") that
follows what the goose is holding. Every floor is open from the start. See `CLAUDE.md` and `docs/HISTORY.md`
for details.

**Phones (redone; see HISTORY section 8).** The screen belongs to the floor, not the controls:

- *Camera.* About 8.6 tiles across the short side of the screen (roughly 1.7× closer than the desktop view),
  leaning up to 18% of the screen toward where the goose is heading and easing over slowly. Pinch, or the
  Camera slider in Options, moves it between 0.6× and 1.4× of that.
- *Controls.* Four small see-through buttons in the right thumb corner, above the host badge: HONK and GRAB
  (60 px), FLAP and SNEAK (46 px). GRAB names what it would do and lights up when there is something to do;
  a third button appears with a tool's verb only while a tool is held; RUN appears only if "push the stick to
  run" is switched off. The stick is invisible until a thumb lands on the left side. Controls and HUD
  together cover under 15% of the screen and nothing sits in the middle of it.
- *HUD.* One slim row along the top: score pill, the next task on one line (tap for the list), the little
  map and ⏸. News (a task done, the floor's name, a tip) shows in that task strip, one item at a time. A chase
  warning, the one-line hint and, for a moment, the name of what was picked up sit in a narrow column just
  under the row. Nothing pops up over the floor: no toasts, no room banner, and the stick tip is in the
  bottom-left corner.
- Safe-area aware, adaptive render resolution, and an automated device test (`node tools/mobile.js`).

Floors are numbered by campaign order (`order` in each level spec); there are 62 in total.

## 9. Campus and floor list (the original 55 floor plans; 62 floors with the ground floor and skywalks)

| # | id | Floor | Wing | Gimmick / headline stunt |
|---|---|---|---|---|
| 1 | pav-garage | Parking Garage P2 | Main Pavilion | Tutorial. Valet booth, cones, shuttle stop, ticket machine |
| 2 | pav-lobby | Grand Atrium Lobby | Main Pavilion | Lobby piano, indoor fountain, donor wall, greeter volunteer, security |
| 3 | pav-registration | Registration & Patient Access | Main Pavilion | Locked records room, shredder, phone lure, check-in kiosk |
| 4 | pav-giftshop | Gift Shop & Wig Boutique | Main Pavilion | Snow globes, mannequins, balloons, knit hats for patients |
| 5 | pav-cafe | The Pines Café | Main Pavilion | Kitchen, serving line, coffee urn, banana peel |
| 6 | pav-garden | Healing Garden | Main Pavilion | Outdoor hedge maze, koi pond, gardener, gnomes, greenhouse |
| 7 | pav-library | Patient Resource Library | Main Pavilion | Quiet zone (sneaking), copier, book carts, puzzle table |
| 8 | pav-admin | Executive Suite | Main Pavilion | CEO office, boardroom speakerphone, shredder, glass awards |
| 9 | inf-checkin | Infusion Check-In | Infusion Center | Scale, vitals alcove, snack cart |
| 10 | inf-north | Infusion Bay North | Infusion Center | Recliner pods with patient wishes, nurse station hub |
| 11 | inf-south | Infusion Bay South | Infusion Center | Private rooms, blanket warmer, ice machine |
| 12 | inf-medroom | Nurse Station & Med Room | Infusion Center | Locked med room (keycard), supply room, break room |
| 13 | inf-pharmacy | Infusion Pharmacy | Infusion Center | Pass-through window, restricted clean room, label-roll trail |
| 14 | inf-pantry | Nutrition Pantry & Volunteer Cart | Infusion Center | Snack cart to push, ginger ale deliveries |
| 15 | inf-bell | The Bell Corridor | Infusion Center | End-of-treatment bell, balloons, confetti, family visitors |
| 16 | inf-night | Infusion After Hours | Infusion Center | Dark level: flashlights, light switches, night security |
| 17 | rad-reception | Radiation Oncology Reception | Radiation Oncology | Changing rooms, gowns (disguise), puzzle table |
| 18 | rad-sim | CT Simulation | Radiation Oncology | CT scanner, mask warming bath, lasers |
| 19 | rad-vaulta | Linac Vault A | Radiation Oncology | Maze-entrance bunker, restricted vault |
| 20 | rad-vaultb | Linac Vaults B & C Control | Radiation Oncology | Twin vaults, control room monitors |
| 21 | rad-physics | Physics & Dosimetry | Radiation Oncology | Water phantom tank, QA phantoms, dosimeter badges |
| 22 | rad-brachy | Brachytherapy Suite | Radiation Oncology | Shielded suite, mobile lead shields |
| 23 | rad-proton | Proton Gantry Hall | Radiation Oncology | Giant gantry, long beamline corridor |
| 24 | img-checkin | Imaging Check-In | Imaging | Changing rooms, contrast cups, TV |
| 25 | img-mri | MRI Suite | Imaging | **Magnet** gimmick, restricted Zone IV |
| 26 | img-pet | PET/CT & Uptake | Imaging | Dark quiet uptake rooms, restricted hot lab |
| 27 | img-mammo | Breast Imaging | Imaging | Mammo rooms, warm robes, tea station |
| 28 | img-ir | Interventional Radiology & Ultrasound | Imaging | Ultrasound gel puddles, C-arm suite |
| 29 | img-reading | Radiology Reading Room | Imaging | Dark, radiologists, light switches |
| 30 | surg-preop | Pre-Op Holding | Surgical Oncology | Bays, surgical caps, family waiting |
| 31 | surg-core | Sterile Core & OR Corridor | Surgical Oncology | Scalpels, restricted zones, disguises |
| 32 | surg-or4 | Operating Room 4 (Robotic) | Surgical Oncology | Robot console, scrub sink |
| 33 | surg-spd | Sterile Processing | Surgical Oncology | Autoclaves, case carts, a case-cart lift (tube) |
| 34 | surg-pacu | PACU Recovery | Surgical Oncology | Patients waking up wanting blankets and ice chips |
| 35 | surg-lounge | Surgeons' Lounge | Surgical Oncology | Donuts, coffee, TV, dark nap room |
| 36 | surg-path | Pathology & Frozen Section | Surgical Oncology | Microscopes, slide boxes, tube to the OR desk |
| 37 | heme-lab | Blood Draw Lab | Hematology & BMT | Phlebotomy chairs, specimen racks, tube station |
| 38 | heme-bank | Blood Bank & Apheresis | Hematology & BMT | Donor chairs, cookies and juice |
| 39 | bmt-unit | BMT Inpatient Unit | Hematology & BMT | Hand-hygiene anteroom, restricted rooms |
| 40 | bmt-family | BMT Family Lounge | Hematology & BMT | Puzzles, kitchenette, laundry nook |
| 41 | heme-clinic | Hematology Clinic | Hematology & BMT | Exam rooms, vitals, scheduling |
| 42 | clinic-breast | Breast Center Clinic | Outpatient Clinics | Nurse navigators, comfort shop |
| 43 | clinic-thoracic | Thoracic Oncology Clinic | Outpatient Clinics | Spirometry booth, x-ray viewbox |
| 44 | clinic-gi | GI Oncology & Endoscopy | Outpatient Clinics | Endoscopy towers, nutrition consult |
| 45 | clinic-hn | Head & Neck and Speech Therapy | Outpatient Clinics | Xylophone, audiology booth, dental chair |
| 46 | clinic-neuro | Neuro-Oncology Clinic | Outpatient Clinics | Reflex hammers everywhere (bonk) |
| 47 | clinic-peds | Pediatric Oncology Clinic | Outpatient Clinics | Playroom, kids, therapy dog, toy chest |
| 48 | clinic-wellness | Survivorship & Integrative Medicine | Outpatient Clinics | Yoga studio, art therapy, music room |
| 49 | res-trials | Clinical Trials Office | Research & Support | Cubicle farm, copier, shredder |
| 50 | res-lab | Cancer Research Lab Tower | Research & Support | Benches, centrifuge, dark cold room |
| 51 | sup-pharmacy | Central Pharmacy & Tube Hub | Research & Support | Pneumatic tube network (3+ stations) |
| 52 | sup-dock | Loading Dock & Central Supply | Research & Support | Truck, pallets, boxes to cut open |
| 53 | sup-laundry | Laundry & Linen Services | Research & Support | Washers, dryers, laundry chute, linen bags |
| 54 | res-tumorboard | Tumor Board Conference | Research & Support | AV booth, catering, doctors |
| 55 | finale-roof | Rooftop Garden Gala | Research & Support | Ribbon cutting, cake, cider tower, helipad |

## 10. Level authoring format

```js
CG.addLevel({
  id: 'pav-garage', num: 1, wing: 'Main Pavilion', name: 'Parking Garage P2',
  blurb: 'One-line flavour text.', par: 240,
  layout: [            // 1 char = 4x4 tile block; '.' = outside / void
    'AAAAAAB',
    'AAAAAAB',
  ],
  legend: { A: ['ramp','garage','Level P2'], B: ['booth','reception','Valet Booth','r'] }, // flags: r=restricted d=dark
  doors: { AB: 'locked' },  // per room-letter pair: door (default) | open | wide | locked | none
  start: 'ramp', nest: 'ramp', exit: 'booth',            // exit room gets the elevator
  props: [ ['ticket_machine','ramp'], ['pneumatic_tube','a',{link:'t1'}] ],
  items: [ ['parking_ticket','booth'], ['coffee_cup','ramp',2] ],
  npcs: [ ['valet','booth',['ramp'],'clipboard'],
          ['patient','ramp',[],null,{wish:['warm_blanket'], seat:'bench'}] ],
  tasks: [ {t:'Honk at the valet', ev:'startle', m:{role:'valet'}} ],
  dark: false,
});
```

`tools/validate.js` builds every floor headlessly. It checks connectivity, that referenced
rooms, props, items and roles exist, and that every task can be completed (the items exist or can be
spawned, slip sources exist, cut targets exist, there are enough breakables, and so on).

## 11. Technical architecture

```
index.html, css/style.css
js/util.js         math, seeded RNG, colour helpers, vector-shape mini DSL
js/audio.js        WebAudio synth: honks, crashes, bells, piano, generative music
js/input.js        keyboard, gamepad, touch controls
js/data/items.js   item catalogue
js/data/props.js   prop catalogue and per-room-type decor recipes
js/data/roles.js   NPC roles, outfits, behaviour parameters, dialogue
js/levels/*.js     62 floors (w0 ground floor … w9 skywalks)
js/map.js          ASCII layout → tiles, walls, doors, rooms; connectivity
js/path.js         A* and line-of-sight
js/world.js        level instantiation, events, scoring, physics helpers
js/goose.js        goose controller and renderer
js/npc.js          NPC AI and renderer
js/objects.js      items, dynamic objects, interactions, tools, particles
js/tasks.js        task tracking
js/render.js       camera, floor pre-render, y-sorted 3/4 rendering, darkness, maps
js/save.js         localStorage save, leaderboards, ledger
js/ui.js           menus, HUD, care plan, ledger, scores, settings
js/main.js         boot, state machine, fixed-timestep loop
tools/validate.js  headless level validator (Node)
tools/smoke.js     headless browser smoke test (Playwright) for every floor
tools/taskbot.js   scripted bot that completes every floor's Care Plan
tools/mobile.js    phone/tablet layout and touch-control checks
tools/regress.js   assertion-based regression tests for fixed bugs and requested behaviour
```
