// render.js — everything the eye sees: the dark maze, the lantern light,
// the firefly, embers, the golden gate, wisps, the filling minimap, the HUD
// and the title / clear / win / fail screens. It only draws; main.js owns
// the rules. Canvas is 1280x720 and is scaled by CSS to fit the window.

import { COLORS, MAZE_X, MAZE_Y, MAZE_W, MAZE_H, PANEL_X, PANEL_W, VIEW_W, VIEW_H, LANTERN_RADIUS_CELLS } from './config.js';
import { bfsDistances } from './maze.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  cellSize(maze) {
    return Math.min(MAZE_W / maze.cols, MAZE_H / maze.rows);
  }

  mazeOrigin(maze) {
    const cs = this.cellSize(maze);
    return {
      cs,
      ox: MAZE_X + (MAZE_W - maze.cols * cs) / 2,
      oy: MAZE_Y + (MAZE_H - maze.rows * cs) / 2,
    };
  }

  cellCenter(maze, fx, fy) {
    const { cs, ox, oy } = this.mazeOrigin(maze);
    return { x: ox + (fx + 0.5) * cs, y: oy + (fy + 0.5) * cs };
  }

  // Lit cells: walkable distance from the player, so light follows corridors.
  litDistances(game) {
    const px = Math.round(game.player.fx);
    const py = Math.round(game.player.fy);
    return bfsDistances(game.maze, px, py);
  }

  draw(game, now) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    this.drawMaze(game, now);
    this.drawPanel(game, now);
    if (game.screen === 'title') this.drawTitle(game);
    else if (game.screen === 'clear') this.drawLevelClear(game);
    else if (game.screen === 'win') this.drawWin(game);
    else if (game.screen === 'fail') this.drawFail(game);
    else if (game.paused) this.drawPaused(game);
    if (game.flashText && now < game.flashUntil) this.drawFlash(game, now);
  }

  drawMaze(game, now) {
    const ctx = this.ctx;
    const maze = game.maze;
    const { cs, ox, oy } = this.mazeOrigin(maze);
    const lit = this.litDistances(game);
    const R = LANTERN_RADIUS_CELLS;

    // Floor: black where never seen, dim where explored, bright where lit.
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const key = `${x},${y}`;
        if (!game.explored.has(key)) continue;
        const d = lit[y][x];
        const isLit = d <= R;
        ctx.fillStyle = isLit ? COLORS.floorLit : COLORS.floorSeen;
        ctx.fillRect(ox + x * cs, oy + y * cs, cs, cs);
        // A faint grid so corridors read at a glance.
        ctx.strokeStyle = 'rgba(120,140,220,0.10)';
        ctx.lineWidth = 1;
        ctx.strokeRect(ox + x * cs + 0.5, oy + y * cs + 0.5, cs - 1, cs - 1);
      }
    }

    // Walls: bright tops where lit, dark silhouettes where only explored.
    ctx.lineWidth = Math.max(2, cs * 0.09);
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const key = `${x},${y}`;
        if (!game.explored.has(key)) continue;
        const w = maze.walls[y][x];
        const isLit = lit[y][x] <= R;
        ctx.strokeStyle = isLit ? COLORS.wallTop : COLORS.wallSide;
        const x0 = ox + x * cs;
        const y0 = oy + y * cs;
        ctx.beginPath();
        if (w & 1) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cs, y0); }
        if (w & 2) { ctx.moveTo(x0 + cs, y0); ctx.lineTo(x0 + cs, y0 + cs); }
        if (w & 4) { ctx.moveTo(x0, y0 + cs); ctx.lineTo(x0 + cs, y0 + cs); }
        if (w & 8) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cs); }
        ctx.stroke();
      }
    }

    // The golden gate: always marked by a pillar of light, even in the dark.
    const gate = this.cellCenter(maze, maze.cols - 1, maze.rows - 1);
    const gateSeen = game.explored.has(`${maze.cols - 1},${maze.rows - 1}`);
    const pulse = 0.55 + 0.25 * Math.sin(now / 350);
    const grad = ctx.createLinearGradient(gate.x, gate.y - cs * 4, gate.x, gate.y + cs);
    grad.addColorStop(0, 'rgba(255,209,102,0)');
    grad.addColorStop(1, `rgba(255,209,102,${game.gateOpen ? 0.5 * pulse + 0.3 : 0.28 * pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(gate.x - cs * 0.4, gate.y - cs * 4, cs * 0.8, cs * 5);
    if (gateSeen || game.gateOpen) this.drawGate(game, gate, cs, now);

    // Embers: bright where lit, a dim glow where only explored.
    for (const ember of game.embers) {
      if (ember.taken) continue;
      const key = `${ember.x},${ember.y}`;
      if (!game.explored.has(key)) continue;
      const c = this.cellCenter(maze, ember.x, ember.y);
      const isLit = lit[ember.y][ember.x] <= R;
      const r = cs * (0.16 + 0.05 * Math.sin(now / 240 + ember.x));
      const glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, cs * 0.7);
      glow.addColorStop(0, isLit ? 'rgba(255,159,67,0.85)' : 'rgba(255,159,67,0.3)');
      glow.addColorStop(1, 'rgba(255,159,67,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(c.x, c.y, cs * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.emberCore;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wisps: smoky violet drifters, visible where the lantern has been.
    for (const wisp of game.wisps) {
      const key = `${Math.round(wisp.fx)},${Math.round(wisp.fy)}`;
      if (!game.explored.has(key) && lit[Math.round(wisp.fy)][Math.round(wisp.fx)] > R) continue;
      const c = this.cellCenter(maze, wisp.fx, wisp.fy);
      const wobble = Math.sin(now / 300 + wisp.phase) * cs * 0.08;
      const glow = ctx.createRadialGradient(c.x, c.y + wobble, 0, c.x, c.y + wobble, cs * 0.9);
      glow.addColorStop(0, 'rgba(179,136,255,0.75)');
      glow.addColorStop(1, 'rgba(179,136,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(c.x, c.y + wobble, cs * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.wispCore;
      ctx.beginPath();
      ctx.arc(c.x, c.y + wobble, cs * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // The firefly, with its warm lantern glow.
    const p = this.cellCenter(maze, game.player.fx, game.player.fy);
    const lamp = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, cs * R);
    lamp.addColorStop(0, 'rgba(255,209,102,0.34)');
    lamp.addColorStop(0.55, 'rgba(255,180,90,0.13)');
    lamp.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.arc(p.x, p.y, cs * R, 0, Math.PI * 2);
    ctx.fill();
    const flap = Math.sin(now / 90) * cs * 0.16;
    ctx.fillStyle = 'rgba(232,236,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(p.x - cs * 0.16, p.y - cs * 0.22 + flap * 0.4, cs * 0.16, cs * 0.09, -0.5, 0, Math.PI * 2);
    ctx.ellipse(p.x + cs * 0.16, p.y - cs * 0.22 - flap * 0.4, cs * 0.16, cs * 0.09, 0.5, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, cs * 0.3);
    body.addColorStop(0, COLORS.playerCore);
    body.addColorStop(1, COLORS.player);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, cs * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Click-to-move destination marker.
    if (game.pathTarget) {
      const t = this.cellCenter(maze, game.pathTarget.x, game.pathTarget.y);
      ctx.strokeStyle = 'rgba(255,209,102,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(t.x, t.y, cs * 0.3 + 2 * Math.sin(now / 200), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Sparkle particles (pickups, gate bursts).
    for (const pt of game.particles) {
      const age = (now - pt.born) / pt.life;
      if (age >= 1) continue;
      const c = this.cellCenter(maze, pt.fx, pt.fy);
      ctx.globalAlpha = 1 - age;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(c.x + pt.vx * age * cs, c.y + pt.vy * age * cs, cs * 0.08 * (1 - age * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Darkness beyond the lantern: a soft radial veil over the maze area.
    // Explored corridors stay faintly visible (the maze must read), while
    // the title screen lifts the veil so the maze shows behind the menu.
    const veilStrength = game.screen === 'title' ? 0.35 : 1;
    const veil = ctx.createRadialGradient(p.x, p.y, cs * (R * 0.55), p.x, p.y, cs * (R + 1.6));
    veil.addColorStop(0, 'rgba(4,6,15,0)');
    veil.addColorStop(0.6, `rgba(4,6,15,${0.22 * veilStrength})`);
    veil.addColorStop(1, `rgba(4,6,15,${0.55 * veilStrength})`);
    ctx.fillStyle = veil;
    ctx.fillRect(MAZE_X, MAZE_Y, MAZE_W, MAZE_H);

    // Frame around the maze.
    ctx.strokeStyle = COLORS.panelLine;
    ctx.lineWidth = 2;
    ctx.strokeRect(MAZE_X, MAZE_Y, MAZE_W, MAZE_H);
  }

  drawGate(game, gate, cs, now) {
    const ctx = this.ctx;
    const open = game.gateOpen;
    const bob = Math.sin(now / 400) * 2;
    ctx.save();
    ctx.translate(gate.x, gate.y + bob);
    ctx.strokeStyle = open ? COLORS.gold : '#8a6d2f';
    ctx.lineWidth = Math.max(3, cs * 0.1);
    ctx.beginPath();
    ctx.arc(0, 0, cs * 0.34, Math.PI, 0);
    ctx.moveTo(-cs * 0.34, 0);
    ctx.lineTo(-cs * 0.34, cs * 0.34);
    ctx.moveTo(cs * 0.34, 0);
    ctx.lineTo(cs * 0.34, cs * 0.34);
    ctx.stroke();
    if (open) {
      const inner = ctx.createRadialGradient(0, 0, 0, 0, 0, cs * 0.5);
      inner.addColorStop(0, 'rgba(255,240,180,0.95)');
      inner.addColorStop(1, 'rgba(255,209,102,0.15)');
      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.arc(0, 0, cs * 0.34, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLORS.gold;
      ctx.font = `bold ${Math.max(13, cs * 0.32)}px sans-serif`;
      ctx.textAlign = 'center';
      // Above the arch: the gate sits in the maze's far corner, so a label
      // below it would be clipped by the maze frame.
      ctx.fillText('出 口', 0, -cs * 0.55);
    } else {
      ctx.fillStyle = '#8a6d2f';
      ctx.font = `bold ${Math.max(12, cs * 0.3)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${game.embersGot}/${game.embers.length}`, 0, -cs * 0.55);
    }
    ctx.restore();
  }

  drawPanel(game, now) {
    const ctx = this.ctx;
    const x = PANEL_X;
    const w = PANEL_W;
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(x, MAZE_Y, w, MAZE_H);
    ctx.strokeStyle = COLORS.panelLine;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, MAZE_Y, w, MAZE_H);

    let y = MAZE_Y + 30;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('萤 火 迷 宫', x + 20, y);
    y += 30;
    ctx.fillStyle = COLORS.dim;
    ctx.font = '15px sans-serif';
    ctx.fillText(game.level.name, x + 20, y);

    // Countdown: big, red and pulsing when under 15 seconds.
    y += 54;
    const low = game.timeLeft <= 15 && game.screen === 'play';
    ctx.fillStyle = low ? COLORS.danger : COLORS.text;
    ctx.font = `bold ${low ? 44 + Math.sin(now / 150) * 2 : 44}px sans-serif`;
    const t = Math.max(0, Math.ceil(game.timeLeft));
    ctx.fillText(`${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, x + 20, y);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '13px sans-serif';
    ctx.fillText('剩余时间', x + 170, y - 18);

    y += 44;
    this.statRow(x + 20, y, '步 数', String(game.steps));
    y += 30;
    this.statRow(x + 20, y, '余 烬', `${game.embersGot} / ${game.embers.length}`);
    y += 30;
    this.statRow(x + 20, y, '分 数', String(game.score));
    y += 30;
    this.statRow(x + 20, y, '关 卡', `${game.levelIndex + 1} / 3`);

    // The map that fills as you go.
    y += 34;
    ctx.fillStyle = COLORS.dim;
    ctx.font = '13px sans-serif';
    ctx.fillText('已探索地图', x + 20, y);
    y += 10;
    this.drawMinimap(game, x + 20, y, w - 40, 168);
    y += 168 + 26;

    ctx.fillStyle = COLORS.dim;
    ctx.font = '14px sans-serif';
    const tips = ['WASD / 方向键：移动', '鼠标点击格子：自动走过去', '集齐 5 颗余烬，点亮出口金门', '影雾碰到你：−8 秒并回到入口', 'R：重开本关　P：暂停　M：静音'];
    for (const tip of tips) {
      ctx.fillText(tip, x + 20, y);
      y += 24;
    }
    if (game.muted) {
      ctx.fillStyle = COLORS.danger;
      ctx.fillText('已静音（M 恢复）', x + 20, y);
    }
  }

  statRow(x, y, label, value) {
    const ctx = this.ctx;
    ctx.fillStyle = COLORS.dim;
    ctx.font = '15px sans-serif';
    ctx.fillText(label, x, y);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(value, x + 82, y);
  }

  drawMinimap(game, x, y, w, h) {
    const ctx = this.ctx;
    const maze = game.maze;
    const cs = Math.min(w / maze.cols, h / maze.rows);
    const ox = x + (w - maze.cols * cs) / 2;
    const oy = y + (h - maze.rows * cs) / 2;
    ctx.fillStyle = '#04060f';
    ctx.fillRect(ox, oy, maze.cols * cs, maze.rows * cs);
    for (let my = 0; my < maze.rows; my++) {
      for (let mx = 0; mx < maze.cols; mx++) {
        if (!game.explored.has(`${mx},${my}`)) continue;
        ctx.fillStyle = COLORS.floorSeen;
        ctx.fillRect(ox + mx * cs, oy + my * cs, cs, cs);
      }
    }
    // Exit is always marked: the way out is worth finding, not hidden.
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(ox + (maze.cols - 1) * cs, oy + (maze.rows - 1) * cs, cs, cs);
    for (const ember of game.embers) {
      if (ember.taken) continue;
      if (!game.explored.has(`${ember.x},${ember.y}`)) continue;
      ctx.fillStyle = COLORS.ember;
      ctx.beginPath();
      ctx.arc(ox + (ember.x + 0.5) * cs, oy + (ember.y + 0.5) * cs, Math.max(2, cs * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const wisp of game.wisps) {
      ctx.fillStyle = COLORS.wisp;
      ctx.beginPath();
      ctx.arc(ox + (wisp.fx + 0.5) * cs, oy + (wisp.fy + 0.5) * cs, Math.max(2, cs * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = COLORS.playerCore;
    ctx.beginPath();
    ctx.arc(ox + (game.player.fx + 0.5) * cs, oy + (game.player.fy + 0.5) * cs, Math.max(3, cs * 0.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.panelLine;
    ctx.lineWidth = 1;
    ctx.strokeRect(ox, oy, maze.cols * cs, maze.rows * cs);
  }

  overlay() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4,6,15,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  centerText(text, y, font, color) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.fillText(text, VIEW_W / 2, y);
  }

  drawTitle(game) {
    this.overlay();
    this.centerText('萤 火 迷 宫', 250, 'bold 84px sans-serif', COLORS.gold);
    this.centerText('提灯穿过黑暗，集齐余烬，点亮出口', 310, '22px sans-serif', COLORS.text);
    this.centerText('WASD / 方向键移动 · 点击格子自动寻路 · 倒计时内通关', 360, '18px sans-serif', COLORS.dim);
    this.centerText('影雾会偷走你的时间，别让它碰到你', 392, '18px sans-serif', COLORS.dim);
    if (game.bestTotal != null) {
      this.centerText(`最佳总分：${game.bestTotal}`, 440, '18px sans-serif', COLORS.ok);
    }
    this.centerText('— 点击或按 Enter 开始 —', 500, 'bold 24px sans-serif', COLORS.playerCore);
  }

  drawLevelClear(game) {
    this.overlay();
    this.centerText(`第 ${game.levelIndex + 1} 关通过！`, 260, 'bold 56px sans-serif', COLORS.gold);
    this.centerText(`剩余时间 ${Math.max(0, Math.ceil(game.timeLeft))} 秒　＋${game.lastBonus} 分`, 330, '22px sans-serif', COLORS.text);
    this.centerText(`步数 ${game.steps}　·　余烬 ${game.embersGot}/${game.embers.length}　·　总分 ${game.score}`, 372, '20px sans-serif', COLORS.dim);
    this.centerText('— 点击或按 Enter 前往下一关 —', 450, 'bold 24px sans-serif', COLORS.playerCore);
  }

  drawWin(game) {
    this.overlay();
    this.centerText('迷 宫 点 亮 ！', 230, 'bold 72px sans-serif', COLORS.gold);
    this.centerText('三关全通，萤火照亮了整条长廊', 296, '22px sans-serif', COLORS.text);
    this.centerText(`总用时 ${game.totalTime}s　·　总步数 ${game.totalSteps}　·　余烬 ${game.totalEmbers}/15`, 350, '20px sans-serif', COLORS.text);
    this.centerText(`总 分　${game.score}`, 400, 'bold 34px sans-serif', COLORS.playerCore);
    if (game.newBest) this.centerText('★ 新纪录！★', 446, 'bold 22px sans-serif', COLORS.ok);
    else if (game.bestTotal != null) this.centerText(`最佳总分：${game.bestTotal}`, 446, '20px sans-serif', COLORS.dim);
    this.centerText('— 点击或按 Enter 再玩一次 —', 510, 'bold 24px sans-serif', COLORS.playerCore);
  }

  drawFail(game) {
    this.overlay();
    this.centerText('灯 油 耗 尽 ……', 260, 'bold 64px sans-serif', COLORS.danger);
    this.centerText(`第 ${game.levelIndex + 1} 关没能在时间内走出去`, 330, '22px sans-serif', COLORS.text);
    this.centerText(`余烬 ${game.embersGot}/${game.embers.length}　·　步数 ${game.steps}　·　总分 ${game.score}`, 372, '20px sans-serif', COLORS.dim);
    this.centerText('— 按 R 或点击，重开本关 —', 450, 'bold 24px sans-serif', COLORS.playerCore);
  }

  drawPaused() {
    this.overlay();
    this.centerText('已 暂 停', 340, 'bold 56px sans-serif', COLORS.text);
    this.centerText('按 P 继续', 400, '20px sans-serif', COLORS.dim);
  }

  drawFlash(game, now) {
    const ctx = this.ctx;
    const remain = (game.flashUntil - now) / 1000;
    ctx.globalAlpha = Math.min(1, remain * 2);
    ctx.fillStyle = COLORS.danger;
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.flashText, VIEW_W / 2, 120);
    ctx.globalAlpha = 1;
  }
}
