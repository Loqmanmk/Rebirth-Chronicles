import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Low-poly 3D models for the Willowbrook test, built in code (no model files).
 * Everything uses toon shading (3 light steps), so it looks like a painted anime world.
 * 1 unit = 1 tile of the 2D map.
 */

// ---------------------------------------------------------------- materials

const gradient = (() => {
  const t = new THREE.DataTexture(new Uint8Array([110, 185, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
})();

const toonCache = new Map<string, THREE.MeshToonMaterial>();

/** One shared toon material per colour (fewer materials = faster). */
export function toon(color: THREE.ColorRepresentation, opts: THREE.MeshToonMaterialParameters = {}): THREE.MeshToonMaterial {
  const key = new THREE.Color(color).getHexString() + JSON.stringify(opts);
  let m = toonCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: gradient, ...opts });
    toonCache.set(key, m);
  }
  return m;
}

export const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x1c1424, side: THREE.BackSide });

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

/** Ink outline: a slightly bigger copy, seen from inside, in dark purple. */
export function addOutlines(root: THREE.Object3D, thickness = 0.022): void {
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material !== OUTLINE && !o.userData.noOutline) meshes.push(o);
  });
  for (const m of meshes) {
    m.geometry.computeBoundingSphere();
    const r = m.geometry.boundingSphere?.radius ?? 1;
    if (r < 0.06) continue;
    const shell = new THREE.Mesh(m.geometry, OUTLINE);
    shell.scale.setScalar(1 + thickness / r);
    shell.userData.noOutline = true;
    m.add(shell);
  }
}

export function shadeHex(hex: string, amount: number): THREE.Color {
  const c = new THREE.Color(hex);
  return amount >= 0 ? c.lerp(new THREE.Color(0xffffff), amount) : c.lerp(new THREE.Color(0x000000), -amount);
}

// ---------------------------------------------------------------- characters

export interface CharStyle {
  skin: string;
  hair: string;
  /** 0 short, 1 long, 2 ponytail, 3 spiky */
  hairStyle: number;
  outfit: string;
  pants: string;
  /** a long skirt instead of trousers */
  dress?: boolean;
  apron?: string;
  beard?: boolean;
  /** body size: 0.72 child ... 1 adult */
  size?: number;
  /** head bigger than the body (children) */
  headScale?: number;
  sword?: 'wood' | 'steel';
}

export interface CharRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  tail?: THREE.Group;
}

export function buildCharacter(s: CharStyle): CharRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const skin = toon(s.skin);
  const cloth = toon(s.outfit);
  const pants = toon(s.pants);
  const shoe = toon('#4a3326');
  const hair = toon(s.hair);

  // legs: pivots at the hips, so they can swing
  const leg = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(0.1 * side, 0.62, 0);
    const l = mesh(new THREE.CapsuleGeometry(0.085, 0.36, 4, 10), pants);
    l.position.y = -0.265;
    const f = mesh(new THREE.BoxGeometry(0.15, 0.1, 0.24), shoe);
    f.position.set(0, -0.57, 0.035);
    pivot.add(l, f);
    body.add(pivot);
    return pivot;
  };
  const legL = leg(1);
  const legR = leg(-1);

  // torso: a tunic, wider at the bottom
  const torso = mesh(new THREE.CylinderGeometry(0.2, 0.27, 0.58, 14), cloth);
  torso.position.y = 0.9;
  body.add(torso);
  if (s.dress) {
    const skirt = mesh(new THREE.CylinderGeometry(0.24, 0.44, 0.62, 16), cloth);
    skirt.position.y = 0.5;
    body.add(skirt);
  }
  if (s.apron) {
    const apron = mesh(new THREE.BoxGeometry(0.3, 0.56, 0.03), toon(s.apron));
    apron.position.set(0, 0.62, s.dress ? 0.29 : 0.26);
    apron.rotation.x = -0.28;
    body.add(apron);
  }
  const belt = mesh(new THREE.CylinderGeometry(0.262, 0.262, 0.07, 14), toon('#5a3a22'));
  belt.position.y = 0.7;
  belt.userData.noOutline = true;
  body.add(belt);
  const collar = mesh(new THREE.TorusGeometry(0.15, 0.04, 6, 14), toon(shadeHex(s.outfit, 0.25)));
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.18;
  collar.userData.noOutline = true;
  body.add(collar);

  // arms: pivots at the shoulders
  const arm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(0.29 * side, 1.12, 0);
    const a = mesh(new THREE.CapsuleGeometry(0.07, 0.3, 4, 10), cloth);
    a.position.y = -0.22;
    const h = mesh(new THREE.SphereGeometry(0.078, 12, 10), skin);
    h.position.y = -0.46;
    pivot.add(a, h);
    body.add(pivot);
    return pivot;
  };
  const armL = arm(1);
  const armR = arm(-1);

  if (s.sword) {
    const sword = new THREE.Group();
    const wood = s.sword === 'wood';
    const blade = mesh(new THREE.BoxGeometry(0.07, 0.62, 0.025), toon(wood ? '#b08050' : '#dfe6f0'));
    blade.position.y = -0.4;
    const guard = mesh(new THREE.BoxGeometry(0.22, 0.04, 0.06), toon(wood ? '#7a5030' : '#c9a64a'));
    guard.position.y = -0.08;
    const grip = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 6), toon('#4a3326'));
    grip.position.y = 0.0;
    sword.add(blade, guard, grip);
    sword.position.y = -0.47;
    armR.add(sword);
  }

  // head
  const head = new THREE.Group();
  head.position.y = 1.47;
  head.scale.setScalar(s.headScale ?? 1);
  body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.3, 20, 16), skin);
  skull.scale.set(1, 0.96, 0.97);
  head.add(skull);

  const eyeMat = toon('#2a1f30');
  const glint = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), eyeMat);
    eye.scale.set(0.8, 1.3, 0.5);
    eye.position.set(0.11 * side, -0.03, 0.27);
    eye.userData.noOutline = true;
    const g = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), glint);
    g.position.set(0.012, 0.022, 0.03);
    eye.add(g);
    head.add(eye);
    const blush = new THREE.Mesh(
      new THREE.CircleGeometry(0.045, 10),
      new THREE.MeshBasicMaterial({ color: 0xff8a8a, transparent: true, opacity: 0.45 }),
    );
    blush.position.set(0.17 * side, -0.11, 0.255);
    blush.rotation.y = 0.55 * side;
    blush.userData.noOutline = true;
    head.add(blush);
  }

  // hair: a cap over the top and back of the head, then the style
  const cap = mesh(new THREE.SphereGeometry(0.325, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), hair);
  cap.position.y = 0.025;
  const back = mesh(new THREE.SphereGeometry(0.33, 20, 12, Math.PI, Math.PI, 0, Math.PI * 0.72), hair);
  back.position.y = 0.01;
  head.add(cap, back);
  // fringe over the forehead
  for (let i = -2; i <= 2; i++) {
    const lock = mesh(new THREE.SphereGeometry(0.085, 8, 6), hair);
    lock.scale.set(1, 0.7, 0.6);
    lock.position.set(i * 0.085, 0.17 - Math.abs(i) * 0.03, 0.24 - Math.abs(i) * 0.03);
    lock.userData.noOutline = true;
    head.add(lock);
  }

  let tail: THREE.Group | undefined;
  if (s.hairStyle === 1) {
    // long: falls down the back, with locks on the sides
    const fall = mesh(new THREE.CapsuleGeometry(0.22, 0.36, 4, 12), hair);
    fall.scale.set(1.2, 1, 0.55);
    fall.position.set(0, -0.32, -0.15);
    head.add(fall);
    for (const side of [-1, 1]) {
      const lock = mesh(new THREE.CapsuleGeometry(0.06, 0.32, 4, 8), hair);
      lock.position.set(0.25 * side, -0.2, 0.06);
      head.add(lock);
    }
  } else if (s.hairStyle === 2) {
    // ponytail: a tie at the back and a tail that swings
    const tie = mesh(new THREE.SphereGeometry(0.075, 10, 8), toon('#c9a64a'));
    tie.position.set(0, 0.08, -0.32);
    head.add(tie);
    tail = new THREE.Group();
    tail.position.set(0, 0.08, -0.34);
    const t = mesh(new THREE.CapsuleGeometry(0.08, 0.4, 4, 10), hair);
    t.position.set(0, -0.24, -0.06);
    t.rotation.x = 0.25;
    tail.add(t);
    head.add(tail);
  } else if (s.hairStyle === 3) {
    // spiky: cones pointing up and out
    const spikes: [number, number, number, number, number][] = [
      [0, 0.32, 0, 0, 0],
      [0.16, 0.28, 0.05, 0, -0.6],
      [-0.16, 0.28, 0.05, 0, 0.6],
      [0.1, 0.27, -0.16, -0.6, -0.3],
      [-0.1, 0.27, -0.16, -0.6, 0.3],
      [0, 0.2, -0.27, -1.1, 0],
      [0.26, 0.12, -0.08, -0.3, -1.1],
      [-0.26, 0.12, -0.08, -0.3, 1.1],
    ];
    for (const [x, y, z, rx, rz] of spikes) {
      const c = mesh(new THREE.ConeGeometry(0.1, 0.28, 6), hair);
      c.position.set(x, y, z);
      c.rotation.set(rx, 0, rz);
      head.add(c);
    }
  }

  if (s.beard) {
    const beard = mesh(new THREE.ConeGeometry(0.17, 0.4, 10), hair);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.3, 0.17);
    head.add(beard);
  }

  root.scale.setScalar(s.size ?? 1);
  addOutlines(root);
  return { root, body, head, armL, armR, legL, legR, tail };
}

export function buildSlime(color = '#6ad04a'): { root: THREE.Group; blob: THREE.Mesh } {
  const root = new THREE.Group();
  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap: gradient,
    emissive: new THREE.Color(color).multiplyScalar(0.18),
  });
  const blob = mesh(new THREE.SphereGeometry(0.42, 20, 14), mat);
  blob.scale.set(1, 0.78, 1);
  blob.position.y = 0.33;
  const shine = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
  shine.scale.set(1.3, 0.5, 0.8);
  shine.position.set(-0.15, 0.3, 0.12);
  blob.add(shine);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), toon(shadeHex(color, 0.45)));
  core.position.set(0.1, 0.12, -0.05);
  blob.add(core);
  const eyeMat = toon('#1c1424');
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), eyeMat);
    eye.scale.set(0.8, 1.3, 0.5);
    eye.position.set(0.13 * side, 0.06, 0.37);
    const g = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    g.position.set(0.015, 0.03, 0.03);
    eye.add(g);
    blob.add(eye);
  }
  root.add(blob);
  const shell = new THREE.Mesh(blob.geometry, OUTLINE);
  shell.scale.setScalar(1.05);
  blob.add(shell);
  return { root, blob };
}

// ---------------------------------------------------------------- buildings and props

const ROOF: Record<string, string> = {
  house_red: '#b84a3c',
  house_blue: '#3f6fbf',
  house_green: '#4f8a4a',
  dorm: '#7a5a96',
  library: '#3a7a7a',
  cottage: '#c9a64a',
  workshop: '#a84a2a',
};

/** A timber cottage. Its front door faces the camera (+z). Origin = middle of the front wall, on the ground. */
export function buildHouse(key: string, chimneySmoke = false): THREE.Group {
  const g = new THREE.Group();
  const W = 3.4;
  const D = 2.9;
  const H = 1.9;
  const wall = toon('#f0e2c4');
  const timber = toon('#6a4630');
  const stone = toon('#8c8a96');
  const roof = toon(ROOF[key] ?? '#b84a3c');

  const base = mesh(new THREE.BoxGeometry(W + 0.2, 0.25, D + 0.2), stone);
  base.position.set(0, 0.125, -D / 2);
  const walls = mesh(new THREE.BoxGeometry(W, H, D), wall);
  walls.position.set(0, 0.25 + H / 2, -D / 2);
  g.add(base, walls);

  // timber frame
  for (const x of [-W / 2, W / 2]) {
    for (const z of [0, -D]) {
      const post = mesh(new THREE.BoxGeometry(0.16, H, 0.16), timber);
      post.position.set(x, 0.25 + H / 2, z);
      g.add(post);
    }
  }
  const beamF = mesh(new THREE.BoxGeometry(W + 0.05, 0.13, 0.12), timber);
  beamF.position.set(0, 0.25 + H * 0.55, 0.01);
  const beamTop = mesh(new THREE.BoxGeometry(W + 0.05, 0.14, 0.14), timber);
  beamTop.position.set(0, 0.25 + H, 0.01);
  g.add(beamF, beamTop);

  // gable roof: two slopes along x, gable triangles on the sides
  const rise = 1.35;
  const half = D / 2 + 0.35;
  const slope = Math.hypot(half, rise);
  const angle = Math.atan2(rise, half);
  for (const side of [1, -1]) {
    const plane = mesh(new THREE.BoxGeometry(W + 0.7, 0.16, slope + 0.1), roof);
    plane.position.set(0, 0.25 + H + rise / 2, -D / 2 + (side * half) / 2);
    plane.rotation.x = side * angle;
    g.add(plane);
  }
  const ridge = mesh(new THREE.BoxGeometry(W + 0.75, 0.16, 0.22), toon(shadeHex(ROOF[key] ?? '#b84a3c', -0.25)));
  ridge.position.set(0, 0.25 + H + rise + 0.02, -D / 2);
  g.add(ridge);
  const tri = new THREE.Shape();
  tri.moveTo(-D / 2, 0);
  tri.lineTo(D / 2, 0);
  tri.lineTo(0, rise);
  tri.closePath();
  const gable = new THREE.ExtrudeGeometry(tri, { depth: W - 0.02, bevelEnabled: false });
  const gm = mesh(gable, wall);
  gm.rotation.y = Math.PI / 2;
  gm.position.set(-W / 2 + 0.01, 0.25 + H, -D / 2);
  g.add(gm);

  // door, step and lantern
  const door = mesh(new THREE.BoxGeometry(0.72, 1.2, 0.08), toon('#7a4a2a'));
  door.position.set(0, 0.25 + 0.6, 0.03);
  const frame = mesh(new THREE.BoxGeometry(0.9, 1.32, 0.05), timber);
  frame.position.set(0, 0.25 + 0.66, 0.005);
  const knob = mesh(new THREE.SphereGeometry(0.04, 8, 6), toon('#c9a64a'));
  knob.position.set(0.22, 0.85, 0.08);
  const step = mesh(new THREE.BoxGeometry(1.0, 0.12, 0.45), stone);
  step.position.set(0, 0.06, 0.3);
  g.add(frame, door, knob, step);

  // windows with warm light
  const glow = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  const window = (x: number, z: number, rotY: number) => {
    const w = new THREE.Group();
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.06), glow);
    const fr = mesh(new THREE.BoxGeometry(0.76, 0.69, 0.04), timber);
    fr.position.z = -0.015;
    const cross1 = mesh(new THREE.BoxGeometry(0.62, 0.05, 0.08), timber);
    const cross2 = mesh(new THREE.BoxGeometry(0.05, 0.55, 0.08), timber);
    const box = mesh(new THREE.BoxGeometry(0.7, 0.14, 0.2), toon('#7a4a2a'));
    box.position.set(0, -0.38, 0.08);
    w.add(fr, pane, cross1, cross2, box);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), toon(['#ff6a8a', '#ffd34a', '#e070ff', '#ff8a4a'][i]));
      f.position.set(-0.24 + i * 0.16, -0.27, 0.1);
      w.add(f);
    }
    w.position.set(x, 0.25 + 1.15, z);
    w.rotation.y = rotY;
    g.add(w);
  };
  window(-1.05, 0.03, 0);
  window(1.05, 0.03, 0);
  window(W / 2 + 0.02, -D / 2, Math.PI / 2);
  window(-W / 2 - 0.02, -D / 2, -Math.PI / 2);

  // chimney
  const chimney = mesh(new THREE.BoxGeometry(0.42, 1.1, 0.42), stone);
  chimney.position.set(W / 2 - 0.7, 0.25 + H + rise * 0.75, -D / 2 - 0.55);
  g.add(chimney);
  g.userData.chimney = new THREE.Vector3(chimney.position.x, chimney.position.y + 0.6, chimney.position.z);
  g.userData.smoke = chimneySmoke;
  return g;
}

export function buildWell(): THREE.Group {
  const g = new THREE.Group();
  const stone = toon('#9a96a4');
  const ring = mesh(new THREE.CylinderGeometry(0.72, 0.78, 0.7, 16, 1, true), toon('#9a96a4', { side: THREE.DoubleSide }));
  ring.position.y = 0.35;
  const rim = mesh(new THREE.TorusGeometry(0.72, 0.09, 6, 18), stone);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.7;
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.66, 18), new THREE.MeshBasicMaterial({ color: 0x2a5a8a }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.45;
  g.add(ring, rim, water);
  const wood = toon('#6a4630');
  for (const x of [-0.62, 0.62]) {
    const post = mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), wood);
    post.position.set(x, 0.8, 0);
    g.add(post);
  }
  const bar = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), wood);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.35;
  const roof = mesh(new THREE.ConeGeometry(1.1, 0.6, 4), toon('#b84a3c'));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 1.85;
  const bucket = mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.2, 8), wood);
  bucket.position.set(0, 0.95, 0);
  g.add(bar, roof, bucket);
  return g;
}

export function buildSign(): THREE.Group {
  const g = new THREE.Group();
  const wood = toon('#8a5a3a');
  const post = mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), wood);
  post.position.y = 0.55;
  const board = mesh(new THREE.BoxGeometry(0.8, 0.36, 0.07), toon('#b08050'));
  board.position.set(0, 0.95, 0.05);
  g.add(post, board);
  return g;
}

export const ELEMENT_COLORS: Record<string, string> = {
  fire: '#ff6a3a',
  water: '#4ab0ff',
  wind: '#7af0b0',
  earth: '#d8a050',
  spirit: '#d8a0ff',
};

/** A stone pedestal with a floating crystal of its element. */
export function buildShrine(spell: string): { root: THREE.Group; crystal: THREE.Mesh } {
  const g = new THREE.Group();
  const stone = toon('#a8a4b4');
  const base = mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.3, 8), stone);
  base.position.y = 0.15;
  const pillar = mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.7, 8), stone);
  pillar.position.y = 0.65;
  const top = mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.14, 8), stone);
  top.position.y = 1.07;
  const color = ELEMENT_COLORS[spell] ?? '#ffffff';
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.26, 0),
    new THREE.MeshToonMaterial({ color, gradientMap: gradient, emissive: new THREE.Color(color).multiplyScalar(0.6) }),
  );
  crystal.scale.set(0.8, 1.4, 0.8);
  crystal.position.y = 1.65;
  crystal.castShadow = true;
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 12, 10),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  crystal.add(halo);
  g.add(base, pillar, top, crystal);
  return { root: g, crystal };
}

/** Fences: every post and rail merged into one mesh (one draw call). */
export function buildFences(segments: { x: number; z: number; vertical: boolean }[]): THREE.Mesh | null {
  if (!segments.length) return null;
  const parts: THREE.BufferGeometry[] = [];
  for (const s of segments) {
    const post = new THREE.BoxGeometry(0.12, 0.75, 0.12);
    post.translate(s.x, 0.375, s.z);
    parts.push(post);
    for (const y of [0.3, 0.58]) {
      const rail = s.vertical ? new THREE.BoxGeometry(0.06, 0.08, 1.0) : new THREE.BoxGeometry(1.0, 0.08, 0.06);
      rail.translate(s.vertical ? s.x : s.x + 0.5, y, s.vertical ? s.z + 0.5 : s.z);
      parts.push(rail);
    }
  }
  const m = mesh(mergeGeometries(parts), toon('#a07850'));
  return m;
}

// ---------------------------------------------------------------- nature (instanced = very fast)

export interface Spot {
  x: number;
  z: number;
  s: number;
  rot: number;
}

function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, count: number, shadow = true): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, mat, count);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

const dummy = new THREE.Object3D();

/** faceted look: every triangle gets its own normal */
export function faceted(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('normal');
  g.computeVertexNormals();
  return g;
}

/** Trees: one mesh for all trunks, one for all leaf clumps. */
export function buildTrees(spots: Spot[], rng: () => number): THREE.Group {
  const g = new THREE.Group();
  const trunks = instanced(new THREE.CylinderGeometry(0.13, 0.2, 1.2, 7), toon('#6a4630'), spots.length);
  const leafGeo = faceted(new THREE.IcosahedronGeometry(0.75, 1));
  const leaves = instanced(leafGeo, toon('#ffffff'), spots.length * 3);
  const greens = ['#4f9a4a', '#5aa84f', '#3f8a46', '#62b056', '#478f52'].map((c) => new THREE.Color(c));
  let li = 0;
  spots.forEach((t, i) => {
    dummy.position.set(t.x, 0.6 * t.s, t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.set(t.s, t.s, t.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    const clumps: [number, number, number, number][] = [
      [0, 1.55, 0, 1],
      [0.35, 2.05, 0.1, 0.72],
      [-0.3, 1.95, -0.15, 0.68],
    ];
    for (const [dx, dy, dz, sc] of clumps) {
      const c = Math.cos(t.rot);
      const sn = Math.sin(t.rot);
      dummy.position.set(t.x + (dx * c - dz * sn) * t.s, dy * t.s, t.z + (dx * sn + dz * c) * t.s);
      dummy.rotation.set(rng() * 3, rng() * 3, 0);
      dummy.scale.setScalar(sc * t.s);
      dummy.updateMatrix();
      leaves.setMatrixAt(li, dummy.matrix);
      leaves.setColorAt(li, greens[Math.floor(rng() * greens.length)]);
      li++;
    }
  });
  leaves.userData.leaves = true;
  g.add(trunks, leaves);
  return g;
}

export function buildBushes(spots: Spot[], rng: () => number): THREE.InstancedMesh {
  const m = instanced(faceted(new THREE.IcosahedronGeometry(0.45, 1)), toon('#ffffff'), spots.length);
  const cols = ['#3f8a46', '#4f9a4a', '#5a9a3a'].map((c) => new THREE.Color(c));
  spots.forEach((b, i) => {
    dummy.position.set(b.x, 0.3, b.z);
    dummy.rotation.set(0, b.rot, 0);
    dummy.scale.set(b.s * 1.2, b.s * 0.85, b.s);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    m.setColorAt(i, cols[Math.floor(rng() * cols.length)]);
  });
  m.userData.leaves = true;
  return m;
}

export function buildRocks(spots: Spot[]): THREE.InstancedMesh {
  const m = instanced(faceted(new THREE.DodecahedronGeometry(0.4, 0)), toon('#9a96a4'), spots.length);
  spots.forEach((r, i) => {
    dummy.position.set(r.x, 0.18, r.z);
    dummy.rotation.set(r.rot, r.rot * 2, 0);
    dummy.scale.set(r.s * 1.1, r.s * 0.7, r.s);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  });
  return m;
}

/**
 * Grass blades and flowers that sway in the wind. The swaying is done on the
 * graphics card (in the vertex shader), so thousands of them cost almost nothing.
 */
export function buildGrass(
  spots: Spot[],
  flowers: Spot[],
  time: { value: number },
): THREE.Group {
  const g = new THREE.Group();
  const sway = (mat: THREE.Material) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec2 base = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
          float bend = position.y * position.y * 1.6;
          transformed.x += sin(uTime * 1.8 + base.x * 0.6 + base.y * 0.4) * 0.12 * bend;
          transformed.z += cos(uTime * 1.3 + base.x * 0.3) * 0.06 * bend;`,
        );
    };
    return mat;
  };

  // a tuft = 4 thin blades
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.ConeGeometry(0.035, 0.38 + (i % 2) * 0.12, 3, 1);
    b.translate(0, 0.2, 0);
    b.rotateZ((i - 1.5) * 0.22);
    b.rotateY(i * 1.7);
    b.translate((i - 1.5) * 0.05, 0, ((i * 7) % 3) * 0.04 - 0.04);
    blades.push(b);
  }
  const tuftGeo = mergeGeometries(blades);
  const tufts = instanced(tuftGeo, sway(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: gradient })), spots.length, false);
  const greens = ['#7ccf5f', '#6abf52', '#8ad86a', '#5fae4a'].map((c) => new THREE.Color(c));
  spots.forEach((t, i) => {
    dummy.position.set(t.x, 0, t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.setScalar(t.s);
    dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);
    tufts.setColorAt(i, greens[i % greens.length]);
  });

  const stem = new THREE.CylinderGeometry(0.015, 0.015, 0.3, 4);
  stem.translate(0, 0.15, 0);
  const petals = new THREE.IcosahedronGeometry(0.075, 0);
  petals.scale(1, 0.6, 1);
  petals.translate(0, 0.32, 0);
  const flowerMesh = instanced(
    mergeGeometries([stem.toNonIndexed(), petals.index ? petals.toNonIndexed() : petals]),
    sway(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: gradient })),
    flowers.length,
    false,
  );
  const petalCols = ['#ff7aa0', '#ffd84a', '#ffffff', '#b08aff', '#ff9a4a'].map((c) => new THREE.Color(c));
  flowers.forEach((f, i) => {
    dummy.position.set(f.x, 0, f.z);
    dummy.rotation.set(0, f.rot, 0);
    dummy.scale.setScalar(f.s);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(i, dummy.matrix);
    flowerMesh.setColorAt(i, petalCols[i % petalCols.length]);
  });
  tufts.userData.grass = true;
  flowerMesh.userData.flowers = true;
  g.add(tufts, flowerMesh);
  return g;
}

/** Pine trees: a trunk and three stacked cones. */
export function buildPines(spots: Spot[]): THREE.Group {
  const g = new THREE.Group();
  const trunks = instanced(new THREE.CylinderGeometry(0.1, 0.16, 1.0, 6), toon('#5a3a26'), spots.length);
  const cone = faceted(new THREE.ConeGeometry(0.85, 1.2, 7));
  const cones = instanced(cone, toon('#ffffff'), spots.length * 3);
  const greens = ['#2f7a4a', '#3a8a52', '#2a6a44'].map((c) => new THREE.Color(c));
  let ci = 0;
  spots.forEach((t, i) => {
    dummy.position.set(t.x, 0.5 * t.s, t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.setScalar(t.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < 3; k++) {
      dummy.position.set(t.x, (1.2 + k * 0.6) * t.s, t.z);
      dummy.rotation.set(0, t.rot + k, 0);
      dummy.scale.setScalar(t.s * (1 - k * 0.25));
      dummy.updateMatrix();
      cones.setMatrixAt(ci, dummy.matrix);
      cones.setColorAt(ci, greens[(i + k) % greens.length]);
      ci++;
    }
  });
  g.add(trunks, cones);
  return g;
}
