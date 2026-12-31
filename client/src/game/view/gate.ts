import * as THREE from "three";
import { LANE_WIDTH } from "../track";
import { bent, drawn, Shape } from "./shapes";

/** Door colours, left to right. The answer buttons use the same ones. */
export const DOOR_COLORS = ["#ff4d6d", "#ffb703", "#2d7dff"];
export const DOOR_LETTERS = ["A", "B", "C"];

function doorTexture(color: string, mark: string) {
  return drawn(256, 384, (ctx) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 256, 384);
    ctx.strokeStyle = "rgba(255,255,255,.85)";
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, 216, 344);
    ctx.fillStyle = "#fffaf0";
    ctx.beginPath();
    ctx.arc(128, 170, 82, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.font = "900 124px Aileron, ui-rounded, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(mark, 128, 178);
  });
}

function signTexture(text: string, back: string, ink: string) {
  return drawn(1024, 200, (ctx) => {
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, 1024, 200);
    ctx.fillStyle = ink;
    ctx.font = "italic 900 124px Aileron, ui-rounded, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 512, 106);
  });
}

const HALF = LANE_WIDTH * 1.5;

/** A bookshelf wall across the road with one door per answer. */
export class GateModel {
  readonly root = new THREE.Group();
  private readonly doors: THREE.Mesh[] = [];
  private readonly closed: THREE.Mesh[] = [];
  private readonly open = [0, 0, 0];
  private readonly wall: THREE.Mesh;
  private readonly sign: THREE.Mesh;
  private shake = 0;

  constructor() {
    const wall = new Shape();
    for (let i = 0; i <= 3; i++) {
      const x = -HALF + i * LANE_WIDTH;
      const colors = ["#6a3df0", "#23b8ad", "#ff8a3d", "#ffcf3f", "#ff6fa3", "#3d7bff", "#2fae7d"];
      const wide = i === 0 || i === 3 ? 1 : 0.46;
      const shift = i === 0 ? -0.3 : i === 3 ? 0.3 : 0;
      for (let k = 0; k < 7; k++) {
        const w = wide - (k % 2) * 0.08;
        wall.box(w, 0.5, 1.3, colors[(k + i * 2) % 7], { at: [x + shift, 0.27 + k * 0.52, -0.7], round: 0.07 });
        wall.box(w * 0.5, 0.12, 0.04, "#fffaf0", { at: [x + shift, 0.27 + k * 0.52, -0.03], round: 0.01 });
      }
    }
    wall.box(HALF * 2 + 2.2, 0.34, 1.7, "#ffb81f", { at: [0, 3.86, -0.7], round: 0.1 });
    wall.box(HALF * 2 + 1.2, 1.5, 0.5, "#1d2450", { at: [0, 4.75, -0.7], round: 0.14 });
    // Two pencils prop up the ends
    for (const side of [-1, 1]) {
      const x = side * (HALF + 1);
      wall.tube(0.26, 0.26, 5.4, "#ffb81f", { at: [x, 2.7, -0.4], sides: 6 });
      wall.tube(0.02, 0.26, 0.6, "#f6d6a8", { at: [x, 5.7, -0.4], sides: 6 });
    }
    this.wall = new THREE.Mesh(wall.build(0.15), bent(new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.root.add(this.wall);

    this.sign = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF * 2 + 0.7, 1.2),
      bent(new THREE.MeshBasicMaterial({ map: signTexture("STUDY GATE", "#1d2450", "#ffe14a") })),
    );
    this.sign.position.set(0, 4.75, -0.42);
    this.root.add(this.sign);

    const door = new THREE.PlaneGeometry(LANE_WIDTH - 0.44, 3.62);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * LANE_WIDTH;
      const mesh = new THREE.Mesh(
        door,
        bent(new THREE.MeshBasicMaterial({ map: doorTexture(DOOR_COLORS[i], DOOR_LETTERS[i]) })),
      );
      mesh.position.set(x, 1.83, -0.45);
      this.doors.push(mesh);
      this.root.add(mesh);
      const shut = new THREE.Mesh(
        door,
        bent(new THREE.MeshBasicMaterial({ map: doorTexture("#8b90a8", "✕") })),
      );
      shut.position.copy(mesh.position);
      shut.position.z += 0.02;
      shut.visible = false;
      this.closed.push(shut);
      this.root.add(shut);
    }
    this.root.visible = false;
  }

  /** Shuts every door again; doors past `count` are out of use. */
  reset(count: number) {
    this.open.fill(0);
    this.closed.forEach((door, i) => (door.visible = i >= count));
  }

  rattle() {
    this.shake = 0.5;
  }

  /** `right` opens once answered; `wrong` is crossed out; `focus` stands out. */
  update(dt: number, state: { right: number | null; wrong: number | null; focus: number | null }) {
    this.shake = Math.max(0, this.shake - dt);
    this.doors.forEach((door, i) => {
      const target = state.right === i ? 1 : 0;
      this.open[i] += (target - this.open[i]) * (1 - Math.exp(-dt * 7));
      door.position.y = 1.83 - this.open[i] * 3.7;
      if (state.wrong === i) this.closed[i].visible = true;
      const shake = state.wrong === i && this.shake > 0 ? Math.sin(this.shake * 60) * 0.06 : 0;
      this.closed[i].position.x = (i - 1) * LANE_WIDTH + shake;
      const size = state.focus === i ? 1.05 : 1;
      door.scale.x += (size - door.scale.x) * (1 - Math.exp(-dt * 12));
      door.position.z = -0.45 + (state.focus === i ? 0.12 : 0);
    });
  }

  dispose() {
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      const material = o.material as THREE.MeshBasicMaterial;
      material.map?.dispose();
      material.dispose();
    });
  }
}

/** The finish line: a chequered banner between two tall pencils. */
export function buildFinish(): THREE.Group {
  const group = new THREE.Group();
  const s = new Shape();
  for (const side of [-1, 1]) {
    s.tube(0.34, 0.34, 6, "#ff4d6d", { at: [side * (HALF + 0.7), 3, 0], sides: 6 });
    s.tube(0.02, 0.34, 0.8, "#f6d6a8", { at: [side * (HALF + 0.7), 6.4, 0], sides: 6 });
  }
  for (let i = 0; i < 14; i++) {
    for (let k = 0; k < 2; k++) {
      s.box(0.6, 0.6, 0.12, (i + k) % 2 ? "#1d2450" : "#fffaf0", {
        at: [-HALF - 0.45 + i * 0.6, 5.7 - k * 0.6, 0],
        round: 0.01,
      });
      s.box(0.55, 0.02, 0.55, (i + k) % 2 ? "#1d2450" : "#fffaf0", { at: [-HALF - 0.1 + i * 0.55, 0.03, -k * 0.55], round: 0.005 });
    }
  }
  group.add(new THREE.Mesh(s.build(0.1), bent(new THREE.MeshLambertMaterial({ vertexColors: true }))));
  group.visible = false;
  return group;
}
