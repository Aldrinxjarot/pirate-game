# Saltwake — a pirate's chart

[![competition](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000)
[![rank](https://make.fun/badge/best-pirate-game-20261130-1000/Aldrinxjarot/pirate-game/rank.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000)
[![reward](https://make.fun/badge/best-pirate-game-20261130-1000/Aldrinxjarot/pirate-game/reward.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000)

Bounty: https://make.fun/bounty/best-pirate-game-20261130-1000

**Saltwake** is an original pirate game played on a living sea chart. You
captain the sloop *Petrel* out of Tortuga: work the wind (it veers, and
your speed depends on your point of sail), dig where the red X lies on
seven wild islands, haul rum, silk, spice and sugar between Tortuga and
Port Royal, and fight the king's sloops with mouse-aimed broadsides that
fly along a dashed arc drawn on the water. Cargo and cannons make you
richer and meaner but slower; a bigger crew works the helm and the guns
faster; storms cross the chart and claw at your rigging while they last.
Sink a sloop and her strongbox floats free. Amass **1,000 doubloons**
and the Saltwake is yours — lose the hull and Davy Jones takes all.

## Play

Open `game/index.html` from any static file server in desktop Chrome.
No network, no build step.

- **W / S** — set more / less sail
- **A / D** — helm to port / starboard
- **Mouse** — aim the broadside (the dashed arc is its flight)
- **Click** — fire
- **E** — dig at an X, or dock in a harbour
- **P** — the port ledger, when a harbour is in reach

## Layout

- `main.ts` — the hand-in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the kit's library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `game/index.html`, `game/style.css` — page, crew & cargo panel, port ledger.
- `game/src/config.js` — every tuning number.
- `game/src/random.js` — seeded randomness and angle maths.
- `game/src/audio.js` — WebAudio cannon, splash, coin and bell, no files.
- `game/src/input.js` — keyboard helm and mouse gunnery.
- `game/src/world.js` — the chart: islands, ports, treasure, storms.
- `game/src/ships.js` — the sailing model and the sloops' seamanship.
- `game/src/combat.js` — broadsides, particles and floating loot.
- `game/src/render.js` — the chart drawn live on canvas, minimap included.
- `game/src/ui.js` — panel, compass, port trading, banners.
- `game/src/main.js` — state, wind, digging, docking, the frame loop.
- `screenshots/` — four renders of the game itself, taken in Chromium.

MIT licensed (see `LICENSE`).
