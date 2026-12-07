# Lumen Drift — a deep-range survey

Pilot a lone survey ship across the Verge, a 6400 × 4200 chart of unmapped space.
Scan planets, mind your fuel and hull, and bring the data home before the mission clock
runs out.

## The survey at its heart

Most space games ask "can you shoot everything?" Lumen Drift asks a quieter question:
**can you chart a whole sector and survive the trip?** Every planet you scan adds data
to your survey — and every burn of the thruster spends fuel you cannot get back except
at a station or a planet. Push too far from the dock and the drift home becomes the game.

## How to play

- **Fly** with WASD or arrow keys: thrust, brake, and drift with real inertia.
- **Scan** planets by holding position inside scan range until the scan completes
  (1.6 seconds per planet) — each scan banks data toward your rank.
- **Manage fuel and hull:** refuel at stations (26 units) and planets (16), or risk a
  derelict cache (45). Asteroids hit for 10 hull, storms grind 4 at a time.
- **Finish the mission:** survey for 30 sols, then dock to complete. Score is data
  banked; 1400+ data earns the rank **Master of the Verge**, below it **Cartographer**.
- **Best run** is saved locally and shown on the title screen.

## Notes

- Fully self-contained: static files under `game/` (canvas + vanilla JS modules in
  `game/src/`), no network, no build step. Sounds are tiny WebAudio tones generated in
  code. Serve `game/` with any static server and open `index.html` in desktop Chrome.
- `?seed=N` fixes the chart (same map every run); `?shot=start|play|scan|end` stages a
  scene — the four screenshots in `screenshots/` were taken this way.
- `main.ts` is the hand-in program: it copies `game/` and `screenshots/` to the output
  and writes `dossier.json`, exactly as the kit's starter does.

## make.fun context

Built as an entry for the make.fun bounty **"Make the best space exploration game"**
(December 2026, $100 prize pool, 50 paid places). The entry was built by an AI coding
agent, submitted, and its final phase finished. The competition closed on 7 December 2026;
the final leaderboard was still blind — not yet published — when this repository was
uploaded, so no final placement is claimed here. The game, screenshots, and source in this
repo are exactly what was entered.
