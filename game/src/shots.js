// Fixed, reachable states for the maker's screenshots: the bearer really
// walks the corridors (stepPlayer does the exploring, counting and
// collecting), then the clock and oil are set to where such a walk would
// have left them. Every shot is live play on a different depth, so the
// four frames together show the whole game: keys, wardens, bell gates,
// the filling map, and the golden door.

import { findPath } from "./maze.js";
import { dropChalk, layThread, say, stepPlayer } from "./world.js";

const SHOTS = {
  play: { mode: "play", depth: 3 },
  bells: { mode: "play", depth: 2 },
  deep: { mode: "play", depth: 5 },
  door: { mode: "play", depth: 4 },
};

export function shotFromQuery(params) {
  const name = params.get("shot");
  return name && SHOTS[name] ? { name, ...SHOTS[name] } : null;
}

function walkTo(run, goal, share = 1) {
  const path = findPath(run.maze, run.player.x, run.player.y, goal.x, goal.y) || [];
  const count = Math.floor(path.length * share);
  for (let i = 0; i < count; i++) stepPlayer(run, path[i].x, path[i].y);
  run.player.px = run.player.x;
  run.player.py = run.player.y;
  return path.length - count;
}

// Walk toward a goal but stop a few cells short, so the goal itself —
// a bell gate, the golden door — stands in frame beside the bearer.
function walkNear(run, goal, stopShort) {
  const path = findPath(run.maze, run.player.x, run.player.y, goal.x, goal.y) || [];
  const count = Math.max(0, path.length - stopShort);
  for (let i = 0; i < count; i++) stepPlayer(run, path[i].x, path[i].y);
  run.player.px = run.player.x;
  run.player.py = run.player.y;
}

function nearestKey(run) {
  return run.keys
    .filter((key) => !key.taken)
    .sort((a, b) =>
      (Math.abs(a.x - run.player.x) + Math.abs(a.y - run.player.y))
      - (Math.abs(b.x - run.player.x) + Math.abs(b.y - run.player.y)))[0];
}

function bringWardensNear(run, firstGap) {
  for (const [i, warden] of run.wardens.entries()) {
    const near = findPath(run.maze, run.player.x, run.player.y, warden.home.x, warden.home.y) || [];
    const spot = near[Math.min(near.length - 1, firstGap + i * 3)] || warden;
    warden.x = spot.x; warden.y = spot.y;
    warden.px = spot.x; warden.py = spot.y;
  }
}

function chalkSomeTurnings(run, marks) {
  const trail = [...run.trail].reverse();
  for (const step of trail) {
    if (marks <= 0) break;
    if (Math.abs(step.x - run.player.x) + Math.abs(step.y - run.player.y) < 4) continue;
    const here = { x: run.player.x, y: run.player.y };
    run.player.x = step.x; run.player.y = step.y;
    if (dropChalk(run) === "marked") marks -= 1;
    run.player.x = here.x; run.player.y = here.y;
  }
  run.player.px = run.player.x;
  run.player.py = run.player.y;
}

export function applyShotState(state, shot) {
  const run = state.run;
  if (shot.name === "play") {
    walkTo(run, nearestKey(run));
    walkTo(run, nearestKey(run));
    walkNear(run, nearestKey(run), 3);
    run.time = 96;
    run.oil = 131;
    layThread(run);
    run.thread = 2;
    run.threadUntil = run.time + 3;
    bringWardensNear(run, 3);
    chalkSomeTurnings(run, 3);
    say(run, "Two keys in hand. The thread shows the last.", 9);
  } else if (shot.name === "bells") {
    walkTo(run, nearestKey(run));
    const gate = run.bellGates[0];
    if (gate) walkNear(run, gate, 2);
    run.time = 74;
    run.oil = 118;
    bringWardensNear(run, 5);
    chalkSomeTurnings(run, 2);
    say(run, "A bell gate. Its twin waits across the cistern.", 9);
  } else if (shot.name === "deep") {
    walkTo(run, nearestKey(run));
    walkTo(run, nearestKey(run));
    walkTo(run, nearestKey(run), 0.45);
    run.time = 214;
    run.oil = 27;
    run.chalkLeft = 7;
    bringWardensNear(run, 3);
    chalkSomeTurnings(run, 4);
    say(run, "Oil low, wardens close. Keep moving.", 9);
  } else if (shot.name === "door") {
    while (nearestKey(run)) walkTo(run, nearestKey(run));
    walkNear(run, run.exit, 3);
    run.time = 168;
    run.oil = 64;
    bringWardensNear(run, 6);
    say(run, "Every key in hand. The golden door stands open.", 9);
  }
}
