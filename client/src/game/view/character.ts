import * as THREE from "three";
import { bent, Shape } from "./shapes";

export type CharacterId = "rubi" | "stub" | "glo" | "tack" | "mugsy" | "atlas";

type Build = {
  limb: string;
  shoe: string;
  pack: string | null;
  body: (s: Shape) => void;
  /** Where the face sits, and how wide apart things are. */
  face: { y: number; z: number };
  width: number;
};

const INK = "#1d2450";
const PAPER = "#fffaf0";

const BUILDS: Record<CharacterId, Build> = {
  // An eraser in its paper sleeve
  rubi: {
    limb: "#ff8fb1",
    shoe: "#2f6bff",
    pack: "#ffc21a",
    width: 0.98,
    face: { y: 1.12, z: 0.33 },
    body(s) {
      s.box(0.98, 0.86, 0.62, "#ff8fb1", { at: [0, 1.02, 0], round: 0.2 });
      s.box(1.02, 0.62, 0.66, "#2f6bff", { at: [0, 0.6, 0], round: 0.08 });
      s.box(1.04, 0.1, 0.68, PAPER, { at: [0, 0.78, 0], round: 0.03 });
      s.box(1.04, 0.1, 0.68, PAPER, { at: [0, 0.42, 0], round: 0.03 });
      s.box(1.02, 0.15, 0.66, "#ff3d6e", { at: [0, 1.3, 0], round: 0.05 });
    },
  },
  // The end of a well-used pencil
  stub: {
    limb: "#f6d6a8",
    shoe: "#ff5a3d",
    pack: "#2fae7d",
    width: 0.86,
    face: { y: 0.95, z: 0.42 },
    body(s) {
      s.tube(0.46, 0.46, 0.85, "#ffb81f", { at: [0, 0.78, 0], sides: 6, turn: [0, Math.PI / 6, 0] });
      s.tube(0.48, 0.48, 0.18, "#c9d3e6", { at: [0, 1.27, 0] });
      s.tube(0.42, 0.44, 0.3, "#ff7f9f", { at: [0, 1.48, 0] });
      s.tube(0.44, 0.22, 0.2, "#f6d6a8", { at: [0, 0.3, 0], sides: 6, turn: [0, Math.PI / 6, 0] });
    },
  },
  // A highlighter that never dries up
  glo: {
    limb: "#2b2f57",
    shoe: "#ff5fa8",
    pack: "#ff5fa8",
    width: 0.8,
    face: { y: 1, z: 0.36 },
    body(s) {
      s.box(0.8, 0.95, 0.6, "#c8ff2e", { at: [0, 0.8, 0], round: 0.18 });
      s.box(0.66, 0.24, 0.5, "#2b2f57", { at: [0, 1.36, 0], round: 0.08 });
      s.box(0.4, 0.26, 0.24, "#e6ff7a", { at: [0, 1.54, 0], turn: [0, 0, 0.35], round: 0.05 });
      s.box(0.82, 0.24, 0.62, PAPER, { at: [0, 0.55, 0], round: 0.05 });
    },
  },
  // A push pin, sharp and quick
  tack: {
    limb: "#c9d3e6",
    shoe: "#ffc21a",
    pack: "#3d7bff",
    width: 0.8,
    face: { y: 0.98, z: 0.36 },
    body(s) {
      s.tube(0.52, 0.56, 0.2, "#ff4a3d", { at: [0, 1.42, 0], sides: 26 });
      s.tube(0.36, 0.4, 0.75, "#ff6a5c", { at: [0, 0.98, 0], sides: 26 });
      s.tube(0.56, 0.5, 0.26, "#ff4a3d", { at: [0, 0.52, 0], sides: 26 });
    },
  },
  // Runs on coffee
  mugsy: {
    limb: "#fff2dc",
    shoe: "#6b3a26",
    pack: null,
    width: 1,
    face: { y: 0.92, z: 0.48 },
    body(s) {
      s.tube(0.52, 0.46, 1, "#23b8ad", { at: [0, 0.85, 0], sides: 28 });
      s.tube(0.54, 0.54, 0.1, PAPER, { at: [0, 1.36, 0], sides: 28 });
      s.ball(0.44, PAPER, { at: [0, 1.4, 0], scale: [1, 0.42, 1] });
      s.ball(0.26, PAPER, { at: [0.08, 1.6, 0], scale: [1, 0.7, 1] });
      s.ring(0.24, 0.08, "#23b8ad", { at: [0, 0.88, -0.6], turn: [0, Math.PI / 2, 0] });
    },
  },
  // Carries the whole library
  atlas: {
    limb: "#ffd9a0",
    shoe: "#ff8a3d",
    pack: null,
    width: 0.98,
    face: { y: 1.02, z: 0.28 },
    body(s) {
      s.box(1, 1.24, 0.5, "#6a3df0", { at: [0, 0.94, 0], round: 0.08 });
      s.box(0.9, 1.14, 0.42, PAPER, { at: [0.08, 0.94, 0], round: 0.03 });
      s.box(0.6, 0.12, 0.52, "#ffcf3f", { at: [-0.05, 1.3, 0], round: 0.03 });
      s.box(0.6, 0.12, 0.52, "#ffcf3f", { at: [-0.05, 0.6, 0], round: 0.03 });
      s.box(0.14, 0.7, 0.05, "#ff3d6e", { at: [0.3, 1.25, -0.27], round: 0.02 });
    },
  },
};

export type Pose = {
  mood: "run" | "wait" | "cheer" | "fallen";
  speed: number;
  y: number;
  velocityY: number;
  /** 0 to 1, how far into a slide. */
  slide: number;
  /** Sideways speed, for leaning. */
  drift: number;
  /** Turn towards the camera, in radians. */
  facing: number;
};

/** The runner: a body with a face, two arms and two legs, moved by code. */
export class Character {
  readonly root = new THREE.Group();
  private readonly tilt = new THREE.Group();
  private readonly body: THREE.Mesh;
  private readonly arms: THREE.Mesh[] = [];
  private readonly legs: THREE.Mesh[] = [];
  private readonly eyes: THREE.Mesh;
  private readonly material: THREE.MeshLambertMaterial;
  private stride = 0;
  private time = 0;
  private squash = 0;
  private lean = 0;
  private crouch = 0;
  private turn = 0;
  private wasUp = false;

  constructor(id: CharacterId) {
    const build = BUILDS[id];
    this.material = bent(new THREE.MeshLambertMaterial({ vertexColors: true }));

    const body = new Shape();
    build.body(body);
    if (build.pack) {
      // Seen from behind most of the time, so the back gets the detail.
      const z = -build.face.z - 0.14;
      body.box(0.6, 0.62, 0.3, build.pack, { at: [0, 0.86, z], round: 0.12 });
      body.box(0.42, 0.26, 0.1, PAPER, { at: [0, 0.74, z - 0.15], round: 0.04 });
      body.box(0.3, 0.05, 0.05, INK, { at: [0, 0.98, z - 0.15], round: 0.02 });
    }
    this.body = new THREE.Mesh(body.build(0.16), this.material);

    const face = new Shape();
    const { y, z } = build.face;
    for (const side of [-1, 1]) {
      face.ball(0.115, "#ffffff", { at: [side * 0.19, y, z], scale: [1, 1.2, 0.45] });
      face.ball(0.065, INK, { at: [side * 0.18, y, z + 0.045], scale: [1, 1.2, 0.4] });
      face.ball(0.022, "#ffffff", { at: [side * 0.18 + 0.025, y + 0.035, z + 0.07] });
      face.ball(0.06, "#ff6f91", { at: [side * 0.34, y - 0.14, z - 0.02], scale: [1, 0.6, 0.3] });
    }
    face.ring(0.09, 0.024, INK, { at: [0, y - 0.11, z + 0.01], arc: Math.PI, turn: [0, 0, Math.PI] });
    this.eyes = new THREE.Mesh(face.build(0), this.material);
    this.body.add(this.eyes);

    for (const side of [-1, 1]) {
      const arm = new Shape()
        .tube(0.075, 0.07, 0.42, build.limb, { at: [0, -0.2, 0], sides: 10 })
        .ball(0.125, PAPER, { at: [0, -0.45, 0] })
        .build(0);
      const armMesh = new THREE.Mesh(arm, this.material);
      armMesh.position.set(side * (build.width / 2 + 0.05), 0.98, 0);
      this.body.add(armMesh);
      this.arms.push(armMesh);

      const leg = new Shape()
        .tube(0.09, 0.08, 0.34, build.limb, { at: [0, -0.15, 0], sides: 10 })
        .box(0.22, 0.17, 0.38, build.shoe, { at: [0, -0.33, 0.06], round: 0.07 })
        .box(0.23, 0.06, 0.4, PAPER, { at: [0, -0.4, 0.06], round: 0.02 })
        .build(0);
      const legMesh = new THREE.Mesh(leg, this.material);
      legMesh.position.set(side * 0.22, 0.42, 0);
      this.tilt.add(legMesh);
      this.legs.push(legMesh);
    }
    this.tilt.add(this.body);
    this.tilt.scale.setScalar(1.12);
    this.root.add(this.tilt);
    // Built facing the camera; runs facing away.
    this.turn = Math.PI;
  }

  /** Turns to the camera at once, instead of swinging round. */
  faceCamera() {
    this.turn = Math.PI * 2;
  }

  set visible(visible: boolean) {
    this.root.visible = visible;
  }

  animate(dt: number, pose: Pose) {
    this.time += dt;
    const ease = 1 - Math.exp(-dt * 14);
    const [left, right] = this.legs;
    const [armL, armR] = this.arms;
    const up = pose.y > 0.02;
    if (this.wasUp && !up) this.squash = 0.28;
    this.wasUp = up;
    this.squash = Math.max(0, this.squash - dt * 1.8);

    this.crouch += ((pose.slide > 0 ? 1 : 0) - this.crouch) * (1 - Math.exp(-dt * 22));
    this.lean += (pose.drift * 0.03 - this.lean) * ease;
    this.turn += (Math.PI + pose.facing - this.turn) * (1 - Math.exp(-dt * 8));

    let bob = 0;
    let pitch = 0;
    let swing = 0;
    let armLift = 0.12;
    const breathe = Math.sin(this.time * 5);

    if (pose.mood === "run") {
      this.stride += dt * (7 + pose.speed * 0.72);
      swing = Math.sin(this.stride) * 1.05;
      bob = Math.abs(Math.cos(this.stride)) * 0.13;
      pitch = -0.16;
    }
    if (up && pose.mood === "run") {
      swing = 0.9;
      bob = 0;
      pitch = pose.velocityY > 0 ? 0.1 : -0.22;
      armLift = 1.9;
    }
    if (pose.mood === "cheer") {
      const hop = Math.abs(Math.sin(this.time * 6));
      bob = hop * 0.5;
      armLift = 2.5 + breathe * 0.25;
      swing = 0;
    }
    if (pose.mood === "wait") {
      bob = Math.max(0, breathe) * 0.05;
      armLift = 0.2 + breathe * 0.05;
    }

    left.rotation.x = swing;
    right.rotation.x = -swing;
    armL.rotation.set(-swing * 1.1, 0, -armLift);
    armR.rotation.set(swing * 1.1, 0, armLift);
    if (pose.mood === "wait") armR.rotation.z = 2.4 + Math.sin(this.time * 9) * (pose.facing !== 0 ? 0.35 : 0);
    if (pose.mood === "wait" && pose.facing === 0) armR.rotation.z = 0.2;

    if (this.crouch > 0.02) {
      left.rotation.x = THREE.MathUtils.lerp(left.rotation.x, -0.45, this.crouch);
      right.rotation.x = THREE.MathUtils.lerp(right.rotation.x, -0.15, this.crouch);
      armL.rotation.z = THREE.MathUtils.lerp(armL.rotation.z, -1.5, this.crouch);
      armR.rotation.z = THREE.MathUtils.lerp(armR.rotation.z, 1.5, this.crouch);
    }

    const flat = 1 - this.squash - (pose.mood === "wait" ? Math.max(0, -breathe) * 0.03 : 0);
    this.body.scale.set(1 + this.squash * 0.7, flat, 1 + this.squash * 0.7);
    this.body.position.y = bob;
    this.tilt.position.y = 0;

    if (pose.mood === "fallen") {
      this.tilt.rotation.x += (1.5 - this.tilt.rotation.x) * (1 - Math.exp(-dt * 7));
      this.tilt.position.y = 0.32;
      left.rotation.x = 0.5;
      right.rotation.x = -0.4;
    } else {
      // Local axes face the camera, so leaning back into a slide is negative.
      this.tilt.rotation.x = THREE.MathUtils.lerp(-pitch, -1.12, this.crouch);
      this.tilt.position.y = this.crouch * 0.12;
    }
    this.tilt.rotation.z = this.lean;
    this.root.rotation.y = this.turn;
    this.root.position.y = pose.y;
  }

  dispose() {
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.material.dispose();
  }
}
