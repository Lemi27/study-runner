import * as THREE from "three";
import { bent } from "./shapes";

type Particle = {
  life: number;
  span: number;
  size: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  turn: THREE.Euler;
  gravity: number;
};

/** Scraps of paper, dust and sparkles, in one draw call. */
export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private readonly items: Particle[] = [];
  private readonly matrix = new THREE.Matrix4();
  private readonly quaternion = new THREE.Quaternion();
  private readonly scale = new THREE.Vector3();
  private next = 0;
  /** Some are in the air, or still need hiding. */
  private busy = true;
  private readonly count: number;

  constructor(count: number) {
    this.count = count;
    this.mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 0.18),
      bent(new THREE.MeshBasicMaterial()),
      count,
    );
    this.mesh.frustumCulled = false;
    const color = new THREE.Color("#ffffff");
    for (let i = 0; i < count; i++) {
      this.items.push({
        life: 0,
        span: 1,
        size: 0,
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        spin: new THREE.Vector3(),
        turn: new THREE.Euler(),
        gravity: 0,
      });
      this.mesh.setColorAt(i, color);
    }
  }

  burst(
    at: THREE.Vector3,
    colors: string[],
    amount: number,
    options: { speed?: number; size?: number; life?: number; gravity?: number; up?: number; spread?: number } = {},
  ) {
    const { speed = 5, size = 0.16, life = 0.8, gravity = 12, up = 4, spread = 0.2 } = options;
    this.busy = true;
    const color = new THREE.Color();
    for (let i = 0; i < amount; i++) {
      const index = this.next;
      this.next = (this.next + 1) % this.count;
      const p = this.items[index];
      p.span = p.life = life * (0.6 + Math.random() * 0.6);
      p.size = size * (0.6 + Math.random() * 0.8);
      p.gravity = gravity;
      p.position.copy(at);
      p.position.x += (Math.random() - 0.5) * spread;
      p.position.y += (Math.random() - 0.5) * spread;
      p.position.z += (Math.random() - 0.5) * spread;
      const angle = Math.random() * Math.PI * 2;
      const out = speed * (0.3 + Math.random() * 0.7);
      p.velocity.set(Math.cos(angle) * out, up * (0.4 + Math.random() * 0.8), Math.sin(angle) * out);
      p.spin.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6);
      p.turn.set(Math.random() * 6, Math.random() * 6, 0);
      this.mesh.setColorAt(index, color.set(colors[i % colors.length]));
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }

  /** `scroll` is how far the world moved towards the camera this frame. */
  update(dt: number, scroll: number) {
    if (!this.busy) return;
    this.busy = false;
    this.items.forEach((p, i) => {
      p.life -= dt;
      const alive = p.life > 0;
      if (alive) {
        this.busy = true;
        p.velocity.y -= p.gravity * dt;
        p.position.addScaledVector(p.velocity, dt);
        p.position.z += scroll;
        if (p.position.y < 0.05) {
          p.position.y = 0.05;
          p.velocity.multiplyScalar(0.6);
        }
        p.turn.x += p.spin.x * dt;
        p.turn.y += p.spin.y * dt;
      }
      this.scale.setScalar(alive ? p.size * Math.min(1, (p.life / p.span) * 2.5) : 0);
      this.quaternion.setFromEuler(p.turn);
      this.mesh.setMatrixAt(i, this.matrix.compose(p.position, this.quaternion, this.scale));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
