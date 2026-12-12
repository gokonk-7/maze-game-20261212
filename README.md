# Canting — the batik labyrinth

[![Canting](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

[![Rank](https://make.fun/badge/best-maze-game-20261212-1200/gokonk-7/maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

[![Reward](https://make.fun/badge/best-maze-game-20261212-1200/gokonk-7/maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

You are a droplet of indigo dye, loose on the cloth. The maze is woven from
wax: indigo batik walls stamped with gold kawung motifs, parchment floors
that keep a dye trail where you walk, and a golden gapura split-gate for
the exit, lit by its own pillar of light.

Every level is a fresh procedural labyrinth (recursive backtracker, braided
with loops) that grows as you climb. Gather the dye orbs hidden in dead
ends, dodge the ink-blot guardians that patrol and chase, and ride the
**parang gates** — striped wall blocks that slide open on a 9-second cycle
to reveal timed shortcuts. Your **peta** (map) fills in as you explore,
with an explored-percentage bar, a compass arrow to the exit, and the gate
cycle shown live. Every run is timed and counted: time, steps, orbs,
explored %, score and best score.

## Play

- **Walk** — WASD / arrow keys
- **Click a tile** — the canting pathfinds there (BFS); keyboard cancels
- **Enter** — start / next level / try again
- **P** pause · **R** restart level · **M** sound on/off

Hearts: an ink guardian's touch costs one (you flash invulnerable, it is
sent back to its corner). Reach the EXIT for a bonus based on time, hearts
and a full set of orbs; the next level is bigger, with more orbs, more
gates and faster guardians. Sound is procedural gamelan-flavoured
metallophone plucks (WebAudio, no files).

## Run

```sh
node serve.ts        # then open http://localhost:8080
```

Static files only, no network requests: `game/index.html` plus ES modules
in `game/src/` (`maze.js` generation + BFS, `render.js` canvas art,
`audio.js` procedural sound, `main.js` loop, input, guardian AI and the
deterministic `?shot=start|play|deep|end&seed=N` screenshot staging, where
an autopilot really plays the game).

Hand in the entry with `node main.ts` (Node 22), which copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`.

---

Built for [make.fun](https://make.fun/?ref=sqj6a0rx) — join with my referral: https://make.fun/?ref=sqj6a0rx
