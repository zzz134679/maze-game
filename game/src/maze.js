// maze.js — maze generation (recursive backtracker) and grid pathfinding (BFS).
// A maze is a grid of cells; each cell holds walls on its north/east/south/west
// sides. The generator carves a perfect maze (exactly one route between any two
// cells), so every ember and the exit are always reachable.

export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 4;
export const WEST = 8;
export const DIRS = [
  { dx: 0, dy: -1, wall: NORTH, opposite: SOUTH },
  { dx: 1, dy: 0, wall: EAST, opposite: WEST },
  { dx: 0, dy: 1, wall: SOUTH, opposite: NORTH },
  { dx: -1, dy: 0, wall: WEST, opposite: EAST },
];

// Mulberry32: a tiny seeded PRNG so a level number always deals the same maze.
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Carve a perfect maze of cols x rows. Returns { cols, rows, walls } where
// walls[y][x] is a bitmask of the walls still standing around that cell.
export function generateMaze(cols, rows, seed) {
  const random = makeRandom(seed);
  const walls = Array.from({ length: rows }, () => new Array(cols).fill(NORTH | EAST | SOUTH | WEST));
  const seen = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const stack = [{ x: 0, y: 0 }];
  seen[0][0] = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny][nx];
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[Math.floor(random() * options.length)];
    const nx = cur.x + pick.dx;
    const ny = cur.y + pick.dy;
    walls[cur.y][cur.x] &= ~pick.wall;
    walls[ny][nx] &= ~pick.opposite;
    seen[ny][nx] = true;
    stack.push({ x: nx, y: ny });
  }
  return { cols, rows, walls };
}

// Can you walk from (x, y) one step in direction d without crossing a wall?
export function canStep(maze, x, y, d) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return false;
  return (maze.walls[y][x] & d.wall) === 0;
}

// Manhattan distance through the maze from (sx, sy) to every cell, by BFS.
// Unreachable cells stay Infinity (never happens in a perfect maze).
export function bfsDistances(maze, sx, sy) {
  const dist = Array.from({ length: maze.rows }, () => new Array(maze.cols).fill(Infinity));
  const queue = [{ x: sx, y: sy }];
  dist[sy][sx] = 0;
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if ((maze.walls[cur.y][cur.x] & d.wall) !== 0) continue;
      if (dist[ny][nx] !== Infinity) continue;
      dist[ny][nx] = dist[cur.y][cur.x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// The shortest walkable route from (sx, sy) to (tx, ty), as a list of cells
// to step through (not counting the start). Empty when already there.
export function findPath(maze, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const dist = bfsDistances(maze, tx, ty);
  if (dist[sy][sx] === Infinity) return [];
  const path = [];
  let x = sx;
  let y = sy;
  while (!(x === tx && y === ty)) {
    for (const d of DIRS) {
      const nx = x + d.dx;
      const ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if ((maze.walls[y][x] & d.wall) !== 0) continue;
      if (dist[ny][nx] === dist[y][x] - 1) {
        path.push({ x: nx, y: ny });
        x = nx;
        y = ny;
        break;
      }
    }
  }
  return path;
}

// Pick ember spots: far from the entrance, spread apart from each other, so
// collecting them means crossing the maze instead of hugging the start.
export function pickEmberSpots(maze, count, seed) {
  const random = makeRandom(seed ^ 0x9e3779b9);
  const dist = bfsDistances(maze, 0, 0);
  const exit = { x: maze.cols - 1, y: maze.rows - 1 };
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < 4000) {
    guard++;
    const x = Math.floor(random() * maze.cols);
    const y = Math.floor(random() * maze.rows);
    if (x === 0 && y === 0) continue;
    if (x === exit.x && y === exit.y) continue;
    if (dist[y][x] < 6) continue;
    if (spots.some((s) => Math.abs(s.x - x) + Math.abs(s.y - y) < 4)) continue;
    spots.push({ x, y });
  }
  return spots;
}
