import * as THREE from 'three';
import { sound } from '../audio/sound';
import { HAIR_COLORS, OUTFITS, SKIN_TONES, TROUSERS, type Look } from '../art/playerLook';
import { TILE, Tile, makeRng } from '../art/textures';
import type { Stage } from '../systems/progression';
import { buildVillage } from '../world/villageMap';
import {
  buildBushes,
  buildCharacter,
  buildFences,
  buildGrass,
  buildHouse,
  buildRocks,
  buildShrine,
  buildSign,
  buildSlime,
  buildTrees,
  buildWell,
  ELEMENT_COLORS,
  OUTLINE,
  shadeHex,
  type CharRig,
  type CharStyle,
  type Spot,
} from './models';

/**
 * 3D TEST: Willowbrook in 3D (Three.js), to compare with the 2D game.
 * The village is built from the same map as the 2D game. Your hero has your look.
 * You can walk around, talk to four villagers and fight the slimes.
 */

export interface Village3DOptions {
  look: Look;
  name: string;
  stage: Stage;
  onExit: () => void;
}

type Collider = { kind: 'box'; minX: number; maxX: number; minZ: number; maxZ: number } | { kind: 'circle'; x: number; z: number; r: number };

interface Npc {
  id: string;
  name: string;
  rig: CharRig;
  x: number;
  z: number;
  lines: string[];
  phase: number;
}

interface Slime {
  root: THREE.Group;
  blob: THREE.Mesh;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  hp: number;
  /** waiting time before the next hop */
  wait: number;
  hop: { fromX: number; fromZ: number; toX: number; toZ: number; t: number } | null;
  knockX: number;
  knockZ: number;
  flash: number;
  dead: number; // > 0: time until it comes back
  dying: number;
}

const PLAYER_R = 0.3;
const MAX_HP = 5;
const SLIME_HP = 3;
const GOAL_SLIMES = 3;

const STAGE_BODY: Record<Stage, { size: number; head: number; sword: 'wood' | 'steel' }> = {
  Child: { size: 0.74, head: 1.22, sword: 'wood' },
  Teen: { size: 0.88, head: 1.1, sword: 'steel' },
  Adult: { size: 1, head: 1, sword: 'steel' },
  Master: { size: 1, head: 1, sword: 'steel' },
};

export function startVillage3D(opts: Village3DOptions): void {
  const map = buildVillage();
  const W = map.width;
  const H = map.height;
  const rng = makeRng(77);

  // ------------------------------------------------------------ page and renderer
  const root = document.createElement('div');
  root.id = 'v3d';
  root.innerHTML = `
    <style>
      #v3d { position: fixed; inset: 0; z-index: 50; background: #0d0a14; font-family: Georgia, 'Times New Roman', serif; color: #fff4d6; user-select: none; overflow: hidden; touch-action: none; }
      #v3d canvas { display: block; width: 100%; height: 100%; }
      #v3d .panel { position: absolute; background: rgba(7, 6, 26, 0.72); border: 1px solid rgba(201, 166, 74, 0.75); border-radius: 8px; padding: 8px 12px; }
      #v3d .hud { top: 12px; left: 12px; min-width: 220px; }
      #v3d .hud .name { font-size: 18px; color: #ffd860; }
      #v3d .hud .stage { font-size: 13px; color: #c9c0d8; margin-bottom: 4px; }
      #v3d .hearts { font-size: 22px; letter-spacing: 2px; color: #ff5a6a; text-shadow: 0 1px 2px #000; }
      #v3d .hearts .empty { color: #4a3a4a; }
      #v3d .quest { top: 108px; left: 12px; font-size: 14px; line-height: 1.6; max-width: 300px; }
      #v3d .quest .title { color: #ffd860; font-size: 13px; letter-spacing: 1px; }
      #v3d .quest .done { color: #8ad86a; }
      #v3d .corner { top: 12px; right: 12px; font-size: 13px; text-align: right; color: #c9c0d8; }
      #v3d .corner b { color: #ffd860; font-weight: normal; }
      #v3d .hint { bottom: 12px; left: 50%; transform: translateX(-50%); font-size: 13px; color: #c9c0d8; white-space: nowrap; }
      #v3d .prompt { position: absolute; transform: translate(-50%, -100%); background: rgba(7, 6, 26, 0.8); border: 1px solid #c9a64a; border-radius: 6px; padding: 3px 9px; font-size: 14px; pointer-events: none; white-space: nowrap; }
      #v3d .prompt b { color: #ffd860; }
      #v3d .talk { left: 50%; bottom: 56px; transform: translateX(-50%); width: min(760px, 92vw); min-height: 96px; font-size: 19px; line-height: 1.45; padding: 14px 20px 20px; cursor: pointer; display: none; }
      #v3d .talk .who { position: absolute; top: -15px; left: 16px; background: #2a1f3a; border: 1px solid #c9a64a; border-radius: 6px; padding: 2px 12px; font-size: 15px; color: #ffd860; }
      #v3d .talk .more { position: absolute; right: 14px; bottom: 6px; font-size: 13px; color: #c9a64a; animation: v3dblink 1s infinite; }
      @keyframes v3dblink { 50% { opacity: 0.2; } }
      #v3d .toast { left: 50%; top: 18%; transform: translateX(-50%); font-size: 18px; text-align: center; white-space: pre-line; opacity: 0; transition: opacity 0.4s; pointer-events: none; }
      #v3d .pop { position: absolute; transform: translate(-50%, -50%); font-weight: bold; font-size: 20px; pointer-events: none; text-shadow: 0 2px 3px #000; }
      #v3d .fade { position: absolute; inset: 0; background: #000; opacity: 1; transition: opacity 0.7s; pointer-events: none; }
      #v3d .hurt { position: absolute; inset: 0; box-shadow: inset 0 0 120px rgba(255, 30, 40, 0.75); opacity: 0; transition: opacity 0.25s; pointer-events: none; }
    </style>
    <div class="panel hud"><div class="name"></div><div class="stage"></div><div class="hearts"></div></div>
    <div class="panel quest"></div>
    <div class="panel corner"><b>3D TEST</b> · Willowbrook<br><span class="fps"></span><br>Esc: back to the 2D game</div>
    <div class="panel hint">WASD / arrows: move · Shift: run · Space: sword · E: talk · drag the mouse: turn the camera · wheel: zoom</div>
    <div class="panel talk"><div class="who"></div><div class="text"></div><div class="more">▼</div></div>
    <div class="panel toast"></div>
    <div class="hurt"></div>
    <div class="fade"></div>`;
  document.body.appendChild(root);
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector(sel) as T;
  const ui = {
    name: $('.hud .name'),
    stage: $('.hud .stage'),
    hearts: $('.hearts'),
    quest: $('.quest'),
    fps: $('.fps'),
    talk: $('.talk'),
    who: $('.talk .who'),
    text: $('.talk .text'),
    more: $('.talk .more'),
    toast: $('.toast'),
    fade: $('.fade'),
    hurt: $('.hurt'),
  };
  const prompt = document.createElement('div');
  prompt.className = 'prompt';
  prompt.style.display = 'none';
  root.appendChild(prompt);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  root.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const sky = document.createElement('canvas');
  sky.width = 2;
  sky.height = 256;
  const sctx = sky.getContext('2d')!;
  const grad = sctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#5aa8e8');
  grad.addColorStop(0.6, '#a8d8f0');
  grad.addColorStop(1, '#e8f0d8');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 2, 256);
  const skyTex = new THREE.CanvasTexture(sky);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTex;
  scene.fog = new THREE.Fog(0xc8e4e8, 34, 75);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  const cam = { yaw: 0, pitch: 0.74, dist: 12.5, x: 0, z: 0 };

  scene.add(new THREE.HemisphereLight(0xcfeaff, 0x5a7a3a, 1.6));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -20;
  sc.right = 20;
  sc.top = 20;
  sc.bottom = -20;
  sc.near = 1;
  sc.far = 60;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const time = { value: 0 };

  // ------------------------------------------------------------ ground (from the 2D tiles)
  const MARGIN = 14;
  const tileAt = (x: number, z: number): number => {
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    if (tx < 0 || tz < 0 || tx >= W || tz >= H) return -1; // outside the village
    return map.ground[tz][tx];
  };
  const isWater = (x: number, z: number) => tileAt(x, z) === Tile.WATER;
  const COLORS: Record<number, THREE.Color> = {
    [Tile.GRASS]: new THREE.Color('#78c45a'),
    [Tile.GRASS_TUFT]: new THREE.Color('#6ab452'),
    [Tile.GRASS_FLOWER]: new THREE.Color('#7ec85e'),
    [Tile.PATH]: new THREE.Color('#dcc48e'),
    [Tile.SOIL]: new THREE.Color('#8a5a3a'),
    [Tile.WATER]: new THREE.Color('#c8b078'),
    [-1]: new THREE.Color('#5a9a4a'),
  };
  {
    const RES = 2; // vertices per tile
    const x0 = -MARGIN;
    const z0 = -MARGIN;
    const cols = (W + MARGIN * 2) * RES + 1;
    const rows = (H + MARGIN * 2) * RES + 1;
    const pos = new Float32Array(cols * rows * 3);
    const col = new Float32Array(cols * rows * 3);
    const c = new THREE.Color();
    const tmp = new THREE.Color();
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        const x = x0 + q / RES;
        const z = z0 + r / RES;
        let water = 0;
        c.setRGB(0, 0, 0);
        for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
          const t = tileAt(x + dx, z + dz);
          if (t === Tile.WATER) water++;
          tmp.copy(COLORS[t] ?? COLORS[Tile.GRASS]);
          c.r += tmp.r / 4;
          c.g += tmp.g / 4;
          c.b += tmp.b / 4;
        }
        // hills rise outside the village, so its edge is never a cliff
        const out = Math.max(-x, x - W, -z, z - H, 0);
        let y = Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.05 + out * out * 0.03;
        y -= water * 0.13;
        const v = 1 + (rng() - 0.5) * 0.06;
        const i = (r * cols + q) * 3;
        pos[i] = x;
        pos[i + 1] = y;
        pos[i + 2] = z;
        col[i] = c.r * v;
        col[i + 1] = c.g * v;
        col[i + 2] = c.b * v;
      }
    }
    const idx: number[] = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let q = 0; q < cols - 1; q++) {
        const a = r * cols + q;
        idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    ground.receiveShadow = true;
    scene.add(ground);
  }

  // the pond: a moving water surface
  {
    let minX = W, maxX = 0, minZ = H, maxZ = 0;
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++)
        if (map.ground[z][x] === Tile.WATER) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x + 1);
          minZ = Math.min(minZ, z);
          maxZ = Math.max(maxZ, z + 1);
        }
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(maxX - minX + 2, maxZ - minZ + 2),
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: { uTime: time },
        vertexShader: `varying vec3 vPos;
          void main() { vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0); }`,
        fragmentShader: `uniform float uTime; varying vec3 vPos;
          void main() {
            float w = sin(vPos.x * 2.1 + uTime * 1.3) * sin(vPos.z * 1.7 - uTime * 1.1) + sin((vPos.x + vPos.z) * 3.3 + uTime * 2.0) * 0.5;
            vec3 c = mix(vec3(0.14, 0.42, 0.62), vec3(0.5, 0.82, 0.95), 0.3 + 0.15 * w);
            c = mix(c, vec3(1.0), smoothstep(0.85, 1.25, w) * 0.65);
            gl_FragColor = vec4(c, 0.82);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set((minX + maxX) / 2, -0.1, (minZ + maxZ) / 2);
    scene.add(water);
    const pad = new THREE.MeshLambertMaterial({ color: 0x4f9a4a });
    for (let i = 0; i < 7; i++) {
      const x = minX + 1.5 + rng() * (maxX - minX - 3);
      const z = minZ + 1 + rng() * (maxZ - minZ - 2);
      if (!isWater(x, z) || !isWater(x + 0.6, z) || !isWater(x - 0.6, z)) continue;
      const p = new THREE.Mesh(new THREE.CircleGeometry(0.28, 10, 0.4, Math.PI * 1.8), pad);
      p.rotation.x = -Math.PI / 2;
      p.rotation.z = rng() * 6;
      p.position.set(x, -0.08, z);
      scene.add(p);
    }
  }

  // ------------------------------------------------------------ objects of the map
  const colliders: Collider[] = [];
  const trees: Spot[] = [];
  const bushes: Spot[] = [];
  const rocks: Spot[] = [];
  const fences: { x: number; z: number; vertical: boolean }[] = [];
  const chimneys: THREE.Vector3[] = [];

  for (const o of map.objects) {
    if (o.showIf) continue;
    const x = o.x / TILE;
    const z = o.y / TILE;
    if (o.key.startsWith('house')) {
      const home = Math.abs(x - 13) < 1 && Math.abs(z - 13) < 1; // the player's home
      const h = buildHouse(o.key, home);
      h.position.set(x, 0, z - 0.3);
      scene.add(h);
      if (home) chimneys.push((h.userData.chimney as THREE.Vector3).clone().add(h.position));
      colliders.push({ kind: 'box', minX: x - 1.85, maxX: x + 1.85, minZ: z - 3.4, maxZ: z - 0.15 });
    } else if (o.key === 'tree') {
      trees.push({ x, z: z - 0.3, s: 0.9 + rng() * 0.35, rot: rng() * 6.28 });
      colliders.push({ kind: 'circle', x, z: z - 0.3, r: 0.35 });
    } else if (o.key === 'bush') {
      bushes.push({ x, z: z - 0.4, s: 0.9 + rng() * 0.3, rot: rng() * 6.28 });
      colliders.push({ kind: 'circle', x, z: z - 0.4, r: 0.42 });
    } else if (o.key === 'rock') {
      rocks.push({ x, z: z - 0.4, s: 0.8 + rng() * 0.4, rot: rng() * 6.28 });
      colliders.push({ kind: 'circle', x, z: z - 0.4, r: 0.4 });
    } else if (o.key === 'fence_h') {
      fences.push({ x: x - 0.5, z: z - 0.1, vertical: false });
      colliders.push({ kind: 'box', minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.22, maxZ: z + 0.02 });
    } else if (o.key === 'fence_v') {
      fences.push({ x, z: z - 1, vertical: true });
      colliders.push({ kind: 'box', minX: x - 0.12, maxX: x + 0.12, minZ: z - 1.05, maxZ: z + 0.05 });
    } else if (o.key === 'well') {
      const w = buildWell();
      w.position.set(x, 0, z - 0.4);
      scene.add(w);
      colliders.push({ kind: 'circle', x, z: z - 0.4, r: 0.85 });
    } else if (o.key === 'sign') {
      const s = buildSign();
      s.position.set(x, 0, z - 0.3);
      scene.add(s);
      colliders.push({ kind: 'circle', x, z: z - 0.3, r: 0.2 });
    }
  }

  // a forest around the village (beyond the map's edge)
  for (let i = 0; i < 320; i++) {
    const x = -MARGIN + rng() * (W + MARGIN * 2);
    const z = -MARGIN + rng() * (H + MARGIN * 2);
    const out = Math.max(-x, x - W, -z, z - H);
    if (out < 0.5) continue;
    trees.push({ x, z, s: 1 + rng() * 0.6, rot: rng() * 6.28 });
  }
  // grass tufts and flowers
  const tufts: Spot[] = [];
  const flowers: Spot[] = [];
  for (let z = 0; z < H; z++) {
    for (let x = 0; x < W; x++) {
      const t = map.ground[z][x];
      if (t !== Tile.GRASS && t !== Tile.GRASS_TUFT && t !== Tile.GRASS_FLOWER) continue;
      const n = t === Tile.GRASS_TUFT ? 4 : rng() < 0.55 ? 1 : 0;
      for (let i = 0; i < n; i++) tufts.push({ x: x + rng(), z: z + rng(), s: 0.8 + rng() * 0.6, rot: rng() * 6.28 });
      if (t === Tile.GRASS_FLOWER) for (let i = 0; i < 3; i++) flowers.push({ x: x + rng(), z: z + rng(), s: 0.8 + rng() * 0.5, rot: rng() * 6.28 });
    }
  }

  scene.add(buildTrees(trees, rng), buildBushes(bushes, rng), buildRocks(rocks), buildGrass(tufts, flowers, time));
  const fenceMesh = buildFences(fences);
  if (fenceMesh) scene.add(fenceMesh);

  // element shrines
  const crystals: THREE.Mesh[] = [];
  for (const s of map.shrines) {
    const sh = buildShrine(s.spell);
    const x = s.x / TILE;
    const z = s.y / TILE - 0.5;
    sh.root.position.set(x, 0, z);
    scene.add(sh.root);
    crystals.push(sh.crystal);
    colliders.push({ kind: 'circle', x, z, r: 0.62 });
  }

  // the pond cannot be walked on
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++)
      if (map.ground[z][x] === Tile.WATER) colliders.push({ kind: 'box', minX: x + 0.15, maxX: x + 0.85, minZ: z + 0.15, maxZ: z + 0.85 });

  // ------------------------------------------------------------ people
  const npcStyles: Record<string, { name: string; style: CharStyle; lines: string[] }> = {
    mother: {
      name: 'Mother',
      style: { skin: '#f2c9a0', hair: '#6b4226', hairStyle: 1, outfit: '#c86a8a', pants: '#5a4632', dress: true, apron: '#f4ecd8' },
      lines: [
        `${opts.name}! There you are.`,
        'Is it just me, or does the whole village look... rounder today? Like you could walk all the way around everything.',
        'The slimes are restless in the south meadows again. If you go, take your sword, and come home before supper.',
      ],
    },
    father: {
      name: 'Father',
      style: { skin: '#e8b890', hair: '#4a3020', hairStyle: 0, outfit: '#5a8a4a', pants: '#5a4632', beard: true },
      lines: ['The garden is coming along nicely.', 'Turnips this year. A lot of turnips. Your mother insists.'],
    },
    elder: {
      name: 'Elder Maren',
      style: { skin: '#e8b890', hair: '#e8e8f0', hairStyle: 1, outfit: '#6a5aa0', pants: '#3a3340', dress: true, size: 0.95 },
      lines: [
        'Welcome, child. This old well has stood in the square for three hundred years.',
        'It has watched many children grow up. It will watch you too.',
      ],
    },
    villager: {
      name: 'Tobin the Peddler',
      style: { skin: '#c8906a', hair: '#2a2a3a', hairStyle: 2, outfit: '#c9a64a', pants: '#3a3340' },
      lines: ['Fresh goods from Lunaris! Well... fresh-ish.', 'Clear the slimes from the meadows and the farmers will sleep better.'],
    },
  };
  const npcs: Npc[] = [];
  for (const n of map.npcs) {
    const def = npcStyles[n.id];
    if (!def || n.showIf) continue;
    const rig = buildCharacter(def.style);
    const x = n.x / TILE;
    const z = n.y / TILE - 0.4;
    rig.root.position.set(x, 0, z);
    scene.add(rig.root);
    npcs.push({ id: n.id, name: def.name, rig, x, z, lines: def.lines, phase: rng() * 6 });
    colliders.push({ kind: 'circle', x, z, r: 0.35 });
  }

  // the hero, with the look chosen in the character creator
  const body = STAGE_BODY[opts.stage];
  const hairHex = HAIR_COLORS[opts.look.hairColor].color;
  const outfitHex = OUTFITS[opts.look.outfit].color;
  const hero = buildCharacter({
    skin: SKIN_TONES[opts.look.skin].color,
    hair: opts.stage === 'Master' ? '#' + shadeHex(hairHex, 0.45).getHexString() : hairHex,
    hairStyle: opts.look.hair,
    outfit: opts.stage === 'Adult' || opts.stage === 'Master' ? '#' + shadeHex(outfitHex, -0.12).getHexString() : outfitHex,
    pants: TROUSERS[opts.look.pants].color,
    size: body.size,
    headScale: body.head,
    sword: body.sword,
  });
  scene.add(hero.root);
  // when a house or a tree hides the hero, a violet silhouette still shows where you are:
  // drawn after the world, only where something is in front (GreaterDepth), then the hero on top
  {
    const ghost = new THREE.MeshBasicMaterial({ color: 0x8a6ad8, depthFunc: THREE.GreaterDepth, depthWrite: false });
    const meshes: THREE.Mesh[] = [];
    hero.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.material === OUTLINE) return;
      o.renderOrder = 2;
      if (!o.userData.noOutline) meshes.push(o);
    });
    for (const m of meshes) {
      const g = new THREE.Mesh(m.geometry, ghost);
      g.renderOrder = 1;
      g.userData.noOutline = true;
      m.add(g);
      m.renderOrder = 2;
    }
  }
  const home = map.entries.home;
  const player = {
    x: home.x / TILE,
    z: home.y / TILE,
    face: 0,
    hp: MAX_HP,
    invuln: 0,
    attack: 0,
    hitDone: false,
    walk: 0,
    knockX: 0,
    knockZ: 0,
    fainted: false,
  };
  cam.x = player.x;
  cam.z = player.z;

  // ------------------------------------------------------------ slimes
  const slimes: Slime[] = map.enemies
    .filter((e) => e.kind === 'slime')
    .map((e) => {
      const { root: r, blob } = buildSlime();
      const x = e.x / TILE;
      const z = e.y / TILE;
      r.position.set(x, 0, z);
      scene.add(r);
      return { root: r, blob, homeX: x, homeZ: z, x, z, hp: SLIME_HP, wait: rng() * 2, hop: null, knockX: 0, knockZ: 0, flash: 0, dead: 0, dying: 0 };
    });

  // ------------------------------------------------------------ particles (one instanced mesh)
  const PMAX = 400;
  const pMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }), PMAX);
  pMesh.frustumCulled = false;
  scene.add(pMesh);
  const parts = Array.from({ length: PMAX }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, size: 0.1, grow: 0 }));
  const pColor = new THREE.Color();
  const pDummy = new THREE.Object3D();
  let pNext = 0;
  const spawn = (x: number, y: number, z: number, color: THREE.ColorRepresentation, o: { speed?: number; up?: number; g?: number; size?: number; life?: number; grow?: number } = {}) => {
    const p = parts[pNext];
    pNext = (pNext + 1) % PMAX;
    const a = Math.random() * Math.PI * 2;
    const sp = (o.speed ?? 2) * (0.5 + Math.random() * 0.5);
    Object.assign(p, {
      x, y, z,
      vx: Math.cos(a) * sp,
      vz: Math.sin(a) * sp,
      vy: (o.up ?? 2) * (0.6 + Math.random() * 0.6),
      g: o.g ?? 9,
      size: o.size ?? 0.08,
      grow: o.grow ?? 0,
      life: o.life ?? 0.6,
      max: o.life ?? 0.6,
    });
    pMesh.setColorAt(pNext === 0 ? PMAX - 1 : pNext - 1, pColor.set(color));
    if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;
  };
  const updateParticles = (dt: number) => {
    for (let i = 0; i < PMAX; i++) {
      const p = parts[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y < 0.03 && p.g > 0) {
          p.y = 0.03;
          p.vx *= 0.6;
          p.vz *= 0.6;
          p.vy = 0;
        }
        p.size += p.grow * dt;
        const k = Math.max(0, p.life / p.max);
        pDummy.position.set(p.x, p.y, p.z);
        pDummy.scale.setScalar(p.size * (0.4 + 0.6 * k));
      } else {
        pDummy.scale.setScalar(0);
      }
      pDummy.updateMatrix();
      pMesh.setMatrixAt(i, pDummy.matrix);
    }
    pMesh.instanceMatrix.needsUpdate = true;
  };

  // the sword's slash: a fading crescent
  const slash = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 1.45, 24, 1, -Math.PI * 0.42, Math.PI * 0.84),
    new THREE.MeshBasicMaterial({ color: 0xfff4d6, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  slash.rotation.x = -Math.PI / 2;
  const slashHolder = new THREE.Group();
  slashHolder.add(slash);
  scene.add(slashHolder);

  // ------------------------------------------------------------ input
  const keys = new Set<string>();
  const pressed = new Set<string>();
  const onKeyDown = (e: KeyboardEvent) => {
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  const onBlur = () => keys.clear();
  let drag: { x: number; y: number } | null = null;
  const canvas = renderer.domElement;
  const onDown = (e: PointerEvent) => {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    cam.yaw -= (e.clientX - drag.x) * 0.006;
    cam.pitch = THREE.MathUtils.clamp(cam.pitch + (e.clientY - drag.y) * 0.004, 0.45, 1.3);
    drag = { x: e.clientX, y: e.clientY };
  };
  const onUp = () => (drag = null);
  const onWheel = (e: WheelEvent) => {
    cam.dist = THREE.MathUtils.clamp(cam.dist + Math.sign(e.deltaY) * 1.2, 6, 24);
    e.preventDefault();
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  const resize = () => {
    const w = root.clientWidth;
    const h = root.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  // ------------------------------------------------------------ helpers
  const blocked = (x: number, z: number, r: number): boolean => {
    if (x < 0.5 || z < 0.5 || x > W - 0.5 || z > H - 0.5) return true;
    for (const c of colliders) {
      if (c.kind === 'circle') {
        const dx = x - c.x;
        const dz = z - c.z;
        if (dx * dx + dz * dz < (r + c.r) * (r + c.r)) return true;
      } else {
        const cx = Math.max(c.minX, Math.min(x, c.maxX));
        const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
        const dx = x - cx;
        const dz = z - cz;
        if (dx * dx + dz * dz < r * r) return true;
      }
    }
    return false;
  };
  /** move, sliding along walls */
  const moveBy = (o: { x: number; z: number }, dx: number, dz: number, r: number) => {
    if (!blocked(o.x + dx, o.z, r)) o.x += dx;
    if (!blocked(o.x, o.z + dz, r)) o.z += dz;
  };
  const turnTo = (current: number, target: number, k: number) => {
    let d = target - current;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return current + d * k;
  };
  const project = (v: THREE.Vector3) => {
    const p = v.clone().project(camera);
    return { x: (p.x * 0.5 + 0.5) * root.clientWidth, y: (-p.y * 0.5 + 0.5) * root.clientHeight, visible: p.z < 1 };
  };
  const pops: { el: HTMLDivElement; pos: THREE.Vector3; life: number }[] = [];
  const popText = (x: number, y: number, z: number, text: string, color: string) => {
    const el = document.createElement('div');
    el.className = 'pop';
    el.textContent = text;
    el.style.color = color;
    root.appendChild(el);
    pops.push({ el, pos: new THREE.Vector3(x, y, z), life: 0.9 });
  };
  let toastTimer = 0;
  const toast = (text: string, seconds = 3.5) => {
    ui.toast.textContent = text;
    ui.toast.style.opacity = '1';
    toastTimer = seconds;
  };

  // ------------------------------------------------------------ HUD and quest
  const progress = { talkedMother: false, slimes: 0, done: false };
  const drawHud = () => {
    ui.name.textContent = opts.name;
    ui.stage.textContent = opts.stage + ' · Willowbrook Village';
    ui.hearts.innerHTML = Array.from({ length: MAX_HP }, (_, i) => (i < player.hp ? '♥' : '<span class="empty">♥</span>')).join('');
    const line = (done: boolean, text: string) => `<div class="${done ? 'done' : ''}">${done ? '✔' : '•'} ${text}</div>`;
    ui.quest.innerHTML =
      '<div class="title">3D TEST</div>' +
      line(progress.talkedMother, 'Talk to your mother (by your home)') +
      line(progress.slimes >= GOAL_SLIMES, `Defeat slimes in the south meadows (${Math.min(progress.slimes, GOAL_SLIMES)} / ${GOAL_SLIMES})`) +
      line(false, 'Walk around and compare with the 2D game');
  };
  drawHud();
  const checkDone = () => {
    if (progress.done || !progress.talkedMother || progress.slimes < GOAL_SLIMES) return;
    progress.done = true;
    sound.sfx('quest');
    toast('3D test complete!\nKeep exploring, or press Esc to go back to the 2D game.', 6);
  };

  // ------------------------------------------------------------ conversations
  let talking: { npc: Npc; line: number; shown: number } | null = null;
  const showLine = () => {
    if (!talking) return;
    ui.talk.style.display = 'block';
    ui.who.textContent = talking.npc.name;
    talking.shown = 0;
  };
  const advance = () => {
    if (!talking) return;
    const full = talking.npc.lines[talking.line];
    if (talking.shown < full.length) {
      talking.shown = full.length; // show the whole line at once
      return;
    }
    talking.line++;
    sound.sfx('select');
    if (talking.line >= talking.npc.lines.length) {
      if (talking.npc.id === 'mother' && !progress.talkedMother) {
        progress.talkedMother = true;
        drawHud();
        checkDone();
      }
      talking = null;
      ui.talk.style.display = 'none';
      return;
    }
    showLine();
  };
  ui.talk.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    advance();
  });
  const nearestNpc = (): Npc | null => {
    let best: Npc | null = null;
    let bestD = 2.0;
    for (const n of npcs) {
      const d = Math.hypot(n.x - player.x, n.z - player.z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  };

  // ------------------------------------------------------------ the game loop
  let fpsFrames = 0;
  let fpsTime = 0;
  let smokeTimer = 0;
  let dustTimer = 0;
  let running = true;
  let raf = 0;
  const v = new THREE.Vector3();

  const animateRig = (rig: CharRig, walk: number, amount: number, t: number) => {
    const s = Math.sin(walk);
    rig.legL.rotation.x = s * 0.75 * amount;
    rig.legR.rotation.x = -s * 0.75 * amount;
    rig.armL.rotation.x = -s * 0.6 * amount;
    if (rig.armR.userData.busy !== true) rig.armR.rotation.x = s * 0.6 * amount;
    rig.body.position.y = Math.abs(Math.cos(walk)) * 0.07 * amount + Math.sin(t * 2.2) * 0.012 * (1 - amount);
    rig.head.rotation.z = Math.sin(t * 1.3) * 0.03 * (1 - amount);
    if (rig.tail) rig.tail.rotation.x = 0.2 + Math.sin(walk) * 0.25 * amount + Math.sin(t * 2) * 0.05;
  };

  const faint = () => {
    player.fainted = true;
    ui.fade.style.opacity = '1';
    setTimeout(() => {
      if (!running) return;
      player.x = home.x / TILE;
      player.z = home.y / TILE;
      player.hp = MAX_HP;
      player.invuln = 2;
      player.fainted = false;
      drawHud();
      ui.fade.style.opacity = '0';
      toast('You fainted... Mother carried you home.');
    }, 900);
  };

  const update = (dt: number) => {
    time.value += dt;
    const t = time.value;

    // --- talking
    if (pressed.has('Escape')) {
      exit();
      return;
    }
    if (talking) {
      talking.shown = Math.min(talking.npc.lines[talking.line].length, talking.shown + dt * 55);
      ui.text.textContent = talking.npc.lines[talking.line].slice(0, Math.floor(talking.shown));
      ui.more.style.visibility = talking.shown >= talking.npc.lines[talking.line].length ? 'visible' : 'hidden';
      if (pressed.has('KeyE') || pressed.has('Space') || pressed.has('Enter')) advance();
    }

    // --- the hero
    let mx = 0;
    let mz = 0;
    const busy = !!talking || player.fainted;
    if (!busy) {
      const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      // forward is where the camera looks
      const fx = -Math.sin(cam.yaw);
      const fz = -Math.cos(cam.yaw);
      mx = fx * f + Math.cos(cam.yaw) * r;
      mz = fz * f - Math.sin(cam.yaw) * r;
      const len = Math.hypot(mx, mz);
      if (len > 0) {
        mx /= len;
        mz /= len;
      }
    }
    const running3d = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const speed = running3d ? 6.4 : 4.2;
    const moving = (mx !== 0 || mz !== 0) && player.attack <= 0;
    if (moving) {
      moveBy(player, mx * speed * dt, mz * speed * dt, PLAYER_R);
      player.face = turnTo(player.face, Math.atan2(mx, mz), Math.min(1, dt * 14));
      player.walk += dt * (running3d ? 13 : 9.5);
      dustTimer -= dt;
      if (running3d && dustTimer <= 0) {
        dustTimer = 0.08;
        spawn(player.x, 0.08, player.z, '#e8dcc0', { speed: 0.6, up: 0.8, g: 0.5, size: 0.12, life: 0.45, grow: 0.3 });
      }
    }
    if (player.knockX || player.knockZ) {
      moveBy(player, player.knockX * dt, player.knockZ * dt, PLAYER_R);
      player.knockX *= Math.pow(0.002, dt);
      player.knockZ *= Math.pow(0.002, dt);
      if (Math.hypot(player.knockX, player.knockZ) < 0.1) player.knockX = player.knockZ = 0;
    }

    // sword
    if (!busy && player.attack <= 0 && (pressed.has('Space') || pressed.has('KeyJ'))) {
      player.attack = 0.32;
      player.hitDone = false;
      sound.sfx('swing');
    }
    hero.armR.userData.busy = player.attack > 0;
    slash.material.opacity = 0;
    hero.body.rotation.y = 0;
    if (player.attack > 0) {
      player.attack -= dt;
      const k = 1 - Math.max(0, player.attack) / 0.32; // 0 -> 1
      const ease = 1 - Math.pow(1 - k, 3);
      hero.armR.rotation.x = -1.5;
      hero.armR.rotation.z = 0;
      hero.body.rotation.y = 1.1 - ease * 2.2;
      slashHolder.position.set(player.x, 0.85 * STAGE_BODY[opts.stage].size + 0.15, player.z);
      slashHolder.rotation.y = player.face;
      slash.rotation.z = -Math.PI / 2; // the crescent opens in front of the hero
      (slash.material as THREE.MeshBasicMaterial).opacity = Math.sin(k * Math.PI) * 0.75;
      if (!player.hitDone && k > 0.3) {
        player.hitDone = true;
        for (const s of slimes) {
          if (s.dead > 0 || s.dying > 0) continue;
          const dx = s.x - player.x;
          const dz = s.z - player.z;
          const d = Math.hypot(dx, dz);
          if (d > 1.7) continue;
          let a = Math.atan2(dx, dz) - player.face;
          while (a > Math.PI) a -= Math.PI * 2;
          while (a < -Math.PI) a += Math.PI * 2;
          if (Math.abs(a) > 1.3 && d > 0.6) continue;
          hitSlime(s, dx / (d || 1), dz / (d || 1));
        }
      }
    } else {
      hero.armR.rotation.x *= 0.8;
    }
    hero.root.position.set(player.x, 0, player.z);
    hero.root.rotation.y = player.face;
    animateRig(hero, player.walk, moving ? 1 : 0, t);
    if (player.invuln > 0) {
      player.invuln -= dt;
      hero.root.visible = Math.floor(player.invuln * 12) % 2 === 0 || player.invuln <= 0;
    } else {
      hero.root.visible = true;
    }

    // --- villagers turn towards you when you are close
    const near = busy ? null : nearestNpc();
    for (const n of npcs) {
      const d = Math.hypot(player.x - n.x, player.z - n.z);
      const target = d < 4 ? Math.atan2(player.x - n.x, player.z - n.z) : Math.sin(t * 0.3 + n.phase) * 0.6;
      n.rig.root.rotation.y = turnTo(n.rig.root.rotation.y, target, Math.min(1, dt * 4));
      animateRig(n.rig, 0, 0, t + n.phase);
    }
    if (near) {
      if (pressed.has('KeyE')) {
        talking = { npc: near, line: 0, shown: 0 };
        player.face = Math.atan2(near.x - player.x, near.z - player.z);
        sound.sfx('confirm');
        showLine();
        prompt.style.display = 'none';
      } else {
        const p = project(v.set(near.x, 2.3 * (near.rig.root.scale.y || 1), near.z));
        prompt.innerHTML = `<b>E</b>  Talk to ${near.name}`;
        prompt.style.left = p.x + 'px';
        prompt.style.top = p.y + 'px';
        prompt.style.display = p.visible ? 'block' : 'none';
      }
    } else {
      prompt.style.display = 'none';
    }

    // --- slimes
    for (const s of slimes) updateSlime(s, dt, t);

    // --- shrines, chimney smoke
    crystals.forEach((c, i) => {
      c.rotation.y = t * 1.2 + i;
      c.position.y = 1.65 + Math.sin(t * 2 + i) * 0.1;
    });
    smokeTimer -= dt;
    if (smokeTimer <= 0) {
      smokeTimer = 0.35;
      for (const c of chimneys) spawn(c.x, c.y, c.z, '#d8d4e0', { speed: 0.25, up: 0.9, g: -0.05, size: 0.16, life: 2.6, grow: 0.22 });
      // sparkles over the shrines
      const sh = map.shrines[Math.floor(Math.random() * map.shrines.length)];
      if (sh) spawn(sh.x / TILE, 1.6, sh.y / TILE - 0.5, ELEMENT_COLORS[sh.spell], { speed: 0.5, up: 1, g: -0.3, size: 0.05, life: 1.2 });
    }
    updateParticles(dt);

    // --- camera follows the hero
    cam.x += (player.x - cam.x) * Math.min(1, dt * 6);
    cam.z += (player.z - cam.z) * Math.min(1, dt * 6);
    const cp = Math.cos(cam.pitch);
    camera.position.set(cam.x + Math.sin(cam.yaw) * cp * cam.dist, Math.sin(cam.pitch) * cam.dist + 0.6, cam.z + Math.cos(cam.yaw) * cp * cam.dist);
    camera.lookAt(cam.x, 0.9, cam.z);
    sun.position.set(cam.x - 9, 22, cam.z + 7);
    sun.target.position.set(cam.x, 0, cam.z);

    // --- floating texts and messages
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.life -= dt;
      p.pos.y += dt * 1.2;
      const s = project(p.pos);
      p.el.style.left = s.x + 'px';
      p.el.style.top = s.y + 'px';
      p.el.style.opacity = String(Math.min(1, p.life * 2.5));
      if (p.life <= 0) {
        p.el.remove();
        pops.splice(i, 1);
      }
    }
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) ui.toast.style.opacity = '0';
    }
    pressed.clear();
  };

  const hitSlime = (s: Slime, nx: number, nz: number) => {
    s.hp--;
    s.flash = 0.15;
    s.knockX = nx * 7;
    s.knockZ = nz * 7;
    s.hop = null;
    s.wait = 0.6;
    sound.sfx('hit');
    popText(s.x, 1.1, s.z, '1', '#ffe680');
    for (let i = 0; i < 8; i++) spawn(s.x, 0.4, s.z, '#8ae86a', { speed: 2.5, up: 3, size: 0.07 });
    if (s.hp <= 0) {
      s.dying = 0.3;
      sound.sfx('kill');
      for (let i = 0; i < 22; i++) spawn(s.x, 0.4, s.z, i % 3 ? '#8ae86a' : '#ffffff', { speed: 3.5, up: 4, size: 0.09, life: 0.8 });
      popText(s.x, 1.4, s.z, '+5 XP', '#8ad8ff');
      progress.slimes++;
      drawHud();
      checkDone();
    }
  };

  const updateSlime = (s: Slime, dt: number, t: number) => {
    if (s.dead > 0) {
      s.dead -= dt;
      if (s.dead <= 0) {
        s.x = s.homeX;
        s.z = s.homeZ;
        s.hp = SLIME_HP;
        s.root.visible = true;
        s.root.scale.setScalar(1);
      }
      return;
    }
    if (s.dying > 0) {
      s.dying -= dt;
      s.root.scale.setScalar(Math.max(0.01, s.dying / 0.3));
      if (s.dying <= 0) {
        s.root.visible = false;
        s.dead = 15;
      }
      return;
    }
    const dx = player.x - s.x;
    const dz = player.z - s.z;
    const dist = Math.hypot(dx, dz);
    let y = 0;
    if (s.knockX || s.knockZ) {
      moveBy(s, s.knockX * dt, s.knockZ * dt, 0.35);
      s.knockX *= Math.pow(0.001, dt);
      s.knockZ *= Math.pow(0.001, dt);
      if (Math.hypot(s.knockX, s.knockZ) < 0.1) s.knockX = s.knockZ = 0;
    } else if (s.hop) {
      const h = s.hop;
      h.t += dt / 0.45;
      const k = Math.min(1, h.t);
      const nx = h.fromX + (h.toX - h.fromX) * k;
      const nz = h.fromZ + (h.toZ - h.fromZ) * k;
      moveBy(s, nx - s.x, nz - s.z, 0.35);
      y = Math.sin(k * Math.PI) * 0.55;
      if (k >= 1) {
        s.hop = null;
        s.wait = 0.5 + Math.random() * 0.9;
      }
    } else {
      s.wait -= dt;
      if (s.wait <= 0) {
        let tx: number;
        let tz: number;
        if (dist < 7 && !player.fainted) {
          tx = s.x + (dx / dist) * Math.min(1.5, dist);
          tz = s.z + (dz / dist) * Math.min(1.5, dist);
          s.wait = 0;
        } else {
          const a = Math.random() * Math.PI * 2;
          tx = s.homeX + Math.cos(a) * 2.5;
          tz = s.homeZ + Math.sin(a) * 2.5;
          const l = Math.hypot(tx - s.x, tz - s.z);
          if (l > 1.1) {
            tx = s.x + ((tx - s.x) / l) * 1.1;
            tz = s.z + ((tz - s.z) / l) * 1.1;
          }
        }
        s.hop = { fromX: s.x, fromZ: s.z, toX: tx, toZ: tz, t: 0 };
        s.root.rotation.y = Math.atan2(tx - s.x, tz - s.z);
      }
    }
    // squash and stretch
    const squash = s.hop ? 1 + Math.sin(Math.min(1, s.hop.t) * Math.PI) * 0.18 : 1 - Math.max(0, Math.sin(t * 6 + s.homeX)) * 0.08;
    s.blob.scale.set(1 / Math.sqrt(squash), 0.78 * squash, 1 / Math.sqrt(squash));
    s.root.position.set(s.x, y, s.z);
    const mat = s.blob.material as THREE.MeshToonMaterial;
    if (s.flash > 0) {
      s.flash -= dt;
      mat.emissive.setRGB(1, 1, 1);
    } else {
      mat.emissive.set('#6ad04a').multiplyScalar(0.18);
    }
    // touching the hero hurts
    if (dist < 0.72 && y < 0.3 && player.invuln <= 0 && !player.fainted) {
      player.hp--;
      player.invuln = 1.1;
      player.knockX = (dx / (dist || 1)) * 8;
      player.knockZ = (dz / (dist || 1)) * 8;
      sound.sfx('hurt');
      ui.hurt.style.opacity = '1';
      setTimeout(() => (ui.hurt.style.opacity = '0'), 180);
      drawHud();
      if (player.hp <= 0) faint();
    }
  };

  const render = () => renderer.render(scene, camera);
  let last = performance.now();
  const frame = (now: number) => {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    if (!running) return;
    render();
    fpsFrames++;
    fpsTime += dt;
    if (fpsTime >= 0.5) {
      ui.fps.textContent = Math.round(fpsFrames / fpsTime) + ' fps';
      fpsFrames = 0;
      fpsTime = 0;
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  requestAnimationFrame(() => (ui.fade.style.opacity = '0'));
  toast(`Willowbrook, in 3D.\nWelcome home, ${opts.name}.`);

  // ------------------------------------------------------------ leaving
  function exit(): void {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('resize', resize);
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
    root.remove();
    delete (window as unknown as { __v3d?: unknown }).__v3d;
    opts.onExit();
  }

  // for testing from the browser console (development only)
  if (import.meta.env.DEV) {
    (window as unknown as { __v3d: unknown }).__v3d = {
      tick: (dt = 1 / 60) => {
        update(dt);
        if (running) render();
      },
      player,
      slimes,
      cam,
      progress,
      keys,
      pressed,
      renderer,
      exit,
    };
  }
}
