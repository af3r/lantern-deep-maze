// Depth table: each stair down is a bigger maze, one more lock, one more
// warden — and its own stone, so no two floors look alike.

export const DEPTHS = [
  {
    name: "The Sunken Stair", cols: 17, rows: 15, keys: 1, wardens: 0, oil: 150, braid: 0.10,
    theme: {
      bgTop: "#0e2a24", bgBot: "#061612", panel: "rgba(12,38,32,0.94)",
      floorSeen: "#3d6b5c", floorSeenAlt: "#356052", floorWalked: "#57836a", floorWalkedAlt: "#4d7860",
      floorDark: "#12291f", floorDarkAlt: "#0f231a", wall: "#cfe3b8", wallDim: "rgba(140,180,150,0.36)",
      accent: "#8fe3b0", mapSeen: "#8fe3b0", mapDim: "#2e6f52",
    },
  },
  {
    name: "Cistern of Bells", cols: 21, rows: 17, keys: 2, wardens: 1, oil: 175, braid: 0.09,
    theme: {
      bgTop: "#0d2742", bgBot: "#060f1e", panel: "rgba(11,34,56,0.94)",
      floorSeen: "#33597e", floorSeenAlt: "#2c4f70", floorWalked: "#47749c", floorWalkedAlt: "#3f6890",
      floorDark: "#101f33", floorDarkAlt: "#0d1a2b", wall: "#bcd9f2", wallDim: "rgba(120,165,210,0.36)",
      accent: "#7cc7ff", mapSeen: "#7cc7ff", mapDim: "#2e5a80",
    },
  },
  {
    name: "The Moth Gallery", cols: 25, rows: 19, keys: 3, wardens: 2, oil: 200, braid: 0.08,
    theme: {
      bgTop: "#271a3e", bgBot: "#120a20", panel: "rgba(34,22,56,0.94)",
      floorSeen: "#54406e", floorSeenAlt: "#493862", floorWalked: "#6e558c", floorWalkedAlt: "#634b7e",
      floorDark: "#1d1430", floorDarkAlt: "#181026", wall: "#e2ccf5", wallDim: "rgba(175,145,220,0.38)",
      accent: "#c99aff", mapSeen: "#c99aff", mapDim: "#5a4390",
    },
  },
  {
    name: "Salt and Cinder", cols: 29, rows: 21, keys: 3, wardens: 3, oil: 215, braid: 0.07,
    theme: {
      bgTop: "#38200f", bgBot: "#1c0f06", panel: "rgba(52,30,14,0.94)",
      floorSeen: "#7a5636", floorSeenAlt: "#6d4b2e", floorWalked: "#97703f", floorWalkedAlt: "#876337",
      floorDark: "#2b1a0d", floorDarkAlt: "#24150a", wall: "#f5dfba", wallDim: "rgba(220,175,120,0.38)",
      accent: "#ffb84d", mapSeen: "#ffcf87", mapDim: "#8a5a28",
    },
  },
  {
    name: "The Drowned Archive", cols: 33, rows: 23, keys: 4, wardens: 3, oil: 235, braid: 0.06,
    theme: {
      bgTop: "#0a2436", bgBot: "#04121e", panel: "rgba(9,34,50,0.94)",
      floorSeen: "#2c5a6e", floorSeenAlt: "#265062", floorWalked: "#3f7a8c", floorWalkedAlt: "#376c7e",
      floorDark: "#0d2231", floorDarkAlt: "#0a1c29", wall: "#c8ecd9", wallDim: "rgba(120,200,190,0.38)",
      accent: "#57e6c8", mapSeen: "#57e6c8", mapDim: "#256a66",
    },
  },
  {
    name: "Below the Last Bell", cols: 37, rows: 25, keys: 4, wardens: 4, oil: 250, braid: 0.05,
    theme: {
      bgTop: "#360f16", bgBot: "#1a060b", panel: "rgba(52,14,22,0.94)",
      floorSeen: "#6e3440", floorSeenAlt: "#612c38", floorWalked: "#8c4754", floorWalkedAlt: "#7c3e4a",
      floorDark: "#291016", floorDarkAlt: "#210d12", wall: "#f5cdb8", wallDim: "rgba(225,150,140,0.38)",
      accent: "#ff8a7a", mapSeen: "#ffb09a", mapDim: "#84384a",
    },
  },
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
    theme: last.theme,
    depth,
  };
}

export const RULES_TEXT = [
  "Find every brass key, then reach the golden door.",
  "Your lantern burns oil the whole way down.",
  "Moth-wardens hunt by lantern-light: a touch costs oil",
  "and throws you back to your last key.",
  "Paired bell gates ring you across the maze —",
  "a shortcut, if you dare to be heard.",
];
