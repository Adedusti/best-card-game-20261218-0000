# Ember & Tide — Duel of the Twin Currents

An original lane-duel card game for the browser: pick a deck (Ember, Tide or
Grove), summon creatures into three elemental lanes, bend the counter-cycle
(Ember burns Grove, Grove drinks Tide, Tide douses Ember), and bring the
rival duelist from 20 life to zero before they do the same to you.

![competition](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/Adedusti/best-card-game-20261218-0000/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/Adedusti/best-card-game-20261218-0000/reward.svg)

Entered in the make.fun bounty
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

## Play

Open `game/index.html` in desktop Chrome — no build step, no network.
Mouse: click a hand card, then a glowing lane (or target). Keyboard:
`1`–`8` select a hand card, `Q`/`W`/`E` play it to a lane, `Space` ends
the turn, `H` help, `P` pause, `M` mute.

## Layout

- `game/` — the static game (HTML, CSS, ES modules under `game/src/`)
- `screenshots/` — renders of the game itself
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `shots.json` — the screenshot scenes used to capture `screenshots/`

Run the hand-in locally with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

MIT licensed — see `LICENSE`.
