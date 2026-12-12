// Keyboard and mouse, translated into plain intents the game loop consumes.

const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
};

export function createInput(canvas, hooks) {
  const held = new Set();
  let lastDir = null;

  window.addEventListener("keydown", (event) => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      held.add(event.code);
      lastDir = KEY_DIRS[event.code];
      hooks.onAnyInput();
      return;
    }
    if (event.repeat) return;
    const action = {
      Space: "chalk", KeyT: "thread", KeyP: "pause", Escape: "pause",
      KeyR: "restart", KeyM: "mute", Enter: "confirm", NumpadEnter: "confirm",
    }[event.code];
    if (action) {
      event.preventDefault();
      hooks.onAction(action);
    }
    hooks.onAnyInput();
  });

  window.addEventListener("keyup", (event) => {
    held.delete(event.code);
    if (![...held].some((code) => KEY_DIRS[code] === lastDir)) {
      const remaining = [...held].filter((code) => KEY_DIRS[code]);
      lastDir = remaining.length ? KEY_DIRS[remaining[remaining.length - 1]] : null;
    }
  });

  canvas.addEventListener("pointerdown", (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    hooks.onAnyInput();
    hooks.onClick(x, y);
  });

  return {
    direction() { return lastDir; },
    dashing() { return held.has("ShiftLeft") || held.has("ShiftRight"); },
    clear() { held.clear(); lastDir = null; },
  };
}

export function dirFromDelta(dx, dy) {
  if (dx === 1) return { dx: 1, dy: 0 };
  if (dx === -1) return { dx: -1, dy: 0 };
  if (dy === 1) return { dx: 0, dy: 1 };
  if (dy === -1) return { dx: 0, dy: -1 };
  return null;
}
