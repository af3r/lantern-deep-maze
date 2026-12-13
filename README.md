# lantern-deep-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/af3r/lantern-deep-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/af3r/lantern-deep-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lantern Deep is a maze game about going downstairs with too little oil. Each depth is a fresh
maze in its own stone — moss-green stair, blue cistern, violet moth gallery, ember saltworks,
drowned archive, crimson last bell: find every brass key, then reach the golden door before
the lantern burns out. The map fills in as you walk, chalk marks the turnings you have already
tried, a gold thread can be spent to show the way to the next key, and paired bell gates ring
you across the maze when the long way round costs too much oil. Moth-wardens hunt by
lantern-light — a touch spills oil and throws you back to your last key, and they cannot follow
you through a bell gate. Deeper floors are bigger, hold more keys, and keep more wardens. Every
run is timed and counted: seconds, steps, map filled, score.

## Play it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts
```

Then open http://localhost:8080. Move with WASD or the arrow keys, or click a corridor to walk
there. Shift hurries, Space drops a chalk mark, T spends a thread, P pauses, R restarts the
depth, M mutes. No network, no build step, no libraries — plain canvas and synthesised sound.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output and writes the dossier with the
vendored make.fun library, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
