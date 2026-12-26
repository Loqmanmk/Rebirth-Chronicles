import * as THREE from 'three';
import type { HatId } from '../items/hats';
import { OUTLINE, toon } from './models';

/**
 * The pets' hats in 3D. The origin is where the hat sits on the head, +z is the front.
 * They are made for a head about 0.2 wide; three/monsters.ts fits them on each pet.
 */

type Parent = THREE.Object3D;

function part(g: Parent, geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, toon(color));
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  g.add(m);
  return m;
}
const ball = (r: number, seg = 10) => new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2));
const dome = (r: number) => new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const cone = (r: number, h: number, seg = 12) => new THREE.ConeGeometry(r, h, seg);
const cyl = (rt: number, rb: number, h: number, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const ring = (r: number, thick: number) => new THREE.TorusGeometry(r, thick, 8, 20);
const FLAT = Math.PI / 2;

const HAT: Record<HatId, (g: THREE.Group) => void> = {
  party: (g) => {
    part(g, cone(0.12, 0.3, 16), '#ff6aa8', 0, 0.14, 0);
    for (const [y, r] of [[0.06, 0.103], [0.14, 0.07], [0.21, 0.041]]) part(g, ring(r, 0.012), '#ffe066', 0, y, 0, FLAT);
    part(g, ball(0.045), '#6ad8ff', 0, 0.3, 0);
  },
  flowers: (g) => {
    part(g, ring(0.13, 0.022), '#4a9a4a', 0, 0.02, 0, FLAT);
    ['#ff8ab8', '#ffffff', '#ffd860', '#b89aff', '#ff8ab8', '#ffffff', '#ffd860', '#b89aff'].forEach((c, i) => {
      const a = (i / 8) * Math.PI * 2;
      const x = Math.sin(a) * 0.135;
      const z = Math.cos(a) * 0.135;
      part(g, ball(0.042), c, x, 0.035, z).scale.y = 0.75;
      part(g, ball(0.017, 6), c === '#ffd860' ? '#e88030' : '#ffd860', x * 1.18, 0.055, z * 1.18);
    });
  },
  straw: (g) => {
    part(g, cyl(0.21, 0.23, 0.022, 20), '#e8c868', 0, 0.01, 0);
    part(g, dome(0.13), '#f0d888', 0, 0.02, 0);
    part(g, cyl(0.127, 0.134, 0.035), '#d84848', 0, 0.045, 0);
  },
  bow: (g) => {
    for (const s of [-1, 1]) {
      part(g, cone(0.1, 0.18, 10), '#e83a4a', 0.1 * s, 0.08, 0.02, 0, 0, FLAT * s).scale.z = 0.55;
      part(g, cone(0.045, 0.13, 8), '#c02838', 0.05 * s, 0.01, 0.03, 0, 0, 0.5 * s).scale.z = 0.5;
    }
    part(g, ball(0.045), '#ff7a88', 0, 0.08, 0.03);
  },
  chef: (g) => {
    part(g, cyl(0.12, 0.11, 0.13), '#ffffff', 0, 0.06, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      part(g, ball(0.08), '#f8f4ec', Math.sin(a) * 0.08, 0.17, Math.cos(a) * 0.08);
    }
    part(g, ball(0.09), '#ffffff', 0, 0.21, 0);
  },
  snow: (g) => {
    part(g, dome(0.14), '#3a78c8', 0, 0.02, 0).scale.y = 1.25;
    part(g, ring(0.13, 0.034), '#ffffff', 0, 0.025, 0, FLAT);
    part(g, ring(0.108, 0.013), '#ffffff', 0, 0.115, 0, FLAT);
    part(g, ball(0.055), '#ffffff', 0, 0.21, 0);
  },
  wizard: (g) => {
    part(g, cyl(0.2, 0.21, 0.02, 20), '#4a3a98', 0, 0.01, 0);
    part(g, cone(0.125, 0.24, 14), '#5a48b8', 0, 0.13, 0);
    // the tip falls to one side
    part(g, cone(0.052, 0.16, 10), '#5a48b8', 0.035, 0.27, 0, 0, 0, -0.6);
    part(g, cyl(0.117, 0.125, 0.03), '#ffd860', 0, 0.035, 0);
    for (const [x, y, z] of [[0, 0.12, 0.085], [0.065, 0.16, 0.025], [-0.07, 0.13, 0.03]]) part(g, new THREE.OctahedronGeometry(0.02), '#ffe88a', x, y, z);
  },
  pirate: (g) => {
    part(g, dome(0.12), '#2a2636', 0, 0.02, 0);
    // the brim is folded up, in front and behind
    for (const s of [-1, 1]) {
      const fold = part(g, new THREE.CylinderGeometry(0.21, 0.21, 0.025, 20, 1, false, FLAT, Math.PI), '#38324a', 0, 0.01, 0.085 * s, FLAT);
      fold.scale.z = 0.72;
      const trim = part(g, new THREE.TorusGeometry(0.19, 0.011, 6, 20, Math.PI), '#ffd860', 0, 0.015, 0.1 * s);
      trim.scale.y = 0.72;
    }
    part(g, ball(0.045), '#ffffff', 0, 0.105, 0.115).scale.z = 0.4;
    part(g, new THREE.BoxGeometry(0.04, 0.03, 0.02), '#ffffff', 0, 0.066, 0.115);
    for (const s of [-1, 1]) part(g, ball(0.011, 6), '#1a1420', 0.016 * s, 0.108, 0.132);
  },
  propeller: (g) => {
    // a cap with four colours
    ['#e84a4a', '#ffd040', '#4aa8e8', '#5ac86a'].forEach((c, i) =>
      part(g, new THREE.SphereGeometry(0.135, 6, 8, (i * Math.PI) / 2, Math.PI / 2, 0, Math.PI / 2), c, 0, 0.015, 0),
    );
    part(g, cyl(0.1, 0.1, 0.018), '#e84a4a', 0, 0.02, 0.1).scale.z = 0.8;
    part(g, cyl(0.012, 0.012, 0.08, 6), '#f0e8d8', 0, 0.185, 0);
    const spin = new THREE.Group();
    spin.position.y = 0.225;
    g.add(spin);
    for (const s of [-1, 1]) part(spin, ball(0.075), s > 0 ? '#e84a4a' : '#4aa8e8', 0.085 * s, 0, 0, 0.35 * s).scale.set(1, 0.14, 0.42);
    part(spin, ball(0.022, 8), '#ffd040', 0, 0, 0);
    // it turns faster now and then
    g.userData.tick = (t: number) => (spin.rotation.y = t * 7 + Math.sin(t * 0.9) * 5);
  },
  crown: (g) => {
    part(g, cyl(0.13, 0.115, 0.08), '#f0b830', 0, 0.045, 0);
    part(g, cyl(0.1, 0.1, 0.02), '#a82a48', 0, 0.08, 0);
    ['#e8384a', '#4ab8f0', '#5ad07a', '#4ab8f0', '#5ad07a'].forEach((c, i) => {
      const a = (i / 5) * Math.PI * 2;
      const x = Math.sin(a);
      const z = Math.cos(a);
      part(g, cone(0.042, 0.11, 6), '#ffd050', x * 0.115, 0.13, z * 0.115);
      part(g, ball(0.02, 8), '#fff0b0', x * 0.115, 0.19, z * 0.115);
      part(g, new THREE.OctahedronGeometry(0.024), c, x * 0.128, 0.05, z * 0.128);
    });
  },
};

export function buildHat(id: HatId): THREE.Group {
  const g = new THREE.Group();
  HAT[id](g);
  // ink outlines, like the pets have
  const big: THREE.Mesh[] = [];
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.computeBoundingSphere();
    if (o.geometry.boundingSphere.radius > 0.08 && !(o.geometry instanceof THREE.TorusGeometry)) big.push(o);
  });
  for (const m of big) {
    const shell = new THREE.Mesh(m.geometry, OUTLINE);
    shell.scale.setScalar(1 + 0.012 / m.geometry.boundingSphere!.radius);
    m.add(shell);
  }
  return g;
}
