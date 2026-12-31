import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Everything in the world is built here from simple solids, merged into one
// mesh per object with its colours stored per corner. That keeps the whole
// scene to a few dozen draw calls, which is what phones care about.

/** Shared by every bent material: how much the world curves away. */
export const bend = {
  uBend: { value: new THREE.Vector2(0, 0.0011) },
};

/** Makes a material curve with distance, so the road rolls over a horizon. */
export function bent<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBend = bend.uBend;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform vec2 uBend;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        float away = max(0.0, -mvPosition.z - 6.0);
        vec3 curve = vec3(uBend.x, -uBend.y, 0.0) * away * away;
        mvPosition.xyz += (viewMatrix * vec4(curve, 0.0)).xyz;
        gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  material.customProgramCacheKey = () => "bent";
  return material;
}

type Vec = [number, number, number];
type Place = { at?: Vec; turn?: Vec; scale?: Vec | number };

export class Shape {
  private parts: THREE.BufferGeometry[] = [];

  add(source: THREE.BufferGeometry, color: THREE.ColorRepresentation, place: Place = {}) {
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    const { at = [0, 0, 0], turn = [0, 0, 0], scale = 1 } = place;
    const size = typeof scale === "number" ? [scale, scale, scale] : scale;
    geometry.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...at),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
        new THREE.Vector3(size[0], size[1], size[2]),
      ),
    );
    const c = new THREE.Color(color);
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.deleteAttribute("uv");
    this.parts.push(geometry);
    return this;
  }

  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, place: Place & { round?: number } = {}) {
    const round = Math.min(place.round ?? 0.08, w / 2.1, h / 2.1, d / 2.1);
    return this.add(new RoundedBoxGeometry(w, h, d, 2, round), color, place);
  }

  tube(top: number, bottom: number, h: number, color: THREE.ColorRepresentation, place: Place & { sides?: number } = {}) {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, place.sides ?? 18), color, place);
  }

  ball(r: number, color: THREE.ColorRepresentation, place: Place = {}) {
    return this.add(new THREE.SphereGeometry(r, 16, 12), color, place);
  }

  ring(r: number, thick: number, color: THREE.ColorRepresentation, place: Place & { arc?: number } = {}) {
    return this.add(new THREE.TorusGeometry(r, thick, 8, 22, place.arc ?? Math.PI * 2), color, place);
  }

  /** Joins the parts. `shade` darkens the foot, as if lit from above. */
  build(shade = 0.28): THREE.BufferGeometry {
    const geometry = mergeGeometries(this.parts)!;
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    const position = geometry.attributes.position;
    const color = geometry.attributes.color;
    const height = Math.max(0.001, max.y - min.y);
    for (let i = 0; i < position.count; i++) {
      const t = Math.min(1, ((position.getY(i) - min.y) / height) * 1.6);
      const k = 1 - shade * (1 - t);
      color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * k);
    }
    for (const part of this.parts) part.dispose();
    return geometry;
  }
}

/** A canvas-drawn texture. */
export function drawn(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
