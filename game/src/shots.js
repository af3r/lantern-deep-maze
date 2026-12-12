// Fixed, reachable states for the maker's screenshots: the bearer really walks
// the corridors (stepPlayer does the exploring, counting and collecting), then
// the clock and oil are set to where such a walk would have left them.

import { findPath } from "./maze.js";
import { layThread, say, stepPlayer } from "./world.js";

const SHOTS = {
  play: { mode: "play", depth: 3 },
  title: { mode: "title", depth: 3 },
  deep: { mode: "play", depth: 4 },
  end: { mode: "finished", depth: 2 },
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

function nearestKey(run) {
  return run.keys
    .filter((key) => !key.taken)
    .sort((a, b) =>
      (Math.abs(a.x - run.player.x) + Math.abs(a.y - run.player.y))
      - (Math.abs(b.x - run.player.x) + Math.abs(b.y - run.player.y)))[0];
}

export function applyShotState(state, shot) {
  const run = state.run;
  if (shot.name === "title") return;
  if (shot.name === "play") {
    walkTo(run, nearestKey(run));
    walkTo(run, nearestKey(run));
    walkTo(run, nearestKey(run), 0.42);
    run.time = 96;
    run.oil = 131;
    layThread(run);
    run.thread = 2;
    run.threadUntil = run.time + 3;
    say(run, "Two keys in hand. The thread shows the last.", 9);
  } else if (shot.name === "deep") {
    walkTo(run, nearestKey(run));
    walkTo(run, nearestKey(run));
    walkTo(run, nearestKey(run), 0.45);
    run.time = 174;
    run.oil = 86;
    run.chalkLeft = 7;
    for (const [i, warden] of run.wardens.entries()) {
      const near = findPath(run.maze, run.player.x, run.player.y, warden.home.x, warden.home.y) || [];
      const spot = near[Math.min(near.length - 1, 3 + i * 3)] || warden;
      warden.x = spot.x; warden.y = spot.y;
      warden.px = spot.x; warden.py = spot.y;
    }
    say(run, "Moth-wardens circle the light. Keep moving.", 9);
  } else if (shot.name === "end") {
    while (nearestKey(run)) walkTo(run, nearestKey(run));
    walkTo(run, run.exit);
    run.time = 142;
    run.oil = 74;
    state.totals = { score: run.score, time: run.time };
  }
}
