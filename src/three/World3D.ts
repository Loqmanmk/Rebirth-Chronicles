import Phaser from 'phaser';
import * as THREE from 'three';
import { CHARACTER_STYLES, TILE } from '../art/textures';
import { FLYERS, type Enemy } from '../entities/Enemy';
import type { MapObject, NpcSpawn, WorldMap } from '../world/types';
import {
  buildBushes,
  buildCharacter,
  buildFences,
  buildGrass,
  buildPines,
  buildRocks,
  buildSlime,
  buildTrees,
  OUTLINE,
  type CharRig,
  type Spot,
} from './models';
import { buildTerrain, tileColors } from './terrain3d';
import { buildModel, hasModel, STATEFUL } from './buildings';
import type { EmoteId } from '../items/emotes';
import { poseDance, resetDance } from './dances';
import { buildMonster, type MonsterRig } from './monsters';
import { Sky3D } from './sky3d';
import type { Worn } from '../items/clothes';
import type { HatId } from '../items/hats';
import { animeHero, animeOn, friendHero, type AnimeHero, type HeroId } from './animeHero';
import { awakeLevel, cleanWeapon, cleanWeaponLevel, heldWeapon } from '../items/weapons';
import { carryWeapon, poseSwing, restSwing, swingTime } from './weapons';
import { clockNow, hasSky } from '../systems/clock';
import { memory } from '../story/memory';
import { Tile } from '../art/textures';

/**
 * The 3D view of the world.
 *
 * The game itself does not change: the 2D world scene still moves everyone,
 * checks collisions, runs the story... This class only *draws* that world in 3D,
 * every frame, just before the screen is drawn:
 *  - the ground, walls, water and lava come from the map's tiles;
 *  - houses, trees, fences... become 3D models;
 *  - every character (hero, villagers, Lyra...) gets a 3D body with the same colours;
 *  - slimes become 3D slimes;
 *  - everything else (other monsters, spells, signs, numbers...) is shown as a
 *    standing picture (a "billboard") made from its 2D art, so nothing is missing.
 * The interface (hearts, bag, dialogue...) is still the 2D interface, drawn on top.
 */

export interface WorldLink {
  scene: Phaser.Scene;
  map: WorldMap;
  player: Phaser.Physics.Arcade.Sprite & { dead: boolean; attackId: number; emote: EmoteId | null; level: number; hp: number; fishing: { x: number; y: number } | null };
  enemies: () => Enemy[];
  npcs: () => { spawn: NpcSpawn; sprite: Phaser.GameObjects.Image }[];
  placed: () => { def: MapObject; image: Phaser.GameObjects.Sprite }[];
  /** something else to look at than the hero (while decorating) */
  focus: () => { x: number; y: number } | null;
  /** 2D objects never drawn in 3D (ground layer, darkness, shadows...) */
  skip: Set<Phaser.GameObjects.GameObject>;
}

/** what the hero can do for a picture */
export const POSES = [
  { id: 'none', name: 'Normal' },
  { id: 'wave', name: 'Wave' },
  { id: 'hero', name: 'Hero' },
  { id: 'cheer', name: 'Cheer' },
  { id: 'sit', name: 'Sit' },
] as const;
export type Pose = (typeof POSES)[number]['id'] | EmoteId;

const VIEW_KEY = 'rc-view';

/** The player's choice: 3D (default) or the classic 2D view. */
export function use3D(): boolean {
  try {
    return localStorage.getItem(VIEW_KEY) !== '2d';
  } catch {
    return true;
  }
}

export function setUse3D(on: boolean): void {
  try {
    localStorage.setItem(VIEW_KEY, on ? '3d' : '2d');
  } catch {
    // storage blocked
  }
}

// ---------------------------------------------------------------- the renderer (one for the whole game)

class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  readonly fade: HTMLDivElement;
  private rect = '';

  constructor(private game: Phaser.Game) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.canvas = this.renderer.domElement;
    this.canvas.style.cssText = 'position:fixed;z-index:0;display:none;';
    document.body.appendChild(this.canvas);
    // the camera's fade to black and flashes, drawn over the 3D world (under the interface)
    this.fade = document.createElement('div');
    this.fade.style.cssText = 'position:fixed;z-index:0;pointer-events:none;opacity:0;display:none;background:#000;';
    document.body.appendChild(this.fade);
    // the 2D canvas (interface) sits above the 3D one
    const c = game.canvas;
    c.style.position = 'relative';
    c.style.zIndex = '1';
  }

  /** One big picture of a scene (for photo mode). */
  picture(scene: THREE.Scene, camera: THREE.Camera, w: number, h: number, copy = document.createElement('canvas')): HTMLCanvasElement {
    const ratio = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.renderer.render(scene, camera);
    // copy it at once: the graphics card forgets the picture after this turn
    if (copy.width !== w) copy.width = w;
    if (copy.height !== h) copy.height = h;
    copy.getContext('2d')!.drawImage(this.canvas, 0, 0);
    this.renderer.setPixelRatio(ratio);
    this.rect = ''; // back to the screen size at the next frame
    return copy;
  }

  /** Keep the 3D canvas exactly under the 2D one. Returns its size. */
  fit(): { w: number; h: number } {
    const r = this.game.canvas.getBoundingClientRect();
    const key = `${r.left},${r.top},${r.width},${r.height}`;
    if (key !== this.rect) {
      this.rect = key;
      for (const el of [this.canvas, this.fade]) {
        el.style.left = r.left + 'px';
        el.style.top = r.top + 'px';
        el.style.width = r.width + 'px';
        el.style.height = r.height + 'px';
      }
      this.renderer.setSize(Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height)), false);
    }
    return { w: r.width, h: r.height };
  }

  show(on: boolean): void {
    this.canvas.style.display = on ? 'block' : 'none';
    this.fade.style.display = on ? 'block' : 'none';
  }
}

let engine: Engine | null = null;

/** Draws another small scene (the creator's portrait) into a 2D canvas, with the same renderer. */
export function takePicture(game: Phaser.Game, scene: THREE.Scene, camera: THREE.Camera, into: HTMLCanvasElement): void {
  engine ??= new Engine(game);
  engine.picture(scene, camera, into.width, into.height, into);
}

/** Draws a small scene on the whole screen, under the interface (the lobby). */
export function drawStage(game: Phaser.Game, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
  engine ??= new Engine(game);
  const { w, h } = engine.fit();
  engine.fade.style.opacity = '0';
  engine.show(true);
  if (Math.abs(camera.aspect - w / h) > 0.001) {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  engine.renderer.render(scene, camera);
}

export function hideStage(): void {
  engine?.show(false);
}

// ---------------------------------------------------------------- 2D art -> 3D textures

const baseTextures = new WeakMap<Phaser.Textures.Texture, THREE.Texture>();
const frameTextures = new WeakMap<Phaser.Textures.Texture, Map<string, THREE.Texture>>();

function baseOf(tex: Phaser.Textures.Texture): THREE.Texture {
  let t = baseTextures.get(tex);
  if (!t) {
    const src = tex.getSourceImage() as HTMLCanvasElement | HTMLImageElement;
    t = src instanceof HTMLCanvasElement ? new THREE.CanvasTexture(src) : new THREE.Texture(src);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    baseTextures.set(tex, t);
  }
  return t;
}

/** The texture of one frame of a 2D picture (shares the picture's image on the graphics card). */
function frameTexture(frame: Phaser.Textures.Frame, flipX: boolean): THREE.Texture {
  const tex = frame.texture;
  let map = frameTextures.get(tex);
  if (!map) frameTextures.set(tex, (map = new Map()));
  const key = frame.name + (flipX ? '|f' : '');
  let t = map.get(key);
  if (!t) {
    const base = baseOf(tex);
    t = base.clone();
    const src = frame.source;
    const W = src.width;
    const H = src.height;
    t.repeat.set((flipX ? -frame.cutWidth : frame.cutWidth) / W, frame.cutHeight / H);
    t.offset.set((flipX ? frame.cutX + frame.cutWidth : frame.cutX) / W, 1 - (frame.cutY + frame.cutHeight) / H);
    map.set(key, t);
  }
  return t;
}

// ---------------------------------------------------------------- what each 2D thing becomes

const SKIP_KEYS = new Set(['shadow', 'darkness', '__DEFAULT', '__MISSING', '__WHITE']);
/** flat on the ground instead of standing */
/** lines and mud of the Fairground: shown in their own colours */
const PAINTED = new Set(['racetrack', 'pitchlines', 'startline', 'boostpad', 'mudpool']);
const FLAT_KEYS = new Set(['ring', 'slash', ...PAINTED]);
const LIGHT_KEYS: Record<string, number> = {
  torch: 0xffa040,
  brazier: 0xff8a30,
  campfire: 0xff9a40,
  lamp: 0xffd080,
  sacred_flame: 0xffc060,
  beacon: 0xffd060,
  void_crystal: 0xb070ff,
  crystal_core: 0x80c0ff,
  pumpkin: 0xffa040,
};
/** drawn together in shared meshes (very many of them) */
const NATURE = new Set(['tree', 'pine', 'bush', 'rock', 'fence_h', 'fence_v']);

interface Model {
  obj: THREE.Group;
  key: string;
  frame: string;
}

interface CharMirror {
  kind: 'char';
  rig: CharRig;
  key: string;
  /** the colours it was built with: a new object when the look changes */
  style: (typeof CHARACTER_STYLES)[string];
  x: number;
  z: number;
  yaw: number;
  walk: number;
  /** seconds left of the swing */
  swing: number;
  /** the other hand (twin daggers) */
  left: boolean;
  weapon: string;
  lastAttack: number;
  seen: number;
}
interface SlimeMirror {
  kind: 'slime';
  root: THREE.Group;
  blob: THREE.Mesh;
  x: number;
  z: number;
  squash: number;
  seen: number;
}
interface MonsterMirror {
  kind: 'monster';
  rig: MonsterRig;
  x: number;
  z: number;
  yaw: number;
  walk: number;
  faded: boolean;
  seen: number;
}
/** a glowing ball of magic (spells, monster shots, Lyra's bolts) */
interface OrbMirror {
  kind: 'orb';
  group: THREE.Group;
  core: THREE.Mesh;
  halo: THREE.Mesh;
  trail: THREE.Mesh[];
  history: THREE.Vector3[];
  color: THREE.Color;
  seen: number;
}
/** an earth spike rising out of the ground */
interface SpikeMirror {
  kind: 'spike';
  mesh: THREE.Mesh;
  seen: number;
}
interface BoardMirror {
  kind: 'board';
  mesh: THREE.Mesh;
  mat: THREE.MeshLambertMaterial;
  seen: number;
}
interface SpriteMirror {
  kind: 'sprite';
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  text?: { tex: THREE.CanvasTexture; last: string };
  seen: number;
}
interface FlatMirror {
  kind: 'flat';
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial | THREE.MeshLambertMaterial;
  seen: number;
}
type Mirror = CharMirror | SlimeMirror | MonsterMirror | OrbMirror | SpikeMirror | BoardMirror | SpriteMirror | FlatMirror;

const ORB_GEO = new THREE.IcosahedronGeometry(1, 2);
const SPIKE_GEO = (() => {
  const g = new THREE.ConeGeometry(0.5, 1, 5).toNonIndexed();
  g.translate(0, 0.5, 0);
  g.computeVertexNormals();
  return g;
})();
const SPIKE_MAT = new THREE.MeshToonMaterial({ color: '#9a7a5a' });
/** lights that follow the magic closest to the camera (always in the scene, so nothing recompiles) */
const LIGHTS = 4;

const PLANE = new THREE.PlaneGeometry(1, 1);
const DISC = new THREE.CircleGeometry(1, 32);
const WHITE = (() => {
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
})();

export const STAGE_BODY: Record<string, { size: number; head: number }> = {
  player: { size: 0.74, head: 1.22 },
  player_teen: { size: 0.88, head: 1.1 },
  friend: { size: 0.74, head: 1.22 },
  friend_teen: { size: 0.88, head: 1.1 },
};

export class World3D {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 220);
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private heroLight: THREE.PointLight | null = null;
  /** day and night, seasons, weather (places with a sky) */
  private sky: Sky3D | null = null;
  private time = { value: 0 };
  private mirrors = new Map<Phaser.GameObjects.GameObject, Mirror>();
  private modeled = new Map<Phaser.GameObjects.GameObject, THREE.Object3D>();
  /** buildings and objects with their own 3D model */
  private models = new Map<Phaser.GameObjects.GameObject, Model>();
  private particles: THREE.Sprite[] = [];
  private frameNo = 0;
  private cam = { x: 0, z: 0, ready: false };
  private readonly pitch = 0.86;
  private dist = 14.5;
  private readonly lean = 0.86 * 0.55;
  private rayHelper = new THREE.Vector3();
  private disposed = false;
  /** photo mode: a free camera around the hero, and a pose (null = normal play) */
  photo: { yaw: number; pitch: number; dist: number; pose: Pose } | null = null;
  private enemySet = new Set<Phaser.GameObjects.GameObject>();
  private magicLights: THREE.PointLight[] = [];
  private orbsThisFrame: OrbMirror[] = [];
  /** where each wild plant is inside the shared meshes, to take single ones away */
  private nature = new Map<Phaser.GameObjects.GameObject, { key: string; index: number; hidden: boolean }>();
  private natureMeshes = new Map<string, { mesh: THREE.InstancedMesh; per: number }[]>();
  private decorLights = 0;
  /** the fishing rod in the hero's hand, and its line to the float */
  private rod: { stick: THREE.Mesh; line: THREE.Line } | null = null;
  /** healing: a column of light and rings rising around the hero */
  private heal = { group: new THREE.Group(), column: null as THREE.Mesh | null, rings: [] as THREE.Mesh[], t: 0, lastHp: -1 };

  constructor(private link: WorldLink) {
    engine ??= new Engine(link.scene.game);
    const map = link.map;

    // --- light and sky, by place
    const dark = !!map.dark;
    const abyss = map.id === 'abyss';
    const sky = map.id === 'skyhaven';
    const volcanic = map.id === 'drake';
    const bg = abyss ? '#120a1e' : dark ? '#07060c' : sky ? '#8cc4f0' : volcanic ? '#3a2a30' : '#9ccbe8';
    this.scene.background = new THREE.Color(bg);
    this.scene.fog = dark ? new THREE.Fog(bg, 9, 26) : new THREE.Fog(bg, sky ? 40 : 30, sky ? 90 : 70);
    this.hemi = new THREE.HemisphereLight(
      abyss ? 0xb898ff : volcanic ? 0xffc0a0 : 0xcfeaff,
      abyss ? 0x382050 : volcanic ? 0x402020 : 0x5a7a3a,
      abyss ? 1.8 : dark ? 0.6 : 1.5,
    );
    this.sun = new THREE.DirectionalLight(volcanic ? 0xffc8a0 : 0xfff0d0, abyss ? 0.9 : dark ? 0.25 : 2.3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -20;
    sc.right = 20;
    sc.top = 20;
    sc.bottom = -20;
    sc.near = 1;
    sc.far = 70;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    if (dark || abyss) {
      // you carry a light in dark places
      this.heroLight = new THREE.PointLight(abyss ? 0xd8c0ff : 0xffd8a0, dark ? 9 : 5, dark ? 9 : 12, 1.4);
      this.scene.add(this.heroLight);
    }

    // --- ground
    const tiles = link.scene.textures.get('tiles').getSourceImage() as HTMLCanvasElement;
    const terrain = buildTerrain(map, tileColors(tiles), this.time);
    this.scene.add(terrain);
    if (hasSky(map.id) && !dark && !abyss) this.sky = new Sky3D(this.scene, this.hemi, this.sun, terrain.userData.season);

    // --- the map's objects: models for the ones we know, the others show as pictures
    const trees: Spot[] = [];
    const pines: Spot[] = [];
    const bushes: Spot[] = [];
    const rocks: Spot[] = [];
    const fences: { x: number; z: number; vertical: boolean }[] = [];
    let seed = 3;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let lights = 0;
    for (const { def, image } of link.placed()) {
      const x = def.x / TILE;
      const z = def.y / TILE;
      if (LIGHT_KEYS[def.key] !== undefined && lights < 8) {
        lights++;
        const l = new THREE.PointLight(LIGHT_KEYS[def.key], dark ? 6 : 3, 7, 1.5);
        l.position.set(x, 1.3, z - 0.2);
        this.scene.add(l);
      }
      if (!NATURE.has(def.key) || def.showIf || def.hideIf) {
        if (hasModel(def.key)) this.addModel(image, def.key);
        continue;
      }
      const list = { tree: trees, pine: pines, bush: bushes, rock: rocks }[def.key];
      if (list) this.nature.set(image, { key: def.key, index: list.length, hidden: false });
      if (def.key === 'tree') {
        trees.push({ x, z: z - 0.3, s: 0.9 + rng() * 0.35, rot: rng() * 6.28 });
      } else if (def.key === 'pine') {
        pines.push({ x, z: z - 0.3, s: 0.85 + rng() * 0.3, rot: rng() * 6.28 });
      } else if (def.key === 'bush') {
        bushes.push({ x, z: z - 0.4, s: 0.9 + rng() * 0.3, rot: rng() * 6.28 });
      } else if (def.key === 'rock') {
        rocks.push({ x, z: z - 0.4, s: 0.8 + rng() * 0.4, rot: rng() * 6.28 });
      } else if (def.key === 'fence_h') {
        fences.push({ x: x - 0.5, z: z - 0.1, vertical: false });
      } else if (def.key === 'fence_v') {
        fences.push({ x, z: z - 1, vertical: true });
      }
      this.modeled.set(image, new THREE.Object3D()); // part of a shared mesh
    }
    // chests, waystones, totems, the Heart Tree...: things you talk to that are not people
    for (const n of link.npcs()) {
      if (n.spawn.static && hasModel(n.spawn.key)) this.addModel(n.sprite, n.spawn.key);
    }
    const shared = (key: string, o: THREE.Object3D) => {
      this.scene.add(o);
      const parts = o instanceof THREE.InstancedMesh ? [o] : (o.children as THREE.InstancedMesh[]);
      this.natureMeshes.set(key, parts.map((m) => ({ mesh: m, per: 0 })));
    };
    if (trees.length) shared('tree', buildTrees(trees, rng));
    if (pines.length) shared('pine', buildPines(pines));
    if (bushes.length) shared('bush', buildBushes(bushes, rng));
    if (rocks.length) shared('rock', buildRocks(rocks));
    // how many pieces of each mesh belong to one plant (1 trunk, 3 leaf clumps...)
    for (const [key, spots] of [['tree', trees], ['pine', pines], ['bush', bushes], ['rock', rocks]] as const)
      for (const m of this.natureMeshes.get(key) ?? []) m.per = m.mesh.count / spots.length;
    const fenceMesh = buildFences(fences);
    if (fenceMesh) this.scene.add(fenceMesh);

    // grass blades and flowers on grassy tiles
    const tufts: Spot[] = [];
    const flowers: Spot[] = [];
    for (let z = 0; z < map.height; z++) {
      for (let x = 0; x < map.width; x++) {
        const t = map.ground[z][x];
        if (t === Tile.GRASS || t === Tile.GRASS_TUFT || t === Tile.GRASS_FLOWER || t === Tile.FOREST || t === Tile.FOREST_FERN) {
          const n = t === Tile.GRASS_TUFT || t === Tile.FOREST_FERN ? 4 : rng() < 0.5 ? 1 : 0;
          for (let i = 0; i < n; i++) tufts.push({ x: x + rng(), z: z + rng(), s: 0.8 + rng() * 0.6, rot: rng() * 6.28 });
          if (t === Tile.GRASS_FLOWER) for (let i = 0; i < 3; i++) flowers.push({ x: x + rng(), z: z + rng(), s: 0.8 + rng() * 0.5, rot: rng() * 6.28 });
        }
      }
    }
    if (tufts.length || flowers.length) this.scene.add(buildGrass(tufts, flowers, this.time));

    // particles of the 2D effects (sparks...)
    for (let i = 0; i < 260; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
      s.visible = false;
      this.particles.push(s);
      this.scene.add(s);
    }

    {
      const mat = () => new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 2.4, 20, 1, true), mat());
      column.position.y = 1.2;
      this.heal.column = column;
      this.heal.group.add(column);
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 6, 32), mat());
        ring.rotation.x = Math.PI / 2;
        this.heal.rings.push(ring);
        this.heal.group.add(ring);
      }
      this.heal.group.visible = false;
      this.scene.add(this.heal.group);
    }
    for (let i = 0; i < LIGHTS; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 5, 1.6);
      this.magicLights.push(l);
      this.scene.add(l);
    }

    engine.show(true);
  }

  /** a wild tree, bush or rock was cleared: shrink its pieces to nothing in the shared meshes */
  private takeAway(obj: Phaser.GameObjects.GameObject): void {
    const n = this.nature.get(obj);
    if (!n || n.hidden) return;
    n.hidden = true;
    const nothing = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const { mesh, per } of this.natureMeshes.get(n.key) ?? []) {
      for (let i = 0; i < per; i++) mesh.setMatrixAt(n.index * per + i, nothing);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** something you placed: its model, its light, and the colours of the season */
  private addDecor(obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, key: string): void {
    this.addModel(obj, key);
    const model = this.models.get(obj)?.obj;
    if (!model) return;
    if (LIGHT_KEYS[key] !== undefined && this.decorLights < 6) {
      this.decorLights++;
      const l = new THREE.PointLight(LIGHT_KEYS[key], 3, 7, 1.5);
      l.position.set(0, 1.3, -0.2);
      model.add(l);
    }
    if (NATURE.has(key)) this.sky?.refresh();
  }

  private addModel(obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, key: string): void {
    const frame = obj.frame.name;
    const model = buildModel(key, frame);
    if (!model) return;
    model.position.set(obj.x / TILE, 0, obj.y / TILE);
    this.scene.add(model);
    const old = this.models.get(obj);
    if (old) this.scene.remove(old.obj);
    this.models.set(obj, { obj: model, key, frame });
  }

  get canvas(): HTMLCanvasElement {
    return engine!.canvas;
  }

  /** the picture of this moment, as big as you like */
  capture(w: number, h: number): HTMLCanvasElement {
    return engine!.picture(this.scene, this.camera, w, h);
  }

  // ---------------------------------------------------------------- every frame

  sync(delta: number): void {
    if (this.disposed || !engine) return;
    const dt = Math.min(0.05, delta / 1000);
    this.time.value += dt;
    this.frameNo++;
    const { w, h } = engine.fit();
    if (this.camera.aspect !== w / Math.max(1, h)) {
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
    }

    // --- camera: follows the hero like the 2D camera, from the south and above
    const p = this.link.player;
    const px = p.x / TILE;
    const pz = (p.y + p.displayHeight / 2 - 2) / TILE;
    const focus = this.link.focus();
    const lookX = focus ? focus.x / TILE : px;
    const lookZ = focus ? focus.y / TILE : pz;
    if (!this.cam.ready) {
      this.cam.x = px;
      this.cam.z = pz;
      this.cam.ready = true;
    }
    this.cam.x += (lookX - this.cam.x) * Math.min(1, dt * 7);
    this.cam.z += (lookZ - this.cam.z) * Math.min(1, dt * 7);
    const cam2d = this.link.scene.cameras.main;
    let sx = 0;
    let sz = 0;
    if (cam2d.shakeEffect.isRunning) {
      const k = cam2d.shakeEffect.intensity.x * 40;
      sx = (Math.random() - 0.5) * k;
      sz = (Math.random() - 0.5) * k;
    }
    const { yaw, pitch, dist } = this.photo ?? { yaw: 0, pitch: this.pitch, dist: this.dist };
    const flat = Math.cos(pitch) * dist;
    const eye = this.photo ? 0.85 : 0; // the free camera looks at the hero, not at the ground
    this.camera.position.set(this.cam.x + Math.sin(yaw) * flat + sx, Math.sin(pitch) * dist + eye, this.cam.z + Math.cos(yaw) * flat + sz);
    this.camera.lookAt(this.cam.x + sx, 0.6 + eye * 0.35, this.cam.z + sz);
    this.camera.updateMatrixWorld();
    this.sun.position.set(this.cam.x - 9, 24, this.cam.z + 8);
    this.sun.target.position.set(this.cam.x, 0, this.cam.z);
    // (the anime hero is taller: the light stands further away, not in their face)
    const tall = animeOn();
    this.heroLight?.position.set(px, tall ? 3 : 1.6, pz + (tall ? 2 : 0.4));
    this.sky?.update(clockNow(memory, this.link.map.id), dt, this.cam.x, this.cam.z, px, pz);
    this.updateHeal(px, pz, dt);
    // in dark places the fog starts just past the hero, whatever the camera distance
    const fog = this.scene.fog as THREE.Fog;
    if (this.link.map.dark) {
      fog.near = dist - 3;
      fog.far = dist + 12;
    }

    // --- fade to black and flashes of the 2D camera
    type Fx = { isRunning: boolean; isComplete?: boolean; alpha: number; red: number; green: number; blue: number };
    const fade = cam2d.fadeEffect as unknown as Fx;
    const flash = cam2d.flashEffect as unknown as Fx;
    let alpha = 0;
    let color = '#000';
    if (fade.isRunning || fade.isComplete) {
      alpha = fade.alpha;
      color = `rgb(${fade.red},${fade.green},${fade.blue})`;
    }
    if (flash.isRunning && flash.alpha > alpha) {
      alpha = flash.alpha;
      color = `rgb(${flash.red},${flash.green},${flash.blue})`;
    }
    engine.fade.style.opacity = String(alpha);
    engine.fade.style.background = color;

    // --- mirror every 2D thing
    this.enemySet = new Set(this.link.enemies());
    const npcSprites = new Set(this.link.npcs().map((n) => n.sprite as Phaser.GameObjects.GameObject));
    let particleIndex = 0;
    this.orbsThisFrame = [];
    for (const obj of this.link.scene.children.list) {
      if (this.link.skip.has(obj)) continue;
      const modeled = this.modeled.get(obj);
      if (modeled) {
        modeled.visible = (obj as Phaser.GameObjects.Image).visible;
        if (!modeled.visible) this.takeAway(obj);
        continue;
      }
      const model = this.models.get(obj);
      if (model) {
        const img = obj as Phaser.GameObjects.Image;
        if (STATEFUL.has(model.key) && img.frame.name !== model.frame) this.addModel(img, model.key);
        const m = this.models.get(obj)!;
        m.obj.visible = img.visible && img.active;
        m.obj.position.set(img.x / TILE, 0, img.y / TILE);
        (m.obj.userData.tick as ((t: number) => void) | undefined)?.(this.time.value);
        continue;
      }
      if (obj instanceof Phaser.GameObjects.Particles.ParticleEmitter) {
        particleIndex = this.mirrorParticles(obj, particleIndex);
        continue;
      }
      const vis = obj as unknown as Phaser.GameObjects.Components.Visible & Phaser.GameObjects.Components.Alpha;
      if (!obj.active || !vis.visible || vis.alpha <= 0.01) continue;
      // one thing that cannot be drawn must never freeze the whole game
      try {
        this.mirrorOne(obj, dt, npcSprites);
      } catch (err) {
        if (!this.warned) console.warn('3D view: could not draw', obj, err);
        this.warned = true;
      }
    }
    for (let i = particleIndex; i < this.particles.length; i++) this.particles[i].visible = false;
    // the lights go to the magic closest to the camera
    const cp = this.camera.position;
    this.orbsThisFrame.sort((a, b) => a.group.position.distanceToSquared(cp) - b.group.position.distanceToSquared(cp));
    this.magicLights.forEach((l, i) => {
      const o = this.orbsThisFrame[i];
      if (o) {
        l.position.copy(o.group.position);
        l.color.copy(o.color);
        l.intensity = 4;
      } else l.intensity = 0;
    });

    // remove what disappeared
    for (const [obj, m] of this.models) {
      if (obj.scene) continue; // still in the world
      if (m.obj.children.some((c) => c instanceof THREE.PointLight)) this.decorLights--;
      this.scene.remove(m.obj);
      this.models.delete(obj);
    }
    for (const [obj, m] of this.mirrors) {
      if (m.seen === this.frameNo) continue;
      if (obj.active && m.kind !== 'sprite' && m.kind !== 'flat') {
        // still there, only hidden: keep it for later
        this.hide(m);
        continue;
      }
      this.remove(m);
      this.mirrors.delete(obj);
    }

    engine.renderer.render(this.scene, this.camera);
  }

  private warned = false;

  /** Draws one 2D thing in 3D, as what it is: a character, a monster, magic, a picture... */
  private mirrorOne(obj: Phaser.GameObjects.GameObject, dt: number, npcSprites: Set<Phaser.GameObjects.GameObject>): void {
    // no labels, health bars or arrows in a picture
    if (this.photo && (obj instanceof Phaser.GameObjects.Text || obj instanceof Phaser.GameObjects.Shape)) return;
    if (this.photo && obj instanceof Phaser.GameObjects.Image && obj.texture.key.startsWith('obj_')) return;
    if (obj instanceof Phaser.GameObjects.Text) this.mirrorText(obj);
    else if (obj instanceof Phaser.GameObjects.Rectangle) this.mirrorRect(obj);
    else if (obj instanceof Phaser.GameObjects.Ellipse) this.mirrorEllipse(obj);
    else if (obj instanceof Phaser.GameObjects.Image || obj instanceof Phaser.GameObjects.Sprite) {
      const key = obj.texture.key;
      if (SKIP_KEYS.has(key)) return;
      const enemy = this.enemySet.has(obj) ? (obj as Enemy) : null;
      if (CHARACTER_STYLES[key]) this.mirrorCharacter(obj, obj === this.link.player, dt);
      else if (key.startsWith('pet_')) this.mirrorMonster(obj as Enemy, dt, key); // your pet, or one to befriend
      else if (obj.getData('decor')) this.addDecor(obj, key);
      else if (key === 'wildflower' || key === 'bobber' || key === 'glitter' || key === 'slimeball') this.addModel(obj, key); // appears while you play; a model from now on
      else if (enemy && (enemy.kind === 'slime' || enemy.kind === 'king' || enemy.kind === 'goldslime')) this.mirrorSlime(enemy, dt);
      else if (enemy && this.mirrorMonster(enemy, dt)) return;
      else if (key === 'orb') this.mirrorOrb(obj);
      else if (key === 'spike') this.mirrorSpike(obj);
      else if (FLAT_KEYS.has(key)) this.mirrorFlat(obj);
      else if (enemy) this.mirrorBoard(obj, FLYERS.has(enemy.kind) ? 0.7 : 0, true);
      else if (obj.originY >= 0.9 || npcSprites.has(obj)) this.mirrorBoard(obj, 0, false);
      else this.mirrorSprite(obj, 0.6);
    }
  }

  // ---------------------------------------------------------------- helpers

  /** The mirror of this 2D thing if it is of this kind; a mirror of another kind is thrown away. */
  private own(obj: Phaser.GameObjects.GameObject, kind: Mirror['kind']): Mirror | undefined {
    const m = this.mirrors.get(obj);
    if (m && m.kind !== kind) {
      this.remove(m);
      this.mirrors.delete(obj);
      return undefined;
    }
    return m;
  }

  /** A point that looks like the 2D position, lifted toward the camera (for effects and numbers). */
  private lifted(x2d: number, y2d: number, lift: number, out: THREE.Vector3): THREE.Vector3 {
    out.set(x2d / TILE, 0, y2d / TILE);
    this.rayHelper.copy(this.camera.position).sub(out).normalize();
    return out.addScaledVector(this.rayHelper, lift / this.rayHelper.y);
  }

  private hide(m: Mirror): void {
    if (m.kind === 'char') m.rig.root.visible = false;
    else if (m.kind === 'monster') m.rig.root.visible = false;
    else if (m.kind === 'orb') {
      m.group.visible = false;
      m.trail.forEach((t) => (t.visible = false));
    } else if (m.kind === 'spike') m.mesh.visible = false;
    else if (m.kind === 'slime') m.root.visible = false;
    else if (m.kind === 'board') m.mesh.visible = false;
    else if (m.kind === 'sprite') m.sprite.visible = false;
    else m.mesh.visible = false;
  }

  private remove(m: Mirror): void {
    if (m.kind === 'char') this.scene.remove(m.rig.root);
    else if (m.kind === 'orb') {
      this.scene.remove(m.group, ...m.trail);
      [m.core, m.halo, ...m.trail].forEach((x) => (x.material as THREE.Material).dispose());
    } else if (m.kind === 'spike') this.scene.remove(m.mesh);
    else if (m.kind === 'monster') {
      this.scene.remove(m.rig.root);
      m.rig.mats.forEach((mat) => mat.dispose());
    } else if (m.kind === 'slime') this.scene.remove(m.root);
    else if (m.kind === 'board') {
      this.scene.remove(m.mesh);
      m.mat.dispose();
    } else if (m.kind === 'sprite') {
      this.scene.remove(m.sprite);
      m.mat.dispose();
      m.text?.tex.dispose();
    } else {
      this.scene.remove(m.mesh);
      m.mat.dispose();
    }
  }

  // ---------------------------------------------------------------- characters

  /** the hero before they changed weapon or look: they keep looking the same way */
  private lastChar = new WeakMap<object, CharMirror>();

  private mirrorCharacter(obj: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image, isPlayer: boolean, dt: number): void {
    const key = obj.texture.key;
    // the co-op friend: a hero too, but only a picture that follows the messages (src/coop/Friend.ts)
    const isFriend = obj.getData('friend') === true;
    const weapon = isPlayer ? heldWeapon(memory) : cleanWeapon(obj.getData('weapon'));
    const weaponLv = isPlayer ? awakeLevel(memory, weapon.id, (obj as unknown as { level: number }).level) : cleanWeaponLevel(obj.getData('weaponLevel'));
    const inHand = weapon.id + weaponLv;
    let m = this.own(obj, 'char') as CharMirror | undefined;
    if (m && ((isPlayer || isFriend) && m.weapon !== inHand && m.swing <= 0)) m.key = '';
    if (m && (m.key !== key || m.style !== CHARACTER_STYLES[key])) {
      // the hero grew up or changed their look
      this.scene.remove(m.rig.root);
      m = undefined;
    }
    const feetZ = (obj.y + (1 - obj.originY) * obj.displayHeight - (obj.originY < 0.9 ? 2 : 0)) / TILE;
    const x = obj.x / TILE;
    if (!m) {
      const st = CHARACTER_STYLES[key];
      const body = STAGE_BODY[key] ?? (st.adult ? { size: 1, head: 1 } : { size: 0.74, head: 1.22 });
      const rig = buildCharacter({
        skin: st.palette.skin,
        hair: st.palette.hair,
        hairStyle: st.hairStyle,
        outfit: st.palette.tunic,
        pants: st.palette.pants,
        size: body.size,
        headScale: body.head,
        weapon: isPlayer || isFriend ? { id: weapon.id, child: key === 'player' || key === 'friend', level: weaponLv } : undefined,
      });
      if (isPlayer) addSilhouette(rig);
      this.scene.add(rig.root);
      const before = this.lastChar.get(obj);
      m = { kind: 'char', rig, key, style: st, x, z: feetZ, yaw: before?.yaw ?? 0, walk: 0, swing: 0, left: false, weapon: inHand, lastAttack: before?.lastAttack ?? -1, seen: 0 };
      if (isPlayer || isFriend) this.lastChar.set(obj, m);
      this.mirrors.set(obj, m);
    }
    m.seen = this.frameNo;
    const rig = m.rig;
    rig.root.visible = isPlayer ? (obj as Phaser.GameObjects.Sprite).alpha > 0.5 : true;

    // walking: how far it moved since the last frame
    const moved = Math.hypot(x - m.x, feetZ - m.z);
    const speed = dt > 0 ? moved / dt : 0;
    m.x = x;
    m.z = feetZ;
    const walking = speed > 0.4 && speed < 30;
    if (walking) m.walk += dt * (speed > 5.2 ? 13 : 9.5);

    // facing: from the 2D frame (down / up / side) and the mirror flag
    const frame = obj.frame.name;
    const target = frame.startsWith('up') ? Math.PI : frame.startsWith('side') ? (obj.flipX ? -Math.PI / 2 : Math.PI / 2) : 0;
    const dance = (isPlayer ? this.link.player.emote : isFriend ? (obj.getData('emote') as EmoteId | null) : null) ?? 'none';
    const pose: Pose = isPlayer && this.photo ? this.photo.pose : dance;
    const posing = isPlayer && this.photo && this.photo.pose !== 'none';
    // (dancers look at the camera)
    m.yaw = turnTo(m.yaw, posing ? this.photo!.yaw : pose !== 'none' ? 0 : target, Math.min(1, dt * 16));
    rig.root.position.set(x, 0, feetZ);
    rig.root.rotation.set(0, m.yaw, 0);

    // the hero's swing
    rig.armR.userData.busy = false;
    restSwing(rig);
    let swinging = -1;
    if (isPlayer || isFriend) {
      const p = isPlayer ? this.link.player : { attackId: obj.getData('attackId') as number, dead: obj.getData('dead') as boolean, fishing: null };
      if (p.attackId !== m.lastAttack) {
        if (m.lastAttack !== -1) {
          m.swing = swingTime(weapon.id);
          m.left = !m.left;
        }
        m.lastAttack = p.attackId;
      }
      if (m.swing > 0) {
        m.swing -= dt;
        swinging = 1 - Math.max(0, m.swing) / swingTime(weapon.id);
        rig.armR.userData.busy = true;
      }
      if (isPlayer) this.drawRod(rig, p.fishing);
      if (p.dead) {
        rig.root.rotation.x = -Math.PI / 2;
        rig.root.position.y = 0.25;
      }
    }
    animateRig(rig, m.walk, walking ? 1 : 0, this.time.value + x);
    if (swinging >= 0) poseSwing(rig, weapon.style, swinging, m.left);
    carryWeapon(rig, swinging >= 0 || pose === 'hero');
    if (isPlayer || isFriend) strikePose(rig, pose, this.time.value);
    if (isPlayer) {
      // no violet outline in a picture
      const outline = this.photo === null;
      if (rig.root.userData.outline !== outline) {
        rig.root.userData.outline = outline;
        rig.root.traverse((o) => {
          if (o.name === 'silhouette') o.visible = outline;
        });
      }
    }
    if (isPlayer || isFriend) {
      const anime = isPlayer ? animeHero() : friendHero(obj.getData('hero') as HeroId, obj.getData('worn') as Worn | null);
      const worn = rig.root.userData.anime as AnimeHero | null | undefined;
      if (worn && (worn !== anime || worn.rig !== rig)) {
        // another hero was chosen, or the creator borrowed this one: build a new body at the next frame
        if (worn.rig === rig) worn.leave();
        rig.root.userData.anime = null;
        m.key = '';
      } else if (anime) {
        if (anime.rig !== rig) {
          anime.wear(rig, key === 'player' || key === 'friend' ? 'child' : key.endsWith('_teen') ? 'teen' : 'adult');
          rig.root.userData.outline = undefined;
          // the violet outline is only for your own hero
          if (isFriend) {
            rig.root.traverse((o) => {
              if (o.name === 'silhouette') o.visible = false;
            });
          }
        }
        anime.update(m.walk, walking, pose, dt, this.time.value);
        rig.root.userData.anime = anime;
      }
    }
  }

  /** Fishing: the arm holds the rod out, and a thin line goes to the float. */
  private drawRod(rig: CharRig, spot: { x: number; y: number } | null): void {
    // the weapon is put away while fishing
    for (const part of [...rig.armR.children, ...rig.armL.children]) if (part instanceof THREE.Group) part.visible = !spot;
    if (!spot) {
      if (this.rod) {
        this.scene.remove(this.rod.stick, this.rod.line);
        this.rod.line.geometry.dispose();
        this.rod = null;
      }
      return;
    }
    if (!this.rod) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 1.5, 6), new THREE.MeshToonMaterial({ color: '#8a5a3a' }));
      stick.castShadow = true;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffffff }));
      line.frustumCulled = false;
      this.scene.add(stick, line);
      this.rod = { stick, line };
    }
    rig.armR.userData.busy = true;
    rig.armR.rotation.x = -1.1;
    const size = rig.root.scale.y;
    const hero = rig.root.position;
    const float = new THREE.Vector3(spot.x / TILE, 0.15, spot.y / TILE);
    const out = float.clone().sub(hero).setY(0).normalize();
    const side = new THREE.Vector3(-out.z, 0, out.x).multiplyScalar(0.22 * size);
    const hand = hero.clone().add(side).addScaledVector(out, 0.35 * size).setY(0.85 * size);
    const tip = hand.clone().addScaledVector(out, 0.75).setY(0.85 * size + 1.1);
    this.rod.stick.position.copy(hand).add(tip).multiplyScalar(0.5);
    this.rod.stick.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().sub(hand).normalize());
    const pos = this.rod.line.geometry.getAttribute('position') as THREE.BufferAttribute;
    pos.setXYZ(0, tip.x, tip.y, tip.z);
    pos.setXYZ(1, float.x, float.y, float.z);
    pos.needsUpdate = true;
  }

  // ---------------------------------------------------------------- slimes

  private mirrorSlime(e: Enemy, dt: number): void {
    let m = this.own(e, 'slime') as SlimeMirror | undefined;
    const x = e.x / TILE;
    const z = (e.y + e.displayHeight * 0.4) / TILE;
    if (!m) {
      const king = e.kind === 'king';
      const tint = e.tintTopLeft;
      const color = tint !== 0xffffff ? '#' + tint.toString(16).padStart(6, '0') : king ? '#58b8e8' : e.kind === 'goldslime' ? '#ffc830' : '#6ad04a';
      const { root, blob } = buildSlime(color);
      if (king) {
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.16, 5, 1, true), new THREE.MeshToonMaterial({ color: 0xffd34a, side: THREE.DoubleSide }));
        crown.position.set(0, 0.42, 0);
        blob.add(crown);
      }
      this.scene.add(root);
      m = { kind: 'slime', root, blob, x, z, squash: 1, seen: 0 };
      this.mirrors.set(e, m);
    }
    m.seen = this.frameNo;
    const moved = Math.hypot(x - m.x, z - m.z);
    const speed = dt > 0 ? moved / dt : 0;
    if (speed > 0.5) m.root.rotation.y = turnTo(m.root.rotation.y, Math.atan2(x - m.x, z - m.z), Math.min(1, dt * 10));
    m.x = x;
    m.z = z;
    const size = e.displayWidth / 16;
    const dying = e.scaleY < e.scaleX * 0.95; // the squish when it dies
    m.squash += ((speed > 0.5 ? 1.2 : 0.95 + Math.sin(this.time.value * 6 + x) * 0.05) - m.squash) * Math.min(1, dt * 10);
    m.root.position.set(x, 0, z);
    m.root.scale.set(size, size * (dying ? e.scaleY / e.scaleX : 1), size);
    m.root.visible = e.alpha > 0.05;
    m.blob.scale.set(1 / Math.sqrt(m.squash), 0.78 * m.squash, 1 / Math.sqrt(m.squash));
    const mat = m.blob.material as THREE.MeshToonMaterial;
    if (e.tintFill) mat.emissive.setRGB(1, 1, 1);
    else mat.emissive.copy(mat.color).multiplyScalar(0.18);
  }

  // ---------------------------------------------------------------- monsters and bosses

  /** A 3D monster for this enemy. Returns false when it has no 3D model (then it is a picture). */
  private mirrorMonster(e: Enemy, dt: number, kind: string = e.kind): boolean {
    let m = this.own(e, 'monster') as MonsterMirror | undefined;
    const x = e.x / TILE;
    const z = (e.y + (1 - e.originY) * e.displayHeight - 1) / TILE;
    if (!m) {
      const rig = buildMonster(kind);
      if (!rig) return false;
      this.scene.add(rig.root);
      m = { kind: 'monster', rig, x, z, yaw: 0, walk: 0, faded: false, seen: 0 };
      this.mirrors.set(e, m);
    }
    m.seen = this.frameNo;
    const rig = m.rig;
    const dx = x - m.x;
    const dz = z - m.z;
    const speed = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
    const moving = speed > 0.3 && speed < 40;
    m.x = x;
    m.z = z;
    if (moving) m.walk += dt * Math.min(14, 4 + speed * 2);
    // face where it goes, or the hero when it stands still
    const p = this.link.player;
    const target = moving ? Math.atan2(dx, dz) : Math.atan2(p.x / TILE - x, (p.y + p.displayHeight / 2) / TILE - z);
    m.yaw = turnTo(m.yaw, target, Math.min(1, dt * 8));

    const size = e.scaleX;
    const squish = e.scaleY / Math.max(0.01, e.scaleX);
    rig.root.position.set(x, rig.hover * size, z);
    rig.root.rotation.y = m.yaw;
    rig.root.scale.set(size, size * Math.min(1, squish), size);
    rig.root.visible = e.visible && e.alpha > 0.03;
    rig.wear?.((e.getData('hat') as HatId | undefined) ?? null);
    rig.animate(this.time.value + x * 0.37, m.walk, moving);

    // white flash when hit, fading away when it dies
    const flash = e.tintFill;
    const fade = e.alpha < 0.97;
    rig.mats.forEach((mat, i) => {
      if (flash) mat.emissive.setRGB(1, 1, 1);
      else mat.emissive.copy(rig.base[i]);
      if (fade !== m!.faded || fade) {
        mat.transparent = fade || mat.userData.ghost === true;
        mat.opacity = fade ? e.alpha : mat.transparent ? 0.82 : 1;
        mat.needsUpdate = fade !== m!.faded;
      }
    });
    m.faded = fade;
    return true;
  }

  // ---------------------------------------------------------------- magic

  private updateHeal(px: number, pz: number, dt: number): void {
    const h = this.heal;
    const hp = this.link.player.hp;
    if (h.lastHp >= 0 && hp > h.lastHp && !this.link.player.dead) h.t = 0.9;
    h.lastHp = hp;
    if (h.t <= 0) {
      h.group.visible = false;
      return;
    }
    h.t -= dt;
    const k = 1 - Math.max(0, h.t) / 0.9; // 0 -> 1
    h.group.visible = true;
    h.group.position.set(px, 0, pz);
    (h.column!.material as THREE.MeshBasicMaterial).opacity = Math.sin(k * Math.PI) * 0.35;
    h.column!.scale.set(1 - k * 0.3, 0.4 + k * 0.6, 1 - k * 0.3);
    h.rings.forEach((r, i) => {
      const rk = Math.min(1, Math.max(0, k * 1.4 - i * 0.2));
      r.position.y = 0.1 + rk * 2.2;
      r.scale.setScalar(1 - rk * 0.4);
      (r.material as THREE.MeshBasicMaterial).opacity = Math.sin(rk * Math.PI) * 0.9;
    });
  }

  /** Fireballs, water bolts, monster shots: a glowing ball with a halo and a trail, lighting the ground. */
  private mirrorOrb(obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite): void {
    let m = this.own(obj, 'orb') as OrbMirror | undefined;
    const color = new THREE.Color(obj.tintTopLeft === 0xffffff ? 0xfff4a0 : obj.tintTopLeft);
    const glowing = (r: number, opacity: number, c: THREE.Color) => {
      const mesh = new THREE.Mesh(
        ORB_GEO,
        new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      mesh.scale.setScalar(r);
      return mesh;
    };
    if (!m) {
      const group = new THREE.Group();
      const core = glowing(0.12, 1, color.clone().lerp(new THREE.Color(0xffffff), 0.55));
      const halo = glowing(0.3, 0.8, color.clone());
      group.add(halo, core);
      this.scene.add(group);
      const trail: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const t = glowing(0.16 - i * 0.02, 0.45 - i * 0.06, color.clone());
        t.visible = false;
        this.scene.add(t);
        trail.push(t);
      }
      m = { kind: 'orb', group, core, halo, trail, history: [], color: color.clone(), seen: 0 };
      this.mirrors.set(obj, m);
    }
    const mm = m;
    mm.seen = this.frameNo;
    mm.color.copy(color);
    (mm.halo.material as THREE.MeshBasicMaterial).color.copy(color);
    const pos = mm.group.position.set(obj.x / TILE, 0.65 + Math.sin(this.time.value * 20) * 0.02, (obj.y + 5) / TILE);
    mm.group.scale.setScalar(obj.scaleX);
    mm.group.visible = true;
    mm.halo.scale.setScalar(0.3 * (1 + Math.sin(this.time.value * 25) * 0.1));
    // the trail follows the last positions
    mm.history.unshift(pos.clone());
    if (mm.history.length > 12) mm.history.pop();
    mm.trail.forEach((t, i) => {
      t.position.copy(mm.history[Math.min(mm.history.length - 1, (i + 1) * 2)]);
      t.visible = mm.history.length > 2;
      (t.material as THREE.MeshBasicMaterial).color.copy(color);
    });
    (mm.core.material as THREE.MeshBasicMaterial).opacity = obj.alpha;
    this.orbsThisFrame.push(mm);
  }

  /** Earth spikes (the spell and the bosses' slams): stone points rising from the ground. */
  private mirrorSpike(obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite): void {
    let m = this.own(obj, 'spike') as SpikeMirror | undefined;
    if (!m) {
      const mesh = new THREE.Mesh(SPIKE_GEO, SPIKE_MAT);
      mesh.castShadow = true;
      mesh.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6, (Math.random() - 0.5) * 0.4);
      this.scene.add(mesh);
      m = { kind: 'spike', mesh, seen: 0 };
      this.mirrors.set(obj, m);
    }
    m.seen = this.frameNo;
    const h = (obj.displayHeight / TILE) * 1.3;
    m.mesh.visible = h > 0.01;
    m.mesh.position.set(obj.x / TILE, 0, obj.y / TILE - 0.3);
    m.mesh.scale.set((obj.displayWidth / TILE) * 0.9, Math.max(0.001, h), (obj.displayWidth / TILE) * 0.9);
  }

  // ---------------------------------------------------------------- standing pictures

  private mirrorBoard(obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, lift: number, actor: boolean): void {
    let m = this.own(obj, 'board') as BoardMirror | undefined;
    if (!m) {
      const mat = new THREE.MeshLambertMaterial({ alphaTest: 0.5, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(PLANE, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      this.scene.add(mesh);
      m = { kind: 'board', mesh, mat, seen: 0 };
      this.mirrors.set(obj, m);
    }
    m.seen = this.frameNo;
    const tex = frameTexture(obj.frame, obj.flipX);
    if (m.mat.map !== tex) {
      m.mat.map = tex;
      m.mat.needsUpdate = true;
    }
    applyTint(m.mat, obj);
    const w = obj.displayWidth / TILE;
    const h = obj.displayHeight / TILE;
    // where it touches the ground
    const feet = actor ? obj.y + (1 - obj.originY) * obj.displayHeight : obj.y;
    const mesh = m.mesh;
    mesh.visible = true;
    mesh.scale.set(w, h, 1);
    // stand up, leaning back a little so the 2D art is not squashed by the camera angle
    const yaw = this.photo?.yaw ?? 0; // pictures always face the camera
    mesh.rotation.set(-this.lean, yaw, -obj.rotation, 'YXZ');
    const cy = (0.5 - (actor ? 0 : 1 - obj.originY)) * h;
    mesh.position.set(obj.x / TILE + (0.5 - obj.originX) * w, lift + cy * Math.cos(this.lean), feet / TILE - cy * Math.sin(this.lean) * Math.cos(yaw));
  }

  /** Effects, projectiles, icons: a picture that always faces the camera. */
  private mirrorSprite(obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, lift: number): void {
    const m = this.spriteMirror(obj);
    const tex = frameTexture(obj.frame, obj.flipX);
    if (m.mat.map !== tex) {
      m.mat.map = tex;
      m.mat.needsUpdate = true;
    }
    this.placeSprite(m, obj, lift);
  }

  private mirrorText(obj: Phaser.GameObjects.Text): void {
    const m = this.spriteMirror(obj);
    const sig = obj.text + '|' + obj.style.color + '|' + obj.canvas.width;
    if (!m.text) {
      const tex = new THREE.CanvasTexture(obj.canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      m.text = { tex, last: '' };
      m.mat.map = tex;
      m.mat.needsUpdate = true;
    }
    if (m.text.last !== sig) {
      // a text of another size needs a new texture on the graphics card
      if (m.text.last) m.text.tex.dispose();
      m.text.last = sig;
      m.text.tex.needsUpdate = true;
    }
    m.sprite.renderOrder = 10;
    m.mat.depthTest = false;
    this.placeSprite(m, obj, 1.4);
  }

  private mirrorRect(obj: Phaser.GameObjects.Rectangle): void {
    const m = this.spriteMirror(obj);
    if (m.mat.map !== WHITE) {
      m.mat.map = WHITE;
      m.mat.needsUpdate = true;
    }
    this.placeSprite(m, obj, 1.3, obj.fillColor, obj.fillAlpha);
    m.sprite.renderOrder = 9;
    m.mat.depthTest = false;
  }

  private spriteMirror(obj: Phaser.GameObjects.GameObject): SpriteMirror {
    let m = this.own(obj, 'sprite') as SpriteMirror | undefined;
    if (!m) {
      const mat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      this.scene.add(sprite);
      m = { kind: 'sprite', sprite, mat, seen: 0 };
      this.mirrors.set(obj, m);
    }
    m.seen = this.frameNo;
    return m;
  }

  private placeSprite(
    m: SpriteMirror,
    obj: {
      x: number;
      y: number;
      rotation: number;
      originX: number;
      originY: number;
      alpha: number;
      blendMode: number | string | Phaser.BlendModes;
      displayWidth: number;
      displayHeight: number;
      tintTopLeft?: number;
      tintFill?: boolean;
    },
    lift: number,
    color?: number,
    alpha = 1,
  ): void {
    const s = m.sprite;
    s.visible = true;
    this.lifted(obj.x, obj.y, lift, s.position);
    // things lifted toward the camera look a little bigger: shrink them back
    const scale = this.camera.position.distanceTo(s.position) / this.camera.position.distanceTo(this.rayHelper.set(obj.x / TILE, 0, obj.y / TILE));
    s.scale.set((obj.displayWidth / TILE) * scale, (obj.displayHeight / TILE) * scale, 1);
    s.center.set(obj.originX, 1 - obj.originY);
    m.mat.rotation = -obj.rotation;
    m.mat.opacity = obj.alpha * alpha;
    m.mat.color.set(color ?? (obj.tintTopLeft !== undefined && !obj.tintFill ? obj.tintTopLeft : 0xffffff));
    const additive = obj.blendMode === Phaser.BlendModes.ADD;
    m.mat.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
  }

  /** Rings and sword slashes: flat on the ground. */
  private mirrorFlat(obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite): void {
    let m = this.own(obj, 'flat') as FlatMirror | undefined;
    if (!m) {
      // (paint on the ground gets dark at night, like the ground)
      const paint = PAINTED.has(obj.texture.key);
      const look = { transparent: true, depthWrite: false, side: THREE.DoubleSide };
      const mat = paint ? new THREE.MeshLambertMaterial(look) : new THREE.MeshBasicMaterial(look);
      const mesh = new THREE.Mesh(PLANE, mat);
      mesh.receiveShadow = paint;
      mesh.renderOrder = !paint ? 5 : obj.texture.key === 'racetrack' ? 1 : 2;
      this.scene.add(mesh);
      m = { kind: 'flat', mesh, mat, seen: 0 };
      this.mirrors.set(obj, m);
    }
    m.seen = this.frameNo;
    const tex = frameTexture(obj.frame, obj.flipX);
    if (m.mat.map !== tex) {
      m.mat.map = tex;
      m.mat.needsUpdate = true;
    }
    m.mat.opacity = obj.alpha;
    // rings glow; sword slashes and wind gusts are drawn solid so they show on pale ground too
    const isRing = obj.texture.key === 'ring';
    m.mat.blending = isRing ? THREE.AdditiveBlending : THREE.NormalBlending;
    m.mat.color.set(obj.tintTopLeft === 0xffffff && !isRing && !PAINTED.has(obj.texture.key) ? 0xfff0b0 : obj.tintTopLeft);
    const mesh = m.mesh;
    mesh.visible = true;
    const slash = obj.texture.key === 'slash';
    mesh.position.set(obj.x / TILE, slash ? 0.55 : obj.texture.key === 'racetrack' ? 0.055 : PAINTED.has(obj.texture.key) ? 0.065 : 0.08, (obj.y + (slash ? 4 : 0)) / TILE);
    mesh.rotation.set(-Math.PI / 2, 0, -obj.rotation);
    mesh.scale.set((obj.displayWidth / TILE) * (slash ? 1.5 : 1), (obj.displayHeight / TILE) * (slash ? 1.5 : 1), 1);
  }

  /** Warning circles of boss slams: drawn on the ground. */
  private mirrorEllipse(obj: Phaser.GameObjects.Ellipse): void {
    let m = this.own(obj, 'flat') as FlatMirror | undefined;
    if (!m) {
      const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
      const mesh = new THREE.Mesh(DISC, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 4;
      this.scene.add(mesh);
      m = { kind: 'flat', mesh, mat, seen: 0 };
      this.mirrors.set(obj, m);
    }
    m.seen = this.frameNo;
    m.mat.color.set(obj.fillColor);
    m.mat.opacity = obj.fillAlpha * obj.alpha * 1.6;
    m.mesh.visible = true;
    m.mesh.position.set(obj.x / TILE, 0.06, obj.y / TILE);
    m.mesh.scale.set(obj.displayWidth / 2 / TILE, obj.displayWidth / 2 / TILE, 1);
  }

  private mirrorParticles(emitter: Phaser.GameObjects.Particles.ParticleEmitter, index: number): number {
    if (!emitter.visible) return index;
    emitter.forEachAlive((pt) => {
      if (index >= this.particles.length) return;
      const s = this.particles[index++];
      const frame = pt.frame;
      const mat = s.material;
      const tex = frameTexture(frame, false);
      if (mat.map !== tex) {
        mat.map = tex;
        mat.needsUpdate = true;
      }
      mat.color.set(pt.tint);
      mat.opacity = pt.alpha;
      mat.blending = emitter.blendMode === Phaser.BlendModes.ADD || frame.texture.key === 'spark' ? THREE.AdditiveBlending : THREE.NormalBlending;
      this.lifted(pt.x + emitter.x, pt.y + emitter.y, 0.7, s.position);
      s.scale.set((frame.width / TILE) * pt.scaleX, (frame.height / TILE) * pt.scaleY, 1);
      s.visible = true;
    }, this);
    return index;
  }

  // ---------------------------------------------------------------- cleanup

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry !== PLANE && o.geometry !== DISC) o.geometry.dispose();
    });
    this.mirrors.clear();
    engine?.show(false);
    engine?.renderer.renderLists.dispose();
  }
}

// ---------------------------------------------------------------- small helpers

function turnTo(current: number, target: number, k: number): number {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return current + d * k;
}

function applyTint(mat: THREE.MeshLambertMaterial, obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite): void {
  if (obj.tintFill) {
    mat.color.set(0x000000);
    mat.emissive.set(obj.tintTopLeft);
  } else {
    mat.color.set(obj.tintTopLeft);
    mat.emissive.set(0x000000);
  }
  const a = obj.alpha;
  const fading = a < 0.98;
  if (mat.transparent !== fading) {
    mat.transparent = fading;
    mat.needsUpdate = true;
  }
  mat.opacity = a;
}

export function animateRig(rig: CharRig, walk: number, amount: number, t: number): void {
  const s = Math.sin(walk);
  rig.legL.rotation.x = s * 0.75 * amount;
  rig.legR.rotation.x = -s * 0.75 * amount;
  rig.armL.rotation.x = -s * 0.6 * amount;
  if (rig.armR.userData.busy !== true) rig.armR.rotation.x = s * 0.6 * amount;
  rig.body.position.y = Math.abs(Math.cos(walk)) * 0.07 * amount + Math.sin(t * 2.2) * 0.012 * (1 - amount);
  rig.head.rotation.z = Math.sin(t * 1.3) * 0.03 * (1 - amount);
  if (rig.tail) rig.tail.rotation.x = 0.2 + Math.sin(walk) * 0.25 * amount + Math.sin(t * 2) * 0.05;
}

/** Photo mode poses, on top of the standing animation. */
export function strikePose(rig: CharRig, pose: Pose, t: number): void {
  if (pose === 'none' && !rig.root.userData.posed) return;
  rig.root.userData.posed = pose !== 'none';
  const { armL, armR, legL, legR, body } = rig;
  armL.rotation.z = armR.rotation.z = 0;
  resetDance(rig);
  // free hands, except for the hero pose
  for (const part of [...armR.children, ...armL.children]) if (part instanceof THREE.Group) part.visible = pose === 'none' || pose === 'hero';
  if (pose === 'none') return;
  // (armL is on the +x side, armR on the -x side)
  if (pose === 'wave') {
    armR.rotation.x = 0;
    armR.rotation.z = -2.6 + Math.sin(t * 7) * 0.3;
  } else if (pose === 'hero') {
    armR.rotation.x = -2.9;
    armR.rotation.z = -0.15;
    armL.rotation.z = 0.7;
    legL.rotation.x = -0.3;
    legR.rotation.x = 0.2;
  } else if (pose === 'cheer') {
    armL.rotation.x = armR.rotation.x = 0;
    armL.rotation.z = 2.7 + Math.sin(t * 9) * 0.15;
    armR.rotation.z = -2.7 - Math.sin(t * 9) * 0.15;
    body.position.y = Math.abs(Math.sin(t * 5)) * 0.25;
  } else if (pose === 'sit') {
    legL.rotation.x = legR.rotation.x = -1.45;
    body.position.y = -0.5;
    armL.rotation.x = armR.rotation.x = -0.55;
  } else poseDance(rig, pose, t);
}

/** A violet silhouette shows the hero when a house or tree is in front of them. */
function addSilhouette(rig: CharRig): void {
  const ghost = new THREE.MeshBasicMaterial({ color: 0x8a6ad8, depthFunc: THREE.GreaterDepth, depthWrite: false });
  const meshes: THREE.Mesh[] = [];
  rig.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.material === OUTLINE) return;
    o.renderOrder = 2;
    if (!o.userData.noOutline) meshes.push(o);
  });
  for (const m of meshes) {
    const g = new THREE.Mesh(m.geometry, ghost);
    g.name = 'silhouette';
    g.renderOrder = 1;
    g.userData.noOutline = true;
    m.add(g);
  }
}
