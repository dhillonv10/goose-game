# Authoring CODE GOOSE floors

Read `DESIGN.md` (sections 5–10 and the floor table), then the reference file
`js/levels/w1_pavilion.js` (8 complete floors). Copy its wrapper pattern exactly.

**Never edit** anything outside your own level file. If you need a prop or item that doesn't exist,
use the closest existing one and mention it in your report.

## File & identity
* One file per wing, e.g. `js/levels/w2_infusion.js`. Use the exact `id`, `wing` and `name`
  from the floor table in DESIGN.md. Wing strings: `Ground Floor & Grounds`, `Main Pavilion`,
  `Infusion Center`, `Radiation Oncology`, `Imaging`, `Surgical Oncology`, `Hematology & BMT`,
  `Outpatient Clinics`, `Research & Support`, `The Skywalks`.
* Floor order comes from an `order` number (e.g. `0.2`, `3.5`; must be unique). `CG.addLevel` sorts
  by it and renumbers `num` 1..N, so any `num` you write is only a fallback.
* `par` = target seconds (180–360). `blurb` = one funny, kind sentence.

## Layout (the floor plan)
* `layout` is an array of strings. **One character = a 4×4 tile block.** `.` = outside/void.
  Each letter is a room, mapped in `legend`. Walls appear automatically where letters differ.
* Size: 8–17 columns × 5–11 rows. Make each floor **distinct**: L-shapes, rings around a core,
  long spines with side rooms, bunker mazes, courtyards, wings. Avoid plain stacked rectangles.
* A room's floor size in tiles is `4*cells - 1`. Big machines need room: `linac` 3×3, `mri` 3×3,
  `proton_gantry` 5×5, `helicopter` 4×3, `ct_scanner`/`pet_scanner` 2×3, `conference_table` 4×2,
  `truck` 4×2. Give those rooms at least 2×2 cells (3×3 for the proton gantry).
* `legend: { A: ['roomId', 'roomType', 'Display Name', 'flags'] }`. Flags: `r` restricted (staff shoo
  the goose unless it's disguised), `d` dark room, `n` no automatic decor.
* Room types (they drive auto-furnishing): `hall lobby waiting reception office exam infusion nurse
  storage closet cafe kitchen garden plaza garage lab pharmacy or vault imaging control conference
  lounge ward changing restroom playroom studio laundry dock roof gala elevator reading sterile shop
  library records quiet lot healing skywalk`. `lot` = parking lot (cars, golf carts),
  `healing` = healing garden (hedge walls, fountains, sprinklers), `skywalk` = glass bridge.
* `doors` (keyed by a pair of letters): `door` (default, 2-tile door), `wide`, `open` (no wall),
  `locked` (STAFF ONLY; opens for staff or a goose holding `keycard`/`key_ring`), `none` (solid wall).
  Every room must be reachable.
* `start` = room the goose spawns in, `nest` = room with the goose's nest (usually the start),
  `exit` = room that gets the elevator. **The exit room needs a free stretch of north wall**, so don't
  make its whole north side a wide door.
* `dark: true` makes the whole floor dark (night shift / reading room / uptake rooms).

## Props, items, NPCs
* `props: [['propId', 'roomId', {n, place, at, link}]]`: key props placed before decor. Ids come
  from `js/data/props.js` (`def({ id: ... })` / `dyn({ id: ... })`). Breakables and pushables (vase,
  coffee_pot, specimen_rack, glass_award, gnome, cake, cider_tower, wheelchair, gurney, iv_pole…)
  go here too. Pneumatic tubes / laundry chutes: place 2+ with the same `{link:'a'}`.
* `items: [['itemId', 'roomId', count]]`, from `js/data/items.js`.
* `npcs: [[role, homeRoom, [patrolRooms], heldItemOrNull, {seat, wish}]]`, roles from
  `js/data/roles.js`.
  * Staff tidy items whose home room is in their home/patrol rooms and chase a goose carrying them.
  * Patients need `seat`: `recliner bed chair bench sofa waiting_chairs armchair exam_table
    phlebotomy_chair dental_chair uptake_chair massage_table bean_bag wheelchair walk`. `walk` is for
    kids wandering. `wish` is a list of item ids that **must be obtainable on the floor** (placed,
    held by an NPC, or dispensed by a vending-type prop).
  * Patients never chase, slip or get startled. They laugh at honks and feel joy when granted a wish.
    **Never make patients the butt of a joke.**
* Dispensers (`interact: 'vend'`) make items: vending→snacks (jello_cup saltines ginger_ale
  pudding_cup apple muffin juice_box cookies), blanket_warmer→warm_blanket, scrub_dispenser→scrub_top
  and surgical_cap, gown_cart→hospital_gown, toy_chest→toys, supply_dispenser→supplies,
  lab_supply→lab tubes, info_kiosk→appointment_card, ticket_machine→parking_ticket. Cutting a
  `supply_box` or `linen_bag` with a scalpel spills items too.

## Tasks
`{ t: 'Text', ev: 'event', m: { ...match }, n: count, bonus: true?, uniq: 'field'? }`. Write **6 required + 2 bonus**
per floor, use varied events, and make sure each floor has its own headline mischief.

Counting: for `n > 1`, the events `use alarm magnet nest bonk slip steal break` only count **different**
objects / people (pecking one walkway three times counts once). Make sure enough exist on the floor.
`uniq: 'zone'` (or `'src'` for joy = different patients) does the same for other events.

| ev | fires when | match keys |
|---|---|---|
| startle | a honk startles staff/visitor | role zone |
| slip | an NPC slips (puddle, foam, banana peel) | role zone cause(`wet`/`banana`) |
| break | a breakable/topple prop is knocked over | prop zone |
| drop | goose drops an item (into a receptacle prop or a room) | item cat zone prop tag |
| nest | item banked in the nest | item cat tag |
| give | item dropped next to an NPC | item role zone tag |
| joy | a patient's wish is granted | role item zone |
| laugh | honk near a patient | role zone |
| use | goose pecks an interactive prop (or honks at a PA/podium/speakerphone) | prop zone |
| tool | goose uses a held tool item | tool item zone |
| steal | goose snatches an item out of an NPC's hands | item role |
| caught | an NPC catches the goose | role item |
| chased | per second being chased | role (n = seconds) |
| zone | goose enters a room | zone disguised crouch item seen |
| npcZone | an NPC enters a room (lure them!) | role zone state(`investigate`/`fix`/`chase`) |
| trail | each tile of trail laid (gauze/toilet paper/label roll/exam paper) | item |
| cut | scalpel/scissors cut a target (balloons, ribbon, caution_tape, supply_box, linen_bag) | prop zone |
| bonk | reflex hammer bonk, or goose bonks a prop with its head | target(role or prop id) role |
| alarm | a car alarm goes off (bump a car fast, honk big beside it, bonk it) | prop zone |
| soak | a lawn sprinkler soaks staff/visitors | role zone |
| magnet | MRI yanks an item/prop | item prop |
| tube | item sent through a tube/chute | item from to |
| shred | paper item shredded | item |
| spill / wet | puddle made | zone |
| pop | bubble wrap / balloons popped | zone |
| release | balloon floats away | item zone |
| page | honk into PA mic / podium / speakerphone, or megaphone | zone |
| push | a pushable prop enters a room | prop zone |
| chaos | level chaos score reaches n | (n) |

Receptacle props for `drop`: nest, fountain, koi_pond, coffee_urn, shredder, pneumatic_tube,
laundry_chute, washer, dryer, water_phantom, mask_bath, suggestion_box, centrifuge.

## Validate
`node tools/validate.js js/levels/<yourfile>.js` must print 0 errors (warnings are OK, but read
them). `--dump <levelId>` prints the generated ASCII map so you can see the floor plan
(`#` wall, `+` door, `L` locked door, `o` solid furniture, `@` start).
