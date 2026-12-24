import * as THREE from 'three';
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm';
import { memory } from '../story/memory';
import { toon, type CharRig } from './models';

/**
 * The anime hero: a full character made in VRoid Studio (public/characters/*.vrm).
 *
 * It does not have its own animations. The simple 3D hero is still there, invisible,
 * and is moved as before (walk, sword, fishing, photo poses); every frame the anime
 * hero copies its arms, legs and head, and adds what the simple one cannot do:
 * knees, elbows, fingers, blinking, a smile, and hair and coat that move.
 */

/** the heroes to choose from (character creator, or Esc > Hero); classic is the simple 3D hero with the creator's colours */
export const HEROES = [
  { id: 'classic', name: 'Classic', file: '' },
  { id: 'boy', name: 'Anime boy', file: 'characters/hero-boy.vrm' },
  { id: 'girl', name: 'Anime girl', file: 'characters/hero-girl.vrm' },
] as const;
type HeroId = (typeof HEROES)[number]['id'];

const KEY = 'rebirth-anime-hero';
/** from the T-pose of the model to arms hanging down */
const ARM_DOWN = 1.27;
const HEAD = 1.14;

/** the last choice on this device: for a new game, and for saves older than this choice */
let last: HeroId = 'classic';
try {
  const saved = localStorage.getItem(KEY);
  // '1' was the boy, when he was the only one
  last = saved === '1' ? 'boy' : (HEROES.find((h) => h.id === saved)?.id ?? 'classic');
} catch {
  // private browsing: the choice is just not remembered
}

/** The hero of this adventure (flag 'hero', so it is part of the save). */
function current(): (typeof HEROES)[number] {
  const id = memory.get('hero') ?? last;
  return HEROES.find((h) => h.id === id) ?? HEROES[0];
}

export function animeOn(): boolean {
  return current().id !== 'classic';
}

export function heroChoice(): string {
  return current().name;
}

/** Writes the hero in the save (the creator does it even when the choice was not touched). */
export function keepHero(id: HeroId = current().id): void {
  last = id;
  memory.set('hero', id);
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // not remembered
  }
}

/** The next (1) or previous (-1) hero of the list. */
export function changeHero(d: number): void {
  const i = HEROES.indexOf(current());
  keepHero(HEROES[(i + d + HEROES.length) % HEROES.length].id);
}

/** Heroes already asked for: null while downloading. */
const loaded = new Map<HeroId, AnimeHero | 'failed' | null>();

/** The chosen anime hero, or null: classic chosen, or still downloading (the simple hero is shown meanwhile). */
export function animeHero(): AnimeHero | null {
  const { id, file } = current();
  if (!file) return null;
  if (!loaded.has(id)) {
    loaded.set(id, null);
    load(file).then(
      (h) => loaded.set(id, h),
      (e) => {
        // the simple hero is kept, without trying again every frame
        loaded.set(id, 'failed');
        console.warn('The anime hero could not be loaded', e);
      },
    );
  }
  const hero = loaded.get(id);
  return hero === 'failed' ? null : (hero ?? null);
}

/** The download of the chosen hero did not work (no internet...). */
export function heroFailed(): boolean {
  return loaded.get(current().id) === 'failed';
}

/** Forget failed downloads, to try them once more. */
export function retryHeroes(): void {
  for (const [id, h] of loaded) if (h === 'failed') loaded.delete(id);
}

async function load(file: string): Promise<AnimeHero> {
  const [{ GLTFLoader }, { VRMLoaderPlugin, VRMUtils }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('@pixiv/three-vrm'),
  ]);
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const gltf = await loader.loadAsync(import.meta.env.BASE_URL + file);
  const vrm = gltf.userData.vrm as VRM;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  return new AnimeHero(vrm, file.includes('girl'));
}

export class AnimeHero {
  /** the simple hero it is dressed on */
  rig: CharRig | null = null;
  private sword: THREE.Object3D | null = null;
  /** stands where the sword was: the game shows and hides it, the real sword follows */
  private swordSpot = new THREE.Group();
  private last = new THREE.Vector3();
  private down = new THREE.Quaternion();
  private axisZ = new THREE.Vector3(0, 0, 1);

  private pose = 'none';

  /** `kneels`: kneels (in a short coat) instead of sitting legs forward */
  constructor(
    private vrm: VRM,
    private kneels: boolean,
  ) {
    // the hair falls back into place faster, the coat flies less
    vrm.springBoneManager?.joints.forEach((j) => {
      if (j.bone.name.includes('Hair')) j.settings.gravityPower = 0.12;
      if (j.bone.name.includes('CoatSkirt')) j.settings.stiffness *= 1.8;
    });
    vrm.scene.updateMatrixWorld(true);
    const height = this.bone('head')!.getWorldPosition(new THREE.Vector3()).y;
    // a little taller than the round villagers, with a slightly bigger head: easier to see from far
    vrm.scene.scale.setScalar(1.62 / height);
    vrm.humanoid.getRawBoneNode('head')!.scale.setScalar(HEAD);
    const ghost = new THREE.MeshBasicMaterial({ color: 0x8a6ad8, depthFunc: THREE.GreaterDepth, depthWrite: false });
    const painted = new Map<THREE.Material, THREE.Material>();
    const skins: THREE.SkinnedMesh[] = [];
    vrm.scene.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) skins.push(o);
    });
    for (const s of skins) {
      s.castShadow = true;
      // its size changes with the pose: always draw it
      s.frustumCulled = false;
      s.renderOrder += 2;
      // the game's own cartoon paint, so the hero is lit like everyone else (also in the dark)
      const paint = (old: THREE.Material): THREE.Material => {
        let mat = painted.get(old);
        if (!mat) {
          const from = old as THREE.MeshStandardMaterial;
          mat = new THREE.MeshToonMaterial({
            gradientMap: toon('#ffffff').gradientMap,
            map: from.map,
            side: old.side,
            transparent: old.transparent,
            alphaTest: old.alphaTest,
            depthWrite: old.depthWrite,
          });
          painted.set(old, mat);
          old.dispose();
        }
        return mat;
      };
      s.material = Array.isArray(s.material) ? s.material.map(paint) : paint(s.material);
      if (s.morphTargetInfluences?.length) continue;
      // the violet outline behind houses and trees
      const g = new THREE.SkinnedMesh(s.geometry, ghost);
      g.bind(s.skeleton, s.bindMatrix);
      g.name = 'silhouette';
      g.renderOrder = 1;
      g.frustumCulled = false;
      s.add(g);
    }
  }

  private bone(name: VRMHumanBoneName): THREE.Object3D | null {
    return this.vrm.humanoid.getNormalizedBoneNode(name);
  }

  /** Take the place of the simple hero. */
  wear(rig: CharRig): void {
    this.sword?.removeFromParent();
    this.rig = rig;
    this.sword = rig.armR.children.find((c) => c instanceof THREE.Group) ?? null;
    rig.root.traverse((o) => {
      if (o instanceof THREE.Mesh && !this.inSword(o)) o.visible = false;
    });
    rig.body.add(this.vrm.scene);
    if (this.sword) {
      rig.armR.add(this.swordSpot);
      this.bone('rightHand')!.add(this.sword);
      this.sword.position.set(-0.07, -0.03, 0.02);
      this.sword.rotation.set(0, 0, -ARM_DOWN);
    }
    this.vrm.springBoneManager?.reset();
  }

  /** The simple hero comes back (the 3D view builds a new one). */
  leave(): void {
    this.sword?.removeFromParent();
    this.sword = null;
    this.vrm.scene.removeFromParent();
    this.rig = null;
  }

  private inSword(o: THREE.Object3D): boolean {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === this.sword) return true;
    return false;
  }

  /** `walk` is the step angle, `pose` the photo pose. */
  update(walk: number, walking: boolean, pose: string, dt: number, t: number): void {
    const rig = this.rig;
    if (!rig) return;
    if (this.sword) this.sword.visible = this.swordSpot.visible;

    const busy = rig.armR.userData.busy === true;
    const sitting = pose === 'sit';
    // arms and legs follow the simple hero
    this.copy('leftUpperArm', rig.armL, -ARM_DOWN);
    this.copy('rightUpperArm', rig.armR, ARM_DOWN);
    this.copy('leftUpperLeg', rig.legL, 0);
    this.copy('rightUpperLeg', rig.legR, 0);
    // knees bend while the leg comes forward
    const knee = (forward: number) => (sitting ? 0.12 : walking ? 0.12 + 0.95 * Math.max(0, forward) : 0.02);
    this.turn('leftLowerLeg', knee(-Math.cos(walk)), 0, 0);
    this.turn('rightLowerLeg', knee(Math.cos(walk)), 0, 0);
    const kneeling = sitting && this.kneels;
    if (kneeling) {
      rig.body.position.y = -0.5;
      for (const side of ['left', 'right'] as const) {
        this.turn(`${side}UpperLeg`, -0.08, 0, 0);
        this.turn(`${side}LowerLeg`, 1.62, 0, 0);
      }
    }
    for (const side of ['left', 'right'] as const) this.turn(`${side}Foot`, kneeling ? 0.9 : 0, 0, 0);
    const elbow = walking ? 0.55 : 0.18;
    this.turn('leftLowerArm', 0, -elbow, 0);
    this.turn('rightLowerArm', 0, busy ? 0.1 : elbow, 0);

    // body: leans into the walk, breathes when standing
    this.turn('spine', walking ? 0.09 : 0, walking ? Math.sin(walk) * 0.1 : 0, 0);
    this.turn('chest', Math.sin(t * 2.2) * 0.018, 0, 0);
    this.turn('head', walking ? -0.05 : Math.sin(t * 0.9) * 0.02, walking ? 0 : Math.sin(t * 0.5) * 0.09, rig.head.rotation.z);

    // hands: the right one holds the sword
    const grip = this.sword?.visible ? 1.25 : 0.3;
    for (const f of ['Index', 'Middle', 'Ring', 'Little'] as const) {
      for (const part of ['Proximal', 'Intermediate'] as const) {
        this.turn(`right${f}${part}`, 0, 0, grip);
        this.turn(`left${f}${part}`, 0, 0, -0.3);
      }
    }

    // face: a quick blink every few seconds, a smile for pictures
    const face = this.vrm.expressionManager;
    const beat = t % 3.7;
    const smiling = pose === 'wave' || pose === 'cheer';
    face?.setValue('blink', !smiling && beat < 0.16 ? Math.sin((beat / 0.16) * Math.PI) : 0);
    face?.setValue('happy', smiling ? 0.8 : 0);

    // after a jump to another place, hair and coat start again at rest
    // (also when a photo pose starts or ends)
    if (this.last.distanceToSquared(rig.root.position) > 2 || pose !== this.pose) {
      this.pose = pose;
      this.vrm.humanoid.update();
      rig.root.updateMatrixWorld(true);
      this.vrm.springBoneManager?.reset();
    }
    this.last.copy(rig.root.position);
    this.vrm.update(dt);
  }

  private copy(name: VRMHumanBoneName, from: THREE.Object3D, down: number): void {
    const b = this.bone(name);
    if (b) b.quaternion.copy(from.quaternion).multiply(this.down.setFromAxisAngle(this.axisZ, down));
  }

  private turn(name: VRMHumanBoneName, x: number, y: number, z: number): void {
    this.bone(name)?.rotation.set(x, y, z);
  }
}
