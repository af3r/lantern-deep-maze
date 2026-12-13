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

export function themeOf(run) {
  return run.config.theme;
}

export function drawGame(ctx, run, state) {
  drawBackdrop(ctx, run);
  drawTopBar(ctx, run, state);
  const geo = mazeGeometry(run);
  drawMaze(ctx, run, geo, state.now);
  drawSidePanel(ctx, run, state);
  if (run.oil < 35 && !run.finished && !run.dead) drawLowOilWarning(ctx, state.now);
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,90,70,${Math.min(0.28, state.flash)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

// The flame gutters: a red pulse closes in when the oil is nearly gone.
function drawLowOilWarning(ctx, now) {
  const pulse = 0.16 + Math.sin(now * 5.2) * 0.09;
  const grad = ctx.createRadialGradient(640, 400, 320, 640, 400, 760);
  grad.addColorStop(0, "rgba(255,60,40,0)");
  grad.addColorStop(1, `rgba(255,60,40,${pulse})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawBackdrop(ctx, run) {
  const theme = themeOf(run);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTopBar(ctx, run, state) {
  ctx.fillStyle = INK;
  ctx.font = "700 30px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("LANTERN DEEP", 26, 44);
  ctx.font = "italic 700 18px Georgia, serif";
  ctx.fillStyle = themeOf(run).accent;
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
  panel(ctx, VIEW.mazeX - 8, VIEW.mazeY - 8, VIEW.mazeW + 16, VIEW.mazeH + 16, "rgba(6,12,16,0.96)");
  drawFloors(ctx, run, geo);
  drawTrail(ctx, run, geo);
  drawThread(ctx, run, geo);
  drawBellGates(ctx, run, geo, now);
  drawPickups(ctx, run, geo, now);
  drawExitDoor(ctx, run, geo, now);
  drawWalls(ctx, run, geo);
  for (const warden of run.wardens) drawWarden(ctx, run, warden, geo, now);
  drawBearer(ctx, run, geo, now);
  drawLanternGlow(ctx, run, geo, now);
  drawCompassArrow(ctx, run, geo);
}

function stoneHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 1274126177) >>> 0;
  h = ((h ^ (h >> 13)) * 1103515245) >>> 0;
  return ((h ^ (h >> 16)) % 1000) / 1000;
}

function drawFloors(ctx, run, geo) {
  const { cell, ox, oy } = geo;
  const theme = themeOf(run);
  for (let y = 0; y < run.maze.rows; y++) {
    for (let x = 0; x < run.maze.cols; x++) {
      const at = cellIndex(run.maze, x, y);
      const seen = run.explored[at];
      const walked = run.visited[at];
      if (!seen) ctx.fillStyle = (x + y) % 2 ? theme.floorDark : theme.floorDarkAlt;
      else if (walked) ctx.fillStyle = (x + y) % 2 ? theme.floorWalked : theme.floorWalkedAlt;
      else ctx.fillStyle = (x + y) % 2 ? theme.floorSeen : theme.floorSeenAlt;
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
      if (seen) {
        // Worn stone: a few deterministic speckles and the odd crack.
        ctx.fillStyle = "rgba(255,244,214,0.13)";
        for (let i = 0; i < 3; i++) {
          const sx = ox + (x + 0.18 + stoneHash(x, y, i) * 0.64) * cell;
          const sy = oy + (y + 0.18 + stoneHash(y, x, i + 7) * 0.64) * cell;
          ctx.fillRect(sx, sy, Math.max(1.4, cell * 0.045), Math.max(1.4, cell * 0.045));
        }
        if (stoneHash(x, y, 31) > 0.82) {
          ctx.strokeStyle = "rgba(10,16,14,0.35)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(ox + (x + 0.2) * cell, oy + (y + 0.75) * cell);
          ctx.lineTo(ox + (x + 0.5) * cell, oy + (y + 0.45) * cell);
          ctx.lineTo(ox + (x + 0.8) * cell, oy + (y + 0.6) * cell);
          ctx.stroke();
        }
      }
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
    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 0.8);
    halo.addColorStop(0, "rgba(127,212,193,0.45)");
    halo.addColorStop(1, "rgba(127,212,193,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(cx - cell, cy - cell, cell * 2, cell * 2);
    ctx.fillStyle = "#57c8b4";
    roundRect(ctx, cx - cell * 0.21, cy - cell * 0.14, cell * 0.42, cell * 0.48, cell * 0.13);
    ctx.fill();
    ctx.strokeStyle = "#dff7ef";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#dff7ef";
    ctx.fillRect(cx - cell * 0.09, cy - cell * 0.4, cell * 0.18, cell * 0.26);
    ctx.fillStyle = "#ffb84d";
    ctx.beginPath();
    ctx.arc(cx, cy + cell * 0.1, cell * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const key of run.keys) {
    if (key.taken || !run.explored[cellIndex(run.maze, key.x, key.y)]) continue;
    const cx = ox + (key.x + 0.5) * cell;
    const cy = oy + (key.y + 0.5) * cell + Math.sin(now * 3 + key.y) * 2;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.05);
    glow.addColorStop(0, "rgba(255,205,90,0.65)");
    glow.addColorStop(1, "rgba(255,205,90,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - cell * 1.2, cy - cell * 1.2, cell * 2.4, cell * 2.4);
    drawKeyIcon(ctx, cx, cy, cell * 0.98);
    ctx.strokeStyle = "rgba(255,240,190,0.95)";
    ctx.lineWidth = 2;
    const tw = 0.5 + Math.sin(now * 4.4 + key.x * 2) * 0.5;
    const sx = cx + cell * 0.34;
    const sy = cy - cell * 0.34;
    const r = cell * (0.1 + tw * 0.12);
    ctx.beginPath();
    ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy);
    ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r);
    ctx.stroke();
  }
}

// A bell gate: two stone posts, a brass bell, and a ringing ring of light.
// Its twin stands across the maze; stepping in rings you out of the other.
function drawBellGates(ctx, run, geo, now) {
  const { cell, ox, oy } = geo;
  const accent = themeOf(run).accent;
  for (const gate of run.bellGates) {
    if (!run.explored[cellIndex(run.maze, gate.x, gate.y)]) continue;
    const cx = ox + (gate.x + 0.5) * cell;
    const cy = oy + (gate.y + 0.5) * cell;
    const pulse = 0.5 + Math.sin(now * 3.6 + gate.x) * 0.5;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.15);
    glow.addColorStop(0, "rgba(140,230,255,0.5)");
    glow.addColorStop(1, "rgba(140,230,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - cell * 1.2, cy - cell * 1.2, cell * 2.4, cell * 2.4);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy + cell * 0.36, cell * (0.34 + pulse * 0.1), cell * 0.13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#e8eef2";
    ctx.fillRect(cx - cell * 0.42, cy - cell * 0.42, cell * 0.13, cell * 0.82);
    ctx.fillRect(cx + cell * 0.29, cy - cell * 0.42, cell * 0.13, cell * 0.82);
    ctx.fillRect(cx - cell * 0.46, cy - cell * 0.52, cell * 0.92, cell * 0.14);
    const sway = Math.sin(now * 2.8 + gate.y) * cell * 0.05;
    ctx.fillStyle = "#ffd76a";
    ctx.beginPath();
    ctx.moveTo(cx + sway, cy - cell * 0.38);
    ctx.quadraticCurveTo(cx + sway + cell * 0.26, cy - cell * 0.1, cx + sway + cell * 0.3, cy + cell * 0.14);
    ctx.lineTo(cx + sway - cell * 0.3, cy + cell * 0.14);
    ctx.quadraticCurveTo(cx + sway - cell * 0.26, cy - cell * 0.1, cx + sway, cy - cell * 0.38);
    ctx.fill();
    ctx.strokeStyle = "#8a6420";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#8a6420";
    ctx.beginPath();
    ctx.arc(cx + sway, cy + cell * 0.2, cell * 0.08, 0, Math.PI * 2);
    ctx.fill();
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
  if (open) {
    ctx.strokeStyle = `rgba(255,215,106,${0.5 * pulse})`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + now * 0.7;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * cell * 0.55, cy + Math.sin(a) * cell * 0.55);
      ctx.lineTo(cx + Math.cos(a) * cell * 0.95, cy + Math.sin(a) * cell * 0.95);
      ctx.stroke();
    }
  }
  const w = cell * 0.8;
  const h = cell * 1.02;
  ctx.fillStyle = open ? "#ffe9a3" : "#a87c28";
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, w * 0.42);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3.4;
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
  ctx.font = `700 ${Math.max(12, cell * 0.38)}px Georgia, serif`;
  const plaqueW = Math.max(44, cell * 1.25);
  const plaqueX = Math.max(geo.ox + 2, Math.min(geo.ox + geo.w - plaqueW - 2, cx - plaqueW / 2));
  const plaqueY = Math.max(geo.oy + 2, cy - h / 2 - cell * 0.52);
  roundRect(ctx, plaqueX, plaqueY, plaqueW, cell * 0.46, 6);
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = "#2a1d04";
  ctx.fillText("EXIT", plaqueX + plaqueW / 2, plaqueY + cell * 0.34);
  ctx.textAlign = "left";
}

function wallSegments(ctx, walls, x0, y0, cell) {
  ctx.beginPath();
  if (walls & 1) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
  if (walls & 2) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
  if (walls & 4) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
  if (walls & 8) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
  ctx.stroke();
}

function drawWalls(ctx, run, geo) {
  const { cell, ox, oy } = geo;
  const theme = themeOf(run);
  ctx.lineCap = "round";
  // Unseen walls faint first, then seen walls with a cast shadow and a
  // lit top edge, so corridors read as raised stone, not wireframe.
  for (const layer of ["dim", "shadow", "stone", "light"]) {
    for (let y = 0; y < run.maze.rows; y++) {
      for (let x = 0; x < run.maze.cols; x++) {
        const seen = run.explored[cellIndex(run.maze, x, y)];
        if (layer === "dim" && seen) continue;
        if (layer !== "dim" && !seen) continue;
        const walls = run.maze.walls[cellIndex(run.maze, x, y)];
        const x0 = ox + x * cell;
        const y0 = oy + y * cell;
        if (layer === "dim") {
          ctx.strokeStyle = theme.wallDim;
          ctx.lineWidth = Math.max(2.2, cell * 0.11);
          wallSegments(ctx, walls, x0, y0, cell);
        } else if (layer === "shadow") {
          ctx.strokeStyle = "rgba(4,8,10,0.55)";
          ctx.lineWidth = Math.max(5, cell * 0.26);
          wallSegments(ctx, walls, x0 + 2.5, y0 + 3.5, cell);
        } else if (layer === "stone") {
          ctx.strokeStyle = theme.wall;
          ctx.lineWidth = Math.max(4.2, cell * 0.21);
          wallSegments(ctx, walls, x0, y0, cell);
        } else {
          ctx.strokeStyle = "rgba(255,252,238,0.75)";
          ctx.lineWidth = Math.max(1.4, cell * 0.06);
          wallSegments(ctx, walls, x0 - 1.2, y0 - 1.6, cell);
        }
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
  ctx.strokeStyle = "rgba(255,240,200,0.9)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy + cell * 0.36, cell * 0.42, cell * 0.15, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = hurt ? "#e8e2d2" : "#d96a3f";
  ctx.beginPath();
  ctx.moveTo(cx, cy - cell * 0.56 + bob);
  ctx.quadraticCurveTo(cx + cell * 0.46, cy - cell * 0.06 + bob, cx + cell * 0.38, cy + cell * 0.44);
  ctx.lineTo(cx - cell * 0.38, cy + cell * 0.44);
  ctx.quadraticCurveTo(cx - cell * 0.46, cy - cell * 0.06 + bob, cx, cy - cell * 0.56 + bob);
  ctx.fill();
  ctx.strokeStyle = "#7a3418";
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = themeOf(run).accent;
  ctx.beginPath();
  ctx.moveTo(cx - cell * 0.24, cy - cell * 0.14 + bob);
  ctx.lineTo(cx + cell * 0.24, cy - cell * 0.14 + bob);
  ctx.lineTo(cx + cell * 0.1, cy + cell * 0.12 + bob);
  ctx.lineTo(cx - cell * 0.1, cy + cell * 0.12 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f2d5ae";
  ctx.beginPath();
  ctx.arc(cx, cy - cell * 0.3 + bob, cell * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5a2d1c";
  ctx.beginPath();
  ctx.arc(cx, cy - cell * 0.38 + bob, cell * 0.24, Math.PI, Math.PI * 2);
  ctx.fill();
  const lx = cx + run.player.facing * cell * 0.52;
  const ly = cy + cell * 0.1 + bob;
  ctx.fillStyle = "rgba(255,200,100,0.35)";
  ctx.beginPath();
  ctx.arc(lx, ly, cell * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3a2a14";
  ctx.lineWidth = 3;
  ctx.strokeRect(lx - cell * 0.16, ly - cell * 0.21, cell * 0.32, cell * 0.42);
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(lx, ly, cell * 0.13 + Math.sin(now * 11) * cell * 0.02, 0, Math.PI * 2);
  ctx.fill();
}

function drawWarden(ctx, run, warden, geo, now) {
  const { cell, ox, oy } = geo;
  const cx = ox + (warden.px + 0.5) * cell;
  const cy = oy + (warden.py + 0.5) * cell + Math.sin(now * 5 + warden.home.x) * cell * 0.06;
  const hunting = Math.hypot(warden.x - run.player.x, warden.y - run.player.y) < 6.5;
  if (hunting) {
    ctx.strokeStyle = `rgba(255,110,140,${0.55 + Math.sin(now * 6) * 0.3})`;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const flap = Math.sin(now * 18 + warden.home.y * 2) * 0.55;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(side * (0.5 + flap * 0.4));
    ctx.fillStyle = "rgba(190,150,255,0.92)";
    ctx.beginPath();
    ctx.ellipse(side * cell * 0.4, -cell * 0.1, cell * 0.44, cell * 0.22, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#6a4aa8";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#3a2560";
    ctx.beginPath();
    ctx.arc(side * cell * 0.52, -cell * 0.16, cell * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe28a";
    ctx.beginPath();
    ctx.arc(side * cell * 0.52, -cell * 0.16, cell * 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#4b3577";
  ctx.beginPath();
  ctx.ellipse(cx, cy, cell * 0.21, cell * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#c99aff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - cell * 0.08, cy - cell * 0.36);
  ctx.quadraticCurveTo(cx - cell * 0.3, cy - cell * 0.62, cx - cell * 0.42, cy - cell * 0.58);
  ctx.moveTo(cx + cell * 0.08, cy - cell * 0.36);
  ctx.quadraticCurveTo(cx + cell * 0.3, cy - cell * 0.62, cx + cell * 0.42, cy - cell * 0.58);
  ctx.stroke();
  ctx.fillStyle = "#ffe28a";
  ctx.beginPath();
  ctx.arc(cx - cell * 0.09, cy - cell * 0.24, cell * 0.06, 0, Math.PI * 2);
  ctx.arc(cx + cell * 0.09, cy - cell * 0.24, cell * 0.06, 0, Math.PI * 2);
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

// A small gold arrow by the bearer's shoulder, pointing at the nearest
// untaken key — or at the golden door once every key is in hand.
function drawCompassArrow(ctx, run, geo) {
  const keysLeft = run.keys.filter((key) => !key.taken);
  const target = keysLeft.length
    ? keysLeft.sort((a, b) =>
        Math.hypot(a.x - run.player.px, a.y - run.player.py)
        - Math.hypot(b.x - run.player.px, b.y - run.player.py))[0]
    : run.exit;
  const dx = target.x - run.player.px;
  const dy = target.y - run.player.py;
  if (Math.hypot(dx, dy) < 2.2) return;
  const cx = geo.ox + (run.player.px + 0.5) * geo.cell;
  const cy = geo.oy + (run.player.py + 0.5) * geo.cell;
  const angle = Math.atan2(dy, dx);
  const ax = cx + Math.cos(angle) * geo.cell * 1.05;
  const ay = cy + Math.sin(angle) * geo.cell * 1.05;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = keysLeft.length ? "rgba(255,215,106,0.95)" : "#ffe9a3";
  ctx.strokeStyle = "#8a6420";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(13, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSidePanel(ctx, run, state) {
  const x = VIEW.panelX;
  const theme = themeOf(run);
  panel(ctx, x, VIEW.mazeY - 8, 360, VIEW.mazeH + 16, theme.panel);
  const inner = x + 22;
  let y = VIEW.mazeY + 30;
  ctx.fillStyle = INK;
  ctx.font = "700 23px Georgia, serif";
  ctx.fillText("The way down", inner, y);
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(inner + 196 + i * 20, y - 7, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = i < run.config.depth ? theme.accent : "rgba(255,255,255,0.16)";
    ctx.fill();
  }
  y += 16;
  const goal = run.keysHeld >= run.config.keys
    ? "Door open — reach the golden EXIT!"
    : `Find ${run.config.keys} brass key${run.config.keys === 1 ? "" : "s"}, then the EXIT.`;
  roundRect(ctx, inner, y, 316, 34, 9);
  ctx.fillStyle = run.keysHeld >= run.config.keys ? "rgba(255,215,106,0.92)" : "rgba(255,255,255,0.1)";
  ctx.fill();
  ctx.font = "700 16.5px Georgia, serif";
  ctx.fillStyle = run.keysHeld >= run.config.keys ? "#2a1d04" : INK;
  ctx.fillText(goal, inner + 12, y + 22);
  y += 46;
  y = drawLedger(ctx, run, inner, y);
  y = drawOilGauge(ctx, run, inner, y);
  y = drawMinimap(ctx, run, inner, y);
  y = drawTools(ctx, run, inner, y);
  drawMessage(ctx, run, inner, y);
  void state;
}

function ledgerRow(ctx, x, y, label, value, colour = INK) {
  ctx.font = "700 15px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText(label, x, y);
  ctx.font = "700 24px Georgia, serif";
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
  const theme = themeOf(run);
  for (let cy = 0; cy < run.maze.rows; cy++) {
    for (let cx = 0; cx < run.maze.cols; cx++) {
      const at = cellIndex(run.maze, cx, cy);
      if (!run.explored[at]) continue;
      ctx.fillStyle = run.visited[at] ? theme.mapSeen : theme.mapDim;
      ctx.fillRect(ox + cx * cell, oy + cy * cell, cell - 0.6, cell - 0.6);
    }
  }
  for (const gate of run.bellGates) {
    if (!run.explored[cellIndex(run.maze, gate.x, gate.y)]) continue;
    ctx.strokeStyle = "#8ce6ff";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(ox + (gate.x + 0.5) * cell, oy + (gate.y + 0.5) * cell, Math.max(4, cell * 0.55), 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const warden of run.wardens) {
    if (!run.explored[cellIndex(run.maze, warden.x, warden.y)]) continue;
    ctx.fillStyle = "#c99aff";
    ctx.beginPath();
    ctx.arc(ox + (warden.px + 0.5) * cell, oy + (warden.py + 0.5) * cell, Math.max(3.4, cell * 0.45), 0, Math.PI * 2);
    ctx.fill();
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
  const mapW = cell * run.maze.cols;
  const mapH = cell * run.maze.rows;
  const labelX = Math.max(ox, Math.min(ox + mapW - labelW, ex + cell / 2 - labelW / 2));
  const labelY = Math.max(oy, Math.min(oy + mapH - 17, ey > oy + mapH / 2 ? ey - 22 : ey + cell + 4));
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
  ctx.font = "700 16.5px Georgia, serif";
  ctx.fillStyle = INK;
  const lines = [
    `WASD / click — walk · Shift hurry`,
    `Space chalk (${run.chalkLeft}) · T thread (${run.thread})`,
    run.bellGates.length ? `Bell gates ring you across the maze` : `P pause · R restart · M sound`,
  ];
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += 26;
  }
  return y + 6;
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
