// One run down one depth: where everything stands, what has been seen, and the
// rules that move the lantern-bearer, the wardens and the oil gauge.

import { carveMaze, cellIndex, distanceField, farthestCell, findPath, openNeighbours } from "./maze.js";
import { depthConfig } from "./levels.js";
import { makeRng, shuffle } from "./random.js";

export const SIGHT_RADIUS = 4.6;

export function newRun(depth, seed) {
  const config = depthConfig(depth);
  const maze = carveMaze(config.cols, config.rows, seed, config.braid);
  const start = { x: 0, y: config.rows - 1 };
  const fromStart = distanceField(maze, start.x, start.y);
  const taken = new Set([cellIndex(maze, start.x, start.y)]);
  const exit = farthestCell(maze, fromStart, taken);
  taken.add(cellIndex(maze, exit.x, exit.y));

  const rng = makeRng(seed ^ 0x51ab);
  const keys = placeKeys(maze, config, start, exit, taken, rng);
  for (const key of keys) taken.add(cellIndex(maze, key.x, key.y));
  const flasks = placeFlasks(maze, config, fromStart, taken, rng);
  for (const flask of flasks) taken.add(cellIndex(maze, flask.x, flask.y));
  const wardens = placeWardens(maze, config, fromStart, taken, rng);
  for (const warden of wardens) taken.add(cellIndex(maze, warden.x, warden.y));
  const bellGates = placeBellGates(maze, config, start, taken, rng);

  const run = {
    config, maze, seed, start, exit, keys, flasks, wardens, bellGates,
    bellReadyAt: 0, bellsRung: 0,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, facing: 1, moving: null },
    checkpoint: { ...start },
    explored: new Uint8Array(config.cols * config.rows),
    visited: new Uint8Array(config.cols * config.rows),
    chalk: new Set(),
    trail: [],
    keysHeld: 0,
    oil: config.oil,
    oilMax: config.oil,
    time: 0,
    steps: 0,
    score: 0,
    thread: 0,
    threadPath: null,
    threadUntil: 0,
    chalkLeft: 12,
    hurtUntil: 0,
    message: "",
    messageUntil: 0,
    finished: false,
    dead: false,
  };
  revealAround(run, start.x, start.y);
  run.visited[cellIndex(maze, start.x, start.y)] = 1;
  return run;
}

function placeKeys(maze, config, start, exit, taken, rng) {
  // Keys sit in far corners and dead ends, spread apart, so the route bends.
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (taken.has(cellIndex(maze, x, y))) continue;
      const deadEnd = openNeighbours(maze, x, y).length === 1;
      const cornerish = (x < 3 || x > maze.cols - 4) && (y < 3 || y > maze.rows - 4);
      if (deadEnd || cornerish) candidates.push({ x, y });
    }
  }
  shuffle(rng, candidates);
  const keys = [];
  for (const cell of candidates) {
    if (keys.length >= config.keys) break;
    const spread = keys.every((k) => Math.abs(k.x - cell.x) + Math.abs(k.y - cell.y) > maze.cols / 3);
    const farFromStart = Math.abs(cell.x - start.x) + Math.abs(cell.y - start.y) > 5;
    if (spread && farFromStart) keys.push({ ...cell, taken: false });
  }
  const fromStart = distanceField(maze, start.x, start.y);
  while (keys.length < config.keys) {
    const cell = farthestCell(maze, fromStart, taken);
    if (!cell) break;
    keys.push({ x: cell.x, y: cell.y, taken: false });
    taken.add(cellIndex(maze, cell.x, cell.y));
  }
  return keys;
}

function placeFlasks(maze, config, fromStart, taken, rng) {
  const want = 2 + Math.floor(config.depth / 2);
  const cells = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = fromStart[cellIndex(maze, x, y)];
      if (d > 8 && !taken.has(cellIndex(maze, x, y))) cells.push({ x, y });
    }
  }
  shuffle(rng, cells);
  return cells.slice(0, want).map((cell) => ({ ...cell, taken: false }));
}

function placeWardens(maze, config, fromStart, taken, rng) {
  const cells = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = fromStart[cellIndex(maze, x, y)];
      if (d > maze.cols * 0.7 && !taken.has(cellIndex(maze, x, y))) cells.push({ x, y });
    }
  }
  shuffle(rng, cells);
  return cells.slice(0, config.wardens).map((cell, i) => ({
    x: cell.x, y: cell.y, px: cell.x, py: cell.y,
    home: { ...cell }, path: [], repath: i * 0.37, speed: 2.05 + config.depth * 0.09,
  }));
}

// Paired bell gates: step into one and its twin rings you out across the
// maze. Two far-apart dead ends, so the shortcut is worth the detour — and
// the wardens, who cannot use them, keep hunting the long way round.
function placeBellGates(maze, config, start, taken, rng) {
  if (config.depth < 2) return [];
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (taken.has(cellIndex(maze, x, y))) continue;
      if (Math.abs(x - start.x) + Math.abs(y - start.y) < 6) continue;
      if (openNeighbours(maze, x, y).length <= 2) candidates.push({ x, y });
    }
  }
  shuffle(rng, candidates);
  const gates = [];
  for (const cell of candidates) {
    if (gates.length >= 2) break;
    const farApart = gates.every(
      (g) => Math.abs(g.x - cell.x) + Math.abs(g.y - cell.y) > maze.cols * 0.75,
    );
    if (farApart) gates.push({ x: cell.x, y: cell.y });
  }
  return gates.length === 2 ? gates : [];
}

export function bellGateAt(run, x, y) {
  return run.bellGates.find((gate) => gate.x === x && gate.y === y) || null;
}

export function revealAround(run, cx, cy) {
  const r = Math.ceil(SIGHT_RADIUS);
  for (let y = Math.max(0, cy - r); y <= Math.min(run.maze.rows - 1, cy + r); y++) {
    for (let x = Math.max(0, cx - r); x <= Math.min(run.maze.cols - 1, cx + r); x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= SIGHT_RADIUS) run.explored[cellIndex(run.maze, x, y)] = 1;
    }
  }
}

export function exploredShare(run) {
  let seen = 0;
  for (const cell of run.explored) seen += cell;
  return seen / run.explored.length;
}

export function say(run, text, seconds = 2.6) {
  run.message = text;
  run.messageUntil = run.time + seconds;
}

// Advance the bearer one cell; returns what the step picked up or ended.
export function stepPlayer(run, nx, ny) {
  const player = run.player;
  player.facing = nx > player.x ? 1 : nx < player.x ? -1 : player.facing;
  player.x = nx;
  player.y = ny;
  run.steps += 1;
  run.trail.push({ x: nx, y: ny });
  if (run.trail.length > 900) run.trail.shift();
  const at = cellIndex(run.maze, nx, ny);
  if (!run.visited[at]) { run.visited[at] = 1; run.score += 2; }
  revealAround(run, nx, ny);

  for (const key of run.keys) {
    if (!key.taken && key.x === nx && key.y === ny) {
      key.taken = true;
      run.keysHeld += 1;
      run.checkpoint = { x: nx, y: ny };
      run.score += 150;
      const left = run.config.keys - run.keysHeld;
      say(run, left > 0 ? `Brass key taken — ${left} still hidden.` : "Last key. The golden door is open.");
      return "key";
    }
  }
  for (const flask of run.flasks) {
    if (!flask.taken && flask.x === nx && flask.y === ny) {
      flask.taken = true;
      run.oil = Math.min(run.oilMax, run.oil + 45);
      run.score += 40;
      say(run, "Lamp oil. The flame stands taller.");
      return "flask";
    }
  }
  const gate = bellGateAt(run, nx, ny);
  if (gate && run.time >= run.bellReadyAt) {
    const twin = run.bellGates.find((other) => other !== gate);
    if (twin) {
      run.bellReadyAt = run.time + 2.5;
      run.bellsRung += 1;
      run.score += 25;
      player.x = twin.x;
      player.y = twin.y;
      player.px = twin.x;
      player.py = twin.y;
      run.trail.push({ x: twin.x, y: twin.y });
      if (!run.visited[cellIndex(run.maze, twin.x, twin.y)]) {
        run.visited[cellIndex(run.maze, twin.x, twin.y)] = 1;
      }
      revealAround(run, twin.x, twin.y);
      say(run, "The bell gate rings — and its twin answers across the maze.");
      return "bell";
    }
  }
  if (nx === run.exit.x && ny === run.exit.y) {
    if (run.keysHeld >= run.config.keys) {
      run.finished = true;
      run.score += 400 + Math.round(run.oil) * 2;
      return "exit";
    }
    say(run, `Locked. ${run.config.keys - run.keysHeld} brass key${run.config.keys - run.keysHeld === 1 ? "" : "s"} still missing.`);
    return "locked";
  }
  return "step";
}

export function burnOil(run, dt) {
  run.oil -= dt;
  if (run.oil <= 0) {
    run.oil = 0;
    run.dead = true;
    return true;
  }
  return false;
}

// Wardens drift home until lantern-light reaches them, then hunt along corridors.
export function moveWardens(run, dt) {
  const player = run.player;
  for (const warden of run.wardens) {
    warden.repath -= dt;
    const near = Math.hypot(warden.x - player.x, warden.y - player.y) < 6.5;
    if (warden.repath <= 0) {
      warden.repath = 0.55;
      const goal = near ? player : warden.home;
      warden.path = findPath(run.maze, warden.x, warden.y, goal.x, goal.y) || [];
      if (!near && warden.path.length === 0) {
        const options = openNeighbours(run.maze, warden.x, warden.y);
        if (options.length) {
          const next = options[Math.floor(Math.random() * options.length)];
          warden.path = [{ x: next.x, y: next.y }];
        }
      }
    }
    if (!warden.path.length) continue;
    const target = warden.path[0];
    const dx = target.x - warden.px;
    const dy = target.y - warden.py;
    const dist = Math.hypot(dx, dy);
    const travel = warden.speed * dt;
    if (dist <= travel) {
      warden.px = target.x;
      warden.py = target.y;
      warden.x = target.x;
      warden.y = target.y;
      warden.path.shift();
    } else {
      warden.px += (dx / dist) * travel;
      warden.py += (dy / dist) * travel;
    }
  }
}

export function wardenTouch(run) {
  if (run.time < run.hurtUntil) return false;
  const player = run.player;
  return run.wardens.some((w) => Math.hypot(w.px - player.px, w.py - player.py) < 0.55);
}

export function applyWardenTouch(run) {
  run.oil = Math.max(0, run.oil - 28);
  run.hurtUntil = run.time + 2.2;
  run.player.x = run.checkpoint.x;
  run.player.y = run.checkpoint.y;
  run.player.px = run.checkpoint.x;
  run.player.py = run.checkpoint.y;
  run.player.moving = null;
  revealAround(run, run.player.x, run.player.y);
  say(run, "A moth-warden found the light. Oil spilled — back to your last key.", 3.4);
  if (run.oil <= 0) run.dead = true;
}

export function layThread(run) {
  const player = run.player;
  const targets = run.keys.filter((k) => !k.taken);
  const goal = targets.length
    ? targets.sort((a, b) =>
        (Math.abs(a.x - player.x) + Math.abs(a.y - player.y))
        - (Math.abs(b.x - player.x) + Math.abs(b.y - player.y)))[0]
    : run.exit;
  run.threadPath = findPath(run.maze, player.x, player.y, goal.x, goal.y);
  run.threadUntil = run.time + 3.2;
  return Boolean(run.threadPath);
}

export function dropChalk(run) {
  const at = cellIndex(run.maze, run.player.x, run.player.y);
  if (run.chalk.has(at)) { run.chalk.delete(at); return "rubbed"; }
  if (run.chalkLeft <= 0) return "empty";
  run.chalk.add(at);
  run.chalkLeft -= 1;
  return "marked";
}
