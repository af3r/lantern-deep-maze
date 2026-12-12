// Maze carving and route-finding. Cells hold four wall flags; a braid pass knocks
// extra walls down so a wrong turn can loop back instead of always dead-ending.

import { makeRng, shuffle } from "./random.js";

export const DIRS = [
  { dx: 0, dy: -1, wall: 1, opposite: 4, name: "north" },
  { dx: 1, dy: 0, wall: 2, opposite: 8, name: "east" },
  { dx: 0, dy: 1, wall: 4, opposite: 1, name: "south" },
  { dx: -1, dy: 0, wall: 8, opposite: 2, name: "west" },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

export function openNeighbours(maze, x, y) {
  const walls = maze.walls[cellIndex(maze, x, y)];
  const out = [];
  for (const dir of DIRS) {
    if (walls & dir.wall) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (inBounds(maze, nx, ny)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

export function canStep(maze, x, y, dir) {
  return !(maze.walls[cellIndex(maze, x, y)] & dir.wall)
    && inBounds(maze, x + dir.dx, y + dir.dy);
}

export function carveMaze(cols, rows, seed, braid) {
  const rng = makeRng(seed);
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: 0 }];
  seen[0] = 1;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS.filter((dir) => {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[Math.floor(rng() * options.length)];
    const nx = cell.x + dir.dx;
    const ny = cell.y + dir.dy;
    walls[cell.y * cols + cell.x] &= ~dir.wall;
    walls[ny * cols + nx] &= ~dir.opposite;
    seen[ny * cols + nx] = 1;
    stack.push({ x: nx, y: ny });
  }
  const maze = { cols, rows, walls, seed };
  braidMaze(maze, rng, braid);
  return maze;
}

function braidMaze(maze, rng, braid) {
  const deadEnds = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (openNeighbours(maze, x, y).length === 1) deadEnds.push({ x, y });
    }
  }
  shuffle(rng, deadEnds);
  for (const cell of deadEnds) {
    if (rng() > braid * 4) continue;
    const closed = DIRS.filter((dir) =>
      (maze.walls[cellIndex(maze, cell.x, cell.y)] & dir.wall)
      && inBounds(maze, cell.x + dir.dx, cell.y + dir.dy));
    if (!closed.length) continue;
    const dir = closed[Math.floor(rng() * closed.length)];
    maze.walls[cellIndex(maze, cell.x, cell.y)] &= ~dir.wall;
    maze.walls[cellIndex(maze, cell.x + dir.dx, cell.y + dir.dy)] &= ~dir.opposite;
  }
}

// Breadth-first distances from one cell; -1 where a wall seals the way.
export function distanceField(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [cellIndex(maze, sx, sy)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head];
    const x = at % maze.cols;
    const y = Math.floor(at / maze.cols);
    for (const next of openNeighbours(maze, x, y)) {
      const ni = cellIndex(maze, next.x, next.y);
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[at] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

// Shortest open route as a list of cells, start excluded, goal included.
export function findPath(maze, sx, sy, gx, gy) {
  if (sx === gx && sy === gy) return [];
  const dist = distanceField(maze, gx, gy);
  if (dist[cellIndex(maze, sx, sy)] < 0) return null;
  const path = [];
  let x = sx;
  let y = sy;
  while (x !== gx || y !== gy) {
    const here = dist[cellIndex(maze, x, y)];
    const step = openNeighbours(maze, x, y)
      .find((n) => dist[cellIndex(maze, n.x, n.y)] === here - 1);
    if (!step) return null;
    x = step.x;
    y = step.y;
    path.push({ x, y });
  }
  return path;
}

export function farthestCell(maze, dist, taken) {
  let best = null;
  let bestDist = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = dist[cellIndex(maze, x, y)];
      if (d > bestDist && !taken.has(cellIndex(maze, x, y))) {
        bestDist = d;
        best = { x, y, dist: d };
      }
    }
  }
  return best;
}
