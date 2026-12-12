// All drawing: the maze by lantern-light, the filling map, and the run's ledger
// of time, steps, keys and oil. Nothing here changes the game state.

import { cellIndex } from "./maze.js";
import { exploredShare } from "./world.js";
import { RULES_TEXT } from "./levels.js";

export const VIEW = { width: 1280, height: 800, mazeX: 24, mazeY: 84, mazeW: 848, mazeH: 692, panelX: 896 };

const INK = "#efe3c2";
const DIM = "#9fb8b4";
const AMBER = "#ffb84d";
const GOLD = "#ffd76a";
const TEAL = "#57c8b4";

export function mazeGeometry(run) {
  const cell = Math.min(VIEW.mazeW / run.maze.cols, VIEW.mazeH / run.maze.rows);
  const w = cell * run.maze.cols;
  const h = cell * run.maze.rows;
  return {
    cell,
    ox: VIEW.mazeX + (VIEW.mazeW - w) / 2,
    oy: VIEW.mazeY + (VIEW.mazeH - h) / 2,
    w, h,
  };
}

export function cellAtPoint(run, px, py) {
  const geo = mazeGeometry(run);
  const x = Math.floor((px - geo.ox) / geo.cell);
  const y = Math.floor((py - geo.oy) / geo.cell);
  if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) return null;
  return { x, y };
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = "rgba(13,34,46,0.92)") {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "rgba(127,180,168,0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawGame(ctx, run, state) {
  drawBackdrop(ctx);
  drawTopBar(ctx, run, state);
  const geo = mazeGeometry(run);
  drawMaze(ctx, run, geo, state.now);
  drawSidePanel(ctx, run, state);
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,90,70,${Math.min(0.28, state.flash)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function drawBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, "#0a1a26");
  grad.addColorStop(1, "#050d14");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTopBar(ctx, run, state) {
  ctx.fillStyle = INK;
  ctx.font = "700 30px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("LANTERN DEEP", 26, 44);
  ctx.font = "italic 17px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText(`Depth ${run.config.depth} · ${run.config.name}`, 262, 44);
  ctx.textAlign = "right";
  ctx.font = "700 26px Georgia, serif";
  ctx.fillStyle = GOLD;
  ctx.fillText(`⏱ ${formatTime(run.time)}`, 1252, 44);
  ctx.font = "16px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText(state.muted ? "sound off (M)" : "sound on (M)", 1252, 66);
  ctx.textAlign = "left";
}

function drawMaze(ctx, run, geo, now) {
  panel(ctx, VIEW.mazeX - 8, VIEW.mazeY - 8, VIEW.mazeW + 16, VIEW.mazeH + 16, "rgba(8,20,29,0.96)");
  const { cell, ox, oy } = geo;
  drawFloors(ctx, run, geo);
  drawTrail(ctx, run, geo);
  drawThread(ctx, run, geo);
  drawPickups(ctx, run, geo, now);
  drawExitDoor(ctx, run, geo, now);
  drawWalls(ctx, run, geo);
  for (const warden of run.wardens) drawWarden(ctx, warden, geo, now);
  drawBearer(ctx, run, geo, now);
  drawLanternGlow(ctx, run, geo, now);
  drawExitCompass(ctx, run, geo);
  void cell; void ox; void oy;
}

function drawFloors(ctx, run, geo) {
  const { cell, ox, oy } = geo;
  for (let y = 0; y < run.maze.rows; y++) {
    for (let x = 0; x < run.maze.cols; x++) {
      const at = cellIndex(run.maze, x, y);
      const seen = run.explored[at];
      const walked = run.visited[at];
      if (!seen) ctx.fillStyle = (x + y) % 2 ? "#0d1b26" : "#0b1822";
      else if (walked) ctx.fillStyle = (x + y) % 2 ? "#33565a" : "#2d4f55";
      else ctx.fillStyle = (x + y) % 2 ? "#274652" : "#223f4b";
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
      if (run.chalk.has(at)) {
        ctx.strokeStyle = "rgba(245,240,220,0.9)";
        ctx.lineWidth = Math.max(2, cell * 0.09);
        const cx = ox + (x + 0.5) * cell;
        const cy = oy + (y + 0.5) * cell;
        const r = cell * 0.24;
        ctx.beginPath();
        ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
        ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
        ctx.stroke();
      }
    }
  }
}

function drawTrail(ctx, run, geo) {
  ctx.fillStyle = "rgba(255,205,120,0.5)";
  const seen = new Set();
  for (const step of run.trail) {
    const key = `${step.x},${step.y}`;
    if (seen.has(key)) continue;
    seen.add(key);
    ctx.beginPath();
    ctx.arc(geo.ox + (step.x + 0.5) * geo.cell, geo.oy + (step.y + 0.5) * geo.cell,
      Math.max(1.6, geo.cell * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawThread(ctx, run, geo) {
  if (!run.threadPath || run.time > run.threadUntil) return;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(geo.ox + (run.player.px + 0.5) * geo.cell, geo.oy + (run.player.py + 0.5) * geo.cell);
  for (const step of run.threadPath) {
    ctx.lineTo(geo.ox + (step.x + 0.5) * geo.cell, geo.oy + (step.y + 0.5) * geo.cell);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawKeyIcon(ctx, cx, cy, size, colour = "#e8b84b") {
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2.4, size * 0.16);
  ctx.beginPath();
  ctx.arc(cx - size * 0.28, cy, size * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + size * 0.62, cy);
  ctx.moveTo(cx + size * 0.42, cy);
  ctx.lineTo(cx + size * 0.42, cy + size * 0.34);
  ctx.moveTo(cx + size * 0.62, cy);
  ctx.lineTo(cx + size * 0.62, cy + size * 0.42);
  ctx.stroke();
}

function drawPickups(ctx, run, geo, now) {
  const { cell, ox, oy } = geo;
  for (const flask of run.flasks) {
    if (flask.taken || !run.explored[cellIndex(run.maze, flask.x, flask.y)]) continue;
    const cx = ox + (flask.x + 0.5) * cell;
    const cy = oy + (flask.y + 0.5) * cell + Math.sin(now * 2.4 + flask.x) * 1.5;
    ctx.fillStyle = "#7fd4c1";
    roundRect(ctx, cx - cell * 0.16, cy - cell * 0.1, cell * 0.32, cell * 0.36, cell * 0.1);
    ctx.fill();
    ctx.fillStyle = "#dff7ef";
    ctx.fillRect(cx - cell * 0.07, cy - cell * 0.3, cell * 0.14, cell * 0.2);
    ctx.fillStyle = "#ffb84d";
    ctx.beginPath();
    ctx.arc(cx, cy + cell * 0.08, cell * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const key of run.keys) {
    if (key.taken || !run.explored[cellIndex(run.maze, key.x, key.y)]) continue;
    const cx = ox + (key.x + 0.5) * cell;
    const cy = oy + (key.y + 0.5) * cell + Math.sin(now * 3 + key.y) * 2;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 0.85);
    glow.addColorStop(0, "rgba(255,205,90,0.5)");
    glow.addColorStop(1, "rgba(255,205,90,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - cell, cy - cell, cell * 2, cell * 2);
    drawKeyIcon(ctx, cx, cy, cell * 0.72);
  }
}

function drawExitDoor(ctx, run, geo, now) {
  const { cell, ox, oy } = geo;
  const cx = ox + (run.exit.x + 0.5) * cell;
  const cy = oy + (run.exit.y + 0.5) * cell;
  const open = run.keysHeld >= run.config.keys;
  const pulse = 0.75 + Math.sin(now * 3.2) * 0.25;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.5);
  glow.addColorStop(0, open ? `rgba(255,215,106,${0.65 * pulse})` : `rgba(255,180,80,${0.34 * pulse})`);
  glow.addColorStop(1, "rgba(255,180,80,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx - cell * 1.6, cy - cell * 1.6, cell * 3.2, cell * 3.2);
  const w = cell * 0.62;
  const h = cell * 0.84;
  ctx.fillStyle = open ? "#ffe9a3" : "#8a6420";
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, w * 0.42);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.strokeStyle = "rgba(90,58,10,0.85)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2 + 3);
  ctx.lineTo(cx, cy + h / 2 - 3);
  ctx.stroke();
  if (!open) {
    ctx.fillStyle = "#3a2a08";
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = `700 ${Math.max(11, cell * 0.34)}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.fillText("EXIT", cx, cy - h / 2 - 5);
  ctx.textAlign = "left";
}

function drawWalls(ctx, run, geo) {
  const { cell, ox, oy } = geo;
  ctx.lineCap = "round";
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < run.maze.rows; y++) {
      for (let x = 0; x < run.maze.cols; x++) {
        const seen = run.explored[cellIndex(run.maze, x, y)];
        if ((pass === 0) === Boolean(seen)) continue;
        const walls = run.maze.walls[cellIndex(run.maze, x, y)];
        const x0 = ox + x * cell;
        const y0 = oy + y * cell;
        ctx.strokeStyle = seen ? "#a8c6b4" : "rgba(90,130,140,0.34)";
        ctx.lineWidth = seen ? Math.max(3.4, cell * 0.17) : Math.max(2, cell * 0.1);
        ctx.beginPath();
        if (walls & 1) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
        if (walls & 2) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
        if (walls & 4) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
        if (walls & 8) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
        ctx.stroke();
      }
    }
  }
}

function drawBearer(ctx, run, geo, now) {
  const { cell, ox, oy } = geo;
  const cx = ox + (run.player.px + 0.5) * cell;
  const cy = oy + (run.player.py + 0.5) * cell;
  const bob = run.player.moving ? Math.sin(now * 16) * cell * 0.045 : Math.sin(now * 2.2) * cell * 0.02;
  const hurt = run.time < run.hurtUntil && Math.floor(now * 9) % 2 === 0;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + cell * 0.34, cell * 0.3, cell * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hurt ? "#e8e2d2" : "#c75b39";
  ctx.beginPath();
  ctx.moveTo(cx, cy - cell * 0.42 + bob);
  ctx.quadraticCurveTo(cx + cell * 0.36, cy - cell * 0.05 + bob, cx + cell * 0.3, cy + cell * 0.36);
  ctx.lineTo(cx - cell * 0.3, cy + cell * 0.36);
  ctx.quadraticCurveTo(cx - cell * 0.36, cy - cell * 0.05 + bob, cx, cy - cell * 0.42 + bob);
  ctx.fill();
  ctx.fillStyle = "#f2d5ae";
  ctx.beginPath();
  ctx.arc(cx, cy - cell * 0.2 + bob, cell * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5a2d1c";
  ctx.beginPath();
  ctx.arc(cx, cy - cell * 0.27 + bob, cell * 0.19, Math.PI, Math.PI * 2);
  ctx.fill();
  const lx = cx + run.player.facing * cell * 0.42;
  const ly = cy + cell * 0.08 + bob;
  ctx.strokeStyle = "#3a2a14";
  ctx.lineWidth = 2.4;
  ctx.strokeRect(lx - cell * 0.13, ly - cell * 0.17, cell * 0.26, cell * 0.34);
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(lx, ly, cell * 0.1 + Math.sin(now * 11) * cell * 0.015, 0, Math.PI * 2);
  ctx.fill();
}

function drawWarden(ctx, warden, geo, now) {
  const { cell, ox, oy } = geo;
  const cx = ox + (warden.px + 0.5) * cell;
  const cy = oy + (warden.py + 0.5) * cell + Math.sin(now * 5 + warden.home.x) * cell * 0.06;
  const flap = Math.sin(now * 18 + warden.home.y * 2) * 0.55;
  ctx.fillStyle = "rgba(168,140,255,0.82)";
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(side * (0.5 + flap * 0.4));
    ctx.beginPath();
    ctx.ellipse(side * cell * 0.3, -cell * 0.08, cell * 0.32, cell * 0.16, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#4b3577";
  ctx.beginPath();
  ctx.ellipse(cx, cy, cell * 0.16, cell * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe28a";
  ctx.beginPath();
  ctx.arc(cx - cell * 0.07, cy - cell * 0.18, cell * 0.045, 0, Math.PI * 2);
  ctx.arc(cx + cell * 0.07, cy - cell * 0.18, cell * 0.045, 0, Math.PI * 2);
  ctx.fill();
}

function drawLanternGlow(ctx, run, geo, now) {
  const cx = geo.ox + (run.player.px + 0.5) * geo.cell;
  const cy = geo.oy + (run.player.py + 0.5) * geo.cell;
  const flicker = 1 + Math.sin(now * 9.3) * 0.025 + Math.sin(now * 23.7) * 0.015;
  const radius = geo.cell * 4.9 * flicker * (0.55 + 0.45 * Math.min(1, run.oil / 60));
  const glow = ctx.createRadialGradient(cx, cy, geo.cell * 0.4, cx, cy, radius);
  glow.addColorStop(0, "rgba(255,190,90,0.30)");
  glow.addColorStop(0.55, "rgba(255,160,70,0.12)");
  glow.addColorStop(1, "rgba(255,150,60,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
}

function drawExitCompass(ctx, run, geo) {
  const dx = run.exit.x - run.player.px;
  const dy = run.exit.y - run.player.py;
  if (Math.hypot(dx, dy) < 3) return;
  const cx = geo.ox + (run.player.px + 0.5) * geo.cell;
  const cy = geo.oy + (run.player.py + 0.5) * geo.cell;
  const angle = Math.atan2(dy, dx);
  const ax = cx + Math.cos(angle) * geo.cell * 1.25;
  const ay = cy + Math.sin(angle) * geo.cell * 1.25;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(255,215,106,0.9)";
  ctx.beginPath();
  ctx.moveTo(9, 0); ctx.lineTo(-6, -6); ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSidePanel(ctx, run, state) {
  const x = VIEW.panelX;
  panel(ctx, x, VIEW.mazeY - 8, 360, VIEW.mazeH + 16);
  const inner = x + 22;
  let y = VIEW.mazeY + 30;
  ctx.fillStyle = INK;
  ctx.font = "700 21px Georgia, serif";
  ctx.fillText("The way down", inner, y);
  y += 30;
  ctx.font = "16px Georgia, serif";
  ctx.fillStyle = DIM;
  const goal = run.keysHeld >= run.config.keys
    ? "Door open — reach the golden EXIT."
    : `Find ${run.config.keys} brass key${run.config.keys === 1 ? "" : "s"}, then the EXIT.`;
  ctx.fillText(goal, inner, y);
  y += 18;
  y = drawLedger(ctx, run, inner, y);
  y = drawOilGauge(ctx, run, inner, y);
  y = drawMinimap(ctx, run, inner, y);
  y = drawTools(ctx, run, inner, y);
  drawMessage(ctx, run, inner, y);
  void state;
}

function ledgerRow(ctx, x, y, label, value, colour = INK) {
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText(label, x, y);
  ctx.font = "700 21px Georgia, serif";
  ctx.fillStyle = colour;
  ctx.textAlign = "right";
  ctx.fillText(value, x + 316, y);
  ctx.textAlign = "left";
  return y + 30;
}

function drawLedger(ctx, run, x, y) {
  y = ledgerRow(ctx, x, y + 14, "TIME", formatTime(run.time), GOLD);
  y = ledgerRow(ctx, x, y, "STEPS", String(run.steps));
  y = ledgerRow(ctx, x, y, "MAP FILLED", `${Math.round(exploredShare(run) * 100)}%`, TEAL);
  y = ledgerRow(ctx, x, y, "SCORE", String(run.score));
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText("BRASS KEYS", x, y + 4);
  for (let i = 0; i < run.config.keys; i++) {
    drawKeyIcon(ctx, x + 150 + i * 44, y - 2, 26, i < run.keysHeld ? "#e8b84b" : "rgba(150,160,150,0.4)");
  }
  return y + 34;
}

function drawOilGauge(ctx, run, x, y) {
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText("LANTERN OIL", x, y);
  ctx.textAlign = "right";
  ctx.fillStyle = run.oil < 35 ? "#ff9a7a" : AMBER;
  ctx.font = "700 17px Georgia, serif";
  ctx.fillText(`${Math.ceil(run.oil)}s`, x + 316, y);
  ctx.textAlign = "left";
  y += 10;
  roundRect(ctx, x, y, 316, 16, 8);
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.fill();
  const share = Math.max(0, Math.min(1, run.oil / run.oilMax));
  if (share > 0) {
    roundRect(ctx, x, y, 316 * share, 16, 8);
    ctx.fillStyle = run.oil < 35 ? "#ff7a55" : AMBER;
    ctx.fill();
  }
  return y + 36;
}

function drawMinimap(ctx, run, x, y) {
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText("MAP — fills as you walk", x, y);
  y += 10;
  const w = 316;
  const h = 196;
  panel(ctx, x, y, w, h, "rgba(6,16,24,0.95)");
  const cell = Math.min((w - 16) / run.maze.cols, (h - 16) / run.maze.rows);
  const ox = x + (w - cell * run.maze.cols) / 2;
  const oy = y + (h - cell * run.maze.rows) / 2;
  for (let cy = 0; cy < run.maze.rows; cy++) {
    for (let cx = 0; cx < run.maze.cols; cx++) {
      const at = cellIndex(run.maze, cx, cy);
      if (!run.explored[at]) continue;
      ctx.fillStyle = run.visited[at] ? "#7fd4c1" : "#2e6f68";
      ctx.fillRect(ox + cx * cell, oy + cy * cell, cell - 0.6, cell - 0.6);
    }
  }
  for (const key of run.keys) {
    if (key.taken || !run.explored[cellIndex(run.maze, key.x, key.y)]) continue;
    ctx.fillStyle = "#e8b84b";
    ctx.beginPath();
    ctx.arc(ox + (key.x + 0.5) * cell, oy + (key.y + 0.5) * cell, Math.max(3, cell * 0.42), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = GOLD;
  const ex = ox + run.exit.x * cell;
  const ey = oy + run.exit.y * cell;
  ctx.fillRect(ex - 1, ey - 1, cell + 2, cell + 2);
  ctx.font = "700 12px Georgia, serif";
  const labelW = 38;
  const labelX = Math.max(x + 4, Math.min(x + w - labelW - 4, ex + cell / 2 - labelW / 2));
  const labelY = ey > y + h / 2 ? ey - 22 : ey + cell + 4;
  roundRect(ctx, labelX, labelY, labelW, 17, 5);
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.fillStyle = "#2a1d04";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", labelX + labelW / 2, labelY + 13);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ff8a5c";
  ctx.beginPath();
  ctx.arc(ox + (run.player.px + 0.5) * cell, oy + (run.player.py + 0.5) * cell,
    Math.max(3.6, cell * 0.5), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff2d8";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  return y + h + 26;
}

function drawTools(ctx, run, x, y) {
  ctx.font = "15.5px Georgia, serif";
  ctx.fillStyle = DIM;
  const lines = [
    `WASD / arrows — walk · Shift — hurry`,
    `Click a corridor — walk there`,
    `Space — chalk mark (${run.chalkLeft} left)`,
    `T — thread to the next key (${run.thread} left)`,
    `P pause · R restart depth · M sound`,
  ];
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += 24;
  }
  return y + 8;
}

function drawMessage(ctx, run, x, y) {
  if (!run.message || run.time > run.messageUntil) return;
  ctx.font = "italic 16.5px Georgia, serif";
  ctx.fillStyle = GOLD;
  const words = run.message.split(" ");
  let line = "";
  for (const word of words) {
    if ((line + word).length > 38) { ctx.fillText(line.trim(), x, y); y += 22; line = ""; }
    line += `${word} `;
  }
  if (line.trim()) ctx.fillText(line.trim(), x, y);
}

export function drawTitle(ctx, run, state) {
  drawGame(ctx, run, state);
  ctx.fillStyle = "rgba(4,12,18,0.62)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 300, 128, 680, 544, "rgba(10,28,39,0.97)");
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = "700 64px Georgia, serif";
  ctx.fillText("LANTERN DEEP", 640, 224);
  ctx.font = "italic 21px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText("a maze of brass keys and moth-wardens", 640, 260);
  ctx.font = "19px Georgia, serif";
  ctx.fillStyle = INK;
  let y = 318;
  for (const line of RULES_TEXT) { ctx.fillText(line, 640, y); y += 30; }
  y += 14;
  ctx.font = "17px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText("WASD / arrows or click to walk · Space chalk · T thread · Shift hurry", 640, y);
  y += 58;
  const pulse = 0.72 + Math.sin(state.now * 3.4) * 0.28;
  ctx.fillStyle = `rgba(255,215,106,${pulse})`;
  ctx.font = "700 27px Georgia, serif";
  ctx.fillText("Press Enter or click to descend", 640, y);
  ctx.textAlign = "left";
}

export function drawOverlay(ctx, run, state, kind, totals) {
  drawGame(ctx, run, state);
  ctx.fillStyle = "rgba(4,12,18,0.6)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 360, 196, 560, 408, "rgba(10,28,39,0.97)");
  ctx.textAlign = "center";
  const titles = {
    pause: "Paused",
    finished: "The door swings open",
    dead: "The lantern goes out",
  };
  ctx.fillStyle = kind === "dead" ? "#ff9a7a" : GOLD;
  ctx.font = "700 42px Georgia, serif";
  ctx.fillText(titles[kind], 640, 272);
  ctx.font = "19px Georgia, serif";
  ctx.fillStyle = INK;
  const lines = kind === "pause"
    ? ["The wardens wait with you.", "", "P or Enter — keep walking", "R — restart this depth"]
    : kind === "finished"
      ? [
          `Depth ${run.config.depth} cleared in ${formatTime(run.time)} · ${run.steps} steps`,
          `Map filled ${Math.round(exploredShare(run) * 100)}% · oil left ${Math.ceil(run.oil)}s`,
          `Score ${totals.score} · total time ${formatTime(totals.time)}`,
          "",
          `Enter — descend to depth ${run.config.depth + 1}`,
        ]
      : [
          `You reached depth ${run.config.depth} · ${run.steps} steps · ${formatTime(run.time)}`,
          `Map filled ${Math.round(exploredShare(run) * 100)}% · score ${totals.score}`,
          "",
          "Enter — light the lantern again",
        ];
  let y = 330;
  for (const line of lines) { ctx.fillText(line, 640, y); y += 34; }
  ctx.textAlign = "left";
}
