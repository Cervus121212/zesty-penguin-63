# Stadium Strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Cervus121212/zesty-penguin-63/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Cervus121212/zesty-penguin-63/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 5-a-side football game under the lights, built for the [make.fun
"Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600). You play the **Ember Foxes** (red)
against the **Azure Wolves** (blue) in a 3-minute match: dribble, pass,
charge a shot, beat the keeper — and do it again after the whistle.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with
`node serve.ts` and open http://localhost:8080).

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move your player (gold ring) |
| Shift | Sprint (drains stamina, shown bottom-left) |
| Space (hold, then release) | Charge a shot, then shoot — longer hold, harder shot |
| X | Pass to the best-placed team-mate |
| Mouse click | Pass the ball toward that spot |
| P / Esc | Pause |

Goals trigger a celebration with confetti and a roaring crowd, then a
kickoff for the team that conceded. The scoreboard up top shows the score
and the match clock; at full time you get the result plus shots,
shots on target, passes and possession for both teams. Press Space to
play again.

## What is inside

- `game/index.html` — the page, nothing but a canvas and one module script.
- `game/src/config.js` — every tuning number and colour in one place.
- `game/src/world.js` — the match: players, ball physics, dribbling,
  passing, charged shots, tackles, keeper saves, goals, kickoffs, the
  clock and the stats. No drawing, no browser.
- `game/src/render.js` — every pixel: stadium, crowd, striped pitch and
  markings, goals, players, ball, particles, scoreboard and all screens.
- `game/src/input.js` — keyboard and mouse, with one-shot presses queued.
- `game/src/audio.js` — all sound synthesised with WebAudio (whistle,
  kicks, crowd roar). No audio files.
- `game/src/shots.js` — the screenshot scenes (`?shot=start|play|goal|end`)
  and the autopilot that plays the Foxes for them.
- `game/src/main.js` — boot and the fixed-step game loop.
- `game/src/random.js` — a seeded RNG, so a seed replays the same match.

Everything is original: the teams, names, art and sounds are made for this
game. No network requests — every file the game loads sits under `game/`.

## Screenshots

`screenshots/` holds four real renders of the game (title, open play, a
goal celebration, full time), taken with `node ../cdp-shot.mjs` from
`shots.json`. `main.ts` hands the game in: it copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json`.

## License

MIT — see `LICENSE`.
