export type WorldId = "desk" | "night" | "studio";

export type SceneryKind =
  | "pencil"
  | "books"
  | "mug"
  | "plant"
  | "lamp"
  | "notes"
  | "paint"
  | "brushes";

export type World = {
  sky: [top: string, middle: string, horizon: string];
  ground: string;
  groundLine: string;
  road: string;
  roadLine: string;
  margin: string;
  rails: string[];
  cloud: string;
  light: { sun: string; sunPower: number; sky: string; ground: string; fill: number };
  scenery: SceneryKind[];
  skyline: string[];
  stars: boolean;
};

export const WORLDS: Record<WorldId, World> = {
  desk: {
    sky: ["#2f9bf0", "#7fcdfb", "#d9f3ff"],
    ground: "#2fae7d",
    groundLine: "#6fd3a6",
    road: "#fffdf5",
    roadLine: "#a9d3f5",
    margin: "#ff6b7d",
    rails: ["#ffb81f", "#ff5a6e", "#3d7bff", "#8a5bff"],
    cloud: "#ffffff",
    light: { sun: "#fff6df", sunPower: 2.3, sky: "#e6f6ff", ground: "#8fcfae", fill: 1.9 },
    scenery: ["pencil", "books", "mug", "plant", "notes", "pencil"],
    skyline: ["#8fc4ec", "#a5d2f2", "#9cc0ee"],
    stars: false,
  },
  night: {
    sky: ["#120f3a", "#33257f", "#8a4fc4"],
    ground: "#1f2a6b",
    groundLine: "#4a5cc4",
    road: "#3a3f8f",
    roadLine: "#6f7be0",
    margin: "#ff5fa8",
    rails: ["#3df5c4", "#ff5fa8", "#ffe14a", "#54b8ff"],
    cloud: "#6a56c0",
    light: { sun: "#ffe2a8", sunPower: 2.2, sky: "#a9a4ff", ground: "#3b3a9c", fill: 1.7 },
    scenery: ["lamp", "books", "pencil", "mug", "lamp", "notes"],
    skyline: ["#4b35a0", "#5b40b0", "#43309a"],
    stars: true,
  },
  studio: {
    sky: ["#ff7a59", "#ffb36b", "#ffe9b8"],
    ground: "#d9793f",
    groundLine: "#f0a468",
    road: "#fff4df",
    roadLine: "#f3c58f",
    margin: "#1fa7a0",
    rails: ["#1fa7a0", "#e8436f", "#ffd23f", "#5b52d6"],
    cloud: "#fff3dc",
    light: { sun: "#fff0d0", sunPower: 2.3, sky: "#ffe9d0", ground: "#d98f5a", fill: 1.8 },
    scenery: ["paint", "brushes", "plant", "books", "paint", "notes"],
    skyline: ["#f59a68", "#f7ab78", "#ee8f63"],
    stars: false,
  },
};
