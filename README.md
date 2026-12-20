# LANTERN LINE — Tow the Last Light Over the Drowned Meridian: 14 Islands, 42 Mail Contracts, 3 Night Planes, 24 Refits, 6 Night Fronts

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/competitions/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/zenryumaken/best-flight-game-20261220-1200/rank.svg)](https://make.fun/competitions/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/zenryumaken/best-flight-game-20261220-1200/reward.svg)](https://make.fun/competitions/best-flight-game-20261220-1200)

The flood took the Drowned Meridian island by island, and one by one the
sky-lighthouses went dark. You are the night mail pilot. Behind your plane, on a
braided tow line, swings one enormous lit sky-lantern — the last light on the
Meridian. Thread the beacon rings to keep it burning, pulse its beam into dark
lighthouses to relight them, deliver the mail (love letters, quinine, a wedding
cake still warm), and bring all **14 islands** back to light before the dawn
clock runs out.

![LANTERN LINE cover](screenshots/1-cover.jpg)

## How to play

**In the hangar** — pick tonight's mail contract from the board
(`↑`/`↓` + `ENTER`, or click), fit refits with `R`, switch planes with `TAB`,
buy a new plane with `P`.

**In flight** — `WASD` / arrow keys pitch and turn, `SHIFT`/`CTRL` throttle,
mouse steers and click acts. `SPACE` is the lantern pulse: near a dark
lighthouse it relights it; low over your destination it delivers the mail.
Thread the amber beacon rings to refill the lantern's light — a dim lantern
cannot relight anything. Watch the dawn clock, the night fronts rolling in
(fog, squall, the moonless hour, ember drift…), and the lantern swinging on
its tow line every time you bank.

Deliver mail → earn stamps → fit refits and buy faster planes → reach the far
islands → relight all 14 before dawn. The dawn finale shows your letters,
contracts, rings, feats and score.

## What's in the night

- **14 islands**, each with a keeper and a lighthouse: Emberpost, Siltmere,
  Gullspire, Lowtide Market, Velvetdeep, Cinderay, Pale Harbor, Mothgarden,
  Drowned Bell, Saltwidow Rock, Emberfall, Quietshoal, Lantern Reef, Dawnwatch.
- **42 mail contracts** — three per island plus three grand tours (the Dawn
  Letters, the First Flame, the Sunrise Post), each with cargo, letter count,
  stamp reward and a string of beacon rings along the route.
- **3 night planes**: MOTH the postie, HERON the long-legged, COMET the dawn
  racer — different speed, turn, climb, lantern charge and mail hold.
- **24 refits** in four ladders (Lantern, Airframe, Tow Line, Mail Hold), every
  one with a real simulated effect: charge, relight range and cost, speed,
  turn, lantern swing, ring reward, stamp bonus, even extra minutes of night.
- **6 night fronts** that roll across the Meridian as the clock runs: Glass
  Calm, Pale Fog, Salt Squall, Moonless Hour, Ember Drift, Dawn Wind — wind,
  gusts and fog that genuinely push the plane and worry the lantern.
- **30 feats**, a deterministic seeded simulation (same seed + same inputs =
  same night), a pendulum lantern on a tow line, a painted light wake on the
  sea, and WebAudio engine hum and chimes that start on your first input.

## Run it

No build step, no network, no dependencies — plain static files under `game/`.

```sh
node serve.ts            # then open http://localhost:8080
```

Hand-in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Headless simulation test — flies whole campaigns with the built-in autopilot
and checks relighting, delivery, rings, refits, fronts, dawn win/lose and
determinism:

```sh
node tools/sim-test.mjs
```

Screenshot staging (deterministic scenes rendered by the real game code):
`?shot=cover`, `?shot=flight`, `?shot=hangar`, `?shot=dawn`.

## Layout

- `game/index.html` + `game/src/` — the game (`data.js` world content,
  `sim.js` deterministic simulation core, `render.js` canvas scenes,
  `main.js` input/audio/state machine).
- `main.ts` — hand-in program; `vendor/makefun-game.ts` — make.fun kit library.
- `serve.ts` — tiny local static server. `tools/sim-test.mjs` — sim test.
- `screenshots/` — 4 real renders of the game; `shots.json` — how they were taken.

MIT licensed. An original game: world, names, art and sounds made for this entry.
