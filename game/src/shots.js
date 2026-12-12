// shots.js — fixed states for the four screenshots (?shot=title|play|gate|win,
// plus fail for testing the fail screen). Every state is one the real game
// can reach; these presets only fast-forward to it, and the renderer draws
// exactly what a player would see. Mazes are seeded, so shots are stable.

import { bfsDistances, canStep, DIRS } from './maze.js';

// Mark every cell within `radius` walkable steps of (cx, cy) as explored.
function exploreAround(game, cx, cy, radius) {
  const dist = bfsDistances(game.maze, cx, cy);
  for (let y = 0; y < game.maze.rows; y++) {
    for (let x = 0; x < game.maze.cols; x++) {
      if (dist[y][x] <= radius) game.explored.add(`${x},${y}`);
    }
  }
}

function placePlayer(game, x, y) {
  game.player.fx = x;
  game.player.fy = y;
  game.player.tx = x;
  game.player.ty = y;
  game.player.cell = { x, y };
  game.path = [];
  game.pathTarget = null;
}

export function applyShot(game, shot, setupLevel) {
  if (shot === 'title') {
    setupLevel(0);
    exploreAround(game, 0, 0, 12);
    exploreAround(game, 7, 5, 5);
    game.bestTotal = 2140;
    game.screen = 'title';
  } else if (shot === 'play') {
    setupLevel(1);
    // Mid-run: a good way in, two embers already pocketed, wisps about.
    const mid = { x: 9, y: 6 };
    placePlayer(game, mid.x, mid.y);
    exploreAround(game, 0, 0, 13);
    exploreAround(game, mid.x, mid.y, 4);
    exploreAround(game, game.maze.cols - 1, game.maze.rows - 1, 1);
    let taken = 0;
    for (const ember of game.embers) {
      if (taken < 2) {
        ember.taken = true;
        taken++;
      }
    }
    game.embersGot = taken;
    game.steps = 41;
    game.score = taken * 100;
    game.timeLeft = 83;
    if (game.wisps[0]) { game.wisps[0].fx = 12; game.wisps[0].fy = 8; game.wisps[0].tx = 12; game.wisps[0].ty = 8; }
    if (game.wisps[1]) { game.wisps[1].fx = 5; game.wisps[1].fy = 11; game.wisps[1].tx = 5; game.wisps[1].ty = 11; }
    game.screen = 'play';
  } else if (shot === 'gate') {
    setupLevel(0);
    // All embers found, the golden gate open, the firefly at its door.
    for (const ember of game.embers) ember.taken = true;
    game.embersGot = game.embers.length;
    game.gateOpen = true;
    exploreAround(game, 0, 0, 60);
    exploreAround(game, game.maze.cols - 1, game.maze.rows - 1, 3);
    const gx = game.maze.cols - 1;
    const gy = game.maze.rows - 1;
    // Stand on a cell that walks into the gate, one step from the exit.
    const door = DIRS.map((d) => ({ x: gx + d.dx, y: gy + d.dy, dir: d })).find(
      (n) => n.x >= 0 && n.y >= 0 && n.x < game.maze.cols && n.y < game.maze.rows &&
        canStep(game.maze, n.x, n.y, { dx: -n.dir.dx, dy: -n.dir.dy, wall: n.dir.opposite }),
    );
    placePlayer(game, door ? door.x : gx, door ? door.y : gy);
    game.steps = 87;
    game.score = 5 * 100;
    game.timeLeft = 23;
    game.screen = 'play';
  } else if (shot === 'win') {
    setupLevel(2);
    game.totalTime = 284;
    game.totalSteps = 231;
    game.totalEmbers = 15;
    game.score = 2140;
    game.newBest = true;
    game.screen = 'win';
  } else if (shot === 'fail') {
    setupLevel(1);
    game.embersGot = 3;
    game.steps = 96;
    game.score = 310;
    game.timeLeft = 0;
    exploreAround(game, 0, 0, 12);
    game.screen = 'fail';
  }
}
