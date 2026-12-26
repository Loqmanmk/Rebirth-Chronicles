import * as THREE from 'three';
import type { HatId } from '../items/hats';
import { buildHat } from './hats';
import { faceted, OUTLINE } from './models';

/**
 * 3D monsters and bosses, built in code with the colours of their 2D art.
 * Each monster has its own materials, so it can flash white when hit and fade
 * when it dies without changing the others.
 * Sizes are in tiles (1 = 16 pixels of the 2D art), before the monster's scale.
 */

export interface MonsterRig {
  root: THREE.Group;
  /** moves the body: t = time in seconds, walk = distance walked (phase), moving = walking now */
  animate: (t: number, walk: number, moving: boolean) => void;
  mats: THREE.MeshToonMaterial[];
  /** glowing parts keep their colour when the monster flashes */
  base: THREE.Color[];
  /** how high it floats above the ground (flying monsters) */
  hover: number;
  /** pets: put a hat on (null: none) */
  wear?: (hat: HatId | null) => void;
}

/** A pet that can wear a hat. at: the top of the head, as seen from `head`; under: hidden by the hat. */
function withHat(rig: MonsterRig, head: THREE.Object3D, at: { y: number; z: number; size: number; tilt?: number }, under: THREE.Object3D[] = []): MonsterRig {
  let on: HatId | null = null;
  let hat: THREE.Group | null = null;
  const { animate } = rig;
  rig.wear = (want) => {
    if (want === on) return;
    on = want;
    if (hat) head.remove(hat);
    hat = want ? buildHat(want) : null;
    for (const o of under) o.visible = !hat;
    if (!hat) return;
    hat.position.set(0, at.y, at.z);
    hat.rotation.x = at.tilt ?? 0;
    hat.scale.setScalar(at.size);
    head.add(hat);
  };
  rig.animate = (t, walk, moving) => {
    animate(t, walk, moving);
    (hat?.userData.tick as ((t: number) => void) | undefined)?.(t);
  };
  return rig;
}

const gradient = (() => {
  const t = new THREE.DataTexture(new Uint8Array([110, 185, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

class Kit {
  readonly root = new THREE.Group();
  readonly mats: THREE.MeshToonMaterial[] = [];
  readonly base: THREE.Color[] = [];
  private cache = new Map<string, THREE.MeshToonMaterial>();

  mat(color: string, glow = 0): THREE.MeshToonMaterial {
    const key = color + glow;
    let m = this.cache.get(key);
    if (!m) {
      const c = new THREE.Color(color);
      m = new THREE.MeshToonMaterial({ color: c, gradientMap: gradient, emissive: c.clone().multiplyScalar(glow) });
      this.cache.set(key, m);
      this.mats.push(m);
      this.base.push(m.emissive.clone());
    }
    return m;
  }

  /** add a part: geometry, colour (glow 0..1), position, rotation */
  part(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    glow = 0,
  ): THREE.Mesh {
    const m = new THREE.Mesh(geo, this.mat(color, glow));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = glow < 0.8;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  pivot(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }

  /** eyes that glow */
  eyes(parent: THREE.Object3D, color: string, x: number, y: number, z: number, r = 0.05): void {
    for (const s of [-1, 1]) this.part(parent, ball(r, 8), color, x * s, y, z, 0, 0, 0, 1);
  }

  /** ink outlines on the big parts */
  outline(thickness = 0.025): void {
    const list: THREE.Mesh[] = [];
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.material === OUTLINE) return;
      const mat = o.material as THREE.Material;
      if (mat.side === THREE.DoubleSide || mat.transparent) return; // wings and ghosts
      list.push(o);
    });
    for (const m of list) {
      m.geometry.computeBoundingSphere();
      const r = m.geometry.boundingSphere?.radius ?? 1;
      if (r < 0.1) continue;
      const shell = new THREE.Mesh(m.geometry, OUTLINE);
      shell.scale.setScalar(1 + thickness / r);
      m.add(shell);
    }
  }

  done(animate: MonsterRig['animate'], hover = 0): MonsterRig {
    this.outline();
    return { root: this.root, animate, mats: this.mats, base: this.base, hover };
  }
}

const ball = (r: number, seg = 12) => new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2));
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt: number, rb: number, h: number, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
const cone = (r: number, h: number, seg = 8) => new THREE.ConeGeometry(r, h, seg);
const capsule = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 4, 10);

/** a flat wing: a triangle-like membrane, pivoting at the body */
function wing(k: Kit, parent: THREE.Object3D, side: number, color: string, span: number, depth: number): THREE.Group {
  const p = k.pivot(parent, 0.12 * side, 0, 0);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(span * side, depth * 0.35);
  shape.lineTo(span * 0.8 * side, -depth * 0.4);
  shape.lineTo(span * 0.45 * side, -depth * 0.2);
  shape.lineTo(span * 0.3 * side, -depth * 0.55);
  shape.lineTo(0, -depth * 0.3);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, k.mat(color));
  m.material.side = THREE.DoubleSide;
  m.castShadow = true;
  p.add(m);
  return p;
}

/** four legs that walk (wolf, salamander, griffin, rockback) */
function legs(k: Kit, parent: THREE.Object3D, color: string, w: number, front: number, back: number, h: number, r = 0.06): THREE.Group[] {
  const out: THREE.Group[] = [];
  for (const z of [front, back]) {
    for (const s of [-1, 1]) {
      const p = k.pivot(parent, w * s, h, z);
      k.part(p, capsule(r, h * 0.7), color, 0, -h / 2, 0);
      out.push(p);
    }
  }
  return out;
}

function walkLegs(legList: THREE.Group[], walk: number, moving: boolean, amount = 0.7): void {
  legList.forEach((l, i) => {
    const phase = i === 0 || i === 3 ? 0 : Math.PI;
    l.rotation.x = moving ? Math.sin(walk + phase) * amount : 0;
  });
}

// ---------------------------------------------------------------- the monsters

type Build = () => MonsterRig;

const dummy: Build = () => {
  const k = new Kit();
  k.part(k.root, cyl(0.06, 0.08, 0.8, 6), '#8a5a3a', 0, 0.4, 0);
  const disc = k.pivot(k.root, 0, 0.85, 0.05);
  const rings = ['#e8e0d0', '#c84a3a', '#e8e0d0', '#c84a3a'];
  rings.forEach((c, i) => k.part(disc, cyl(0.42 - i * 0.1, 0.42 - i * 0.1, 0.06 + i * 0.01, 20), c, 0, 0, i * 0.005, Math.PI / 2));
  return k.done(() => undefined);
};

const bat: Build = () => {
  const k = new Kit();
  const body = k.pivot(k.root, 0, 0, 0);
  k.part(body, ball(0.2), '#4a3a6a', 0, 0, 0).scale.set(1, 0.9, 0.9);
  for (const s of [-1, 1]) k.part(body, cone(0.06, 0.18, 5), '#4a3a6a', 0.1 * s, 0.2, 0, 0, 0, -0.3 * s);
  k.eyes(body, '#ff4a4a', 0.07, 0.04, 0.17, 0.035);
  const wl = wing(k, body, -1, '#3a2a58', 0.55, 0.45);
  const wr = wing(k, body, 1, '#3a2a58', 0.55, 0.45);
  return k.done((t) => {
    const f = Math.sin(t * 22) * 0.7;
    wl.rotation.z = -f;
    wr.rotation.z = f;
    body.position.y = Math.sin(t * 5) * 0.06;
  }, 0.95);
};

const wisp = (color: string, core: string): Build => () => {
  const k = new Kit();
  const g = k.pivot(k.root, 0, 0, 0);
  const outer = k.part(g, ball(0.28, 14), color, 0, 0.1, 0, 0, 0, 0, 0.9);
  const tip = k.part(g, cone(0.2, 0.45, 10), color, 0, 0.42, -0.04, -0.2, 0, 0, 0.9);
  k.part(g, ball(0.17, 10), core, 0, 0.1, 0.1, 0, 0, 0, 1);
  for (const s of [-1, 1]) k.part(g, ball(0.035, 6), '#3a1a10', 0.07 * s, 0.13, 0.27);
  return k.done((t) => {
    const f = 1 + Math.sin(t * 14) * 0.08;
    outer.scale.set(f, 2 - f, f);
    tip.rotation.z = Math.sin(t * 9) * 0.25;
    g.position.y = Math.sin(t * 3) * 0.08;
  }, 0.8);
};

const sentinel = (stone: string, eye: string): Build => () => {
  const k = new Kit();
  const body = k.pivot(k.root, 0, 0, 0);
  const legL = k.pivot(body, -0.13, 0.45, 0);
  const legR = k.pivot(body, 0.13, 0.45, 0);
  for (const l of [legL, legR]) k.part(l, box(0.18, 0.45, 0.2), shade(stone, -0.15), 0, -0.22, 0);
  k.part(body, faceted(box(0.52, 0.5, 0.32)), stone, 0, 0.72, 0);
  k.part(body, box(0.3, 0.28, 0.28), stone, 0, 1.12, 0);
  k.part(body, box(0.22, 0.05, 0.02), eye, 0, 1.14, 0.15, 0, 0, 0, 1);
  const armL = k.pivot(body, -0.35, 0.92, 0);
  const armR = k.pivot(body, 0.35, 0.92, 0);
  for (const a of [armL, armR]) k.part(a, box(0.15, 0.48, 0.16), shade(stone, -0.08), 0, -0.22, 0);
  return k.done((t, walk, moving) => {
    const s = moving ? Math.sin(walk) * 0.5 : 0;
    legL.rotation.x = s;
    legR.rotation.x = -s;
    armL.rotation.x = -s * 0.7;
    armR.rotation.x = s * 0.7;
    body.position.y = moving ? Math.abs(Math.cos(walk)) * 0.04 : 0;
  });
};

const golemOf = (stone: string, dark: string, gems: string[]): Build => () => {
  const k = new Kit();
  const body = k.pivot(k.root, 0, 0, 0);
  const legL = k.pivot(body, -0.3, 0.7, 0);
  const legR = k.pivot(body, 0.3, 0.7, 0);
  for (const l of [legL, legR]) k.part(l, faceted(box(0.36, 0.7, 0.4)), dark, 0, -0.35, 0);
  k.part(body, faceted(new THREE.DodecahedronGeometry(0.62, 0)), stone, 0, 1.15, 0).scale.set(1.15, 0.9, 0.8);
  k.part(body, new THREE.OctahedronGeometry(0.16, 0), gems[0], 0, 1.2, 0.48, 0, 0, 0, 0.9);
  k.part(body, faceted(box(0.42, 0.36, 0.38)), stone, 0, 1.8, 0.05);
  k.part(body, box(0.3, 0.06, 0.02), gems[1], 0, 1.82, 0.25, 0, 0, 0, 1);
  const armL = k.pivot(body, -0.78, 1.45, 0);
  const armR = k.pivot(body, 0.78, 1.45, 0);
  for (const [a, s] of [[armL, -1], [armR, 1]] as const) {
    k.part(a, faceted(box(0.34, 0.85, 0.36)), stone, 0, -0.42, 0);
    k.part(a, faceted(new THREE.DodecahedronGeometry(0.26, 0)), dark, 0, -0.9, 0.04);
    k.part(a, new THREE.OctahedronGeometry(0.14, 0), gems[s < 0 ? 2 : 3], 0.1 * s, 0.18, 0, 0, 0, 0.4 * s, 0.8).scale.set(0.8, 1.8, 0.8);
  }
  return k.done((t, walk, moving) => {
    const s = moving ? Math.sin(walk * 0.7) * 0.35 : 0;
    legL.rotation.x = s;
    legR.rotation.x = -s;
    armL.rotation.x = -s + Math.sin(t * 1.5) * 0.05;
    armR.rotation.x = s - Math.sin(t * 1.5) * 0.05;
    body.position.y = Math.sin(t * 1.6) * 0.02;
  });
};

/** Old Mossback: a giant toad with a garden on its back */
const mossback: Build = () => {
  const k = new Kit();
  const skin = '#4a6a3a';
  const body = k.pivot(k.root, 0, 0, 0);
  k.part(body, ball(0.95, 18), skin, 0, 0.72, 0).scale.set(1.15, 0.72, 1);
  k.part(body, ball(0.72, 16), '#b8c088', 0, 0.55, 0.36).scale.set(1.1, 0.7, 0.9);
  k.part(body, box(1.25, 0.04, 0.05), '#2a3a20', 0, 0.68, 0.97);
  const moss = ['#5f9a4a', '#6fae52', '#528a42'];
  [[-0.4, 1.32, -0.2, 0.42], [0.35, 1.36, -0.1, 0.4], [0, 1.4, -0.5, 0.45], [0, 1.3, 0.2, 0.3]].forEach(([x, y, z, r], i) =>
    k.part(body, faceted(new THREE.IcosahedronGeometry(r, 1)), moss[i % 3], x, y, z).scale.y = 0.55,
  );
  for (let i = 0; i < 7; i++) k.part(body, ball(0.07, 7), i % 2 ? '#ff9ac0' : '#ffe680', Math.cos(i * 2.4) * 0.5, 1.58 + (i % 3) * 0.03, -0.15 + Math.sin(i * 2.4) * 0.4);
  for (const s of [-1, 1]) {
    k.part(body, ball(0.25, 12), skin, 0.55 * s, 1.2, 0.55);
    k.part(body, ball(0.2, 12), '#e8d060', 0.57 * s, 1.24, 0.66, 0, 0, 0, 0.4);
    k.part(body, box(0.2, 0.07, 0.04), '#1a1420', 0.58 * s, 1.24, 0.86);
    k.part(body, capsule(0.17, 0.4), '#3a5a2e', 0.85 * s, 0.32, 0.55, 0, 0, 0.35 * s);
    k.part(body, ball(0.22, 10), '#3a5a2e', 0.98 * s, 0.1, 0.72).scale.set(1.2, 0.45, 1.4);
    k.part(body, ball(0.45, 12), '#3a5a2e', 0.95 * s, 0.42, -0.35).scale.set(0.7, 0.9, 1.1);
  }
  const crown = k.pivot(body, 0, 1.75, 0.1);
  k.part(crown, cyl(0.3, 0.26, 0.16, 6), '#e8c84a', 0, 0, 0, 0, 0, 0, 0.3);
  for (let i = 0; i < 6; i++) k.part(crown, cone(0.06, 0.18, 4), '#e8c84a', Math.cos((i / 6) * 6.28) * 0.25, 0.15, Math.sin((i / 6) * 6.28) * 0.25, 0, 0, 0, 0.3);
  return k.done((t, walk, moving) => {
    const hop = moving ? Math.abs(Math.sin(walk * 0.45)) : 0;
    body.position.y = hop * 0.45;
    const puff = 1 + Math.sin(t * 2.2) * 0.03 - (moving ? (0.3 - hop * 0.3) * 0.3 : 0);
    body.scale.set(1 / Math.sqrt(puff), puff, 1 / Math.sqrt(puff));
  });
};

/** Moonhorn: a white stag with moonlight in its antlers */
const moonhorn: Build = () => {
  const k = new Kit();
  const fur = '#e0e6f4';
  const moon = '#9fd0ff';
  const body = k.pivot(k.root, 0, 0, 0);
  k.part(body, capsule(0.33, 0.75), fur, 0, 1.15, 0, Math.PI / 2);
  k.part(body, ball(0.36), '#ffffff', 0, 1.2, 0.4);
  const neck = k.pivot(body, 0, 1.35, 0.55);
  k.part(neck, capsule(0.17, 0.5), fur, 0, 0.25, 0.1, 0.4);
  const head = k.pivot(neck, 0, 0.62, 0.28);
  k.part(head, ball(0.2), '#f0f4ff', 0, 0, 0).scale.set(0.9, 0.95, 1.2);
  k.part(head, capsule(0.1, 0.16), '#f0f4ff', 0, -0.05, 0.25, Math.PI / 2);
  k.part(head, ball(0.045, 6), '#4a5470', 0, -0.03, 0.42);
  k.eyes(head, '#5a90ff', 0.13, 0.05, 0.13, 0.04);
  for (const s of [-1, 1]) {
    k.part(head, cone(0.07, 0.22, 5), fur, 0.2 * s, 0.1, -0.08, 0, 0, -1.2 * s);
    const horn = k.pivot(head, 0.1 * s, 0.16, -0.05);
    const branch = (x: number, y: number, z: number, len: number, rz: number, r = 0.035) => k.part(horn, cyl(r * 0.6, r, len, 6), moon, x * s, y, z, 0, 0, rz * s, 0.9);
    branch(0.12, 0.25, 0, 0.6, -0.45, 0.045);
    branch(0.36, 0.62, 0, 0.55, -0.35);
    branch(0.42, 0.36, 0.02, 0.4, -1.1);
    branch(0.14, 0.7, 0, 0.42, 0.35);
    branch(0.62, 0.72, 0, 0.35, -0.9);
    k.part(horn, ball(0.07, 8), '#ffffff', 0.47 * s, 0.92, 0, 0, 0, 0, 1);
  }
  k.part(head, ball(0.13, 12), '#f4f8ff', 0, 0.75, -0.05, 0, 0, 0, 1);
  k.part(body, ball(0.14), '#ffffff', 0, 1.35, -0.68);
  const l = legs(k, body, '#c4cce0', 0.2, 0.42, -0.42, 0.95, 0.065);
  return k.done((t, walk, moving) => {
    walkLegs(l, walk * 1.2, moving, 0.75);
    body.position.y = moving ? Math.abs(Math.sin(walk * 1.2)) * 0.08 : 0;
    neck.rotation.x = moving ? 0.15 : Math.sin(t * 0.9) * 0.08;
  });
};

const wolf: Build = () => {
  const k = new Kit();
  const fur = '#6d6878';
  const body = k.pivot(k.root, 0, 0, 0);
  k.part(body, capsule(0.2, 0.5), fur, 0, 0.5, 0, Math.PI / 2).scale.set(1, 1, 0.9);
  const head = k.pivot(body, 0, 0.66, 0.42);
  k.part(head, ball(0.17), fur, 0, 0, 0);
  k.part(head, box(0.12, 0.1, 0.2), shade(fur, 0.15), 0, -0.04, 0.16);
  k.part(head, ball(0.03, 6), '#1a1420', 0, -0.01, 0.27);
  for (const s of [-1, 1]) k.part(head, cone(0.06, 0.15, 4), fur, 0.09 * s, 0.17, -0.02);
  k.eyes(head, '#ffd34a', 0.07, 0.04, 0.13, 0.025);
  const tail = k.pivot(body, 0, 0.58, -0.42);
  k.part(tail, capsule(0.05, 0.3), shade(fur, 0.1), 0, 0, -0.15, -1.0);
  const l = legs(k, body, shade(fur, -0.12), 0.11, 0.25, -0.25, 0.38, 0.055);
  return k.done((t, walk, moving) => {
    walkLegs(l, walk * 1.3, moving, 0.8);
    tail.rotation.y = Math.sin(t * 6) * 0.3;
    body.position.y = moving ? Math.abs(Math.sin(walk * 1.3)) * 0.05 : 0;
    head.rotation.x = moving ? 0.1 : Math.sin(t * 1.5) * 0.08;
  });
};

const thornling: Build = () => {
  const k = new Kit();
  const body = k.pivot(k.root, 0, 0, 0);
  k.part(body, faceted(new THREE.IcosahedronGeometry(0.36, 1)), '#2f6a3a', 0, 0.48, 0);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    const y = 0.48 + Math.sin(i * 1.7) * 0.25;
    k.part(body, cone(0.04, 0.2, 4), '#c8d878', Math.cos(a) * 0.33, y, Math.sin(a) * 0.33, Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2);
  }
  k.eyes(body, '#ff4a3a', 0.11, 0.55, 0.32, 0.045);
  const legL = k.pivot(body, -0.12, 0.15, 0);
  const legR = k.pivot(body, 0.12, 0.15, 0);
  for (const l of [legL, legR]) k.part(l, capsule(0.05, 0.12), '#4a3a26', 0, -0.06, 0);
  return k.done((t, walk, moving) => {
    const s = moving ? Math.sin(walk * 1.4) * 0.6 : 0;
    legL.rotation.x = s;
    legR.rotation.x = -s;
    body.rotation.z = Math.sin(t * 3) * 0.06;
  });
};

const salamander: Build = () => {
  const k = new Kit();
  const skin = '#d0602a';
  const body = k.pivot(k.root, 0, 0, 0);
  k.part(body, capsule(0.14, 0.45), skin, 0, 0.22, 0, Math.PI / 2).scale.set(1.2, 1, 0.8);
  for (let i = 0; i < 4; i++) k.part(body, ball(0.04, 6), '#ffd34a', -0.06 + (i % 2) * 0.12, 0.34, -0.2 + i * 0.13, 0, 0, 0, 0.6);
  const head = k.pivot(body, 0, 0.25, 0.38);
  k.part(head, ball(0.13), skin, 0, 0, 0).scale.set(1, 0.75, 1.3);
  k.eyes(head, '#ffe68a', 0.08, 0.06, 0.06, 0.03);
  const tail = k.pivot(body, 0, 0.2, -0.36);
  k.part(tail, cone(0.1, 0.5, 8), skin, 0, 0, -0.25, -Math.PI / 2);
  const l = legs(k, body, shade(skin, -0.2), 0.17, 0.18, -0.18, 0.18, 0.04);
  l.forEach((p) => (p.rotation.z = p.position.x > 0 ? -0.6 : 0.6));
  return k.done((t, walk, moving) => {
    walkLegs(l, walk * 1.6, moving, 0.6);
    tail.rotation.y = Math.sin(walk * 1.6 + t) * 0.4;
    body.rotation.y = moving ? Math.sin(walk * 1.6) * 0.1 : 0;
  });
};

const rockback: Build = () => {
  const k = new Kit();
  const body = k.pivot(k.root, 0, 0, 0);
  k.part(body, faceted(new THREE.SphereGeometry(0.5, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2)), '#5d5262', 0, 0.28, 0);
  k.part(body, faceted(new THREE.DodecahedronGeometry(0.16, 0)), '#7a6c7c', 0.15, 0.72, -0.05);
  k.part(body, faceted(new THREE.DodecahedronGeometry(0.12, 0)), '#7a6c7c', -0.18, 0.66, 0.1);
  k.part(body, cyl(0.48, 0.5, 0.12, 9), '#3c343a', 0, 0.28, 0);
  const head = k.pivot(body, 0, 0.3, 0.45);
  k.part(head, ball(0.15), '#4f4554', 0, 0, 0);
  k.eyes(head, '#ff7a30', 0.07, 0.04, 0.12, 0.035);
  const l = legs(k, body, '#3c343a', 0.3, 0.22, -0.22, 0.25, 0.08);
  return k.done((t, walk, moving) => {
    walkLegs(l, walk, moving, 0.5);
    head.position.z = 0.45 + (moving ? 0.04 : Math.sin(t) * 0.02);
  });
};

const blightwood: Build = () => {
  const k = new Kit();
  const body = k.pivot(k.root, 0, 0, 0);
  k.part(body, cyl(0.38, 0.6, 1.3, 9), '#4a2a3a', 0, 0.65, 0);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + 0.4;
    k.part(body, cyl(0.06, 0.16, 0.6, 5), '#3a2030', Math.cos(a) * 0.5, 0.15, Math.sin(a) * 0.5, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
  }
  k.eyes(body, '#e040f0', 0.15, 0.95, 0.36, 0.07);
  k.part(body, box(0.3, 0.06, 0.05), '#1a0a14', 0, 0.72, 0.4);
  const crown = k.pivot(body, 0, 1.55, 0);
  const leaves = ['#4a2a5a', '#5a3a6a', '#3a2048'];
  [[0, 0.2, 0, 0.85], [0.6, 0, 0.1, 0.55], [-0.6, 0.05, -0.1, 0.6], [0.1, 0.55, -0.2, 0.55]].forEach(([x, y, z, r], i) =>
    k.part(crown, faceted(new THREE.IcosahedronGeometry(r, 1)), leaves[i % 3], x, y, z),
  );
  const armL = k.pivot(body, -0.4, 1.1, 0);
  const armR = k.pivot(body, 0.4, 1.1, 0);
  for (const [a, s] of [[armL, -1], [armR, 1]] as const) k.part(a, cyl(0.05, 0.1, 0.8, 5), '#3a2030', 0.35 * s, 0.1, 0.1, 0, 0, -1.1 * s);
  return k.done((t) => {
    crown.rotation.z = Math.sin(t * 1.2) * 0.06;
    armL.rotation.z = Math.sin(t * 2) * 0.25;
    armR.rotation.z = -Math.sin(t * 2 + 1) * 0.25;
  });
};

const wyrm = (skin: string, belly: string, wingColor: string): Build => () => {
  const k = new Kit();
  const body = k.pivot(k.root, 0, 0, 0);
  k.part(body, ball(0.5, 16), skin, 0, 0.55, 0).scale.set(0.9, 0.85, 1.25);
  k.part(body, ball(0.36, 14), belly, 0, 0.45, 0.22).scale.set(0.9, 0.85, 1.1);
  const neck = k.pivot(body, 0, 0.75, 0.45);
  k.part(neck, capsule(0.15, 0.3), skin, 0, 0.15, 0.1, 0.6);
  const head = k.pivot(neck, 0, 0.42, 0.28);
  k.part(head, ball(0.24, 12), skin, 0, 0, 0).scale.set(1, 0.85, 1.2);
  k.part(head, box(0.22, 0.12, 0.25), skin, 0, -0.06, 0.26);
  for (const s of [-1, 1]) k.part(head, cone(0.05, 0.3, 5), '#f0e0c0', 0.12 * s, 0.24, -0.1, -0.6, 0, -0.3 * s);
  k.eyes(head, '#ffe060', 0.1, 0.05, 0.17, 0.04);
  const wl = k.pivot(body, -0.35, 0.85, -0.05);
  const wr = k.pivot(body, 0.35, 0.85, -0.05);
  wl.add(wing(k, new THREE.Group(), -1, wingColor, 1.4, 1.0));
  wr.add(wing(k, new THREE.Group(), 1, wingColor, 1.4, 1.0));
  const tail = k.pivot(body, 0, 0.5, -0.55);
  k.part(tail, cone(0.18, 1.0, 8), skin, 0, 0, -0.45, -Math.PI / 2);
  const l = legs(k, body, shade(skin, -0.2), 0.3, 0.25, -0.25, 0.35, 0.09);
  return k.done((t) => {
    const f = Math.sin(t * 5) * 0.55;
    wl.rotation.z = 0.3 - f;
    wr.rotation.z = -0.3 + f;
    tail.rotation.y = Math.sin(t * 2) * 0.3;
    head.rotation.x = Math.sin(t * 1.5) * 0.1;
    body.position.y = Math.sin(t * 2.5) * 0.08;
    l.forEach((p, i) => (p.rotation.x = 0.4 + Math.sin(t * 2 + i) * 0.1));
  }, 0.7);
};

const shadeGhost: Build = () => {
  const k = new Kit();
  const g = k.pivot(k.root, 0, 0, 0);
  const color = '#a898d8';
  k.part(g, ball(0.32, 14), color, 0, 0.62, 0, 0, 0, 0, 0.35);
  const skirt = k.part(g, cyl(0.32, 0.4, 0.5, 12), color, 0, 0.35, 0, 0, 0, 0, 0.35);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.part(g, cone(0.1, 0.22, 5), color, Math.cos(a) * 0.32, 0.05, Math.sin(a) * 0.32, Math.PI, 0, 0, 0.35);
  }
  for (const s of [-1, 1]) k.part(g, ball(0.05, 8), '#2a1a3a', 0.11 * s, 0.68, 0.28).scale.set(1, 1.4, 0.5);
  for (const m of k.mats) {
    m.transparent = true;
    m.opacity = 0.82;
    m.userData.ghost = true;
  }
  return k.done((t) => {
    g.position.y = Math.sin(t * 2.4) * 0.1;
    skirt.rotation.y = t * 0.8;
  }, 0.5);
};

const voideye: Build = () => {
  const k = new Kit();
  const g = k.pivot(k.root, 0, 0, 0);
  k.part(g, ball(0.42, 18), '#f0e8f8', 0, 0.5, 0);
  const iris = k.pivot(g, 0, 0.5, 0);
  k.part(iris, cyl(0.2, 0.2, 0.06, 18), '#a040e0', 0, 0, 0.39, Math.PI / 2, 0, 0, 0.6);
  k.part(iris, cyl(0.09, 0.09, 0.07, 14), '#1a0a24', 0, 0, 0.41, Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.part(g, cone(0.06, 0.32, 5), '#6a2a8a', Math.cos(a) * 0.45, 0.5 + Math.sin(a) * 0.45, -0.1, 0, 0, a - Math.PI / 2);
  }
  return k.done((t) => {
    g.position.y = Math.sin(t * 2) * 0.08;
    iris.rotation.y = Math.sin(t * 0.9) * 0.25;
    iris.rotation.x = Math.cos(t * 1.3) * 0.15;
  }, 0.75);
};

const voidknight: Build = () => {
  const k = new Kit();
  const armor = '#4a3a5a';
  const body = k.pivot(k.root, 0, 0, 0);
  const legL = k.pivot(body, -0.14, 0.55, 0);
  const legR = k.pivot(body, 0.14, 0.55, 0);
  for (const l of [legL, legR]) k.part(l, box(0.2, 0.55, 0.22), shade(armor, -0.2), 0, -0.27, 0);
  k.part(body, box(0.55, 0.6, 0.35), armor, 0, 0.88, 0);
  k.part(body, box(0.7, 0.14, 0.4), shade(armor, 0.15), 0, 1.15, 0);
  k.part(body, box(0.36, 0.36, 0.36), armor, 0, 1.42, 0);
  k.part(body, box(0.26, 0.06, 0.02), '#e040f0', 0, 1.44, 0.19, 0, 0, 0, 1);
  k.part(body, cone(0.08, 0.3, 4), '#2a1a3a', 0, 1.72, -0.05);
  const armL = k.pivot(body, -0.36, 1.08, 0);
  const armR = k.pivot(body, 0.36, 1.08, 0);
  k.part(armL, box(0.16, 0.55, 0.18), shade(armor, -0.1), 0, -0.25, 0);
  k.part(armR, box(0.16, 0.55, 0.18), shade(armor, -0.1), 0, -0.25, 0);
  const sword = k.pivot(armR, 0, -0.5, 0.05);
  k.part(sword, box(0.07, 0.9, 0.03), '#2a1a3a', 0, 0, 0.35, Math.PI / 2);
  k.part(sword, box(0.03, 0.8, 0.035), '#a040e0', 0, 0, 0.37, Math.PI / 2, 0, 0, 0.7);
  return k.done((t, walk, moving) => {
    const s = moving ? Math.sin(walk) * 0.45 : 0;
    legL.rotation.x = s;
    legR.rotation.x = -s;
    armL.rotation.x = -s * 0.6;
    armR.rotation.x = -0.4 + s * 0.3;
  });
};

const hollow: Build = () => {
  const k = new Kit();
  const g = k.pivot(k.root, 0, 0, 0);
  k.part(g, cone(0.75, 2.1, 12), '#2a1a3a', 0, 1.05, 0);
  for (let i = 0; i < 4; i++) k.part(g, cyl(0.76 - i * 0.12, 0.8 - i * 0.12, 0.05, 12), '#3a2a50', 0, 0.3 + i * 0.4, 0);
  const head = k.pivot(g, 0, 2.2, 0);
  k.part(head, ball(0.32, 14), '#f4f0f8', 0, 0, 0).scale.set(0.95, 1.15, 0.95);
  for (const s of [-1, 1]) k.part(head, ball(0.07, 8), '#1a0a24', 0.11 * s, 0.05, 0.27).scale.set(1, 1.5, 0.5);
  k.part(head, box(0.05, 0.2, 0.05), '#a040e0', 0, -0.15, 0.3, 0, 0, 0, 0.8);
  const hands: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    k.part(g, capsule(0.08, 0.6), '#2a1a3a', 0.6 * s, 1.5, 0.1, 0, 0, 1.2 * s);
    hands.push(k.part(g, ball(0.13, 10), '#c040f0', 1.0 * s, 1.35, 0.15, 0, 0, 0, 0.9));
  }
  return k.done((t) => {
    g.position.y = Math.sin(t * 1.5) * 0.12;
    head.rotation.z = Math.sin(t * 0.7) * 0.1;
    hands.forEach((h, i) => (h.position.y = 1.35 + Math.sin(t * 3 + i * 2) * 0.12));
  }, 0.35);
};

const griffin: Build = () => {
  const k = new Kit();
  const fur = '#c8a050';
  const body = k.pivot(k.root, 0, 0, 0);
  k.part(body, capsule(0.22, 0.45), fur, 0, 0.55, 0, Math.PI / 2);
  const head = k.pivot(body, 0, 0.82, 0.38);
  k.part(head, ball(0.2), '#f4f0e8', 0, 0, 0);
  k.part(head, cone(0.07, 0.2, 6), '#e8902a', 0, -0.04, 0.22, Math.PI / 2);
  k.eyes(head, '#1a1420', 0.09, 0.05, 0.15, 0.03);
  const wl = k.pivot(body, -0.2, 0.75, 0.05);
  const wr = k.pivot(body, 0.2, 0.75, 0.05);
  wl.add(wing(k, new THREE.Group(), -1, '#f0e8d8', 1.0, 0.7));
  wr.add(wing(k, new THREE.Group(), 1, '#f0e8d8', 1.0, 0.7));
  const tail = k.pivot(body, 0, 0.6, -0.4);
  k.part(tail, capsule(0.04, 0.35), fur, 0, 0, -0.2, -1.2);
  const l = legs(k, body, shade(fur, -0.15), 0.13, 0.22, -0.22, 0.38, 0.06);
  return k.done((t) => {
    const f = Math.sin(t * 9) * 0.6;
    wl.rotation.z = 0.2 - f;
    wr.rotation.z = -0.2 + f;
    body.position.y = Math.sin(t * 4.5) * 0.06;
    l.forEach((p, i) => (p.rotation.x = 0.5 + Math.sin(t * 3 + i) * 0.15));
  }, 0.85);
};

function shade(hex: string, amount: number): string {
  const c = new THREE.Color(hex);
  if (amount >= 0) c.lerp(new THREE.Color(0xffffff), amount);
  else c.lerp(new THREE.Color(0x000000), -amount);
  return '#' + c.getHexString();
}

// ---------------------------------------------------------------- pets

const petFox: Build = () => {
  const k = new Kit();
  const fur = '#e88040';
  const body = k.pivot(k.root, 0, 0, 0);
  k.part(body, capsule(0.15, 0.28), fur, 0, 0.34, 0, Math.PI / 2);
  k.part(body, ball(0.11), '#fff4e4', 0, 0.29, 0.16);
  const head = k.pivot(body, 0, 0.52, 0.28);
  k.part(head, ball(0.19), fur, 0, 0, 0).scale.set(1.1, 0.95, 1);
  k.part(head, cone(0.08, 0.2, 7), '#fff4e4', 0, -0.05, 0.2, Math.PI / 2);
  k.part(head, ball(0.03, 6), '#1a1420', 0, -0.04, 0.3);
  for (const s of [-1, 1]) {
    k.part(head, cone(0.08, 0.2, 4), '#c8602a', 0.12 * s, 0.21, -0.02, 0, 0, -0.2 * s);
    k.part(head, ball(0.028, 6), '#1a1420', 0.08 * s, 0.03, 0.17);
  }
  const tail = k.pivot(body, 0, 0.4, -0.26);
  k.part(tail, capsule(0.1, 0.22), fur, 0, 0.1, -0.13, -0.9);
  k.part(tail, ball(0.1), '#fff4e4', 0, 0.23, -0.28);
  const l = legs(k, body, '#4a2a1a', 0.09, 0.15, -0.15, 0.24, 0.04);
  const rig = k.done((t, walk, moving) => {
    walkLegs(l, walk * 1.6, moving, 0.9);
    tail.rotation.y = Math.sin(t * (moving ? 9 : 4)) * 0.45;
    body.position.y = moving ? Math.abs(Math.sin(walk * 1.6)) * 0.07 : 0;
    head.rotation.z = moving ? 0 : Math.sin(t * 0.9) * 0.18;
  });
  return withHat(rig, head, { y: 0.155, z: 0.03, size: 0.95 });
};

const petSlime: Build = () => {
  const k = new Kit();
  const blob = k.pivot(k.root, 0, 0, 0);
  k.part(blob, ball(0.28, 16), '#7fd8c0', 0, 0.23, 0, 0, 0, 0, 0.15).scale.set(1, 0.82, 1);
  for (const s of [-1, 1]) {
    k.part(blob, ball(0.04, 8), '#1a1420', 0.09 * s, 0.27, 0.24).scale.set(0.8, 1.3, 0.5);
    k.part(blob, ball(0.035, 6), '#ff9ab0', 0.16 * s, 0.19, 0.21).scale.z = 0.4;
  }
  const stem = k.part(blob, cyl(0.015, 0.02, 0.14, 5), '#3f8a46', 0, 0.5, 0);
  const leaf = k.pivot(blob, 0, 0.56, 0);
  k.part(leaf, ball(0.09, 8), '#62b84a', 0.08, 0, 0).scale.set(1.3, 0.3, 0.8);
  const rig = k.done((t, walk, moving) => {
    const hop = moving ? Math.abs(Math.sin(walk * 0.9)) : 0;
    blob.position.y = hop * 0.22;
    const squash = moving ? 0.88 + hop * 0.25 : 1 + Math.sin(t * 4) * 0.05;
    blob.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    leaf.rotation.z = Math.sin(t * 5) * 0.25;
  });
  return withHat(rig, blob, { y: 0.425, z: 0, size: 1.15 }, [stem, leaf]);
};

const petOwl: Build = () => {
  const k = new Kit();
  const body = k.pivot(k.root, 0, 0, 0);
  k.part(body, ball(0.24, 14), '#8a7ac0', 0, 0.3, 0).scale.set(1, 1.2, 0.95);
  k.part(body, ball(0.18), '#d8ccf4', 0, 0.24, 0.1).scale.set(0.9, 1.1, 0.8);
  for (const s of [-1, 1]) {
    k.part(body, cone(0.06, 0.16, 4), '#6a5a9a', 0.14 * s, 0.6, 0, 0, 0, -0.3 * s);
    k.part(body, cyl(0.09, 0.09, 0.04, 14), '#fff0b0', 0.1 * s, 0.42, 0.2, Math.PI / 2);
    k.part(body, ball(0.045, 8), '#1a1420', 0.1 * s, 0.42, 0.225);
  }
  k.part(body, cone(0.035, 0.1, 5), '#f0a030', 0, 0.35, 0.26, Math.PI * 0.75);
  const wings = [-1, 1].map((s) => {
    const p = k.pivot(body, 0.2 * s, 0.36, 0);
    k.part(p, ball(0.2, 10), '#6a5a9a', 0.17 * s, 0, 0).scale.set(1.2, 0.22, 0.8);
    return p;
  });
  const rig = k.done((t) => {
    const f = Math.sin(t * 8) * 0.6;
    wings[0].rotation.z = -f;
    wings[1].rotation.z = f;
    body.position.y = Math.sin(t * 2.6) * 0.08;
  }, 0.75);
  return withHat(rig, body, { y: 0.555, z: 0.01, size: 1 });
};

const petDrake: Build = () => {
  const k = new Kit();
  const skin = '#5a9ae0';
  const body = k.pivot(k.root, 0, 0, 0);
  k.part(body, ball(0.23, 14), skin, 0, 0.3, 0).scale.set(1, 0.95, 1.2);
  k.part(body, ball(0.17), '#d0e8ff', 0, 0.24, 0.11);
  const head = k.pivot(body, 0, 0.56, 0.24);
  k.part(head, ball(0.19, 14), skin, 0, 0, 0);
  k.part(head, ball(0.11), skin, 0, -0.05, 0.16).scale.set(1.1, 0.8, 1);
  for (const s of [-1, 1]) {
    k.part(head, cone(0.035, 0.18, 5), '#fff0d0', 0.09 * s, 0.2, -0.06, -0.5, 0, -0.2 * s);
    k.part(head, ball(0.04, 8), '#1a1420', 0.1 * s, 0.05, 0.15);
    k.part(head, ball(0.014, 5), '#ffffff', 0.09 * s, 0.07, 0.185, 0, 0, 0, 1);
  }
  const wings = [-1, 1].map((s) => {
    const p = k.pivot(body, 0.12 * s, 0.42, -0.05);
    p.add(wing(k, new THREE.Group(), s, '#2a4a8a', 0.5, 0.45));
    return p;
  });
  const tail = k.pivot(body, 0, 0.26, -0.24);
  k.part(tail, cone(0.09, 0.42, 7), skin, 0, 0, -0.19, -Math.PI / 2);
  k.part(tail, ball(0.07, 8), '#ff9a30', 0, 0, -0.42, 0, 0, 0, 0.8);
  legs(k, body, '#3a7ac0', 0.11, 0.1, -0.1, 0.16, 0.045);
  const rig = k.done((t) => {
    const f = Math.sin(t * 11) * 0.6;
    wings[0].rotation.z = 0.2 - f;
    wings[1].rotation.z = -0.2 + f;
    tail.rotation.y = Math.sin(t * 3) * 0.5;
    body.position.y = Math.sin(t * 3.4) * 0.07;
    head.rotation.z = Math.sin(t * 1.1) * 0.1;
  }, 0.45);
  return withHat(rig, head, { y: 0.155, z: 0.03, size: 0.95 });
};

const MONSTERS: Record<string, Build> = {
  pet_fox: petFox,
  pet_slime: petSlime,
  pet_owl: petOwl,
  pet_drake: petDrake,
  dummy,
  bat,
  wisp: wisp('#ff8a2a', '#ffe68a'),
  stormwisp: wisp('#7fd0ff', '#e8f8ff'),
  sentinel: sentinel('#8a8698', '#7fd8ff'),
  skyguard: sentinel('#e8dcb0', '#ffd860'),
  golem: golemOf('#6a7a9a', '#55627e', ['#7fd8ff', '#9fe8ff', '#9fe8ff', '#9fe8ff']),
  prism: golemOf('#d8d0e8', '#a89cc4', ['#ffd860', '#ff6a5a', '#5ac8ff', '#7be09a']),
  mossback,
  moonhorn,
  wolf,
  thornling,
  salamander,
  rockback,
  blightwood,
  ashwyrm: wyrm('#c84a2a', '#e8a060', '#8a2a1a'),
  stormwyrm: wyrm('#4a7ac8', '#a8d0f0', '#2a4a8a'),
  shade: shadeGhost,
  voideye,
  voidknight,
  hollow,
  griffin,
};

export function buildMonster(kind: string): MonsterRig | null {
  const b = MONSTERS[kind];
  return b ? b() : null;
}
