// Lantern Deep boot and game loop: title, walking, wardens, oil, and the
// descent from one depth to the next. Rendering lives in render.js.

import { canStep, DIRS, findPath } from "./maze.js";
import {
  applyWardenTouch, burnOil, dropChalk, layThread, moveWardens, newRun,
  say, stepPlayer, wardenTouch,
} from "./world.js";
import { cellAtPoint, drawGame, drawOverlay, drawTitle } from "./render.js";
import { createInput } from "./input.js";
import {
  isMuted, soundBell, soundChalk, soundDark, soundDoor, soundFlask, soundHurt, soundKey,
  soundLocked, soundStep, soundThread, soundWall, toggleMute, wakeAudio,
} from "./audio.js";
import { applyShotState, shotFromQuery } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
document.body.classList.add("playing");

const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get("seed")) || 20261212;
const shot = shotFromQuery(params);

const state = {
  mode: shot ? shot.mode : "title",
  depth: shot ? shot.depth : 1,
  run: null,
  totals: { score: 0, time: 0 },
  walkQueue: [],
  flash: 0,
  now: 0,
  muted: false,
  bestDepth: readBestDepth(),
};

function readBestDepth() {
  try { return Number(localStorage.getItem("lantern-deep-best")) || 1; }
  catch { return 1; }
}

function rememberDepth(depth) {
  if (depth <= state.bestDepth) return;
  state.bestDepth = depth;
  try { localStorage.setItem("lantern-deep-best", String(depth)); } catch { /* private mode */ }
}

function startDepth(depth) {
  state.depth = depth;
  state.run = newRun(depth, baseSeed + depth * 7919);
  state.run.thread = 3;
  state.walkQueue = [];
  rememberDepth(depth);
  say(state.run, depth === 1
    ? "One brass key below. Follow the gold arrow home."
    : `${state.run.config.name}. ${state.run.config.keys} keys, ${state.run.config.wardens} wardens, one pair of bell gates.`, 3.6);
}

function startGame() {
  state.totals = { score: 0, time: 0 };
  startDepth(1);
  state.mode = "play";
}

startDepth(state.depth);
if (shot) applyShotState(state, shot);

const input = createInput(canvas, {
  onAnyInput() { wakeAudio(); },
  onAction(action) { handleAction(action); },
  onClick(x, y) { handleClick(x, y); },
});

function handleAction(action) {
  if (action === "mute") { state.muted = toggleMute(); return; }
  if (state.mode === "title") {
    if (action === "confirm") startGame();
    return;
  }
  if (state.mode === "finished") {
    if (action === "confirm") { startDepth(state.depth + 1); state.mode = "play"; }
    return;
  }
  if (state.mode === "dead") {
    if (action === "confirm" || action === "restart") startGame();
    return;
  }
  if (action === "pause") {
    state.mode = state.mode === "pause" ? "play" : "pause";
    return;
  }
  if (state.mode !== "play") return;
  const run = state.run;
  if (action === "restart") {
    startDepth(state.depth);
  } else if (action === "chalk") {
    const result = dropChalk(run);
    if (result === "marked") { soundChalk(); say(run, "Chalked. That turning is known.", 1.6); }
    else if (result === "rubbed") say(run, "Chalk rubbed out.", 1.4);
    else say(run, "No chalk left.", 1.6);
  } else if (action === "thread") {
    if (run.thread <= 0) { say(run, "No thread left on the spool.", 1.8); return; }
    if (layThread(run)) {
      run.thread -= 1;
      run.time += 4;
      soundThread();
      say(run, "A gold thread, briefly. It cost four seconds.", 2.2);
    }
  }
}

function handleClick(x, y) {
  if (state.mode === "title") { startGame(); return; }
  if (state.mode === "finished") { startDepth(state.depth + 1); state.mode = "play"; return; }
  if (state.mode === "dead") { startGame(); return; }
  if (state.mode !== "play") return;
  const cell = cellAtPoint(state.run, x, y);
  if (!cell) return;
  const run = state.run;
  const from = run.player.moving ? run.player.moving.to : run.player;
  const path = findPath(run.maze, from.x, from.y, cell.x, cell.y);
  if (path) {
    state.walkQueue = path;
    say(run, "Walking there. Any key takes over.", 1.4);
  }
}

function dirObject(delta) {
  return DIRS.find((dir) => dir.dx === delta.dx && dir.dy === delta.dy);
}

function tryBeginStep() {
  const run = state.run;
  const player = run.player;
  if (player.moving) return;
  let next = null;
  const held = input.direction();
  if (held) {
    state.walkQueue = [];
    const dir = dirObject(held);
    if (canStep(run.maze, player.x, player.y, dir)) {
      next = { x: player.x + dir.dx, y: player.y + dir.dy };
    } else if (!player.bumpAt || run.time - player.bumpAt > 0.35) {
      player.bumpAt = run.time;
      soundWall();
    }
  } else if (state.walkQueue.length) {
    next = state.walkQueue.shift();
  }
  if (!next) return;
  player.moving = {
    from: { x: player.x, y: player.y },
    to: next,
    t: 0,
  };
}

function advancePlayer(dt) {
  const run = state.run;
  const player = run.player;
  tryBeginStep();
  if (!player.moving) return;
  const speed = input.dashing() ? 6.4 : 4.5;
  player.moving.t += dt * speed;
  const t = Math.min(1, player.moving.t);
  player.px = player.moving.from.x + (player.moving.to.x - player.moving.from.x) * t;
  player.py = player.moving.from.y + (player.moving.to.y - player.moving.from.y) * t;
  if (t < 1) return;
  const arrived = player.moving.to;
  player.moving = null;
  const event = stepPlayer(run, arrived.x, arrived.y);
  if (event === "key") soundKey();
  else if (event === "bell") { soundBell(); state.walkQueue = []; }
  else if (event === "flask") soundFlask();
  else if (event === "locked") soundLocked();
  else if (event === "exit") finishDepth();
  else soundStep();
  tryBeginStep();
}

function finishDepth() {
  const run = state.run;
  state.totals.score += run.score;
  state.totals.time += run.time;
  state.mode = "finished";
  soundDoor();
}

function update(dt) {
  if (state.mode !== "play") return;
  const run = state.run;
  run.time += dt;
  advancePlayer(dt);
  if (state.mode !== "play") return;
  moveWardens(run, dt);
  if (wardenTouch(run)) {
    applyWardenTouch(run);
    state.walkQueue = [];
    state.flash = 0.3;
    soundHurt();
  }
  if (burnOil(run, dt) || run.dead) {
    state.totals.score += run.score;
    state.totals.time += run.time;
    state.mode = "dead";
    soundDark();
  }
}

function draw() {
  const view = { now: state.now, flash: state.flash, muted: state.muted || isMuted() };
  if (state.mode === "title") drawTitle(ctx, state.run, view);
  else if (state.mode === "pause") drawOverlay(ctx, state.run, view, "pause", state.totals);
  else if (state.mode === "finished") drawOverlay(ctx, state.run, view, "finished", state.totals);
  else if (state.mode === "dead") drawOverlay(ctx, state.run, view, "dead", state.totals);
  else drawGame(ctx, state.run, view);
}

let last = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - last) / 1000);
  last = stamp;
  if (shot) {
    state.now = 1.7;
    draw();
    return;
  }
  state.now += dt;
  state.flash = Math.max(0, state.flash - dt * 0.7);
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
