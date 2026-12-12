[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![make.fun rank](https://make.fun/badge/best-maze-game-20261212-1200/zzz134679/maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![make.fun reward](https://make.fun/badge/best-maze-game-20261212-1200/zzz134679/maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# 萤火迷宫 — Firefly Maze

An original maze game for the make.fun bounty
[Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).
You are a little firefly carrying a lantern through a pitch-dark maze: your
light only reaches a few steps, the map fills in as you explore, and five
embers in each maze must be found before the golden exit gate will open.
Three mazes grow larger and darker, the clock runs down, and shadow wisps
drift the corridors — let one touch you and it steals 8 seconds and sends
you back to the entrance.

## How to play

Serve `game/` with any static HTTP server and open `game/index.html` in a
desktop browser — the game runs fully offline, no network requests:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

- **Move:** WASD or arrow keys (smooth step-by-step walking); click any maze
  cell to walk there by the shortest route
- **Goal:** collect all 5 embers in the maze (+100 points and +6 seconds
  each) to light the golden exit gate, then reach it before the clock runs out
- **Wisps:** from level 2, shadow wisps patrol the corridors — a touch costs
  8 seconds and returns you to the entrance
- **Levels:** 3 mazes (15×11 in 90s, 21×15 in 120s, 27×19 in 150s); clearing
  a level banks the remaining seconds as bonus points
- **Keys:** Enter to start / continue, R to retry a level, P to pause,
  M to mute

## What's inside

- `game/index.html` + `game/src/*.js` — the whole game, plain canvas, no
  libraries, no assets: `config.js` (levels, tuning, palette), `maze.js`
  (recursive-backtracker generation + BFS pathfinding), `input.js` (keyboard
  + mouse), `audio.js` (synthesized WebAudio blips), `render.js` (dark maze,
  lantern light, minimap, HUD, screens), `shots.js` (`?shot=` states for
  screenshots), `main.js` (state machine + game loop)
- `screenshots/` — four real renders of the game in a browser: title,
  mid-run, the open gate, victory
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`

## License

MIT — see [LICENSE](LICENSE).
