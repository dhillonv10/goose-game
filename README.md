# CODE GOOSE — On the Loose at Featherstone Memorial Cancer Center

An original top-down sandbox stealth-comedy game for the browser. You are a goose loose in a fictional
comprehensive cancer center and its attached clinics. Your goal is **chaos**, aimed at the staff and their
stuff. The patients are always on the goose's side.

*Made with ❤ in Pasadena · Vik Dhillon*

- **62 floors** in 10 wings: Ground Floor & Grounds (parking lot, healing gardens), Main Pavilion, four Skywalks,
  Infusion, Radiation Oncology, Imaging, Surgical Oncology, Hematology & BMT, Outpatient Clinics, Research & Support
- **155 items** (scalpels, clipboards, IV poles, warm blankets…), **209 props**, **51 character roles**, **499 tasks**
- Keyboard, gamepad and touch (phones and tablets); high scores and progress saved in the browser
- Vanilla JavaScript and Canvas 2D: no build step, no dependencies, no server. It even runs from `file://`.

## Play it locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000. Add `#floor=<id>` to jump straight to a floor (e.g. `#floor=gr-lot`).

## Controls

| Action | Keyboard | Phone or tablet |
|---|---|---|
| Move | WASD / arrows | drag anywhere on the left of the screen |
| Run | Shift | push the stick all the way (or a RUN button, in Options) |
| Grab / drag / drop | E | GRAB (it names what it will do: DROP, SNATCH, KNOCK…) |
| Use held tool (cut, spill…) | F | a third button appears with the tool's verb (CUT, SPRAY…) |
| Honk / big honk | Space / Q+Space | HONK / hold HONK |
| Flap | Q | FLAP |
| Sneak | C | SNEAK |
| Care Plan / map | Tab / M | tap the task strip / tap the little map |
| Camera closer or further | Options slider | pinch with two fingers |
| Pause, options | Esc, Enter | ⏸ |

On a phone the camera sits about 1.7× closer than on a desktop and leans toward where the goose is heading.
The controls are four small see-through buttons in the right thumb corner; the stick is invisible until a
thumb lands.

## Deploy

The repository root is the website. On Netlify: **Add new project → Import from Git → this repo**. Leave the
build command empty; `netlify.toml` publishes `.`. `_headers` adds a few security headers. Any static host
works (GitHub Pages, Cloudflare Pages, Vercel).

Netlify's "Powered by Netlify" badge sits at the bottom-right; the HUD keeps that corner clear on every device.

## Develop and test

The game needs nothing installed. The checks need Node 18+ and Playwright's Chromium:

```bash
cd tools && npm install && npx playwright install chromium
```

```bash
cd tools && npm test
```

| Command (in `tools/`) | What it checks |
|---|---|
| `node validate.js` | every floor spec: layout, props, tasks, reachability (`--dump <id>` prints a floor's map) |
| `node regress.js` | 16 regression tests for fixed bugs and requested behaviour (`--list`, `--only name`) |
| `node mobile.js` | five phone and tablet cases played with real multi-touch: layout, controls, menus, safe areas |
| `node smoke.js --secs 12` | plays every floor with a random bot and reports runtime errors |
| `node taskbot.js` | a scripted bot completes every floor's Care Plan (`--only id`) |
| `npm run lint` | ESLint over `js/` |

## Docs

- [`CLAUDE.md`](CLAUDE.md) — working notes: architecture, conventions, tone rules, how to change things safely
- [`docs/DESIGN.md`](docs/DESIGN.md) — the full game design and the floor list
- [`docs/AUTHORING.md`](docs/AUTHORING.md) — how to add or edit a floor
- [`docs/HISTORY.md`](docs/HISTORY.md) — what was asked for and built, in order, and known issues
