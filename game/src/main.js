// main.js — the state machine and the game loop of Firefly Maze.
// Screens: title -> play -> clear -> play ... -> win, or play -> fail.
// The rules live here; render.js only draws, maze.js only builds mazes.

import { LEVELS, VIEW_W, VIEW_H, MAZE_X, MAZE_Y, MAZE_W, MAZE_H, PLAYER_SPEED, WISP_SPEED, EMBER_SCORE, EMBER_TIME_BONUS, WISP_TIME_COST, CLEAR_TIME_RATE, LANTERN_RADIUS_CELLS } from './config.js';
import { generateMaze, canStep, bfsDistances, findPath, pickEmberSpots, DIRS } from './maze.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { Sound } from './audio.js';
import { applyShot } from './shots.js';

const BEST_KEY = 'firefly-maze-best';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const input = new Input(canvas);
const renderer = new Renderer(canvas);
const sound = new Sound();

const game = {
  screen: 'title',
  paused: false,
  levelIndex: 0,
  level: LEVELS[0],
  maze: null,
  embers: [],
  embersGot: 0,
  gateOpen: false,
  player: { fx: 0, fy: 0, tx: 0, ty: 0, cell: { x: 0, y: 0 } },
  path: [],
  pathTarget: null,
  wisps: [],
  explored: new Set(),
  timeLeft: 0,
  steps: 0,
  score: 0,
  lastBonus: 0,
  totalTime: 0,
  totalSteps: 0,
  totalEmbers: 0,
  particles: [],
  flashText: '',
  flashUntil: 0,
  muted: false,
  bestTotal: null,
  newBest: false,
};

function loadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    game.bestTotal = raw == null ? null : Number(raw);
  } catch {
    game.bestTotal = null;
  }
}

function saveBest() {
  try {
    window.localStorage.setItem(BEST_KEY, String(game.bestTotal));
  } catch {
    // Private mode or blocked storage: the record just doesn't persist.
  }
}

// Mark the cells the lantern reaches from the player's cell as explored.
function revealAroundPlayer() {
  const px = Math.round(game.player.fx);
  const py = Math.round(game.player.fy);
  const dist = bfsDistances(game.maze, px, py);
  for (let y = 0; y < game.maze.rows; y++) {
    for (let x = 0; x < game.maze.cols; x++) {
      if (dist[y][x] <= LANTERN_RADIUS_CELLS + 0.5) game.explored.add(`${x},${y}`);
    }
  }
}

function spawnWisps() {
  game.wisps = [];
  const dist = bfsDistances(game.maze, 0, 0);
  let guard = 0;
  while (game.wisps.length < game.level.wisps && guard < 500) {
    guard++;
    const x = Math.floor(Math.random() * game.maze.cols);
    const y = Math.floor(Math.random() * game.maze.rows);
    if (dist[y][x] < 10) continue;
    if (game.wisps.some((w) => Math.abs(w.fx - x) + Math.abs(w.fy - y) < 5)) continue;
    game.wisps.push({ fx: x, fy: y, tx: x, ty: y, phase: Math.random() * Math.PI * 2 });
  }
}

function setupLevel(index) {
  game.levelIndex = index;
  game.level = LEVELS[index];
  game.maze = generateMaze(game.level.cols, game.level.rows, 1000 + index * 77);
  game.embers = pickEmberSpots(game.maze, game.level.embers, 500 + index * 31);
  game.embersGot = 0;
  game.gateOpen = false;
  game.player = { fx: 0, fy: 0, tx: 0, ty: 0, cell: { x: 0, y: 0 } };
  game.path = [];
  game.pathTarget = null;
  game.explored = new Set();
  game.timeLeft = game.level.time;
  game.steps = 0;
  game.particles = [];
  game.flashText = '';
  game.paused = false;
  revealAroundPlayer();
  spawnWisps();
}

function startRun() {
  game.score = 0;
  game.totalTime = 0;
  game.totalSteps = 0;
  game.totalEmbers = 0;
  game.newBest = false;
  setupLevel(0);
  game.screen = 'play';
}

function nextLevel() {
  setupLevel(game.levelIndex + 1);
  game.screen = 'play';
}

function burst(fx, fy, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.4 + Math.random() * 1.2;
    game.particles.push({
      fx, fy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color,
      born: performance.now(),
      life: 500 + Math.random() * 400,
    });
  }
}

function flash(text, seconds = 1.6) {
  game.flashText = text;
  game.flashUntil = performance.now() + seconds * 1000;
}

function onEnterCell(x, y) {
  game.steps++;
  revealAroundPlayer();
  const ember = game.embers.find((e) => !e.taken && e.x === x && e.y === y);
  if (ember) {
    ember.taken = true;
    game.embersGot++;
    game.score += EMBER_SCORE;
    game.timeLeft += EMBER_TIME_BONUS;
    sound.pickup();
    burst(x, y, '#ff9f43');
    if (game.embersGot === game.embers.length) {
      game.gateOpen = true;
      sound.gateOpen();
      flash('出口点亮了！');
      burst(game.maze.cols - 1, game.maze.rows - 1, '#ffd166', 16);
    }
  }
  if (game.gateOpen && x === game.maze.cols - 1 && y === game.maze.rows - 1) {
    clearLevel();
  }
}

function clearLevel() {
  const bonus = Math.max(0, Math.ceil(game.timeLeft)) * CLEAR_TIME_RATE;
  game.lastBonus = bonus;
  game.score += bonus;
  game.totalTime += Math.round(game.level.time - game.timeLeft);
  game.totalSteps += game.steps;
  game.totalEmbers += game.embersGot;
  game.path = [];
  game.pathTarget = null;
  if (game.levelIndex >= LEVELS.length - 1) {
    game.newBest = game.bestTotal == null || game.score > game.bestTotal;
    if (game.newBest) {
      game.bestTotal = game.score;
      saveBest();
    }
    game.screen = 'win';
    sound.win();
  } else {
    game.screen = 'clear';
    sound.levelClear();
  }
}

function failLevel() {
  game.screen = 'fail';
  game.path = [];
  game.pathTarget = null;
  sound.fail();
}

function wispCatchesPlayer() {
  game.timeLeft -= WISP_TIME_COST;
  sound.wispHit();
  flash(`影雾缠身　−${WISP_TIME_COST} 秒！`);
  burst(game.player.fx, game.player.fy, '#b388ff', 14);
  game.player = { fx: 0, fy: 0, tx: 0, ty: 0, cell: { x: 0, y: 0 } };
  game.path = [];
  game.pathTarget = null;
  revealAroundPlayer();
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    failLevel();
  }
}

function moveWisp(wisp, dt) {
  const dx = wisp.tx - wisp.fx;
  const dy = wisp.ty - wisp.fy;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.02) {
    // Arrived: pick a random walkable neighbour to drift to next.
    const options = DIRS.filter((d) => canStep(game.maze, wisp.tx, wisp.ty, d));
    if (options.length > 0) {
      const pick = options[Math.floor(Math.random() * options.length)];
      wisp.tx += pick.dx;
      wisp.ty += pick.dy;
    }
    return;
  }
  const step = Math.min(dist, WISP_SPEED * dt);
  wisp.fx += (dx / dist) * step;
  wisp.fy += (dy / dist) * step;
}

function tryWalkDirection(dir) {
  const px = Math.round(game.player.fx);
  const py = Math.round(game.player.fy);
  const d = DIRS.find((o) => o.dx === dir.dx && o.dy === dir.dy);
  if (!d || !canStep(game.maze, px, py, d)) {
    // A wall bump is a thud, not a buzz: at most one every 200 ms.
    const now = performance.now();
    if (d && now - (game.lastBump || 0) > 200) {
      game.lastBump = now;
      sound.bump();
    }
    return;
  }
  game.path = [];
  game.pathTarget = null;
  game.player.tx = px + d.dx;
  game.player.ty = py + d.dy;
}

function update(dt) {
  if (game.screen !== 'play' || game.paused) return;
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    failLevel();
    return;
  }

  const p = game.player;
  const arrived = Math.abs(p.fx - p.tx) < 0.001 && Math.abs(p.fy - p.ty) < 0.001;
  if (arrived) {
    p.fx = p.tx;
    p.fy = p.ty;
    if (game.path.length > 0) {
      const next = game.path.shift();
      p.tx = next.x;
      p.ty = next.y;
      if (game.path.length === 0) game.pathTarget = null;
    } else {
      const dir = input.heldDirection();
      if (dir) tryWalkDirection(dir);
    }
  } else {
    const dx = p.tx - p.fx;
    const dy = p.ty - p.fy;
    const dist = Math.hypot(dx, dy);
    const step = Math.min(dist, PLAYER_SPEED * dt);
    p.fx += (dx / dist) * step;
    p.fy += (dy / dist) * step;
    if (Math.abs(p.fx - p.tx) < 0.001 && Math.abs(p.fy - p.ty) < 0.001) {
      p.fx = p.tx;
      p.fy = p.ty;
      // The logical cell changes only on arrival, never mid-cell: rounding
      // the position while walking would fire the enter-cell rules early.
      if (p.cell.x !== p.tx || p.cell.y !== p.ty) {
        p.cell = { x: p.tx, y: p.ty };
        onEnterCell(p.tx, p.ty);
      }
    }
  }

  for (const wisp of game.wisps) {
    moveWisp(wisp, dt);
    const wx = Math.round(wisp.fx);
    const wy = Math.round(wisp.fy);
    if (wx === Math.round(p.fx) && wy === Math.round(p.fy) && game.screen === 'play') {
      wispCatchesPlayer();
    }
  }

  const now = performance.now();
  game.particles = game.particles.filter((pt) => now - pt.born < pt.life);
}

function handleClick(click) {
  if (!click) return;
  if (game.screen === 'title') {
    sound.ensure();
    startRun();
    return;
  }
  if (game.screen === 'clear') {
    nextLevel();
    return;
  }
  if (game.screen === 'win') {
    startRun();
    return;
  }
  if (game.screen === 'fail') {
    setupLevel(game.levelIndex);
    game.screen = 'play';
    return;
  }
  if (game.screen !== 'play' || game.paused) return;
  // Click inside the maze: walk there by the shortest route.
  if (click.x < MAZE_X || click.y < MAZE_Y || click.x > MAZE_X + MAZE_W || click.y > MAZE_Y + MAZE_H) return;
  const { cs, ox, oy } = renderer.mazeOrigin(game.maze);
  const tx = Math.floor((click.x - ox) / cs);
  const ty = Math.floor((click.y - oy) / cs);
  if (tx < 0 || ty < 0 || tx >= game.maze.cols || ty >= game.maze.rows) return;
  const px = Math.round(game.player.fx);
  const py = Math.round(game.player.fy);
  if (tx === px && ty === py) return;
  const path = findPath(game.maze, px, py, tx, ty);
  if (path.length > 0) {
    game.path = path;
    game.pathTarget = { x: tx, y: ty };
    sound.ensure();
  }
}

input.onKey = (code) => {
  if (code === 'KeyM') {
    game.muted = sound.toggleMute();
    return;
  }
  if (game.screen === 'title' && (code === 'Enter' || code === 'Space')) {
    sound.ensure();
    startRun();
  } else if (game.screen === 'clear' && (code === 'Enter' || code === 'Space')) {
    nextLevel();
  } else if (game.screen === 'win' && (code === 'Enter' || code === 'Space')) {
    startRun();
  } else if (game.screen === 'fail' && (code === 'KeyR' || code === 'Enter' || code === 'Space')) {
    setupLevel(game.levelIndex);
    game.screen = 'play';
  } else if (game.screen === 'play') {
    if (code === 'KeyR') {
      setupLevel(game.levelIndex);
    } else if (code === 'KeyP') {
      game.paused = !game.paused;
    }
  }
};

loadBest();
setupLevel(0);
game.screen = 'title';

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) applyShot(game, shot, setupLevel);

// Screenshot export (dev hook, only with ?save=<name> in the URL): redraw the
// canvas in this same task and post its pixels to the local shot server, so
// screenshots/ holds real renders of this code in a browser. The shipped game
// never calls this on its own: without ?save= the hook is inert.
const saveName = new URLSearchParams(window.location.search).get('save');
if (saveName) {
  setTimeout(() => {
    renderer.draw(game, performance.now());
    canvas.toBlob((blob) => {
      if (!blob) return;
      fetch(`http://127.0.0.1:8090/save?name=${encodeURIComponent(saveName)}`, {
        method: 'POST',
        body: blob,
      }).catch(() => {});
    }, 'image/png');
  }, 900);
}

// Test handle (only with ?debug=1 in the URL): lets an automated browser
// playtest read the maze and the run state. Never present in normal play.
if (new URLSearchParams(window.location.search).get('debug') === '1') {
  window.__firefly = game;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleClick(input.takeClick());
  update(dt);
  renderer.draw(game, now);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
