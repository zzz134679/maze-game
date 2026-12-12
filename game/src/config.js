// config.js — every tunable number and colour of Firefly Maze in one place.
// Levels grow for a reason: a bigger maze, a longer clock, more wisps.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const MAZE_X = 24;
export const MAZE_Y = 24;
export const MAZE_W = 872;
export const MAZE_H = 672;
export const PANEL_X = 920;
export const PANEL_W = 336;

// One level: maze size in cells, countdown seconds, wisps on patrol, embers to find.
export const LEVELS = [
  { cols: 15, rows: 11, time: 90, wisps: 0, embers: 5, name: '第一关 · 萤火初醒' },
  { cols: 21, rows: 15, time: 120, wisps: 2, embers: 5, name: '第二关 · 雾影回廊' },
  { cols: 27, rows: 19, time: 150, wisps: 3, embers: 5, name: '第三关 · 深渊长廊' },
];

export const EMBER_SCORE = 100;
export const EMBER_TIME_BONUS = 6; // seconds added when an ember is picked up
export const WISP_TIME_COST = 8; // seconds lost when a wisp catches you
export const CLEAR_TIME_RATE = 10; // score per second left when a level is cleared
export const PLAYER_SPEED = 6.5; // cells per second while walking
export const LANTERN_RADIUS_CELLS = 3.8; // how far the lantern light reaches
export const WISP_SPEED = 1.6; // cells per second while patrolling

export const COLORS = {
  bg: '#070b1a',
  panel: '#0d1330',
  panelLine: '#232c5c',
  floor: '#141a38',
  floorSeen: '#242c5c',
  floorLit: '#2a3468',
  wall: '#0a0e24',
  wallTop: '#3d4a8f',
  wallSide: '#1c2450',
  unexplored: '#04060f',
  text: '#e8ecff',
  dim: '#8b93c4',
  gold: '#ffd166',
  goldDeep: '#f4a259',
  ember: '#ff9f43',
  emberCore: '#ffe08a',
  player: '#ffd166',
  playerCore: '#fff3c4',
  wisp: '#b388ff',
  wispCore: '#e3d0ff',
  danger: '#ff5d73',
  ok: '#7ee787',
};
