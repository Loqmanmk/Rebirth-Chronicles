import * as THREE from 'three';
import { MAX_WEAPON_LEVEL, cleanWeapon, type SwingStyle, type WeaponId } from '../items/weapons';
import { mesh, toon, type CharRig } from './models';

/**
 * The weapons in 3D, and how the hero moves them.
 * A weapon points down (-y) from the hand, so it points forward when the arm is held out.
 */

/** long weapons are carried pointing up, leaning away from the face */
const UPRIGHT = Math.PI + 0.12;
const LEAN = -0.36;
const LONG: WeaponId[] = ['spear', 'staff', 'axe', 'hammer', 'scythe'];

const rod = (r: number, from: number, to: number, color: string) => {
  const m = mesh(new THREE.CylinderGeometry(r, r, from - to, 8), toon(color));
  m.position.y = (from + to) / 2;
  return m;
};
const box = (w: number, h: number, d: number, color: string, y: number, x = 0) => {
  const m = mesh(new THREE.BoxGeometry(w, h, d), toon(color));
  m.position.set(x, y, 0);
  return m;
};
/** a flat piece cut out of a plate, `thick` deep */
const plate = (points: (s: THREE.Shape) => void, color: string, thick = 0.035) => {
  const s = new THREE.Shape();
  points(s);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -thick / 2);
  return mesh(g, toon(color));
};

function dagger(): THREE.Object3D[] {
  const tip = mesh(new THREE.ConeGeometry(0.035, 0.12, 4), toon('#e8f4f8'));
  tip.rotation.x = Math.PI;
  tip.position.y = -0.41;
  return [box(0.05, 0.28, 0.022, '#e8f4f8', -0.22), tip, box(0.15, 0.035, 0.05, '#3ab0a0', -0.07), rod(0.024, 0.07, -0.06, '#2a4a50')];
}

const PARTS: Record<Exclude<WeaponId, 'sword'>, () => THREE.Object3D[]> = {
  daggers: dagger,
  spear: () => {
    const tip = mesh(new THREE.ConeGeometry(0.065, 0.3, 4), toon('#eef2f8'));
    tip.rotation.x = Math.PI;
    tip.position.y = -1.14;
    const tassel = mesh(new THREE.ConeGeometry(0.075, 0.16, 8), toon('#d8303a'));
    tassel.position.y = -0.93;
    return [rod(0.024, 0.5, -1, '#8a3a2a'), tip, tassel, box(0.1, 0.035, 0.1, '#e8b84a', -1.0)];
  },
  staff: () => {
    const moon = mesh(new THREE.TorusGeometry(0.15, 0.03, 8, 20, Math.PI * 1.45), toon('#f0c850'));
    moon.rotation.z = -Math.PI / 2 - Math.PI * 0.725 + Math.PI;
    moon.position.y = -0.98;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 12), new THREE.MeshBasicMaterial({ color: 0xc8a0ff }));
    orb.position.y = -0.98;
    orb.userData.noOutline = true;
    return [rod(0.026, 0.5, -0.82, '#5a4a80'), moon, orb, rod(0.04, -0.74, -0.8, '#f0c850')];
  },
  axe: () => {
    const side = (d: number) =>
      plate((s) => {
        s.moveTo(d * 0.02, -0.58);
        s.quadraticCurveTo(d * 0.12, -0.56, d * 0.25, -0.44);
        s.quadraticCurveTo(d * 0.36, -0.66, d * 0.25, -0.88);
        s.quadraticCurveTo(d * 0.12, -0.76, d * 0.02, -0.74);
      }, '#cdd6e4');
    return [rod(0.027, 0.36, -0.82, '#6b4423'), side(1), side(-1), rod(0.05, -0.56, -0.76, '#c9803a')];
  },
  carp: () => {
    const body = mesh(new THREE.SphereGeometry(0.16, 16, 12), toon('#f08a3a'));
    body.scale.set(0.62, 1.75, 1);
    body.position.y = -0.4;
    const belly = mesh(new THREE.SphereGeometry(0.14, 14, 10), toon('#fff0d8'));
    belly.scale.set(0.6, 1.6, 0.8);
    belly.position.set(0, -0.42, 0.05);
    const tail = plate((s) => {
      s.moveTo(0, -0.12);
      s.lineTo(0.13, 0.14);
      s.quadraticCurveTo(0, 0.06, -0.13, 0.14);
    }, '#e0602a');
    tail.rotation.y = Math.PI / 2;
    const fin = plate((s) => {
      s.moveTo(0, -0.24);
      s.quadraticCurveTo(0.14, -0.3, 0.12, -0.5);
      s.lineTo(0, -0.5);
    }, '#e0602a', 0.025);
    fin.rotation.y = Math.PI / 2;
    fin.position.z = -0.13;
    const eyes = [-1, 1].map((d) => {
      const white = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      white.position.set(d * 0.075, -0.56, 0.02);
      const black = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1a1420 }));
      black.position.x = d * 0.022;
      white.add(black);
      white.userData.noOutline = black.userData.noOutline = true;
      return white;
    });
    const mouth = mesh(new THREE.TorusGeometry(0.035, 0.014, 6, 12), toon('#c04a2a'));
    mouth.rotation.x = Math.PI / 2;
    mouth.position.y = -0.68;
    return [body, belly, tail, fin, mouth, ...eyes];
  },
  hammer: () => {
    const head = mesh(new THREE.BoxGeometry(0.24, 0.24, 0.42), toon('#6a78a8'));
    head.position.y = -0.78;
    const caps = [-1, 1].map((d) => {
      const c = mesh(new THREE.BoxGeometry(0.28, 0.28, 0.06), toon('#f0c850'));
      c.position.set(0, -0.78, d * 0.2);
      return c;
    });
    const stars = [-1, 1].map((d) => {
      const star = plate((s) => {
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? 0.035 : 0.085;
          const a = (i / 10) * Math.PI * 2;
          if (i === 0) s.moveTo(Math.sin(a) * r, Math.cos(a) * r);
          else s.lineTo(Math.sin(a) * r, Math.cos(a) * r);
        }
      }, '#ffe680', 0.02);
      star.rotation.y = Math.PI / 2;
      star.position.set(d * 0.13, -0.78, 0);
      star.userData.noOutline = true;
      return star;
    });
    return [rod(0.03, 0.34, -0.7, '#5a3a22'), head, ...caps, ...stars];
  },
  scythe: () => {
    const blade = plate((s) => {
      s.moveTo(-0.03, -1.02);
      s.quadraticCurveTo(0.42, -1.12, 0.66, -0.66);
      s.quadraticCurveTo(0.36, -0.9, -0.03, -0.86);
    }, '#c8ccf0');
    return [rod(0.025, 0.5, -1.02, '#3a2a50'), blade, rod(0.045, -0.84, -1.04, '#8a6ad8'), box(0.13, 0.03, 0.03, '#8a6ad8', -0.12, 0.05)];
  },
};

/** where the light of a high level shines, below the hand */
const TIP: Record<WeaponId, number> = { sword: -0.5, daggers: -0.28, spear: -1.12, staff: -0.98, axe: -0.66, carp: -0.42, hammer: -0.78, scythe: -0.94 };
const lights = new Map<string, THREE.SpriteMaterial>();

/** A soft ball of light, or a small star (drawn once for each colour). */
function light(color: number, star: boolean, opacity: number): THREE.SpriteMaterial {
  const key = `${color} ${star} ${opacity}`;
  let mat = lights.get(key);
  if (!mat) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    if (star) {
      ctx.beginPath();
      ctx.moveTo(32, 0);
      for (const [x, y] of [[64, 32], [32, 64], [0, 32], [32, 0]]) ctx.quadraticCurveTo(32, 32, x, y);
      ctx.fill();
    } else {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.4, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    }
    // (not additive: it must show on snow too)
    mat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, opacity, transparent: true, depthWrite: false });
    lights.set(key, mat);
  }
  return mat;
}

/** From level 3 a weapon shines, more and more; at the last level it has stars. */
function shine(id: WeaponId, level: number): THREE.Sprite[] {
  if (level < 3) return [];
  const color = id === 'sword' ? 0xffd860 : cleanWeapon(id).color;
  const add = (mat: THREE.SpriteMaterial, size: number, x: number, y: number) => {
    const s = new THREE.Sprite(mat);
    s.scale.setScalar(size);
    s.position.set(x, y, 0);
    return s;
  };
  const y = TIP[id];
  const parts = [add(light(color, false, 0.3 + level * 0.08), 0.35 + (level - 2) * 0.17, 0, y)];
  if (level >= MAX_WEAPON_LEVEL) {
    const star = light(0xfff4b0, true, 1);
    parts.push(add(star, 0.26, 0.13, y - 0.1), add(star, 0.18, -0.13, y + 0.1), add(star, 0.13, 0.08, y + 0.24));
  }
  return parts;
}

/** Put a weapon in the hero's hands. `child`: the first sword is made of wood. */
export function giveWeapon(rig: CharRig, id: WeaponId, child: boolean, level: number): void {
  const hands = id === 'daggers' ? [rig.armR, rig.armL] : [rig.armR];
  for (const arm of hands) {
    const hold = new THREE.Group();
    const turn = new THREE.Group();
    turn.add(...(id === 'sword' ? sword(child) : PARTS[id]()), ...shine(id, level));
    hold.add(turn);
    hold.position.y = -0.47;
    arm.add(hold);
    if (arm === rig.armR) rig.weapon = turn;
  }
  rig.weaponId = id;
  carryWeapon(rig, false);
}

function sword(wood: boolean): THREE.Object3D[] {
  return [
    box(0.07, 0.62, 0.025, wood ? '#b08050' : '#dfe6f0', -0.4),
    box(0.22, 0.04, 0.06, wood ? '#7a5030' : '#c9a64a', -0.08),
    rod(0.025, 0.07, -0.07, '#4a3326'),
  ];
}

/** Long weapons point up while you walk, and forward while you use them. */
export function carryWeapon(rig: CharRig, using: boolean): void {
  const up = !using && rig.weaponId !== undefined && LONG.includes(rig.weaponId);
  rig.weapon?.rotation.set(up ? UPRIGHT : 0, 0, up ? LEAN : 0);
}

/** Seconds of the movement in 3D. */
export function swingTime(id: WeaponId): number {
  return (cleanWeapon(id).time + 40) / 1000;
}

/** Back to standing: call it every frame, before the walk. */
export function restSwing(rig: CharRig): void {
  rig.body.rotation.y = 0;
  rig.body.position.z = 0;
}

/** One frame of a swing, after the walk. k goes from 0 to 1; `left`: the other hand (twin daggers). */
export function poseSwing(rig: CharRig, style: SwingStyle, k: number, left: boolean): void {
  const ease = 1 - Math.pow(1 - k, 3);
  const { armR, armL, body } = rig;
  armR.rotation.x = -1.5;
  if (style === 'sweep') body.rotation.y = 1 - ease * 2;
  else if (style === 'twin') {
    if (left) {
      armL.rotation.x = -1.5;
      armR.rotation.x = -0.5;
    } else armL.rotation.x = -0.5;
    body.rotation.y = (left ? -1 : 1) * (0.8 - ease * 1.6);
  } else if (style === 'stab') {
    body.rotation.y = 0.25;
    body.position.z = Math.sin(k * Math.PI) * 0.35;
  } else if (style === 'smash') {
    armR.rotation.x = -3 + ease * 2.3;
    body.position.z = ease * 0.12;
  } else body.rotation.y = ease * Math.PI * 2;
}
