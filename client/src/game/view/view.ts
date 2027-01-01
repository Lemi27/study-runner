import * as THREE from "three";
import type { Game, GameEvent } from "../game";
import { LANE_WIDTH, speedAt, type ObstacleKind } from "../track";
import { Character, type CharacterId, type Pose } from "./character";
import { buildFinish, DOOR_COLORS, GateModel } from "./gate";
import { Particles } from "./particles";
import { OBSTACLES, SCENERY } from "./props";
import { QUALITY, type Quality } from "./quality";
import { bend, bent, drawn, Shape } from "./shapes";
import { WORLDS, type World, type WorldId } from "./worlds";

const FAR = 130;
const ROAD_WIDTH = LANE_WIDTH * 3 + 0.5;
const RAIL_LENGTH = 9;
const TILE = 8; // metres per tile of the cutting mat
const PAGE = 32; // metres per page of the road, before its doodles repeat
const laneX = (lane: number) => (lane - 1) * LANE_WIDTH;

type Scatter = { mesh: THREE.InstancedMesh; spots: { x: number; at: number; turn: number; size: number }[] };

/** Draws a Game. Owns the canvas, and never changes the game's state. */
export class GameView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  private readonly character: Character;
  private readonly world: World;
  private readonly solid = bent(new THREE.MeshLambertMaterial({ vertexColors: true }));
  private readonly obstacleMeshes = new Map<ObstacleKind, THREE.InstancedMesh[]>();
  private coins!: THREE.InstancedMesh;
  private readonly shadows: THREE.InstancedMesh;
  private readonly road: THREE.Mesh;
  private readonly ground: THREE.Mesh;
  private readonly rails: THREE.InstancedMesh[] = [];
  private readonly scatter: Scatter[] = [];
  private readonly clouds: THREE.Mesh[] = [];
  private readonly planes: THREE.Mesh[] = [];
  private gate!: GateModel;
  private finish!: THREE.Group;
  private readonly particles: Particles;
  private readonly owned: { dispose(): void }[] = [];

  private readonly matrix = new THREE.Matrix4();
  private readonly position = new THREE.Vector3();
  private readonly quaternion = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly scale = new THREE.Vector3(1, 1, 1);

  private time = 0;
  private lastDistance = 0;
  private lastX = 0;
  private shake = 0;
  private kick = 0;
  private dust = 0;
  private portrait = 1;
  private zoom = 0;
  /** The door the player is pointing at, while a question is open. */
  focus: number | null = null;

  /** With `showcase`, only what showcase() draws is built. */
  constructor(canvas: HTMLCanvasElement, options: { world: WorldId; character: CharacterId; quality: Quality; showcase?: boolean }) {
    const settings = QUALITY[options.quality];
    this.world = WORLDS[options.world];
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: options.quality !== "low",
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.pixelRatio));

    const { sky, light } = this.world;
    this.scene.background = new THREE.Color(sky[2]);
    this.scene.fog = new THREE.Fog(sky[2], 45, FAR - 12);
    this.scene.add(new THREE.HemisphereLight(light.sky, light.ground, light.fill));
    const sun = new THREE.DirectionalLight(light.sun, light.sunPower);
    sun.position.set(-4, 9, 7);
    this.scene.add(sun);

    this.buildSky(settings.clouds);
    this.buildPlanes();
    [this.road, this.ground] = this.buildGround();
    this.buildRails();
    this.buildScenery(settings.scenery);

    if (!options.showcase) this.buildTrack();
    this.shadows = this.instanced(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      bent(
        new THREE.MeshBasicMaterial({
          map: drawn(64, 64, (ctx) => {
            const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
            g.addColorStop(0, "rgba(28,36,90,.4)");
            g.addColorStop(0.55, "rgba(28,36,90,.22)");
            g.addColorStop(1, "rgba(20,24,70,0)");
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 64, 64);
          }),
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
      ),
      130,
    );
    this.shadows.renderOrder = 1;

    this.particles = new Particles(settings.particles);
    this.scene.add(this.particles.mesh);
    this.character = new Character(options.character);
    this.scene.add(this.character.root);
  }

  /** What only a run has on its road. The home picture does without. */
  private buildTrack() {
    for (const kind of Object.keys(OBSTACLES) as ObstacleKind[]) {
      this.obstacleMeshes.set(
        kind,
        OBSTACLES[kind].map((build) => this.instanced(build(), this.solid, 40)),
      );
    }
    this.coins = this.instanced(
      new Shape()
        .tube(0.42, 0.42, 0.13, "#ffc21a", { turn: [Math.PI / 2, 0, 0], sides: 22 })
        .tube(0.33, 0.33, 0.16, "#ffe36b", { turn: [Math.PI / 2, 0, 0], sides: 22 })
        .add(starGeometry(), "#ff9d00", { at: [0, 0, -0.1] })
        .build(0.1),
      this.solid,
      90,
    );
    this.gate = new GateModel();
    this.finish = buildFinish();
    this.scene.add(this.gate.root, this.finish);
  }

  private instanced(geometry: THREE.BufferGeometry, material: THREE.Material, count: number) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.scene.add(mesh);
    this.owned.push(geometry, mesh);
    return mesh;
  }

  private buildSky(cloudCount: number) {
    const [top, middle, horizon] = this.world.sky.map((c) => new THREE.Color(c));
    const dome = new THREE.SphereGeometry(300, 24, 24);
    const position = dome.attributes.position;
    const colors = new Float32Array(position.count * 3);
    const color = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      const h = position.getY(i) / 300;
      if (h < 0.22) color.lerpColors(horizon, middle, Math.max(0, h / 0.22));
      else color.lerpColors(middle, top, Math.min(1, (h - 0.22) / 0.4));
      color.toArray(colors, i * 3);
    }
    dome.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const sky = new THREE.Mesh(
      dome,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    sky.renderOrder = -10;
    this.scene.add(sky);

    // Far-off stacks of books, pale with distance. They never get closer.
    const flat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false });
    const skyline = new Shape();
    for (let i = 0; i < 46; i++) {
      const angle = (i / 45 - 0.5) * 2.5;
      const wide = 9 + ((i * 7) % 5) * 2.4;
      const tall = 13 + ((i * 13) % 7) * 3.6;
      const layers = 3 + (i % 3);
      const x = Math.sin(angle) * 230;
      const z = -Math.cos(angle) * 230;
      for (let k = 0; k < layers; k++) {
        skyline.box(wide - ((k * 3 + i) % 3) * 1.5, tall / layers - 0.4, 6, this.world.skyline[(i + k) % 3], {
          at: [x, -22 + (k + 0.5) * (tall / layers), z],
          turn: [0, -angle, 0],
          round: 0.4,
        });
      }
    }
    const far = new THREE.Mesh(skyline.build(0), flat);
    far.renderOrder = -9;
    this.scene.add(far);

    if (this.world.stars) {
      const stars = new Shape();
      for (let i = 0; i < 70; i++) {
        const angle = ((i * 0.618) % 1) * 2.6 - 1.3;
        const up = 28 + ((i * 47) % 130);
        stars.add(starGeometry(), "#fff6c9", {
          at: [Math.sin(angle) * 220, up, -Math.cos(angle) * 220],
          turn: [0, -angle, i],
          scale: 5 + (i % 4) * 2.5,
        });
      }
      const mesh = new THREE.Mesh(stars.build(0), flat);
      mesh.renderOrder = -9;
      this.scene.add(mesh);
    }

    // Clouds cut from paper, two sheets deep
    const cloudShape = new Shape();
    const edge = new THREE.Color(this.world.cloud).lerp(new THREE.Color(this.world.sky[1]), 0.35);
    for (const [dy, dz, tint] of [[-0.5, -0.6, edge], [0, 0, new THREE.Color(this.world.cloud)]] as const) {
      for (const [x, y, r] of [[-3.4, 0, 1.7], [-1.3, 0.9, 2.3], [1.4, 0.6, 2], [3.5, -0.1, 1.5], [0, -0.4, 2.1]]) {
        cloudShape.tube(r, r, 0.3, tint, { at: [x, y + dy, dz], turn: [Math.PI / 2, 0, 0], sides: 26 });
      }
    }
    const cloudGeometry = cloudShape.build(0);
    for (let i = 0; i < cloudCount; i++) {
      const cloud = new THREE.Mesh(cloudGeometry, flat);
      const angle = ((i * 0.618) % 1) * 1.8 - 0.9;
      cloud.position.set(Math.sin(angle) * 170, 34 + ((i * 17) % 50), -Math.cos(angle) * 170);
      cloud.scale.setScalar(2.6 + (i % 3) * 1.1);
      cloud.renderOrder = -8;
      this.clouds.push(cloud);
      this.scene.add(cloud);
    }
  }

  private buildPlanes() {
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const geometry = planeGeometry(new THREE.Color("#dbe8ff"));
    for (let i = 0; i < 3; i++) {
      const plane = new THREE.Mesh(geometry, material);
      this.planes.push(plane);
      this.scene.add(plane);
    }
  }

  private flyPlanes() {
    this.planes.forEach((plane, i) => {
      const t = this.time * (0.16 + i * 0.03) + i * 2.1;
      const x = Math.sin(t) * (12 + i * 5);
      plane.position.set(x, 9.5 + i * 2.2 + Math.sin(t * 2.7) * 1.2, -34 - i * 13 + Math.cos(t) * 8);
      // Bank into the turn, and point the nose where it's going.
      plane.rotation.set(Math.sin(t * 2.7) * 0.12, -Math.atan2(Math.cos(t) * 2, 1), -Math.cos(t) * 0.5);
    });
  }

  private buildGround(): [THREE.Mesh, THREE.Mesh] {
    const { road, roadLine, margin, ground, groundLine } = this.world;

    // Ruled paper: faint lines across, red margins, dashed lane marks
    const paper = drawn(512, 2048, (ctx) => {
      ctx.fillStyle = road;
      ctx.fillRect(0, 0, 512, 2048);
      ctx.fillStyle = roadLine;
      for (let y = 32; y < 2048; y += 64) ctx.fillRect(0, y - 3, 512, 6);
      const lane = (LANE_WIDTH / ROAD_WIDTH) * 512;
      doodle(ctx, roadLine, margin, lane);
      ctx.fillStyle = margin;
      ctx.fillRect(12, 0, 7, 2048);
      ctx.fillRect(493, 0, 7, 2048);
      ctx.fillStyle = roadLine;
      for (const x of [256 - lane / 2, 256 + lane / 2]) {
        for (let y = 50; y < 2048; y += 256) ctx.fillRect(x - 6, y, 12, 150);
      }
    });
    paper.wrapS = paper.wrapT = THREE.RepeatWrapping;
    paper.repeat.set(1, FAR / PAGE);
    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH, FAR, 1, 90),
      bent(new THREE.MeshBasicMaterial({ map: paper })),
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0, -FAR / 2 + 10);

    // A cutting mat, with its grid
    const mat = drawn(512, 512, (ctx) => {
      ctx.fillStyle = ground;
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = groundLine;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 3;
      for (let i = 0; i <= 512; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 512);
        ctx.moveTo(0, i);
        ctx.lineTo(512, i);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.lineWidth = 8;
      ctx.strokeRect(0, 0, 512, 512);
    });
    mat.wrapS = mat.wrapT = THREE.RepeatWrapping;
    mat.repeat.set(200 / TILE, FAR / TILE);
    const groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(200, FAR, 24, 90),
      bent(new THREE.MeshBasicMaterial({ map: mat })),
    );
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(0, -0.12, -FAR / 2 + 10);
    this.scene.add(groundMesh, roadMesh);
    return [roadMesh, groundMesh];
  }

  private buildRails() {
    // Pencils laid end to end along both edges of the road
    this.world.rails.forEach((color) => {
      const s = new Shape();
      s.tube(0.24, 0.24, RAIL_LENGTH - 1.3, color, { at: [0, 0.18, -0.5], turn: [Math.PI / 2, 0, 0], sides: 6 });
      s.tube(0.24, 0.03, 0.7, "#f6d6a8", { at: [0, 0.18, -RAIL_LENGTH / 2 - 0.05], turn: [Math.PI / 2, 0, 0], sides: 6 });
      s.tube(0.25, 0.25, 0.25, "#c9d3e6", { at: [0, 0.18, RAIL_LENGTH / 2 - 1.05], turn: [Math.PI / 2, 0, 0] });
      s.tube(0.24, 0.24, 0.35, "#ff8fb1", { at: [0, 0.18, RAIL_LENGTH / 2 - 0.75], turn: [Math.PI / 2, 0, 0] });
      this.rails.push(this.instanced(s.build(0.15), this.solid, 12));
    });
  }

  private buildScenery(density: number) {
    const kinds = [...new Set(this.world.scenery)];
    const total = Math.round(52 * density);
    const spots = new Map(kinds.map((k) => [k, [] as Scatter["spots"]]));
    for (let i = 0; i < total; i++) {
      const kind = this.world.scenery[(i * 5 + (i % 3)) % this.world.scenery.length];
      const side = i % 2 ? 1 : -1;
      const row = (i * 0.618) % 1;
      spots.get(kind)!.push({
        x: side * (ROAD_WIDTH / 2 + 2.9 + row * row * 24),
        at: (i / total) * FAR,
        turn: (i * 2.4) % 6.28,
        size: 0.72 + row * 0.75,
      });
    }
    for (const kind of kinds) {
      const list = spots.get(kind)!;
      const mesh = this.instanced(SCENERY[kind](), this.solid, Math.max(1, list.length));
      this.scatter.push({ mesh, spots: list });
    }
  }

  resize(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    // On a tall phone the lanes must still fit side to side.
    this.portrait = THREE.MathUtils.clamp((0.95 - this.camera.aspect) / 0.5, 0, 1);
    this.camera.updateProjectionMatrix();
  }

  /** Sparks, dust and shakes for things that just happened. */
  react(events: readonly GameEvent[], game: Game) {
    const at = new THREE.Vector3(game.x, game.y + 0.9, 0);
    for (const event of events) {
      switch (event.type) {
        case "coin":
          this.particles.burst(new THREE.Vector3(laneX(event.coin.lane), event.coin.y, -0.4), ["#ffe36b", "#ffffff"], 6, { size: 0.1, speed: 2.6, up: 3, life: 0.4 });
          break;
        case "crash":
          this.shake = 0.5;
          this.particles.burst(at, ["#f5364f", "#fff8e8", "#ffc21a", "#1d2450"], 30, { speed: 7, up: 7, size: 0.22 });
          break;
        case "land":
        case "slide":
          this.particles.burst(new THREE.Vector3(game.x, 0.15, 0.2), ["#ffffff", "#d7e6f5"], 8, { speed: 2.6, up: 1.4, size: 0.16, life: 0.4, gravity: 3 });
          break;
        case "correct":
          this.kick = 1;
          for (const x of [-2.6, 0, 2.6]) {
            this.particles.burst(new THREE.Vector3(x, 3, -6), [...DOOR_COLORS, "#3df5a4", "#ffffff"], 26, { speed: 5, up: 8, size: 0.24, life: 1.5, gravity: 9, spread: 1.6 });
          }
          break;
        case "wrong":
          this.shake = 0.35;
          this.gate.rattle();
          break;
        case "finished":
          for (const x of [-3, -1, 1, 3]) {
            this.particles.burst(new THREE.Vector3(x, 1, -3), [...DOOR_COLORS, "#3df5a4", "#ff8fb1"], 40, { speed: 4, up: 13, size: 0.26, life: 2.2, gravity: 9, spread: 1 });
          }
          break;
      }
    }
  }

  render(game: Game, dt: number) {
    this.time += dt;
    const scroll = game.distance - this.lastDistance;
    this.lastDistance = game.distance;

    this.moveWorld(game.distance, game.distance);
    this.flyPlanes();
    let shadow = this.placeObstacles(game);
    shadow = this.placeCoins(game, shadow);
    this.placeGates(game, dt);
    this.moveCharacter(game, dt, scroll);

    // The runner's own shadow shrinks as it leaves the ground
    this.setMatrix(this.shadows, shadow, game.x, 0.03, 0.05, 0, 1.5 / (1 + game.y * 0.5));
    this.shadows.count = shadow + 1;
    this.shadows.instanceMatrix.needsUpdate = true;

    this.particles.update(dt, scroll);
    this.moveCamera(game, dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** The runner standing in its world, waving: the home and locker picture. */
  showcase(dt: number) {
    if (this.time === 0) this.character.faceCamera();
    this.time += dt;
    this.moveWorld(0, 6);
    this.flyPlanes();
    this.character.root.position.set(0, 0, 0);
    this.character.animate(dt, {
      mood: "wait",
      speed: 0,
      y: 0,
      velocityY: 0,
      slide: 0,
      drift: 0,
      facing: Math.PI + Math.sin(this.time * 0.8) * 0.3,
    });
    this.setMatrix(this.shadows, 0, 0, 0.03, 0, 0, 1.7);
    this.shadows.count = 1;
    this.shadows.instanceMatrix.needsUpdate = true;
    this.particles.update(dt, 0);
    this.camera.fov = 44;
    this.camera.position.set(0, 1.75, 5.4);
    this.camera.lookAt(0, 1.25, 0);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }

  private setMatrix(mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, turn: number, sx: number, sy = sx, sz = sx) {
    this.matrix.compose(
      this.position.set(x, y, z),
      this.quaternion.setFromEuler(this.euler.set(0, turn, 0)),
      this.scale.set(sx, sy, sz),
    );
    mesh.setMatrixAt(index, this.matrix);
  }

  private worldAt: number | null = null;

  /** Nothing here moves unless the runner does, so standing still costs nothing. */
  private moveWorld(distance: number, scenery: number) {
    if (distance === this.worldAt) return;
    this.worldAt = distance;
    this.moveGround(distance);
    this.placeScenery(scenery);
  }

  private moveGround(distance: number) {
    for (const [mesh, length] of [[this.road, PAGE], [this.ground, TILE]] as const) {
      const { map } = mesh.material as THREE.MeshBasicMaterial;
      map!.offset.y = (distance / length) % 1;
    }
    const kinds = this.rails.length;
    const loop = RAIL_LENGTH * kinds;
    this.rails.forEach((mesh, k) => {
      let n = 0;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const at = i * loop + k * RAIL_LENGTH + (side > 0 ? RAIL_LENGTH / 2 : 0);
          const z = 14 - ((((at - distance) % (loop * 5)) + loop * 5) % (loop * 5));
          if (z < -FAR) continue;
          this.setMatrix(mesh, n++, side * (ROAD_WIDTH / 2 + 0.2), 0, z, 0, 1);
        }
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    });
    // The road sways gently left and right.
    bend.uBend.value.x = Math.sin(distance * 0.0055) * 0.0011;
  }

  private placeScenery(distance: number) {
    for (const { mesh, spots } of this.scatter) {
      spots.forEach((spot, i) => {
        const z = 12 - ((((spot.at - distance) % FAR) + FAR) % FAR);
        this.setMatrix(mesh, i, spot.x, -0.1, z, spot.turn, spot.size);
      });
      mesh.count = spots.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private placeObstacles(game: Game): number {
    let shadow = 0;
    for (const [kind, meshes] of this.obstacleMeshes) {
      const counts = meshes.map(() => 0);
      for (const o of game.obstacles) {
        if (o.kind !== kind || o.hit) continue;
        const z = game.distance - o.at;
        if (z < -FAR || z > 14) continue;
        const v = o.variant % meshes.length;
        if (counts[v] >= 40) continue;
        this.setMatrix(meshes[v], counts[v]++, laneX(o.lane), 0, z, 0, 1);
        if (kind !== "bar" && shadow < 80) {
          this.setMatrix(this.shadows, shadow++, laneX(o.lane) + 0.12, 0.02, z - o.length / 2 + 0.15, 0, 3, 1, o.length * 1.5);
        }
      }
      meshes.forEach((mesh, v) => {
        mesh.count = counts[v];
        mesh.instanceMatrix.needsUpdate = true;
      });
    }
    return shadow;
  }

  private placeCoins(game: Game, shadow: number): number {
    let n = 0;
    for (const coin of game.coins) {
      const z = game.distance - coin.at;
      if (coin.taken || z < -FAR || z > 10 || n >= 90) continue;
      const bob = Math.sin(this.time * 4 + coin.at) * 0.06;
      this.setMatrix(this.coins, n++, laneX(coin.lane), coin.y + bob, z, this.time * 3.4 + coin.at * 0.3, 1);
      if (shadow < 125) this.setMatrix(this.shadows, shadow++, laneX(coin.lane), 0.025, z, 0, 0.8);
    }
    this.coins.count = n;
    this.coins.instanceMatrix.needsUpdate = true;
    return shadow;
  }

  private shownGate = 0;

  private placeGates(game: Game, dt: number) {
    const { gate } = game;
    // The answered gate stays until it is well behind; then the next appears.
    const current = gate !== null && game.distance < gate.at + 9;
    const at = current ? gate.at : game.nextGateAt;
    this.gate.root.visible = at !== null && at - game.distance < FAR;
    if (at !== null) {
      if (at !== this.shownGate) {
        this.shownGate = at;
        this.gate.reset(3);
      }
      this.gate.root.position.z = game.distance - at;
      const answered = current && gate.chosen !== null;
      if (current && !answered) this.gate.reset(gate.options.length);
      const right = answered ? gate.options.indexOf(gate.card.answer) : null;
      this.gate.update(dt, {
        right,
        wrong: answered && gate.chosen !== right ? gate.chosen : null,
        focus: game.phase === "question" ? this.focus : null,
      });
    }
    this.finish.visible = game.finishAt !== null;
    if (game.finishAt !== null) this.finish.position.z = game.distance - game.finishAt;
  }

  private moveCharacter(game: Game, dt: number, scroll: number) {
    const drift = dt > 0 ? (game.x - this.lastX) / dt : 0;
    this.lastX = game.x;
    const waiting = game.phase === "question" || game.phase === "missed";
    const pose: Pose = {
      mood:
        game.phase === "over"
          ? "fallen"
          : game.phase === "finished" || (game.phase === "countdown" && game.countdown > 1.2 && this.kick > 0)
            ? "cheer"
            : waiting || game.phase === "countdown"
              ? "wait"
              : "run",
      speed: game.speed,
      y: game.y,
      velocityY: game.velocityY,
      slide: game.slide,
      drift,
      facing: game.phase === "finished" ? Math.PI : 0,
    };
    this.character.root.position.x = game.x;
    this.character.animate(dt, pose);
    // Blink while hurt
    this.character.visible = game.hurt === 0 || Math.floor(this.time * 11) % 2 === 0;

    this.dust += scroll;
    if (pose.mood === "run" && game.y === 0 && this.dust > 1.6) {
      this.dust = 0;
      this.particles.burst(new THREE.Vector3(game.x, 0.1, 0.4), ["#ffffff", "#cfe2f4"], 1, { speed: 0.8, up: 1.2, size: 0.15, life: 0.45, gravity: 2 });
    }
  }

  private moveCamera(game: Game, dt: number) {
    const ease = 1 - Math.exp(-dt * 6);
    this.shake = Math.max(0, this.shake - dt);
    this.kick = Math.max(0, this.kick - dt * 0.7);
    // Step back at a gate, so all three doors fit above the answers.
    const waiting = game.phase === "question" || game.phase === "missed" || game.phase === "countdown";
    this.zoom += ((waiting ? 1 : 0) - this.zoom) * (1 - Math.exp(-dt * 4));

    const rush = THREE.MathUtils.clamp((game.speed - speedAt(0)) / 8, 0, 1);
    const p = this.portrait;
    this.camera.fov = THREE.MathUtils.lerp(56, 68, p) + rush * 7;
    this.camera.updateProjectionMatrix();

    const x = game.x * THREE.MathUtils.lerp(0.62, 0.3, this.zoom);
    const y = THREE.MathUtils.lerp(4.4, 4.9, p) + game.y * 0.25 + this.zoom * 0.5;
    const z = THREE.MathUtils.lerp(6.6, 6.4, p) + this.zoom * THREE.MathUtils.lerp(2.6, 3.6, p);
    const c = this.camera.position;
    if (c.z === 0) c.set(x, y, z);
    c.x += (x - c.x) * ease * 1.4;
    c.y += (y - c.y) * ease;
    c.z += (z - c.z) * ease;
    const wobble = this.shake * 0.5;
    this.camera.lookAt(
      c.x * 0.9 + Math.sin(this.time * 61) * wobble,
      THREE.MathUtils.lerp(1.5, 1.2, p) + this.zoom * THREE.MathUtils.lerp(-3, -2.4, p) + Math.cos(this.time * 53) * wobble,
      -6,
    );
  }

  /** Draw calls and triangles in the last frame, for tuning. */
  get cost() {
    return { ...this.renderer.info.render };
  }

  dispose() {
    this.character.dispose();
    this.particles.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      const material = o.material as THREE.Material & { map?: THREE.Texture | null };
      material.map?.dispose();
      material.dispose();
    });
    for (const thing of this.owned) thing.dispose();
    this.renderer.dispose();
    // Browsers allow only a few 3D canvases and are slow to reclaim old ones.
    this.renderer.forceContextLoss();
  }
}

/** The things people draw in the margins. */
function doodle(ctx: CanvasRenderingContext2D, line: string, accent: string, lane: number) {
  ctx.lineWidth = 9;
  ctx.lineCap = ctx.lineJoin = "round";
  const left = 256 - lane;
  const right = 256 + lane;
  const path = (color: string, points: [number, number][]) => {
    ctx.strokeStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  const star = (color: string, x: number, y: number, r: number) =>
    path(color, Array.from({ length: 6 }, (_, i) => {
      const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      return [x + Math.cos(a) * r, y + Math.sin(a) * r * 1.5];
    }));
  const arrow = (x: number, y: number) => {
    path(line, [[x, y + 120], [x, y]]);
    path(line, [[x - 34, y + 50], [x, y], [x + 34, y + 50]]);
  };
  ctx.globalAlpha = 0.75;
  star(accent, left, 330, 42);
  arrow(right, 560);
  path(line, Array.from({ length: 30 }, (_, i) => [256 + Math.cos(i * 0.6) * i * 1.7, 980 + Math.sin(i * 0.6) * i * 2.4]));
  star(line, right, 1240, 34);
  ctx.strokeStyle = accent;
  ctx.beginPath();
  ctx.ellipse(left, 1480, 44, 62, 0, 0, Math.PI * 2);
  ctx.stroke();
  path(accent, [[left - 18, 1500], [left, 1520], [left + 20, 1498]]);
  path(accent, [[left - 16, 1455], [left - 16, 1465]]);
  path(accent, [[left + 16, 1455], [left + 16, 1465]]);
  arrow(256, 1720);
  path(line, [[right - 40, 1900], [right + 40, 1900], [right + 40, 2000], [right - 40, 2000], [right - 40, 1900], [right + 40, 2000]]);
  ctx.globalAlpha = 1;
}

/** A folded paper plane, nose towards -z. */
function planeGeometry(tint: THREE.Color): THREE.BufferGeometry {
  const wing = (side: number) =>
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute([0, 0, -2.4, side * 1.7, 0.5, 1.4, 0, 0, 1.4], 3),
    );
  const keel = new THREE.BufferGeometry().setAttribute(
    "position",
    new THREE.Float32BufferAttribute([0, 0, -2.4, 0, 0, 1.4, 0, -0.8, 1.2], 3),
  );
  const s = new Shape();
  for (const [part, color] of [[wing(-1), "#ffffff"], [wing(1), tint], [keel, "#aebfe0"]] as const) {
    part.computeVertexNormals();
    s.add(part, color);
  }
  return s.build(0);
}

function starGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.1 : 0.23;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false });
}
