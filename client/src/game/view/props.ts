import * as THREE from "three";
import type { ObstacleKind } from "../track";
import { LANE_WIDTH } from "../track";
import { Shape } from "./shapes";
import type { SceneryKind } from "./worlds";

// Obstacles share one colour per action, so a glance is enough:
// yellow = jump, violet = slide under, red = go round.
const JUMP = "#ffc21a";
const JUMP_DARK = "#e08a00";
const SLIDE = "#8b5cff";
const SLIDE_DARK = "#5a2fd0";
const STOP = "#f5364f";
const STOP_DARK = "#b81433";
const PAPER = "#fff8e8";
const INK = "#1d2450";
const METAL = "#c9d3e6";

function books(shape: Shape, colors: string[], width: number, depth: number, thick: number, z: number, y = 0) {
  colors.forEach((color, i) => {
    const w = width - (i % 2) * 0.16;
    const turn = ((i * 37) % 5 - 2) * 0.03;
    const at = y + thick * (i + 0.5);
    shape.box(w, thick * 0.94, depth, color, { at: [0, at, z], turn: [0, turn, 0], round: 0.05 });
    shape.box(w - 0.1, thick * 0.6, depth - 0.02, PAPER, { at: [0.09, at, z + 0.03], turn: [0, turn, 0], round: 0.02 });
    shape.box(w * 0.5, thick * 0.3, 0.03, PAPER, { at: [-w * 0.1, at, z + depth / 2 + 0.03], turn: [0, turn, 0], round: 0.01 });
  });
}

// Each obstacle's front edge (nearest the runner) is at z = 0; it reaches back
// towards -z. All are drawn a touch smaller than their collision box is long.
export const OBSTACLES: Record<ObstacleKind, (() => THREE.BufferGeometry)[]> = {
  low: [
    () => {
      const s = new Shape();
      books(s, [JUMP_DARK, JUMP], 2, 0.86, 0.42, -0.45);
      return s.build();
    },
    () => {
      // A roll of tape, lying on its edge
      const s = new Shape();
      s.tube(0.95, 0.95, 0.72, JUMP, { at: [0, 0.4, -0.45], sides: 28, scale: [1, 1, 0.55] });
      s.tube(0.55, 0.55, 0.76, PAPER, { at: [0, 0.4, -0.45], sides: 24, scale: [1, 1, 0.5] });
      s.tube(0.42, 0.42, 0.79, INK, { at: [0, 0.4, -0.45], sides: 24, scale: [1, 1, 0.45] });
      return s.build();
    },
    () => {
      // A chunky sharpener
      const s = new Shape();
      s.box(1.8, 0.8, 0.84, JUMP, { at: [0, 0.4, -0.45], round: 0.12 });
      s.box(0.9, 0.08, 0.7, METAL, { at: [0.15, 0.83, -0.45], turn: [0, 0.18, 0.05], round: 0.02 });
      s.tube(0.09, 0.09, 0.06, INK, { at: [0.15, 0.89, -0.45] });
      s.tube(0.24, 0.24, 0.05, INK, { at: [-0.4, 0.42, -0.02], turn: [Math.PI / 2, 0, 0] });
      return s.build();
    },
  ],
  bar: [
    () => {
      // A ruler across two push pins, its marks along the edge you duck
      const s = new Shape();
      const w = LANE_WIDTH;
      s.box(w + 0.02, 1.35, 0.2, SLIDE, { at: [0, 2.05, -0.3], round: 0.07 });
      for (let i = 0; i < 9; i++) {
        const tall = i % 4 === 0 ? 0.6 : 0.32;
        s.box(0.07, tall, 0.24, PAPER, { at: [-0.92 + i * 0.23, 1.4 + tall / 2, -0.3], round: 0.01 });
      }
      s.ball(0.15, SLIDE_DARK, { at: [0, 2.45, -0.2], scale: [1, 1, 0.3] });
      for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) {
        s.tube(0.03, 0.05, 1.5, METAL, { at: [x, 0.75, -0.3], sides: 8 });
        s.tube(0.2, 0.24, 0.5, "#ff6fa3", { at: [x, 2.95, -0.3], sides: 16 });
        s.tube(0.28, 0.28, 0.1, "#ff6fa3", { at: [x, 3.22, -0.3], sides: 16 });
      }
      return s.build(0.1);
    },
    () => {
      // Sticky notes pinned to a line
      const s = new Shape();
      const w = LANE_WIDTH;
      s.tube(0.1, 0.1, w, SLIDE_DARK, { at: [0, 2.7, -0.3], turn: [0, 0, Math.PI / 2], sides: 10 });
      s.box(1.02, 1.2, 0.12, SLIDE, { at: [-0.56, 1.98, -0.3], turn: [0, 0, 0.05], round: 0.04 });
      s.box(1.02, 1.2, 0.12, "#a883ff", { at: [0.56, 1.94, -0.27], turn: [0, 0, -0.04], round: 0.04 });
      for (const x of [-0.56, 0.56]) {
        for (const y of [2.2, 1.95, 1.7]) s.box(0.62, 0.07, 0.14, SLIDE_DARK, { at: [x, y, -0.27], round: 0.02 });
      }
      for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) {
        s.tube(0.04, 0.05, 2.8, METAL, { at: [x, 1.4, -0.3], sides: 8 });
        s.ball(0.15, "#ff6fa3", { at: [x, 2.8, -0.3] });
      }
      return s.build(0.1);
    },
    () => {
      // A fat highlighter laid across
      const s = new Shape();
      const w = LANE_WIDTH;
      s.tube(0.62, 0.62, w * 0.62, SLIDE, { at: [-w * 0.19, 1.92, -0.3], turn: [0, 0, Math.PI / 2], scale: [1, 1, 0.5] });
      s.tube(0.52, 0.62, w * 0.36, SLIDE_DARK, { at: [w * 0.31, 1.92, -0.3], turn: [0, 0, -Math.PI / 2], scale: [1, 1, 0.5] });
      s.box(0.7, 0.4, 0.68, PAPER, { at: [-0.5, 1.92, -0.3], round: 0.03 });
      for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) {
        s.tube(0.04, 0.05, 2.6, METAL, { at: [x, 1.3, -0.3], sides: 8 });
        s.ball(0.15, "#ff6fa3", { at: [x, 2.66, -0.3] });
      }
      return s.build(0.1);
    },
  ],
  block: [
    () => {
      const s = new Shape();
      books(s, [STOP_DARK, STOP, "#ff6b7d", STOP, STOP_DARK], 2, 1.6, 0.56, -0.9);
      return s.build();
    },
    () => {
      // Mug
      const s = new Shape();
      s.tube(0.95, 0.85, 2.3, STOP, { at: [0, 1.15, -0.95], sides: 28 });
      s.tube(0.97, 0.97, 0.12, PAPER, { at: [0, 2.32, -0.95], sides: 28 });
      s.tube(0.8, 0.8, 0.06, "#5b2b1d", { at: [0, 2.38, -0.95], sides: 24 });
      s.box(1.2, 0.5, 0.1, PAPER, { at: [0, 1.25, -0.08], round: 0.04 });
      s.box(0.8, 0.12, 0.1, STOP_DARK, { at: [0, 1.25, -0.02], round: 0.02 });
      return s.build();
    },
    () => {
      // Tin of pencils
      const s = new Shape();
      s.box(1.9, 1.9, 1.5, STOP, { at: [0, 0.95, -0.9], round: 0.16 });
      s.box(1.94, 0.3, 1.54, PAPER, { at: [0, 1.25, -0.9], round: 0.1 });
      const tips = ["#ffb81f", "#3d7bff", "#ff8ab0", "#2fae7d"];
      tips.forEach((color, i) => {
        const x = -0.6 + i * 0.4;
        const h = 1 + ((i * 7) % 3) * 0.22;
        s.tube(0.17, 0.17, h, color, { at: [x, 1.9 + h / 2, -0.9 + (i % 2) * 0.3], sides: 6 });
        s.tube(0.02, 0.17, 0.32, "#f3cf9d", { at: [x, 2.05 + h, -0.9 + (i % 2) * 0.3], sides: 6 });
      });
      return s.build();
    },
  ],
  long: [
    () => {
      // Zipped pencil case
      const s = new Shape();
      s.box(2.02, 2, 6.9, STOP, { at: [0, 1, -3.5], round: 0.4 });
      s.box(0.22, 0.08, 6.4, PAPER, { at: [0, 2.01, -3.5], round: 0.03 });
      for (let i = 0; i < 16; i++) s.box(0.3, 0.05, 0.12, METAL, { at: [0, 2.06, -0.6 - i * 0.39], round: 0.02 });
      s.box(1.3, 0.8, 0.08, PAPER, { at: [0, 1.05, 0.02], round: 0.03 });
      s.box(0.9, 0.12, 0.08, STOP_DARK, { at: [0, 1.2, 0.05], round: 0.02 });
      s.box(0.6, 0.12, 0.08, STOP_DARK, { at: [-0.15, 0.92, 0.05], round: 0.02 });
      return s.build();
    },
    () => {
      // A row of books standing on edge
      const s = new Shape();
      const colors = [STOP, STOP_DARK, "#ff6b7d", STOP, "#d92244", STOP, STOP_DARK];
      colors.forEach((color, i) => {
        const h = 2.1 + ((i * 5) % 3) * 0.2;
        s.box(1.95, h, 0.92, color, { at: [0, h / 2, -0.5 - i * 1], round: 0.07 });
        s.box(1.5, 0.12, 0.94, PAPER, { at: [0, h - 0.3, -0.5 - i * 1], round: 0.02 });
      });
      s.box(1.1, 0.5, 0.06, PAPER, { at: [0, 1.1, -0.02], round: 0.02 });
      return s.build();
    },
    () => {
      // Crayon box
      const s = new Shape();
      s.box(2, 1.7, 6.9, STOP, { at: [0, 0.85, -3.5], round: 0.08 });
      const tips = ["#ffb81f", "#3d7bff", "#2fae7d", "#ff8ab0", "#8b5cff", "#54b8ff", "#ff9a3d"];
      tips.forEach((color, i) => {
        s.tube(0.36, 0.36, 0.5, color, { at: [0, 1.85, -0.55 - i * 0.98], sides: 14 });
        s.tube(0.12, 0.33, 0.35, color, { at: [0, 2.26, -0.55 - i * 0.98], sides: 14 });
      });
      s.box(1.5, 0.7, 0.06, PAPER, { at: [0, 0.9, 0], round: 0.02 });
      s.ball(0.2, "#ffb81f", { at: [-0.4, 0.9, 0.02], scale: [1, 1, 0.3] });
      s.ball(0.2, "#3d7bff", { at: [0, 0.9, 0.02], scale: [1, 1, 0.3] });
      s.ball(0.2, "#2fae7d", { at: [0.4, 0.9, 0.02], scale: [1, 1, 0.3] });
      return s.build();
    },
  ],
};

/** A fat succulent leaf, pointing up from its foot. */
const LEAF = new THREE.SphereGeometry(0.5, 10, 8).scale(0.55, 2.2, 0.3).translate(0, 1, 0);

const COVERS = ["#3d7bff", "#ff8a3d", "#1fb5a8", "#ffcf3f", "#ff6fa3", "#7d5bff"];

export const SCENERY: Record<SceneryKind, () => THREE.BufferGeometry> = {
  pencil: () => {
    const s = new Shape();
    s.tube(0.75, 0.75, 7, "#ffb81f", { at: [0, 3.5, 0], sides: 6 });
    s.tube(0.76, 0.76, 0.5, "#ff7d2e", { at: [0, 6.4, 0], sides: 6 });
    s.tube(0.2, 0.75, 1.3, "#f6d6a8", { at: [0, 7.65, 0], sides: 6 });
    s.tube(0.01, 0.21, 0.42, INK, { at: [0, 8.48, 0], sides: 6 });
    s.tube(0.8, 0.8, 0.7, METAL, { at: [0, 0.35, 0], sides: 18 });
    return s.build(0.35);
  },
  books: () => {
    const s = new Shape();
    books(s, COVERS, 4.4, 3.2, 0.95, 0);
    return s.build();
  },
  mug: () => {
    const s = new Shape();
    s.tube(1.7, 1.5, 3.4, "#fff2dc", { at: [0, 1.7, 0], sides: 30 });
    s.tube(1.66, 1.56, 0.7, "#ff6b5e", { at: [0, 1.5, 0], sides: 30, scale: [1.02, 1, 1.02] });
    s.tube(1.5, 1.5, 0.08, "#6b3a26", { at: [0, 3.4, 0], sides: 26 });
    s.ring(0.85, 0.24, "#fff2dc", { at: [1.75, 1.8, 0] });
    return s.build();
  },
  plant: () => {
    const s = new Shape();
    s.tube(1.35, 1, 1.7, "#f2714b", { at: [0, 0.85, 0], sides: 24 });
    s.tube(1.5, 1.5, 0.4, "#ff8a62", { at: [0, 1.7, 0], sides: 24 });
    const greens = ["#1f9e58", "#35c06f", "#5bd98a"];
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const lean = 0.25 + (i % 4) * 0.22;
      s.add(LEAF, greens[i % 3], {
        at: [Math.cos(a) * 0.45, 1.9, Math.sin(a) * 0.45],
        turn: [Math.sin(a) * lean, 0, -Math.cos(a) * lean],
        scale: 1 + (i % 3) * 0.2,
      });
    }
    return s.build();
  },
  lamp: () => {
    const s = new Shape();
    s.tube(1.3, 1.5, 0.4, "#ff5fa8", { at: [0, 0.2, 0], sides: 26 });
    s.tube(0.14, 0.14, 4, METAL, { at: [0.5, 2.2, 0], turn: [0, 0, -0.25] });
    s.ball(0.28, "#ff5fa8", { at: [1, 4.2, 0] });
    s.tube(0.14, 0.14, 3.4, METAL, { at: [0.05, 5.4, 0], turn: [0, 0, 0.67] });
    s.tube(0.4, 1.35, 1.5, "#ff5fa8", { at: [-1.4, 6.5, 0], turn: [0, 0, -0.5], sides: 24 });
    s.ball(0.75, "#fff3b0", { at: [-1.7, 5.95, 0] });
    return s.build(0.15);
  },
  notes: () => {
    const s = new Shape();
    const colors = ["#ffe14a", "#ff9ac0", "#8fe3ff"];
    s.box(3, 0.9, 3, "#ffe14a", { at: [0, 0.45, 0], round: 0.05 });
    colors.forEach((color, i) => {
      s.box(2.2, 2.2, 0.12, color, { at: [-0.6 + i * 0.7, 2 + i * 0.35, 0.5 - i * 0.5], turn: [-0.1, 0.1 * i, 0.12 - i * 0.14], round: 0.03 });
      for (let k = 0; k < 3; k++) {
        s.box(1.4, 0.1, 0.14, INK, { at: [-0.6 + i * 0.7, 2.4 + i * 0.35 - k * 0.38, 0.53 - i * 0.5], turn: [-0.1, 0.1 * i, 0.12 - i * 0.14], round: 0.02 });
      }
    });
    return s.build(0.2);
  },
  paint: () => {
    const s = new Shape();
    const tins: [string, number, number, number][] = [
      ["#e8436f", -1.2, 0.3, 2.2],
      ["#1fa7a0", 1.1, 0.5, 2.8],
      ["#ffd23f", 0.1, -1.4, 3.6],
    ];
    for (const [color, x, z, h] of tins) {
      s.tube(1.05, 1.05, h, "#f4f1ea", { at: [x, h / 2, z], sides: 24 });
      s.tube(1.08, 1.08, h * 0.45, color, { at: [x, h * 0.45, z], sides: 24 });
      s.tube(0.95, 0.95, 0.1, color, { at: [x, h, z], sides: 24 });
      s.ball(0.3, color, { at: [x + 0.75, h - 0.15, z + 0.7], scale: [1, 1.8, 0.6] });
    }
    return s.build();
  },
  brushes: () => {
    const s = new Shape();
    s.tube(1.3, 1.1, 2.6, "#5b52d6", { at: [0, 1.3, 0], sides: 24 });
    s.tube(1.34, 1.34, 0.25, "#fff4df", { at: [0, 2.5, 0], sides: 24 });
    const colors = ["#e8436f", "#1fa7a0", "#ffd23f", "#ff7a59", "#3d7bff"];
    colors.forEach((color, i) => {
      const a = i * 1.25;
      const lean = 0.16;
      const x = Math.cos(a) * 0.6;
      const z = Math.sin(a) * 0.6;
      const h = 3.4 + (i % 3) * 0.7;
      const turn: [number, number, number] = [Math.sin(a) * lean, 0, -Math.cos(a) * lean];
      s.tube(0.13, 0.16, h, "#f6d6a8", { at: [x, 2 + h / 2, z], turn, sides: 8 });
      s.tube(0.2, 0.2, 0.5, METAL, { at: [x * 1.6, 2 + h, z * 1.6], turn, sides: 10 });
      s.ball(0.32, color, { at: [x * 1.75, 2.55 + h, z * 1.75], turn, scale: [0.9, 1.8, 0.9] });
    });
    return s.build();
  },
};
