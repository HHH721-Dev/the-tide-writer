# THE TIDE-WRITER — A Dusk Harbor of Seven Letters

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/HHH721-Dev/the-tide-writer/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/HHH721-Dev/the-tide-writer/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Entry page: [Make the best open world game on make.fun](https://make.fun/bounty/best-open-world-game-20261224-0000) — an original open-world harbor game for the make.fun *Make the best open world game* bounty.
You are a small postbird with a leather satchel, carrying seven tide-letters across a
continuous hand-drawn dusk lagoon. Walk the plank boardwalks, ride the looping tide-tram
between four halts, and time the six low-tide causeways while the 88-second tide clock
ebbs and floods. Nine landmarks ring the harbor; seven of them are waiting for a letter.

Pure Canvas 2D, hand-written JavaScript (no libraries, no build step, no image or audio
files, no network requests) and fully synthesized WebAudio. `game/index.html` opens
directly from disk in desktop Chrome (`file://`) or from any static server.

## Play

- **Offline:** open `game/index.html`, or run `node serve.ts` and visit `http://localhost:8080`.
- **Keyboard:** `WASD` / arrows walk · `E` deliver a letter / ring for or board the tide-tram /
  alight · `Q` or `Tab` cycle the current letter bearing · `M` open the full harbor chart ·
  `F` sound on/off · `Enter` start a new evening after the closing card.
- **Mouse:** click `CHART` and `SOUND` buttons, or on the harbor chart click any landmark
  or any letter row to set your bearing.
- **Goal:** deliver all seven tide-letters. Each letter is addressed to one landmark and
  carries a short original poem. Standing inside a landmark's plaza shows the delivery
  prompt; pressing `E` stamps the letter (landmark lamps light, a poem card unfolds,
  progress becomes n/7). All seven delivered lights the whole harbor and shows the
  closing card with your evening time and tram rides.

## Systems and depth

- **Tides:** an 88-second cycle. The HUD tide clock shows level, direction and time until
  the next change. Causeways are open while the level is at or below 56%; when the flood
  comes, a bird standing on one is washed back to its last safe ground. Each causeway has
  a name plaque in the world that reads `OPEN` or `DROWNED`, so the route choice reads at a
  glance; shortcuts across the lagoon compete with the always-open boardwalk ring.
- **Tide-tram:** a one-car trolley that loops the harbor's trestle and four halts
  (Post Office, Lighthouse, Glassworks, Kite Strand), accelerating, braking, dwelling and
  ringing its brass bell. At a halt press `E` to board when it is dwelling, or ring the
  halt bell; the tram runs express to your halt and boards you automatically. While
  riding, press `E` to request the next halt (or alight immediately while dwelling).
  The tram shows up on the world and on every minimap.
- **Routes and bearing:** the circular minimap and full parchment harbor chart show
  islands, boardwalks (solid), low-tide causeways (dashed, open/closed by tide), the
  tram loop, four halts, nine landmarks, the tram, your arrow and the current letter.
  Choosing which letter to deliver next (with `Q` or by clicking the chart) changes the
  route you plan around tide and tram.
- **World details:** nine distinct landmarks with their own silhouettes and animation —
  sweeping lighthouse beam, turning mill sails and water wheel, glowing glass kiln and
  smoke, swinging bell at Bell Dock, flying kites, ship cradle crane, pavilion lanterns,
  post office weathervane and the Salt Barn. Boardwalk lamp posts, bobbing buoys, gulls,
  shells, reeds, moored skiffs, wildflowers, hand ropes, sun-glinted water, drifting
  cloud shadows, fireflies, footstep ripples and wax-seal delivery bursts. A warm dusk
  light pass, softened palette and paper-burn chart vignette tie the four screenshots
  together.

## Screenshots (1280x720 JPEG, real renders via `node tests/shoot.mjs`)

1. `screenshots/1-cover.jpg` — in-game four-panel recap poster (`?shot=recap`): harbor
   panorama with all lamps lit, the postbird at Lighthouse Point, the tide-tram on its
   trestle, and a delivered letter card with poem and wax seal.
2. `screenshots/2-chart.jpg` — the full hand-drawn harbor chart (`M` / `?shot=map`) with
   all nine landmarks, routes, seven-letter list, highlighted bearing and tide status.
3. `screenshots/3-walk.jpg` — walking the Vane Walk boardwalk between Tidewatch Pavilion
   and Lighthouse Point, with Tide Mill ahead, HUD bearing, minimap and tide clock.
4. `screenshots/4-tram.jpg` — riding the tide-tram across the lagoon toward Glassworks
   Halt, with the "Ring for Glassworks Halt" prompt and Glassworks bearing in the HUD.

## Source map (`game/src`, loaded in order by `index.html`)

| File | Job |
|------|-----|
| `config.js` | All tuning, world size, palette and font constants in one place |
| `world.js` | Islands, landmarks, boardwalks, causeways, tram loop/waypoints, deterministic scenery, pure geometry queries and path projection |
| `tide.js` | 88 s tide clock: phase, level, open causeways, warning and countdown (pure) |
| `player.js` | Postbird movement with inertia, axis collision, surface speeds, footsteps and tidal wash-back |
| `tram.js` | Tide-tram simulation: loop progress, braking, dwell, hailing, boarding/alighting checks |
| `letters.js` | Seven original tide-letters, delivery rules, target selection and progress |
| `camera.js` | Smooth look-ahead follow camera, zoom, shake and world/screen transforms |
| `render.js` | Canvas 2D dusk painter: sea, islands, boardwalks, causeways, tram track, nine landmark sprites, postbird, tram, beams, particles |
| `hud.js` | Circular minimap, quest bar, compass, tide gauge, prompts, letter poem card, full-screen harbor chart, closing card |
| `audio.js` | WebAudio surf ambience and synthesized footsteps, stamp chimes, tram bell, splash, map and victory chord |
| `shots.js` | Deterministic screenshot stages and the in-game four-panel recap poster |
| `main.js` | Boot, input, main loop, interactions, particles, prompts and local test hook |

## Tests

```
node tests/run.mjs             # 19 pure-logic tests: world connectivity, tides, movement, causeways, tram, letters, camera
node tests/browser-smoke.mjs   # real headless Chromium: file:// boot, keys, tram ride, delivery, chart clicks, mute, complete, restart, no network
node tests/shoot.mjs           # captures the four 1280x720 JPEG screenshots
node tests/visual-audit.mjs    # dev-side Chromium audit of luminance, contrast, saturation, palette, blank tiles and screenshot sizes
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```
