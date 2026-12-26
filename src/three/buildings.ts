import * as THREE from 'three';
import {
  buildBushes,
  buildFences,
  buildHouse,
  buildPines,
  buildRocks,
  buildSign,
  buildTrees,
  buildWell,
  faceted,
  mesh,
  shadeHex,
  toon,
} from './models';

/**
 * 3D models for the buildings and objects of every map, built in code.
 * Each builder gets the 2D frame name (a chest can be closed or open, a beacon unlit or lit...).
 *
 * Origin of every model = the bottom-centre of its 2D picture: the front of the thing,
 * on the ground. Buildings go back from there (towards -z, the north).
 * A model can set userData.tick(time) to move (flames, portals, water...).
 */

type Builder = (frame: string) => THREE.Group;

// ---------------------------------------------------------------- tiny helpers

const glowCache = new Map<string, THREE.MeshBasicMaterial>();
/** a material that shines on its own (flames, magic, lit windows) */
function glow(color: string, opacity = 1): THREE.MeshBasicMaterial {
  const key = color + opacity;
  let m = glowCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    glowCache.set(key, m);
  }
  return m;
}

/** add a mesh to a group, at a position, with an optional rotation */
function add(
  g: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material | string,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const m = mesh(geo, typeof mat === 'string' ? toon(mat) : mat, !(mat instanceof THREE.MeshBasicMaterial));
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  g.add(m);
  return m;
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt: number, rb: number, h: number, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
const cone = (r: number, h: number, seg = 8) => new THREE.ConeGeometry(r, h, seg);
const ball = (r: number, seg = 12) => new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2));

/** a flame: two glowing cones that flicker */
function flame(g: THREE.Group, x: number, y: number, z: number, size = 1, color = '#ff8a2a'): void {
  const f = new THREE.Group();
  f.position.set(x, y, z);
  const outer = add(f, cone(0.16 * size, 0.5 * size, 7), glow(color), 0, 0.25 * size, 0);
  const inner = add(f, cone(0.08 * size, 0.3 * size, 6), glow('#ffe68a'), 0, 0.17 * size, 0.02);
  add(f, ball(0.17 * size, 8), glow(color, 0.25), 0, 0.15 * size, 0);
  g.add(f);
  const seed = Math.random() * 10;
  tickAll(g, (t) => {
    const k = 1 + Math.sin(t * 13 + seed) * 0.12 + Math.sin(t * 7.3 + seed) * 0.08;
    outer.scale.set(1, k, 1);
    inner.scale.set(1, 2 - k, 1);
    f.rotation.y = t * 2 + seed;
  });
}

/** several things can move in one model */
function tickAll(g: THREE.Object3D, fn: (t: number) => void): void {
  const prev = g.userData.tick as ((t: number) => void) | undefined;
  g.userData.tick = prev ? (t: number) => (prev(t), fn(t)) : fn;
}

/** a gable roof along x: two slopes and a ridge */
function gableRoof(g: THREE.Group, w: number, d: number, rise: number, y: number, z: number, color: string, overhang = 0.35): void {
  const half = d / 2 + overhang;
  const slope = Math.hypot(half, rise);
  const angle = Math.atan2(rise, half);
  for (const side of [1, -1]) {
    add(g, box(w + overhang * 2, 0.16, slope + 0.1), color, 0, y + rise / 2, z + (side * half) / 2, side * angle);
  }
  add(g, box(w + overhang * 2 + 0.05, 0.16, 0.22), toon(shadeHex(color, -0.25)), 0, y + rise + 0.02, z);
  const tri = new THREE.Shape();
  tri.moveTo(-d / 2, 0);
  tri.lineTo(d / 2, 0);
  tri.lineTo(0, rise);
  tri.closePath();
  const gm = add(g, new THREE.ExtrudeGeometry(tri, { depth: w - 0.02, bevelEnabled: false }), '#e8dcc0', -w / 2 + 0.01, y, z, 0, Math.PI / 2);
  gm.castShadow = true;
}

/** a glowing window with a frame and a cross */
function windowAt(g: THREE.Group, x: number, y: number, z: number, w = 0.55, h = 0.6, light = '#ffd98a', frame = '#6a4630'): void {
  add(g, box(w + 0.14, h + 0.14, 0.04), frame, x, y, z - 0.01);
  add(g, box(w, h, 0.05), glow(light), x, y, z);
  add(g, box(w, 0.05, 0.07), frame, x, y, z + 0.01);
  add(g, box(0.05, h, 0.07), frame, x, y, z + 0.01);
}

/** a cone tent made of coloured stripes, with a door and a flag */
function tent(main: string, stripe: string, flag: string | null, r = 1.25, h = 2.3): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(r, h, 10, 1, true).toNonIndexed();
  const n = geo.getAttribute('position').count;
  const colors = new Float32Array(n * 3);
  const a = new THREE.Color(main);
  const b = new THREE.Color(stripe);
  for (let i = 0; i < n; i++) {
    const c = Math.floor(i / 6) % 2 ? a : b;
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const body = mesh(geo, new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  body.position.set(0, h / 2, -r + 0.15);
  g.add(body);
  // the door: a dark triangle
  const door = new THREE.Shape();
  door.moveTo(-0.38, 0);
  door.lineTo(0.38, 0);
  door.lineTo(0, 1.05);
  door.closePath();
  const dm = add(g, new THREE.ShapeGeometry(door), toon('#1a1420', { side: THREE.DoubleSide }), 0, 0.01, 0.16 - 0.03, -0.5);
  dm.castShadow = false;
  if (flag) {
    add(g, cyl(0.03, 0.03, 0.8, 6), '#6b4423', 0, h + 0.3, -r + 0.15);
    const f = add(g, box(0.42, 0.24, 0.02), flag, 0.22, h + 0.55, -r + 0.15);
    tickAll(g, (t) => (f.rotation.y = Math.sin(t * 3) * 0.3));
  }
  return g;
}

/** a rock spire (Drake Peaks) */
function spire(color: string, h: number): THREE.Group {
  const g = new THREE.Group();
  add(g, faceted(cone(0.75, h, 6)), color, 0, h / 2, -0.4, 0, 0.3);
  add(g, faceted(cone(0.45, h * 0.6, 5)), toon(shadeHex(color, 0.15)), 0.45, h * 0.3, -0.1, 0, 1, -0.1);
  return g;
}

// ---------------------------------------------------------------- the builders

/** these change with their frame (closed / open, unlit / lit...) */
export const STATEFUL = new Set(['totem', 'heart_tree', 'beacon', 'sacred_flame', 'echo_stone', 'void_door', 'waystone', 'chest']);

const house = (key: string) => () => {
  const g = new THREE.Group();
  const h = buildHouse(key);
  h.position.z = -0.3;
  g.add(h);
  return g;
};

const B: Record<string, Builder> = {
  house_red: house('house_red'),
  house_blue: house('house_blue'),
  house_green: house('house_green'),
  dorm: house('dorm'),
  library: house('library'),
  cottage: house('cottage'),
  well: () => {
    const g = new THREE.Group();
    const w = buildWell();
    w.position.z = -0.4;
    g.add(w);
    return g;
  },
  sign: () => {
    const g = new THREE.Group();
    const s = buildSign();
    s.position.z = -0.3;
    g.add(s);
    return g;
  },

  academy_hall: () => {
    const g = new THREE.Group();
    const stone = '#d8d0c0';
    const W = 6.4;
    const D = 3.0;
    const H = 2.9;
    add(g, box(W + 0.3, 0.3, D + 0.3), '#a8a098', 0, 0.15, -D / 2 - 0.2);
    add(g, box(W, H, D), stone, 0, 0.3 + H / 2, -D / 2 - 0.2);
    add(g, box(W + 0.05, 0.15, 0.1), '#bfb8a8', 0, 0.3 + H * 0.55, -0.17);
    gableRoof(g, W, D, 1.7, 0.3 + H, -D / 2 - 0.2, '#4058a0');
    // towers with pointed roofs and banners
    for (const side of [-1, 1]) {
      const x = side * (W / 2 + 0.35);
      add(g, cyl(0.82, 0.88, 4.4, 14), '#cfc8b8', x, 2.2, -1.2);
      add(g, cyl(0.95, 0.95, 0.2, 14), '#bfb8a8', x, 4.45, -1.2);
      add(g, cone(1.0, 2.1, 14), '#3a52a0', x, 5.6, -1.2);
      add(g, cyl(0.02, 0.02, 0.6, 4), '#c9a64a', x, 6.9, -1.2);
      add(g, box(0.4, 1.0, 0.04), '#2f3f73', x, 2.8, -0.37);
      add(g, box(0.4, 0.12, 0.05), '#c9a64a', x, 3.25, -0.36);
      windowAt(g, x, 3.7, -0.4, 0.3, 0.5, '#a8c8ff', '#8a8478');
    }
    // the great door
    add(g, box(1.5, 2.0, 0.1), '#7a4a2a', 0, 1.3, -0.15);
    add(g, new THREE.CylinderGeometry(0.75, 0.75, 0.1, 16, 1, false, 0, Math.PI), '#7a4a2a', 0, 2.3, -0.15, Math.PI / 2, 0, Math.PI / 2);
    add(g, box(0.05, 2.0, 0.14), '#4a2f18', 0, 1.3, -0.13);
    add(g, box(1.8, 0.2, 0.6), '#a8a098', 0, 0.1, 0.2);
    for (const x of [-2.4, -1.4, 1.4, 2.4]) windowAt(g, x, 2.1, -0.18, 0.45, 0.9, '#a8c8ff', '#8a8478');
    return g;
  },

  destiny_hall: () => {
    const g = new THREE.Group();
    const white = '#ece6da';
    const W = 6.0;
    const D = 2.6;
    const H = 3.0;
    add(g, box(W + 0.8, 0.25, D + 1.2), '#d8d2c4', 0, 0.125, -D / 2 + 0.2);
    add(g, box(W + 0.4, 0.2, D + 0.8), '#e4ded0', 0, 0.35, -D / 2);
    add(g, box(W - 0.6, H, D - 0.6), white, 0, 0.45 + H / 2, -D / 2 - 0.3);
    // columns along the front
    for (let i = 0; i < 6; i++) {
      const x = -W / 2 + 0.3 + i * ((W - 0.6) / 5);
      add(g, cyl(0.18, 0.2, H, 12), '#fffaf0', x, 0.45 + H / 2, -0.1);
      add(g, box(0.48, 0.14, 0.48), '#e8e2d4', x, 0.45 + H, -0.1);
    }
    add(g, box(W + 0.4, 0.35, D + 0.6), '#f4eee2', 0, 0.45 + H + 0.25, -D / 2);
    add(g, box(W + 0.5, 0.12, D + 0.7), '#c9a64a', 0, 0.45 + H + 0.45, -D / 2);
    // the golden dome
    add(g, cyl(1.5, 1.6, 0.5, 20), white, 0, 0.45 + H + 0.75, -D / 2);
    add(g, new THREE.SphereGeometry(1.45, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), '#e8c84a', 0, 0.45 + H + 1.0, -D / 2);
    add(g, cone(0.12, 0.8, 8), '#e8c84a', 0, 0.45 + H + 2.8, -D / 2);
    add(g, ball(0.12), glow('#fff4a0'), 0, 0.45 + H + 3.25, -D / 2);
    // golden doors and the seven guild colours
    add(g, box(1.3, 2.0, 0.1), '#c9a64a', 0, 1.45, -0.62);
    add(g, box(0.05, 2.0, 0.14), '#8a6a20', 0, 1.45, -0.6);
    ['#7a5ad0', '#8a8f9c', '#3a3a52', '#4fa860', '#c84a2a', '#e8c84a', '#8a2a7a'].forEach((c, i) => {
      add(g, box(0.28, 0.5, 0.05), c, -1.2 + i * 0.4, 2.85, -0.6);
    });
    return g;
  },

  tent_arcane: () => tent('#7a5ad0', '#4a3480', '#fff4d6'),
  tent_vanguard: () => tent('#8a8f9c', '#4a4f5c', '#fff4d6'),
  tent_shadow: () => tent('#3a3a52', '#1a1a28', '#c890ff'),
  tent_spirit: () => tent('#4fa860', '#2f6a3a', '#fff4d6'),
  tent_crimson: () => tent('#c84a2a', '#7a2a18', '#fff4d6'),
  tent_celestial: () => tent('#e8c84a', '#a08020', '#fff4d6'),
  tent_abyssal: () => tent('#8a2a7a', '#4a1040', '#c890ff'),
  hide_tent: () => {
    const g = tent('#9a5a3a', '#7a4428', null, 1.2, 2.2);
    add(g, cone(0.08, 0.5, 5), '#e8e0d0', 0.1, 2.35, -1.05, 0, 0, -0.3);
    add(g, cone(0.08, 0.5, 5), '#e8e0d0', -0.1, 2.35, -1.05, 0, 0, 0.3);
    return g;
  },

  elf_hut: () => {
    const g = new THREE.Group();
    add(g, cyl(1.05, 1.15, 1.4, 14), '#a07a50', 0, 0.7, -1.0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      add(g, cyl(0.06, 0.07, 1.4, 5), '#7a5a38', Math.sin(a) * 1.12, 0.7, -1.0 + Math.cos(a) * 1.12);
    }
    add(g, new THREE.SphereGeometry(1.55, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#2f7a48', 0, 1.3, -1.0);
    add(g, ball(0.6, 10), '#4fa860', 0.5, 2.3, -0.9);
    add(g, ball(0.5, 10), '#4fa860', -0.6, 2.2, -1.3);
    add(g, box(0.6, 1.0, 0.1), '#3a2418', 0, 0.5, 0.1);
    add(g, ball(0.08), glow('#e8c84a'), 0.75, 1.2, -0.2);
    add(g, ball(0.08), glow('#e8c84a'), -0.75, 1.2, -0.2);
    return g;
  },

  workshop: () => {
    const g = new THREE.Group();
    for (const x of [-1.2, 1.2]) for (const z of [-0.15, -1.55]) add(g, box(0.14, 1.7, 0.14), '#6b4423', x, 0.85, z);
    const roof = add(g, box(2.9, 0.14, 2.0), '#a84a2a', 0, 1.85, -0.85, 0.18);
    roof.castShadow = true;
    add(g, box(2.6, 0.5, 0.1), '#7a2a18', 0, 1.6, -1.6);
    add(g, box(1.2, 0.1, 0.6), '#8a5a3a', -0.4, 0.75, -0.8);
    for (const x of [-0.9, 0.1]) add(g, box(0.08, 0.7, 0.5), '#6b4423', x, 0.35, -0.8);
    add(g, box(0.4, 0.3, 0.25), '#3a3a48', 0.75, 0.55, -0.8);
    add(g, box(0.25, 0.4, 0.2), '#3a3a48', 0.75, 0.2, -0.8);
    return g;
  },

  skyship: () => {
    const g = new THREE.Group();
    const ship = new THREE.Group();
    ship.position.set(0, 0.35, -1.3);
    g.add(ship);
    const hull = add(ship, new THREE.CylinderGeometry(0.7, 0.7, 4.0, 16, 1, false, Math.PI / 2, Math.PI), '#7a4a2a', 0, 0.55, 0, 0, 0, Math.PI / 2);
    hull.scale.set(1, 1, 0.75);
    add(ship, box(4.0, 0.1, 1.05), '#a07850', 0, 0.58, 0);
    add(ship, cone(0.5, 0.8, 8), '#7a4a2a', 2.3, 0.3, 0, 0, 0, -Math.PI / 2);
    for (let i = 0; i < 4; i++) add(ship, ball(0.09, 8), glow('#ffd860'), -1.2 + i * 0.8, 0.35, 0.53);
    add(ship, box(0.08, 0.6, 0.5), '#3f6fbf', -2.1, 0.9, 0);
    const balloon = add(ship, ball(1.3, 20), '#f0e8d8', 0, 2.6, 0);
    balloon.scale.set(1.75, 0.8, 0.85);
    add(ship, new THREE.TorusGeometry(1.31, 0.04, 6, 30), '#c9a64a', 0, 2.6, 0, Math.PI / 2).scale.set(1.75, 0.85, 1);
    for (const x of [-1.4, 0, 1.4]) for (const z of [-0.4, 0.4]) add(ship, cyl(0.015, 0.015, 1.6, 3), '#4a2f18', x * 0.9, 1.45, z * 0.9);
    const prop = add(ship, box(0.06, 0.8, 0.12), '#4a2f18', -2.25, 0.6, 0);
    tickAll(g, (t) => {
      ship.position.y = 0.35 + Math.sin(t * 1.2) * 0.08;
      prop.rotation.x = t * 12;
    });
    return g;
  },

  fountain: () => {
    const g = new THREE.Group();
    const stone = '#b8b4c4';
    add(g, cyl(1.15, 1.2, 0.45, 20), stone, 0, 0.22, -0.75);
    add(g, cyl(1.0, 1.0, 0.05, 20), glow('#4a9ad8'), 0, 0.42, -0.75);
    add(g, cyl(0.16, 0.22, 0.9, 10), stone, 0, 0.8, -0.75);
    add(g, cyl(0.45, 0.2, 0.15, 14), stone, 0, 1.25, -0.75);
    add(g, cyl(0.38, 0.38, 0.04, 14), glow('#6ab4e8'), 0, 1.32, -0.75);
    const jet = add(g, cone(0.1, 0.55, 8), glow('#cfe8ff', 0.75), 0, 1.6, -0.75);
    const spray = add(g, cyl(0.42, 0.9, 0.7, 14, ), glow('#bfe0ff', 0.18), 0, 0.95, -0.75);
    tickAll(g, (t) => {
      jet.scale.y = 1 + Math.sin(t * 9) * 0.12;
      spray.rotation.y = t;
    });
    return g;
  },

  lamp: () => {
    const g = new THREE.Group();
    add(g, cyl(0.05, 0.07, 1.4, 6), '#3a3a48', 0, 0.7, -0.1);
    add(g, box(0.22, 0.28, 0.22), glow('#ffe08a'), 0, 1.5, -0.1);
    add(g, cone(0.2, 0.16, 4), '#3a3a48', 0, 1.72, -0.1, 0, Math.PI / 4);
    return g;
  },

  pillar: () => {
    const g = new THREE.Group();
    add(g, box(0.62, 0.2, 0.62), '#a8a4b4', 0, 0.1, -0.3);
    add(g, cyl(0.24, 0.26, 1.6, 12), '#c8c4d4', 0, 1.0, -0.3);
    add(g, box(0.6, 0.18, 0.6), '#a8a4b4', 0, 1.88, -0.3);
    return g;
  },

  flowerbed: () => {
    const g = new THREE.Group();
    add(g, box(1.85, 0.3, 0.5), '#8a5a3a', 0, 0.15, -0.3);
    add(g, box(1.75, 0.05, 0.42), '#5a3a26', 0, 0.31, -0.3);
    const cols = ['#ff6a8a', '#ffd34a', '#e070ff', '#ff8a4a', '#ffffff'];
    for (let i = 0; i < 9; i++) {
      add(g, ball(0.08, 6), cols[i % cols.length], -0.8 + i * 0.2, 0.42, -0.3 + ((i * 7) % 3 - 1) * 0.1);
      add(g, ball(0.08, 6), '#4f9a4a', -0.7 + i * 0.2, 0.36, -0.22);
    }
    return g;
  },

  stairs_up: () => {
    const g = new THREE.Group();
    for (let i = 0; i < 5; i++) add(g, box(1.8, 0.22 * (i + 1), 0.3), '#8c889a', 0, 0.11 * (i + 1), -0.15 - i * 0.3);
    add(g, box(2.0, 0.08, 0.08), '#c9a64a', 0, 1.15, -1.5);
    return g;
  },

  stairs_down: () => {
    const g = new THREE.Group();
    add(g, box(1.9, 0.02, 1.4), glow('#050408'), 0, 0.02, -0.75);
    for (let i = 0; i < 4; i++) add(g, box(1.7, 0.02, 0.22), toon(shadeHex('#5a566a', -i * 0.2)), 0, 0.035, -0.2 - i * 0.3);
    add(g, box(2.1, 0.2, 0.15), '#8c889a', 0, 0.1, -1.5);
    for (const x of [-1.0, 1.0]) add(g, box(0.15, 0.2, 1.4), '#8c889a', x, 0.1, -0.75);
    return g;
  },

  torch: () => {
    const g = new THREE.Group();
    add(g, box(0.12, 0.12, 0.25), '#3a3a48', 0, 0.75, -0.25);
    add(g, cyl(0.05, 0.04, 0.4, 6), '#6b4423', 0, 0.9, -0.12, 0.3);
    flame(g, 0, 1.08, -0.06, 0.8);
    return g;
  },

  brazier: () => {
    const g = new THREE.Group();
    add(g, cyl(0.06, 0.1, 0.8, 6), '#3a3a48', 0, 0.4, -0.25);
    add(g, cyl(0.35, 0.18, 0.25, 10), '#5a566a', 0, 0.9, -0.25);
    flame(g, 0, 1.0, -0.25, 1.3);
    return g;
  },

  campfire: () => {
    const g = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      add(g, faceted(new THREE.DodecahedronGeometry(0.13, 0)), '#7a7484', Math.cos(a) * 0.45, 0.08, -0.4 + Math.sin(a) * 0.45);
    }
    add(g, cyl(0.06, 0.06, 0.7, 6), '#6b4423', 0, 0.1, -0.4, 0, 0.6, Math.PI / 2);
    add(g, cyl(0.06, 0.06, 0.7, 6), '#6b4423', 0, 0.12, -0.4, 0, -0.6, Math.PI / 2);
    flame(g, 0, 0.12, -0.4, 1.3);
    return g;
  },

  altar: () => {
    const g = new THREE.Group();
    add(g, box(1.6, 0.5, 0.6), '#c8c4d4', 0, 0.25, -0.35);
    add(g, box(1.8, 0.1, 0.7), '#e8e2d4', 0, 0.55, -0.35);
    add(g, box(1.6, 0.04, 0.2), '#c9a64a', 0, 0.62, -0.35);
    for (const x of [-0.6, 0.6]) {
      add(g, cyl(0.04, 0.04, 0.2, 6), '#fff4d6', x, 0.72, -0.35);
      add(g, ball(0.04, 6), glow('#ffd860'), x, 0.85, -0.35);
    }
    return g;
  },

  board: () => noticeBoard(false),
  ranking: () => noticeBoard(true),

  crag: () => spire('#5d5262', 2.4),
  boulder: () => {
    const g = new THREE.Group();
    const b = add(g, faceted(new THREE.DodecahedronGeometry(0.6, 0)), '#6d6272', 0, 0.35, -0.35, 0.3, 0.7);
    b.scale.set(1.2, 0.75, 1);
    return g;
  },
  rockgate: () => {
    const g = new THREE.Group();
    add(g, faceted(box(2.0, 2.0, 1.0)), '#4f4554', 0, 1.0, -0.6);
    add(g, box(1.0, 1.5, 0.1), '#2a2630', 0, 0.75, -0.06);
    for (const y of [0.4, 0.8, 1.2]) add(g, box(1.0, 0.06, 0.12), '#5a566a', 0, y, -0.03);
    add(g, ball(0.12, 8), glow('#ff7a30'), 0, 1.7, -0.08);
    return g;
  },

  mushroom: () => {
    const g = new THREE.Group();
    add(g, cyl(0.05, 0.07, 0.3, 6), '#e8e0d0', 0, 0.15, -0.15);
    add(g, new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#c890ff', 0, 0.28, -0.15);
    add(g, ball(0.03, 5), glow('#7fd8ff'), 0.08, 0.4, -0.05);
    add(g, cyl(0.04, 0.05, 0.2, 6), '#e8e0d0', 0.22, 0.1, -0.05);
    add(g, new THREE.SphereGeometry(0.13, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), '#7fd8ff', 0.22, 0.19, -0.05);
    return g;
  },

  thorns: () => {
    const g = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const a = i * 2.3;
      add(g, cone(0.07, 0.8 + (i % 3) * 0.25, 5), i % 2 ? '#3a2030' : '#4a2a3a', Math.cos(a) * 0.35, 0.4, -0.5 + Math.sin(a) * 0.35, Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5);
    }
    add(g, ball(0.05, 6), glow('#c040e0'), 0.1, 0.7, -0.3);
    return g;
  },

  totem: (frame) => {
    const g = new THREE.Group();
    const pure = frame === 'pure';
    for (const x of [-0.45, 0.45]) {
      add(g, cyl(0.28, 0.32, 1.5, 8), '#6b4423', x, 0.75, -0.35);
      add(g, cyl(0.34, 0.34, 0.15, 8), pure ? '#4fa860' : '#5a3a6a', x, 1.55, -0.35);
      for (const ex of [-0.1, 0.1]) add(g, ball(0.05, 6), glow(pure ? '#8af0a0' : '#c040e0'), x + ex, 1.15, -0.06);
      add(g, box(0.25, 0.05, 0.05), '#432a16', x, 0.95, -0.05);
    }
    return g;
  },

  heart_tree: (frame) => {
    const g = new THREE.Group();
    const healed = frame === 'healed';
    add(g, cyl(0.45, 0.75, 3.0, 10), '#5a3a26', 0, 1.5, -1.2);
    for (const a of [0.8, 2.6, 4.4]) add(g, cyl(0.12, 0.25, 1.3, 6), '#5a3a26', Math.cos(a) * 0.7, 0.3, -1.2 + Math.sin(a) * 0.5, 0, 0, Math.cos(a) * 1.1);
    const leaf = healed ? ['#3f9a52', '#4fa860', '#62b86a'] : ['#4a2a5a', '#5a3a6a', '#3a2048'];
    const clumps: [number, number, number, number][] = [[0, 4.2, -1.2, 2.2], [1.6, 3.6, -0.9, 1.5], [-1.7, 3.7, -1.1, 1.6], [0.4, 5.1, -1.6, 1.3], [-0.6, 3.4, 0.1, 1.2]];
    clumps.forEach(([x, y, z, r], i) => add(g, faceted(new THREE.IcosahedronGeometry(r, 1)), leaf[i % 3], x, y, z, i, i * 2, 0));
    for (let i = 0; i < 8; i++) {
      const a = i * 0.8;
      add(g, ball(0.09, 6), glow(healed ? '#ffe68a' : '#c040e0'), Math.cos(a) * 2.0, 3.6 + Math.sin(i * 1.7) * 0.9, -1.2 + Math.sin(a) * 1.4 + 0.6);
    }
    return g;
  },

  beacon: (frame) => {
    const g = new THREE.Group();
    add(g, cyl(0.12, 0.18, 1.0, 6), '#4f4554', 0, 0.5, -0.4);
    add(g, cyl(0.45, 0.25, 0.3, 10), '#3c343a', 0, 1.1, -0.4);
    if (frame === 'lit') flame(g, 0, 1.2, -0.4, 1.6, '#ff9a30');
    return g;
  },

  sacred_flame: (frame) => {
    const g = new THREE.Group();
    add(g, cyl(1.3, 1.5, 0.5, 12), '#5d5262', 0, 0.25, -1.0);
    add(g, cyl(1.0, 0.8, 0.35, 12), '#3c343a', 0, 0.62, -1.0);
    if (frame === 'lit') flame(g, 0, 0.75, -1.0, 3.2, '#ff8a20');
    else add(g, faceted(new THREE.DodecahedronGeometry(0.35, 0)), '#2a2226', 0, 0.85, -1.0);
    return g;
  },

  void_portal: () => {
    const g = new THREE.Group();
    add(g, new THREE.TorusGeometry(1.7, 0.12, 8, 40), glow('#b070ff'), 0, 0.12, -0.8, Math.PI / 2);
    const disc = add(g, new THREE.CircleGeometry(1.6, 40), glow('#2a0a4a', 0.85), 0, 0.08, -0.8, -Math.PI / 2);
    const swirl = add(g, new THREE.RingGeometry(0.4, 1.5, 32, 1, 0, Math.PI * 1.2), glow('#8a40e0', 0.6), 0, 0.1, -0.8, -Math.PI / 2);
    disc.castShadow = false;
    tickAll(g, (t) => (swirl.rotation.z = t * 1.6));
    return g;
  },

  void_crystal: () => {
    const g = new THREE.Group();
    const c = new THREE.MeshToonMaterial({ color: '#7a3aa0', emissive: new THREE.Color('#5a2a90') });
    for (const [x, h, r] of [[0, 1.1, 0], [0.22, 0.7, 0.4], [-0.2, 0.8, -0.35]] as const) {
      const m = add(g, new THREE.OctahedronGeometry(0.18, 0), c, x, h / 2, -0.3, 0, 0, r);
      m.scale.set(1, h / 0.36, 1);
    }
    return g;
  },

  echo_stone: (frame) => {
    const g = new THREE.Group();
    const lit = frame === 'lit';
    for (const x of [-0.5, 0.5]) {
      const s = add(g, faceted(box(0.6, 1.4, 0.35)), '#3a2a50', x, 0.7, -0.4);
      s.scale.set(1, 1, 1);
      add(g, box(0.06, 0.6, 0.05), glow(lit ? '#e8d8ff' : '#a040e0'), x, 0.8, -0.2);
      add(g, box(0.3, 0.06, 0.05), glow(lit ? '#e8d8ff' : '#a040e0'), x, 0.9, -0.2);
      add(g, cone(0.3, 0.3, 4), '#3a2a50', x, 1.55, -0.4, 0, Math.PI / 4);
    }
    return g;
  },

  void_door: (frame) => {
    const g = new THREE.Group();
    const open = frame === 'open';
    const dark = '#2a1a40';
    for (const x of [-2.9, 2.9]) {
      add(g, box(1.0, 5.4, 1.0), dark, x, 2.7, -1.2);
      add(g, box(1.1, 0.12, 1.1), glow('#a040e0'), x, 5.3, -1.2);
    }
    add(g, box(6.8, 0.9, 1.0), dark, 0, 5.6, -1.2);
    for (let i = 0; i < 7; i++) add(g, box(0.5, 0.1, 0.05), glow('#c890ff'), -2.4 + i * 0.8, 6.0, -0.69);
    const panel = add(g, box(4.8, 5.1, 0.1), glow(open ? '#fffaf0' : '#0a0618'), 0, 2.55, -1.2);
    panel.castShadow = false;
    if (!open) {
      for (let i = 0; i < 30; i++) add(g, ball(0.03, 4), glow('#ffffff'), -2.2 + ((i * 37) % 44) / 10, 0.4 + ((i * 53) % 46) / 10, -1.13);
    } else {
      add(g, box(5.4, 5.6, 0.4), glow('#ffffff', 0.25), 0, 2.6, -0.9);
    }
    return g;
  },

  workbench: () => {
    const g = new THREE.Group();
    add(g, box(1.6, 0.12, 0.7), '#8a5a3a', 0, 0.75, -0.4);
    for (const x of [-0.7, 0.7]) for (const z of [-0.1, -0.7]) add(g, box(0.1, 0.75, 0.1), '#6b4423', x, 0.37, z);
    add(g, box(0.3, 0.12, 0.2), '#5a566a', -0.4, 0.87, -0.4);
    add(g, cyl(0.03, 0.03, 0.35, 5), '#6b4423', 0.2, 0.85, -0.35, 0, 0, Math.PI / 2);
    add(g, box(0.12, 0.1, 0.1), '#5a566a', 0.4, 0.87, -0.35);
    add(g, ball(0.06, 6), glow('#7fd8ff'), 0.6, 0.86, -0.55);
    return g;
  },

  sky_arch: () => {
    const g = new THREE.Group();
    for (const x of [-1.0, 1.0]) add(g, box(0.4, 2.3, 0.4), '#e8e8f0', x, 1.15, -0.3);
    add(g, box(2.6, 0.35, 0.5), '#f4f4fa', 0, 2.45, -0.3);
    add(g, ball(0.12, 8), glow('#7fd8ff'), 0, 2.45, -0.02);
    return g;
  },

  waystone: (frame) => {
    const g = new THREE.Group();
    const active = frame === 'active';
    for (const x of [-0.45, 0.45]) {
      const s = add(g, faceted(cyl(0.22, 0.3, 1.3, 6)), '#6d6878', x, 0.65, -0.35);
      s.rotation.y = x;
      add(g, cone(0.22, 0.3, 6), '#6d6878', x, 1.45, -0.35);
      add(g, box(0.06, 0.45, 0.05), glow(active ? '#7fd8ff' : '#2a2838'), x, 0.8, -0.1);
    }
    if (active) {
      const orb = add(g, ball(0.14, 10), glow('#bfeaff'), 0, 1.0, -0.35);
      tickAll(g, (t) => (orb.position.y = 1.0 + Math.sin(t * 2) * 0.1));
    }
    return g;
  },

  mirror: () => {
    const g = new THREE.Group();
    add(g, box(0.5, 0.08, 0.3), '#6b4423', 0, 0.04, -0.15);
    add(g, cyl(0.04, 0.04, 0.5, 6), '#6b4423', 0, 0.3, -0.15);
    const frame = add(g, new THREE.TorusGeometry(0.42, 0.06, 6, 24), '#c9a64a', 0, 1.05, -0.15);
    frame.scale.set(0.75, 1.15, 1);
    const glass = add(g, new THREE.CircleGeometry(0.42, 24), new THREE.MeshToonMaterial({ color: '#a8d8f0', emissive: new THREE.Color('#3a6a8a') }), 0, 1.05, -0.13);
    glass.scale.set(0.75, 1.15, 1);
    return g;
  },

  chest: (frame) => {
    const g = new THREE.Group();
    const open = frame === 'open';
    add(g, box(0.9, 0.5, 0.55), '#8a5a3a', 0, 0.25, -0.35);
    add(g, box(0.95, 0.08, 0.6), '#c9a64a', 0, 0.4, -0.35);
    const lid = new THREE.Group();
    lid.position.set(0, 0.5, -0.62);
    add(lid, new THREE.CylinderGeometry(0.28, 0.28, 0.9, 10, 1, false, 0, Math.PI), '#9a6a40', 0, 0, 0.27, 0, 0, Math.PI / 2);
    add(lid, box(0.88, 0.03, 0.54), '#6a4028', 0, 0, 0.27);
    lid.rotation.x = open ? -1.6 : 0;
    g.add(lid);
    if (open) add(g, ball(0.2, 8), glow('#ffe68a', 0.7), 0, 0.55, -0.35);
    else add(g, box(0.12, 0.15, 0.05), '#c9a64a', 0, 0.45, -0.07);
    return g;
  },

  gate: () => {
    const g = new THREE.Group();
    for (const x of [-0.42, 0.42]) add(g, box(0.18, 2.2, 0.3), '#5a566a', x, 1.1, -0.2);
    for (let i = 0; i < 4; i++) add(g, cyl(0.035, 0.035, 2.0, 5), '#3a3a48', -0.27 + i * 0.18, 1.0, -0.2);
    add(g, box(1.0, 0.12, 0.25), '#3a3a48', 0, 1.6, -0.2);
    add(g, ball(0.07, 6), glow('#7fd8ff'), 0, 2.05, -0.05);
    return g;
  },

  crystal_core: () => {
    const g = new THREE.Group();
    const c = add(g, new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshToonMaterial({ color: '#80c0ff', emissive: new THREE.Color('#3070c0') }), 0, 0.9, -0.2);
    c.scale.set(0.8, 1.5, 0.8);
    add(g, ball(0.45, 10), glow('#80c0ff', 0.15), 0, 0.9, -0.2);
    tickAll(g, (t) => {
      c.rotation.y = t;
      c.position.y = 0.9 + Math.sin(t * 2) * 0.08;
    });
    return g;
  },
};

// ---------------------------------------------------------------- festivals

/** the Winter Festival tree: a big pine with blinking lights, a star and presents */
B.festival_tree = () => {
  const g = new THREE.Group();
  const z = -0.9;
  add(g, cyl(0.14, 0.22, 0.9, 7), '#5a3a26', 0, 0.45, z);
  const layers: [number, number, number][] = [[1.3, 1.5, 0.9], [1.05, 1.3, 1.7], [0.8, 1.1, 2.4], [0.5, 0.9, 3.0]];
  for (const [r, h, y] of layers) add(g, faceted(cone(r, h, 9)), '#2f7a4a', 0, y, z);
  const colors = ['#ff5a5a', '#ffd34a', '#7fd8ff', '#ff8af0', '#ffffff'];
  const bulbs: THREE.Mesh[] = [];
  for (let i = 0; i < 34; i++) {
    const y = 0.8 + (i / 34) * 2.6;
    const r = 1.25 * (1 - (y - 0.6) / 3.2) + 0.08;
    const a = i * 2.39;
    bulbs.push(add(g, ball(0.06, 6), glow(colors[i % colors.length]), Math.cos(a) * r, y, z + Math.sin(a) * r));
  }
  const star = add(g, new THREE.OctahedronGeometry(0.22, 0), glow('#ffe680'), 0, 3.7, z);
  add(g, ball(0.4, 10), glow('#ffe680', 0.2), 0, 3.7, z);
  for (const [x, dz, c, s] of [[-0.9, 0.5, '#c84a3a', 0.4], [0.85, 0.55, '#3f6fbf', 0.35], [0.2, 0.75, '#8a5ad0', 0.3]] as const) {
    add(g, box(s, s * 0.8, s), c, x, s * 0.4, z + dz);
    add(g, box(s + 0.02, s * 0.82, 0.06), '#ffd34a', x, s * 0.4, z + dz);
  }
  tickAll(g, (t) => {
    star.rotation.y = t * 1.5;
    bulbs.forEach((b, i) => (b.visible = Math.sin(t * 3 + i * 1.7) > -0.6));
  });
  return g;
};

/** Harvest Night: a carved pumpkin with a candle inside */
B.pumpkin = () => {
  const g = new THREE.Group();
  const body = add(g, ball(0.32, 12), '#e8802a', 0, 0.26, -0.2);
  body.scale.set(1.15, 0.85, 1);
  for (const a of [0.6, 1.6, 2.6]) add(g, ball(0.2, 8), '#c8601a', Math.cos(a) * 0.15, 0.26, -0.2 + Math.sin(a) * 0.05);
  add(g, cyl(0.04, 0.05, 0.14, 5), '#4f7a2a', 0, 0.56, -0.2);
  for (const x of [-0.1, 0.1]) add(g, cone(0.05, 0.08, 3), glow('#ffe060'), x, 0.32, 0.07, Math.PI / 2);
  add(g, box(0.18, 0.04, 0.02), glow('#ffe060'), 0, 0.2, 0.08);
  return g;
};

// ---------------------------------------------------------------- side missions

// ---------------------------------------------------------------- single plants and fences
// (maps draw hundreds of them together; these are for the ones that come and go)

const alone = (make: () => THREE.Object3D | null) => () => {
  const g = new THREE.Group();
  const o = make();
  if (o) g.add(o);
  return g;
};
const one = (z: number, s: number) => [{ x: 0, z, s, rot: Math.random() * 6.28 }];
B.tree = alone(() => buildTrees(one(-0.3, 1), Math.random));
B.pine = alone(() => buildPines(one(-0.3, 0.95)));
B.bush = alone(() => buildBushes(one(-0.4, 1), Math.random));
B.rock = alone(() => buildRocks(one(-0.4, 1)));
B.fence_h = alone(() => buildFences([{ x: -0.5, z: -0.1, vertical: false }]));
B.fence_v = alone(() => buildFences([{ x: 0, z: -1, vertical: true }]));

// ---------------------------------------------------------------- decorations of the Homestead

B.deco_path = () => {
  const g = new THREE.Group();
  const stones: [number, number, number, number][] = [[-0.24, -0.74, 0.42, 0.4], [0.24, -0.78, 0.4, 0.32], [0.25, -0.42, 0.4, 0.3], [-0.26, -0.28, 0.38, 0.42], [0.2, -0.13, 0.46, 0.2]];
  stones.forEach(([x, z, w, d], i) => add(g, box(w, 0.07, d), i % 2 ? '#a8a4b4' : '#b8b4c4', x, 0.045 + (i % 3) * 0.006, z, 0, (i % 3) * 0.06 - 0.05));
  return g;
};
B.deco_wood = () => {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) add(g, box(1, 0.08, 0.235), i % 2 ? '#a87a4a' : '#b88a58', 0, 0.06, -0.875 + i * 0.25);
  return g;
};
B.deco_bench = () => {
  const g = new THREE.Group();
  for (const x of [-0.62, 0.62]) {
    add(g, box(0.09, 0.42, 0.42), '#6b4423', x, 0.21, -0.35);
    add(g, box(0.09, 0.5, 0.07), '#6b4423', x, 0.62, -0.53, -0.12);
  }
  for (const z of [-0.2, -0.34, -0.48]) add(g, box(1.45, 0.05, 0.12), '#b87a44', 0, 0.44, z);
  for (const y of [0.62, 0.8]) add(g, box(1.45, 0.12, 0.05), '#a06a3a', 0, y, -0.55, -0.12);
  return g;
};
B.deco_table = () => {
  const g = new THREE.Group();
  add(g, box(1.4, 0.08, 0.75), '#b87a44', 0, 0.62, -0.5);
  for (const x of [-0.55, 0.55]) add(g, box(0.1, 0.6, 0.55), '#6b4423', x, 0.3, -0.5);
  add(g, box(0.55, 0.02, 0.77), '#e8e0d0', 0, 0.67, -0.5);
  add(g, cyl(0.17, 0.17, 0.12, 12), '#f0b050', 0, 0.74, -0.5);
  add(g, ball(0.04, 6), '#e0404a', 0, 0.82, -0.5);
  for (const x of [-0.45, 0.45]) add(g, cyl(0.05, 0.04, 0.12, 8), '#7fb4e0', x, 0.72, -0.4);
  return g;
};
B.pet_house = () => {
  const g = new THREE.Group();
  add(g, box(1.1, 0.7, 0.9), '#c89a60', 0, 0.35, -0.55);
  gableRoof(g, 1.05, 0.85, 0.5, 0.7, -0.55, '#c0523a', 0.14);
  add(g, cyl(0.24, 0.24, 0.04, 16), '#3a2418', 0, 0.32, -0.09, Math.PI / 2);
  add(g, box(0.48, 0.32, 0.04), '#3a2418', 0, 0.16, -0.09);
  add(g, ball(0.06, 8), '#fff4d6', 0, 0.62, -0.07);
  for (const x of [-0.07, 0, 0.07]) add(g, ball(0.025, 6), '#fff4d6', x, 0.7, -0.07);
  return g;
};
B.snowman = () => {
  const g = new THREE.Group();
  const z = -0.35;
  add(g, ball(0.4, 16), '#eef4ff', 0, 0.34, z);
  add(g, ball(0.28, 14), '#ffffff', 0, 0.86, z);
  add(g, new THREE.TorusGeometry(0.21, 0.06, 6, 16), '#e0404a', 0, 0.68, z, Math.PI / 2);
  add(g, box(0.1, 0.26, 0.05), '#e0404a', 0.14, 0.54, z + 0.32, 0, 0, 0.2);
  add(g, cone(0.045, 0.24, 6), '#f08a30', 0, 0.86, z + 0.36, Math.PI / 2);
  for (const x of [-0.09, 0.09]) add(g, ball(0.033, 6), '#1a1420', x, 0.95, z + 0.24);
  for (const y of [0.3, 0.46]) add(g, ball(0.035, 6), '#1a1420', 0, y, z + 0.385);
  add(g, cyl(0.3, 0.3, 0.04, 14), '#2a2430', 0, 1.1, z);
  add(g, cyl(0.19, 0.19, 0.28, 14), '#2a2430', 0, 1.25, z);
  for (const s of [-1, 1]) add(g, cyl(0.018, 0.025, 0.55, 5), '#6b4423', 0.52 * s, 0.6, z, 0, 0, -1.1 * s);
  return g;
};
B.slime_statue = () => {
  const g = new THREE.Group();
  const z = -0.45;
  add(g, box(1.0, 0.4, 0.8), '#8a8698', 0, 0.2, z);
  add(g, box(1.12, 0.1, 0.92), '#a8a4b4', 0, 0.45, z);
  add(g, ball(0.46, 16), '#9a96a8', 0, 0.84, z).scale.set(1, 0.8, 1);
  for (const x of [-0.15, 0.15]) add(g, ball(0.06, 8), '#4a4658', x, 0.9, z + 0.42).scale.set(0.8, 1.4, 0.5);
  add(g, cyl(0.24, 0.2, 0.14, 6), '#e8c84a', 0, 1.24, z);
  for (let i = 0; i < 6; i++) add(g, cone(0.05, 0.14, 4), '#e8c84a', Math.cos((i / 6) * 6.28) * 0.2, 1.37, z + Math.sin((i / 6) * 6.28) * 0.2);
  return g;
};
B.dragon_skull = () => {
  const g = new THREE.Group();
  const bone = '#e8e0c8';
  const z = -0.5;
  add(g, ball(0.42, 12), bone, -0.25, 0.42, z).scale.set(1.1, 0.85, 1);
  add(g, box(0.85, 0.26, 0.42), bone, 0.45, 0.4, z);
  add(g, box(0.75, 0.12, 0.36), '#d0c8b0', 0.42, 0.13, z, 0, 0, -0.08);
  for (const s of [-1, 1]) {
    add(g, ball(0.12, 10), '#2a1c14', -0.05, 0.52, z + 0.33 * s);
    add(g, ball(0.045, 6), glow('#ff7a30'), 0.0, 0.52, z + 0.42 * s);
    add(g, cone(0.09, 0.6, 6), '#b8a888', -0.62, 0.8, z + 0.24 * s, 0.25 * s, 0, 0.8);
    for (let i = 0; i < 5; i++) add(g, cone(0.035, 0.13, 4), '#ffffff', 0.12 + i * 0.17, 0.23, z + 0.17 * s, Math.PI);
  }
  return g;
};

// ---------------------------------------------------------------- secrets and their trophies

B.glitter = () => {
  const g = new THREE.Group();
  const stars = [0, 1, 2, 3, 4].map((i) => add(g, new THREE.OctahedronGeometry(0.06, 0), glow(i % 2 ? '#ffffff' : '#ffe680'), Math.cos(i * 1.3) * 0.28, 0.2, -0.2 + Math.sin(i * 1.3) * 0.28));
  tickAll(g, (t) =>
    stars.forEach((s, i) => {
      const k = (t * 0.7 + i * 0.2) % 1;
      s.position.y = 0.08 + k * 0.75;
      s.scale.setScalar(Math.sin(k * Math.PI) * 1.2 + 0.01);
      s.rotation.y = t * 4;
    }),
  );
  return g;
};
const plinth = (g: THREE.Group, w: number, color = '#8a8698') => {
  add(g, box(w, 0.34, w * 0.8), color, 0, 0.17, -0.42);
  add(g, box(w + 0.1, 0.08, w * 0.8 + 0.1), shadeHexText(color), 0, 0.38, -0.42);
};
const shadeHexText = (c: string) => '#' + shadeHex(c, 0.2).getHexString();
B.toad_statue = () => {
  const g = new THREE.Group();
  plinth(g, 1.05);
  const z = -0.42;
  add(g, ball(0.42, 14), '#5a7a4a', 0, 0.72, z).scale.set(1.1, 0.75, 1);
  add(g, ball(0.3, 12), '#a8b880', 0, 0.64, z + 0.18).scale.set(1.1, 0.7, 0.9);
  for (const s of [-1, 1]) {
    add(g, ball(0.12, 10), '#e8d060', 0.24 * s, 1.0, z + 0.22);
    add(g, box(0.1, 0.03, 0.03), '#1a1420', 0.24 * s, 1.0, z + 0.34);
    add(g, ball(0.12, 8), '#4a6a3a', 0.42 * s, 0.5, z + 0.25).scale.y = 0.5;
  }
  add(g, cyl(0.15, 0.13, 0.1, 6), '#e8c84a', 0, 1.12, z);
  return g;
};
B.moon_antlers = () => {
  const g = new THREE.Group();
  plinth(g, 0.8);
  const z = -0.42;
  for (const s of [-1, 1]) {
    for (const [x, y, len, rz] of [[0.12, 0.72, 0.65, -0.35], [0.33, 1.15, 0.5, -0.3], [0.4, 0.88, 0.4, -1.1], [0.14, 1.2, 0.42, 0.3]] as const) add(g, cyl(0.02, 0.035, len, 6), glow('#9fd0ff'), x * s, y, z, 0, 0, rz * s);
  }
  const moon = add(g, ball(0.14, 14), glow('#f4f8ff'), 0, 1.35, z);
  add(g, ball(0.28, 14), glow('#9fd0ff', 0.2), 0, 1.35, z);
  tickAll(g, (t) => (moon.position.y = 1.35 + Math.sin(t * 1.4) * 0.06));
  return g;
};
B.prism_lamp = () => {
  const g = new THREE.Group();
  plinth(g, 0.6, '#6a7a9a');
  const colors = ['#ff7a30', '#ffd860', '#7be09a', '#4aa8ff', '#c890ff'];
  const turn = new THREE.Group();
  turn.position.set(0, 1.05, -0.42);
  g.add(turn);
  colors.forEach((c, i) => {
    const a = (i / 5) * Math.PI * 2;
    add(turn, new THREE.OctahedronGeometry(0.13, 0), glow(c), Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2).scale.y = 2;
  });
  add(turn, ball(0.45, 12), glow('#e8d8ff', 0.16), 0, 0, 0);
  tickAll(g, (t) => {
    turn.rotation.y = t * 0.9;
    turn.position.y = 1.05 + Math.sin(t * 1.7) * 0.05;
  });
  return g;
};
B.gold_slime_statue = () => {
  const g = new THREE.Group();
  plinth(g, 0.8, '#8a5a3a');
  const z = -0.42;
  add(g, ball(0.34, 16), '#f0b830', 0, 0.68, z).scale.y = 0.8;
  add(g, ball(0.08, 8), glow('#fff4c0'), -0.12, 0.86, z + 0.16);
  for (const s of [-1, 1]) add(g, ball(0.04, 8), '#5a3a10', 0.11 * s, 0.7, z + 0.32).scale.y = 1.4;
  return g;
};

/** a cooking pot hanging over a small fire */
B.cookpot = () => {
  const g = new THREE.Group();
  const z = -0.35;
  for (const x of [-0.6, 0.6]) add(g, cyl(0.04, 0.05, 1.3, 6), '#6b4423', x, 0.65, z);
  add(g, cyl(0.035, 0.035, 1.35, 6), '#6b4423', 0, 1.25, z, 0, 0, Math.PI / 2);
  add(g, cyl(0.015, 0.015, 0.35, 4), '#8d8d99', 0, 1.08, z);
  add(g, new THREE.SphereGeometry(0.36, 14, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), toon('#3a3a48', { side: THREE.DoubleSide }), 0, 0.72, z);
  add(g, new THREE.TorusGeometry(0.32, 0.035, 6, 20), '#5a5a68', 0, 0.88, z, Math.PI / 2);
  const soup = add(g, new THREE.CircleGeometry(0.31, 18), '#e8a050', 0, 0.84, z, -Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(g, faceted(new THREE.DodecahedronGeometry(0.1, 0)), '#7a7484', Math.cos(a) * 0.36, 0.06, z + Math.sin(a) * 0.36);
  }
  flame(g, 0, 0.05, z, 0.9);
  const steam = [0, 1, 2].map((i) => add(g, ball(0.08, 7), glow('#ffffff', 0.3), 0, 1, z + i * 0.01));
  tickAll(g, (t) => {
    soup.position.y = 0.84 + Math.sin(t * 5) * 0.008;
    steam.forEach((s, i) => {
      const k = (t * 0.5 + i / 3) % 1;
      s.position.set(Math.sin(t * 2 + i * 2) * 0.1, 0.9 + k * 0.9, z);
      s.scale.setScalar((0.5 + k) * (1 - k * k));
    });
  });
  return g;
};

// ---------------------------------------------------------------- the Fairground

/** the football: a round slime that enjoys it. It rolls the way it moves. */
B.slimeball = () => {
  const g = new THREE.Group();
  const roll = new THREE.Group();
  roll.position.y = 0.4;
  g.add(roll);
  add(roll, ball(0.4, 18), '#5fd48c', 0, 0, 0);
  for (const x of [-0.14, 0.14]) {
    add(roll, ball(0.065, 8), '#1a1420', x, 0.1, 0.36);
    add(roll, ball(0.022, 6), '#ffffff', x + 0.02, 0.13, 0.415);
  }
  add(roll, new THREE.TorusGeometry(0.1, 0.022, 6, 12, Math.PI), '#1a1420', 0, -0.02, 0.385, 0.1, 0, Math.PI);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.6;
    add(roll, ball(0.09, 8), '#3aa868', Math.cos(a) * 0.33, Math.sin(a) * 0.33 * (i % 2 ? 1 : 0.7), -0.17);
  }
  const axis = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  let last: { x: number; z: number } | null = null;
  tickAll(g, () => {
    const { x, z } = g.position;
    const dx = last ? x - last.x : 0;
    const dz = last ? z - last.z : 0;
    last = { x, z };
    const d = Math.hypot(dx, dz);
    if (d > 2) roll.quaternion.identity(); // back to the middle, looking at you
    else if (d > 0.0005) roll.quaternion.premultiply(turn.setFromAxisAngle(axis.set(dz / d, 0, -dx / d), d / 0.4));
  });
  return g;
};

/** origin: the post in front; the goal goes 4 tiles back. side: where the net is */
const footballGoal = (side: number) => () => {
  const g = new THREE.Group();
  const long = 3.9;
  const front = -side * 0.5;
  const back = side * 0.5;
  for (const z of [-0.1, -long]) {
    add(g, cyl(0.07, 0.07, 1.5, 8), '#ffffff', front, 0.75, z);
    add(g, cyl(0.04, 0.04, 1, 6), '#d0d4dc', back, 0.5, z);
  }
  add(g, cyl(0.07, 0.07, long - 0.1, 8), '#ffffff', front, 1.5, -long / 2 - 0.05, Math.PI / 2);
  add(g, cyl(0.04, 0.04, long - 0.1, 6), '#d0d4dc', back, 1, -long / 2 - 0.05, Math.PI / 2);
  const net = glow('#ffffff', 0.45);
  const thin = 0.018;
  for (let i = 0; i <= 13; i++) {
    const z = -0.1 - (i * (long - 0.1)) / 13;
    add(g, box(thin, 1, thin), net, back, 0.5, z);
    add(g, box(1.12, thin, thin), net, 0, 1.25, z, 0, 0, -side * 0.46);
  }
  for (let i = 1; i <= 4; i++) {
    add(g, box(thin, thin, long - 0.1), net, back, i * 0.22, -long / 2 - 0.05);
    add(g, box(thin, thin, long - 0.1), net, front + side * i * 0.2, 1.5 - i * 0.1, -long / 2 - 0.05);
  }
  return g;
};
B.goal_left = footballGoal(-1);
B.goal_right = footballGoal(1);

B.hay = () => {
  const g = new THREE.Group();
  add(g, box(0.98, 0.55, 0.6), '#e0b450', 0, 0.28, -0.3);
  for (const x of [-0.27, 0.27]) add(g, box(0.05, 0.57, 0.62), '#8a4a2a', x, 0.28, -0.3);
  return g;
};

B.fairflag = () => {
  const g = new THREE.Group();
  add(g, cyl(0.045, 0.06, 2.6, 8), '#f0e8d8', 0, 1.3, -0.1);
  add(g, ball(0.09, 8), '#ffd860', 0, 2.64, -0.1);
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.95, -0.28), new THREE.Vector2(0, -0.56)]);
  const cloth = new THREE.Group();
  cloth.position.set(0.04, 2.5, -0.1);
  g.add(cloth);
  add(cloth, new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }), '#e0404a', 0, 0, 0);
  tickAll(g, (t) => {
    cloth.rotation.y = Math.sin(t * 2.2 + g.position.x) * 0.3 - 0.2;
  });
  return g;
};

/** the float of the fishing rod, with rings on the water */
B.bobber = () => {
  const g = new THREE.Group();
  const f = new THREE.Group();
  g.add(f);
  add(f, ball(0.11, 10), '#ffffff', 0, 0.02, 0);
  add(f, new THREE.SphereGeometry(0.115, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#e0404a', 0, 0.03, 0);
  add(f, cyl(0.012, 0.012, 0.16, 4), '#1a1420', 0, 0.2, 0);
  const ring = add(g, new THREE.TorusGeometry(0.2, 0.012, 4, 24), glow('#ffffff', 0.5), 0, -0.02, 0, Math.PI / 2);
  tickAll(g, (t) => {
    f.position.y = Math.sin(t * 3) * 0.03;
    f.rotation.z = Math.sin(t * 2) * 0.15;
    ring.scale.setScalar(0.8 + ((t * 0.7) % 1) * 1.2);
  });
  return g;
};

/** Biscuit, Tobin's cat: round, orange, tail up */
B.lost_cat = () => {
  const g = new THREE.Group();
  const cat = new THREE.Group();
  cat.position.z = -0.2;
  g.add(cat);
  const fur = '#e8903a';
  add(cat, ball(0.24), fur, 0, 0.26, -0.08).scale.set(0.9, 0.85, 1.25);
  for (const z of [-0.2, -0.05]) add(cat, new THREE.TorusGeometry(0.2, 0.025, 5, 14), '#c8702a', 0, 0.28, z);
  add(cat, ball(0.17), fur, 0, 0.45, 0.2);
  for (const s of [-1, 1]) {
    add(cat, cone(0.06, 0.14, 4), fur, 0.1 * s, 0.62, 0.2);
    add(cat, ball(0.03, 6), '#2a1c14', 0.07 * s, 0.48, 0.35);
    add(cat, ball(0.05, 6), '#fff0d8', 0.09 * s, 0.05, 0.12);
    add(cat, ball(0.05, 6), '#fff0d8', 0.09 * s, 0.05, -0.24);
  }
  add(cat, ball(0.02, 5), '#ff8a9a', 0, 0.43, 0.37);
  const tail = new THREE.Group();
  tail.position.set(0, 0.35, -0.34);
  add(tail, cyl(0.04, 0.05, 0.4, 6), fur, 0, 0.18, 0);
  add(tail, ball(0.055, 6), '#fff0d8', 0, 0.4, 0);
  cat.add(tail);
  tickAll(g, (t) => {
    tail.rotation.z = Math.sin(t * 2.5) * 0.4;
    cat.scale.y = 1 + Math.sin(t * 3) * 0.03;
  });
  return g;
};

B.lost_flute = () => {
  const g = new THREE.Group();
  const flute = add(g, cyl(0.05, 0.05, 0.8, 8), '#b08050', 0, 0.12, -0.2, 0, 0.3, Math.PI / 2);
  for (const y of [-0.15, 0, 0.15]) add(flute, ball(0.022, 5), '#4a2f18', 0.045, y, 0.02);
  const spark = add(g, new THREE.OctahedronGeometry(0.09, 0), glow('#ffe680'), 0, 0.6, -0.2);
  tickAll(g, (t) => {
    spark.rotation.y = t * 2;
    spark.position.y = 0.6 + Math.sin(t * 3) * 0.08;
  });
  return g;
};

/** a flower to pick, with a little sparkle so you can see it from afar */
B.wildflower = () => {
  const g = new THREE.Group();
  add(g, cyl(0.02, 0.03, 0.42, 5), '#3f8a46', 0, 0.21, -0.1);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(g, ball(0.08, 7), '#e070d0', Math.cos(a) * 0.1, 0.45, -0.1 + Math.sin(a) * 0.1).scale.y = 0.5;
  }
  add(g, ball(0.06, 7), '#ffe680', 0, 0.47, -0.1);
  const spark = add(g, new THREE.OctahedronGeometry(0.05, 0), glow('#ffffff'), 0, 0.75, -0.1);
  tickAll(g, (t) => {
    spark.position.y = 0.75 + Math.sin(t * 3) * 0.06;
    spark.rotation.y = t * 3;
  });
  return g;
};

function noticeBoard(ranking: boolean): THREE.Group {
  const g = new THREE.Group();
  for (const x of [-0.6, 0.6]) add(g, box(0.1, 1.5, 0.1), '#6b4423', x, 0.75, -0.2);
  add(g, box(1.4, 0.9, 0.08), '#8a5a3a', 0, 1.05, -0.18);
  if (ranking) {
    for (let i = 0; i < 5; i++) add(g, box(1.0 - i * 0.12, 0.06, 0.02), '#fff4d6', -0.1 + i * 0.06, 1.35 - i * 0.14, -0.13);
  } else {
    [[-0.35, 1.2], [0.1, 1.25], [0.4, 0.95], [-0.25, 0.85]].forEach(([x, y]) => add(g, box(0.3, 0.32, 0.02), '#fff4d6', x, y, -0.13, 0, 0, x * 0.2));
  }
  add(g, box(1.55, 0.12, 0.2), '#6b4423', 0, 1.56, -0.18);
  return g;
}

/** A 3D model for this 2D object (and frame), or null when there is none. */
export function buildModel(key: string, frame: string): THREE.Group | null {
  const b = B[key];
  return b ? b(frame) : null;
}

export function hasModel(key: string): boolean {
  return key in B;
}
