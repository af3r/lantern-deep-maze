// Depth table: each stair down is a bigger maze, one more lock, one more warden.

export const DEPTHS = [
  { name: "The Sunken Stair", cols: 17, rows: 15, keys: 1, wardens: 0, oil: 150, braid: 0.10 },
  { name: "Cistern of Bells", cols: 21, rows: 17, keys: 2, wardens: 1, oil: 175, braid: 0.09 },
  { name: "The Moth Gallery", cols: 25, rows: 19, keys: 3, wardens: 2, oil: 200, braid: 0.08 },
  { name: "Salt and Cinder", cols: 29, rows: 21, keys: 3, wardens: 3, oil: 215, braid: 0.07 },
  { name: "The Drowned Archive", cols: 33, rows: 23, keys: 4, wardens: 3, oil: 235, braid: 0.06 },
  { name: "Below the Last Bell", cols: 37, rows: 25, keys: 4, wardens: 4, oil: 250, braid: 0.05 },
];

export function depthConfig(depth) {
  if (depth <= DEPTHS.length) return { ...DEPTHS[depth - 1], depth };
  const extra = depth - DEPTHS.length;
  const last = DEPTHS[DEPTHS.length - 1];
  return {
    name: `The Unlit Deep ${extra}`,
    cols: Math.min(45, last.cols + extra * 2),
    rows: Math.min(27, last.rows + extra),
    keys: Math.min(6, last.keys + Math.floor(extra / 2)),
    wardens: Math.min(6, last.wardens + Math.floor(extra / 2)),
    oil: last.oil + extra * 12,
    braid: 0.05,
    depth,
  };
}

export const RULES_TEXT = [
  "Find every brass key, then reach the golden door.",
  "Your lantern burns oil the whole way down.",
  "Moth-wardens hunt by lantern-light: a touch costs oil",
  "and throws you back to your last key.",
];
