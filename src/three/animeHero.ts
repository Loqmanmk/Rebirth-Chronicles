import * as THREE from 'three';
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm';
import { outfitOf, wornBy, type Dye, type OutfitId, type Worn } from '../items/clothes';
import { memory } from '../story/memory';
import type { Bend } from './dances';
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
  { id: 'boy2', name: 'Dragon fighter', file: 'characters/hero-boy2.vrm' },
  { id: 'girl2', name: 'Moon mage', file: 'characters/hero-girl2.vrm' },
] as const;
export type HeroId = (typeof HEROES)[number]['id'];

/** clothes without a hero: only the body of these files is used */
const EXTRA_CLOTHES: { id: OutfitId; file: string }[] = [
  { id: 'boy3', file: 'characters/outfit-boy3.vrm' },
  { id: 'girl3', file: 'characters/outfit-girl3.vrm' },
];

/** How the clothes of a hero change the way they move. */
interface Clothes {
  /** kneels (short coat or dress) instead of sitting legs forward */
  kneels?: boolean;
  /** wide dress: smaller steps, and tights of this colour under it */
  tights?: string;
  /** colour of the white trousers (they look like bare legs under warm light), and where they are painted in the picture */
  trousers?: { colour: string; from: number; to: number };
  /** a hood: the hair is tucked inside */
  hood?: boolean;
}
const CLOTHES: Partial<Record<OutfitId, Clothes>> = {
  girl: { kneels: true },
  girl2: { kneels: true, tights: '#4a3a72' },
  girl3: { kneels: true, hood: true, trousers: { colour: '#5a6080', from: 0.08, to: 0.251 } },
  boy3: { trousers: { colour: '#4a506c', from: 0.33, to: 0.499 } },
};

const KEY = 'rebirth-anime-hero';
/** from the T-pose of the model to arms hanging down */
const ARM_DOWN = 1.27;
const STRAIGHT = new THREE.Quaternion();

/**
 * The same model at every age: a child has a bigger head, shorter legs and arms, and a flat chest.
 * (The whole body is also made smaller with the simple hero, see STAGE_BODY in World3D.)
 */
export type HeroAge = 'child' | 'teen' | 'adult';
const AGES: Record<HeroAge, { head: number; leg: number; arm: number; bust: number }> = {
  child: { head: 1.62, leg: 0.76, arm: 0.84, bust: 0.3 },
  teen: { head: 1.32, leg: 0.9, arm: 0.94, bust: 0.6 },
  adult: { head: 1.14, leg: 1, arm: 1, bust: 1 },
};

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

/** Heroes already asked for ('me:girl', 'friend:girl', 'me:clothes:girl2'...): null while downloading. */
const loaded = new Map<string, AnimeHero | 'failed' | null>();
/** when each one was last wanted (they are asked for at every frame) */
const wantedAt = new Map<string, number>();

/** Downloads a hero. When it does not work, it tries again by itself for as long as somebody waits for it. */
function download(key: string, get: () => Promise<AnimeHero>, tries = 0): void {
  get().then(
    (h) => loaded.set(key, h),
    (e) => {
      // (the simple hero is shown meanwhile)
      loaded.set(key, 'failed');
      console.warn('The anime hero could not be loaded', e);
      setTimeout(() => {
        if (loaded.get(key) !== 'failed') return; // asked again in another way
        if (performance.now() - (wantedAt.get(key) ?? 0) > 2000) loaded.delete(key); // nobody waits any more
        else download(key, get, tries + 1);
      }, Math.min(30000, 3000 * 1.6 ** tries));
    },
  );
}

/** What to tell the player when a download does not work. */
export function downloadHelp(what: string): string {
  // on your own computer the files come from the terminal, not from the internet
  if (['localhost', '127.0.0.1'].includes(location.hostname)) return `${what} cannot load:\nthe game server is stopped.\nIn the terminal, type: npm run dev`;
  return `${what} could not be downloaded.\nCheck your internet. Trying again...`;
}

/** A hero ready to wear, or null: classic, or still downloading (the simple hero is shown meanwhile). */
function fetchHero(who: string, { id, file }: { id: HeroId | OutfitId; file: string }, part: 'all' | 'clothes' = 'all'): AnimeHero | null {
  if (!file) return null;
  // two players can choose the same hero: each one needs a body of their own
  const key = `${who}:${id}`;
  if (!loaded.has(key)) {
    loaded.set(key, null);
    download(key, () => load(id, file, part));
  }
  wantedAt.set(key, performance.now());
  const hero = loaded.get(key);
  return hero === 'failed' ? null : (hero ?? null);
}

const byId = (id: HeroId | OutfitId) => HEROES.find((h) => h.id === id) ?? EXTRA_CLOTHES.find((c) => c.id === id) ?? HEROES[0];

/** The hero, dressed. Clothes of another hero: that hero's body, with this one's head on it. */
function dressed(who: 'me' | 'friend', id: HeroId, worn: Worn | null): AnimeHero | null {
  const hero = fetchHero(who, byId(id));
  if (!hero || !worn) return hero;
  const own = worn.set === id;
  const other = own ? null : fetchHero(who + ':clothes', byId(worn.set), 'clothes');
  // (still downloading, or no internet: they keep their own clothes meanwhile)
  const shown = own || other ? worn : { set: id as Worn['set'], dye: 0 };
  hero.dress(other, outfitOf(shown).dyes[shown.dye]);
  return hero;
}

/** The anime hero chosen by the player. `trying`: clothes to try on in the market. */
export function animeHero(trying?: Worn): AnimeHero | null {
  const { id } = current();
  return dressed('me', id, trying ?? wornBy(memory, id));
}

/** Another hero's clothes for the player: still downloading, or no internet? */
export function clothesState(set: OutfitId): 'ready' | 'loading' | 'failed' {
  if (set === current().id) return 'ready';
  const h = loaded.get('me:clothes:' + set);
  return h === 'failed' ? 'failed' : h ? 'ready' : 'loading';
}

/** The anime hero of the co-op friend. */
export function friendHero(id: HeroId, worn: Worn | null): AnimeHero | null {
  return dressed('friend', id, worn);
}

export function heroId(): HeroId {
  return current().id;
}

/** A hero that exists, whatever the friend's game sent (an older version sends nothing). */
export function cleanHero(raw: unknown): HeroId {
  return HEROES.find((h) => h.id === raw)?.id ?? 'classic';
}

/** The download of the chosen hero did not work (no internet...). */
export function heroFailed(): boolean {
  return loaded.get('me:' + current().id) === 'failed';
}

/** Forget failed downloads, to try them once more. */
export function retryHeroes(): void {
  for (const [key, h] of loaded) if (h === 'failed') loaded.delete(key);
}

async function load(id: HeroId | OutfitId, file: string, part: 'all' | 'clothes'): Promise<AnimeHero> {
  const [{ GLTFLoader }, { VRMLoaderPlugin, VRMUtils }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('@pixiv/three-vrm'),
  ]);
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const gltf = await loader.loadAsync(import.meta.env.BASE_URL + file);
  const vrm = gltf.userData.vrm as VRM;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  return new AnimeHero(vrm, CLOTHES[id as OutfitId] ?? {}, part);
}

/** Changes the colours of the painted clothes on the graphics card (see Dye). */
const DYE_CODE = /* glsl */ `
#include <map_fragment>
{
  vec3 c = diffuseColor.rgb;
  float top = max(max(c.r, c.g), c.b);
  // golden trims keep their colour
  float gold = smoothstep(0.42, 0.52, c.g / max(c.r, 0.001)) * step(c.g, c.r)
    * (1.0 - smoothstep(0.32, 0.42, c.b / max(c.r, 0.001))) * step(0.03, top);
  vec3 k = vec3(0.57735);
  vec3 turned = c * cos(dye.x) + cross(k, c) * sin(dye.x) + k * dot(k, c) * (1.0 - cos(dye.x));
  turned = max(turned, 0.0);
  turned = mix(vec3(dot(turned, vec3(0.3, 0.59, 0.11))), turned, dye.y);
  turned = pow(turned, vec3(dye.z)) * dyeTint;
  diffuseColor.rgb = mix(turned, c, gold);
}
`;

/**
 * Hair under a hood: pushed inside it, and hidden below the collar. It is done on the T-pose,
 * before the hair moves; sizes in metres, measured from the head bone.
 */
const TUCK_VERTEX = /* glsl */ `
#include <begin_vertex>
vTuck = 0.0;
if (hood > 0.5) {
  vec3 q = transformed - headAt;
  float up = clamp((q.y - 0.08) / 0.17, 0.0, 0.97);
  vec2 room = vec2(0.112, q.z < 0.0 ? 0.13 : 0.12) * sqrt(1.0 - up * up);
  // round at the back; squarer in front, or the corners of the fringe go inside the forehead
  float square = q.z < 0.0 ? 2.0 : 3.0;
  vec2 far = pow(abs(q.xz) / room, vec2(square));
  q.xz /= max(1.0, pow(far.x + far.y, 1.0 / square));
  vTuck = step(q.y, -0.07);
  transformed = q + headAt;
}
`;

export class AnimeHero {
  /** the simple hero it is dressed on */
  rig: CharRig | null = null;
  /** what is in the hands. `spot` stands where it was: the game shows and hides that, the real one follows */
  private held: { obj: THREE.Object3D; spot: THREE.Group }[] = [];
  /** wearing another hero's clothes: that hero without a head, moving exactly like this one */
  private outfit: AnimeHero | null = null;
  private paint = { dye: { value: new THREE.Vector3(0, 1, 1) }, dyeTint: { value: new THREE.Color(1, 1, 1) } };
  private dyed: Dye | null = null;
  private tuck = { hood: { value: 0 }, headAt: { value: new THREE.Vector3() } };
  private last = new THREE.Vector3();
  private down = new THREE.Quaternion();
  private axisZ = new THREE.Vector3(0, 0, 1);

  private pose = 'none';
  private age: HeroAge = 'adult';
  /** from the hips to the ground */
  private legs = 0;
  /** in the hands, turned like the simple hero's hands */
  private grips = { right: new THREE.Group(), left: new THREE.Group() };

  constructor(
    private vrm: VRM,
    private clothes: Clothes,
    part: 'all' | 'clothes' = 'all',
  ) {
    // the hair falls back into place faster, the coat flies less
    vrm.springBoneManager?.joints.forEach((j) => {
      if (j.bone.name.includes('Hair')) j.settings.gravityPower = 0.12;
      if (j.bone.name.includes('CoatSkirt')) j.settings.stiffness *= 1.8;
    });
    vrm.scene.updateMatrixWorld(true);
    const height = this.bone('head')!.getWorldPosition(this.tuck.headAt.value).y;
    // a little taller than the round villagers, with a slightly bigger head: easier to see from far
    vrm.scene.scale.setScalar(1.62 / height);
    this.legs = (this.bone('leftUpperLeg')!.getWorldPosition(new THREE.Vector3()).y * 1.62) / height;
    for (const side of ['right', 'left'] as const) {
      const hand = this.raw(`${side}Hand`)!;
      hand.getWorldQuaternion(this.grips[side].quaternion).invert();
      hand.add(this.grips[side]);
    }
    const ghost = new THREE.MeshBasicMaterial({ color: 0x8a6ad8, depthFunc: THREE.GreaterDepth, depthWrite: false });
    const hairGhost = this.tucked(ghost.clone());
    const hairShadow = this.tucked(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    const painted = new Map<THREE.Material, THREE.Material>();
    const skins: THREE.SkinnedMesh[] = [];
    vrm.scene.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) skins.push(o);
    });
    if (part === 'clothes') {
      // only the body is needed: no hair to move
      const springs = vrm.springBoneManager;
      for (const j of [...(springs?.joints ?? [])]) if (j.bone.name.includes('Hair')) springs!.deleteJoint(j);
    }
    for (const s of skins) {
      s.userData.clothes = [s.material].flat().some((m) => /CLOTH|Body_00_SKIN/.test(m.name));
      if (part === 'clothes' && !s.userData.clothes) {
        s.removeFromParent();
        s.geometry.dispose();
        continue;
      }
      if (clothes.tights && [s.material].flat().some((m) => m.name.includes('Body_00_SKIN'))) this.paintLegs(s, clothes.tights);
      if (clothes.trousers && [s.material].flat().some((m) => m.name.includes('CLOTH'))) this.paintTrousers(s, clothes.trousers);
      const hair = [s.material].flat().some((m) => m.name.includes('HAIR'));
      if (hair) s.customDepthMaterial = hairShadow;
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
            vertexColors: s.geometry.hasAttribute('color'),
          });
          if (old.name.includes('CLOTH')) {
            mat.onBeforeCompile = (shader) => {
              Object.assign(shader.uniforms, this.paint);
              shader.fragmentShader =
                'uniform vec3 dye;\nuniform vec3 dyeTint;\n' + shader.fragmentShader.replace('#include <map_fragment>', DYE_CODE);
            };
            mat.customProgramCacheKey = () => 'dyed clothes';
          } else if (old.name.includes('HAIR')) this.tucked(mat);
          painted.set(old, mat);
          old.dispose();
        }
        return mat;
      };
      s.material = Array.isArray(s.material) ? s.material.map(paint) : paint(s.material);
      if (s.morphTargetInfluences?.length) continue;
      // the violet outline behind houses and trees
      const g = new THREE.SkinnedMesh(s.geometry, hair ? hairGhost : ghost);
      g.bind(s.skeleton, s.bindMatrix);
      g.name = 'silhouette';
      g.renderOrder = 1;
      g.frustumCulled = false;
      s.add(g);
    }
  }

  /** Makes a hair material fit under a hood (see TUCK_VERTEX). */
  private tucked<T extends THREE.Material>(mat: T): T {
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.tuck);
      shader.vertexShader =
        'uniform float hood;\nuniform vec3 headAt;\nvarying float vTuck;\n' + shader.vertexShader.replace('#include <begin_vertex>', TUCK_VERTEX);
      shader.fragmentShader =
        'varying float vTuck;\n' +
        shader.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (vTuck > 0.0) discard;');
    };
    mat.customProgramCacheKey = () => 'hair under a hood';
    return mat;
  }

  /** Tights: colours the skin that follows the leg bones. */
  private paintLegs(skin: THREE.SkinnedMesh, tights: string): void {
    const { skinIndex, skinWeight, position } = skin.geometry.attributes;
    const legs = new Set(skin.skeleton.bones.flatMap((b, i) => (/_(UpperLeg|LowerLeg|Foot|ToeBase)$/.test(b.name) ? [i] : [])));
    const colour = new THREE.Color(tights);
    const colours = new Float32Array(position.count * 3).fill(1);
    for (let v = 0; v < position.count; v++) {
      let onLeg = 0;
      for (let k = 0; k < 4; k++) if (legs.has(skinIndex.getComponent(v, k))) onLeg += skinWeight.getComponent(v, k);
      if (onLeg > 0.3) colour.toArray(colours, v * 3);
    }
    skin.geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  }

  /** Trousers have their own corner of the painted clothes: that is how they are found. */
  private paintTrousers(cloth: THREE.SkinnedMesh, { colour: hex, from, to }: NonNullable<Clothes['trousers']>): void {
    const { uv } = cloth.geometry.attributes;
    const colour = new THREE.Color(hex);
    const colours = new Float32Array(uv.count * 3).fill(1);
    for (let v = 0; v < uv.count; v++) {
      if (uv.getX(v) <= 0.25 && uv.getY(v) > from && uv.getY(v) < to) colour.toArray(colours, v * 3);
    }
    cloth.geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  }

  private bone(name: VRMHumanBoneName): THREE.Object3D | null {
    return this.vrm.humanoid.getNormalizedBoneNode(name);
  }

  /** The bone that really moves the model (the others are a tidy copy to pose it). */
  private raw(name: VRMHumanBoneName): THREE.Object3D | null {
    return this.vrm.humanoid.getRawBoneNode(name);
  }

  /** Gives the body the proportions of an age. */
  private grow(age: HeroAge): void {
    this.age = age;
    const a = AGES[age];
    this.raw('head')!.scale.setScalar(a.head);
    for (const side of ['left', 'right'] as const) {
      this.raw(`${side}UpperLeg`)!.scale.setScalar(a.leg);
      this.raw(`${side}UpperArm`)!.scale.setScalar(a.arm);
    }
    this.vrm.scene.traverse((o) => {
      if (/^J_Sec_[LR]_Bust1$/.test(o.name)) o.scale.setScalar(a.bust);
    });
  }

  /** Puts clothes on: another hero's (null: their own), in a colour. Cheap when nothing changed. */
  dress(outfit: AnimeHero | null, dye: Dye): void {
    if (outfit !== this.outfit) {
      this.outfit?.vrm.scene.removeFromParent();
      this.outfit = outfit;
      this.tuck.hood.value = outfit?.clothes.hood ? 1 : 0;
      this.vrm.scene.traverse((o) => {
        if (o.userData.clothes === true) o.visible = outfit === null;
      });
      this.dyed = null;
      if (this.rig && outfit) this.putOn(outfit, this.rig);
    }
    if (dye === this.dyed) return;
    this.dyed = dye;
    const { paint } = outfit ?? this;
    paint.dye.value.set(((dye.hue ?? 0) * Math.PI) / 180, dye.sat ?? 1, dye.gamma ?? 1);
    paint.dyeTint.value.set(dye.tint ?? '#ffffff');
  }

  private putOn(outfit: AnimeHero, rig: CharRig): void {
    outfit.grow(this.age);
    rig.body.add(outfit.vrm.scene);
    // the violet outline is shown (or not) like the hero's own
    let outline = true;
    this.vrm.scene.traverse((o) => {
      if (o.name === 'silhouette') outline = o.visible;
    });
    outfit.vrm.scene.traverse((o) => {
      if (o.name === 'silhouette') o.visible = outline;
    });
    outfit.vrm.springBoneManager?.reset();
  }

  /** Take the place of the simple hero. */
  wear(rig: CharRig, age: HeroAge): void {
    // (off the old body first: everything still on the simple hero gets hidden)
    this.vrm.scene.removeFromParent();
    this.outfit?.vrm.scene.removeFromParent();
    this.grow(age);
    this.dropHeld();
    this.rig = rig;
    const inHand = (['right', 'left'] as const).flatMap((side) => {
      const arm = side === 'right' ? rig.armR : rig.armL;
      const obj = arm.children.find((c) => c instanceof THREE.Group);
      return obj ? [{ side, arm, obj }] : [];
    });
    this.held = inHand.map(({ obj }) => ({ obj, spot: new THREE.Group() }));
    rig.root.traverse((o) => {
      if (o instanceof THREE.Mesh && !this.inHand(o)) o.visible = false;
    });
    rig.body.add(this.vrm.scene);
    if (this.outfit) this.putOn(this.outfit, rig);
    inHand.forEach(({ side, arm, obj }, i) => {
      const d = side === 'right' ? -1 : 1;
      arm.add(this.held[i].spot);
      this.grips[side].add(obj);
      obj.position.set(0.07 * d, -0.03, 0.02);
      obj.rotation.set(0, 0, ARM_DOWN * d);
    });
    this.vrm.springBoneManager?.reset();
  }

  /** The simple hero comes back (the 3D view builds a new one). */
  leave(): void {
    this.dropHeld();
    this.vrm.scene.removeFromParent();
    this.outfit?.vrm.scene.removeFromParent();
    this.rig = null;
  }

  private dropHeld(): void {
    for (const { obj, spot } of this.held) {
      obj.removeFromParent();
      spot.removeFromParent();
    }
    this.held = [];
  }

  private inHand(o: THREE.Object3D): boolean {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (this.held.some((h) => h.obj === p)) return true;
    return false;
  }

  /** `walk` is the step angle, `pose` the photo pose. */
  update(walk: number, walking: boolean, pose: string, dt: number, t: number): void {
    const rig = this.rig;
    if (!rig) return;
    for (const { obj, spot } of this.held) obj.visible = spot.visible;
    // 0 empty hands, 1 the right one is closed, 2 both
    const holding = this.held.filter((h) => h.obj.visible).length;
    const { clothes } = this.outfit ?? this;
    this.move(rig, clothes, holding, walk, walking, pose, dt, t);
    this.outfit?.move(rig, clothes, holding, walk, walking, pose, dt, t);
  }

  private move(rig: CharRig, clothes: Clothes, holding: number, walk: number, walking: boolean, pose: string, dt: number, t: number): void {
    const busy = rig.armR.userData.busy === true;
    const sitting = pose === 'sit';
    // arms and legs follow the simple hero
    this.copy('leftUpperArm', rig.armL, -ARM_DOWN);
    this.copy('rightUpperArm', rig.armR, ARM_DOWN);
    this.copy('leftUpperLeg', rig.legL, 0);
    this.copy('rightUpperLeg', rig.legR, 0);
    if (walking && clothes.tights) {
      for (const side of ['left', 'right'] as const) this.bone(`${side}UpperLeg`)?.quaternion.slerp(STRAIGHT, 0.4);
    }
    // knees bend while the leg comes forward
    const bend = rig.root.userData.bend as Bend | undefined;
    const knee = (forward: number) => (bend ? bend.knee : sitting ? 0.12 : walking ? 0.12 + 0.95 * Math.max(0, forward) : 0.02);
    this.turn('leftLowerLeg', knee(-Math.cos(walk)), 0, 0);
    this.turn('rightLowerLeg', knee(Math.cos(walk)), 0, 0);
    const kneeling = sitting && clothes.kneels;
    if (kneeling) {
      rig.body.position.y = -0.5 * AGES[this.age].leg;
      for (const side of ['left', 'right'] as const) {
        this.turn(`${side}UpperLeg`, -0.08, 0, 0);
        this.turn(`${side}LowerLeg`, 1.62, 0, 0);
      }
    }
    // shorter legs: the body comes down, so the feet stay on the ground
    this.vrm.scene.position.y = sitting && !kneeling ? 0 : -this.legs * (1 - AGES[this.age].leg);
    for (const side of ['left', 'right'] as const) this.turn(`${side}Foot`, kneeling ? 0.9 : 0, 0, 0);
    const elbow = bend?.elbow ?? (walking ? 0.55 : 0.18);
    this.turn('leftLowerArm', 0, -elbow, 0);
    this.turn('rightLowerArm', 0, busy ? 0.1 : elbow, 0);

    // body: leans into the walk, breathes when standing
    this.turn('spine', walking ? 0.09 : 0, walking ? Math.sin(walk) * 0.1 : 0, 0);
    this.turn('chest', Math.sin(t * 2.2) * 0.018, 0, 0);
    this.turn('head', (walking ? -0.05 : Math.sin(t * 0.9) * 0.02) + rig.head.rotation.x, bend ? rig.head.rotation.y : walking ? 0 : Math.sin(t * 0.5) * 0.09, rig.head.rotation.z);

    // hands: closed around what they hold
    const right = holding > 0 ? 1.25 : 0.3;
    const left = holding > 1 ? 1.25 : 0.3;
    for (const f of ['Index', 'Middle', 'Ring', 'Little'] as const) {
      for (const part of ['Proximal', 'Intermediate'] as const) {
        this.turn(`right${f}${part}`, 0, 0, right);
        this.turn(`left${f}${part}`, 0, 0, -left);
      }
    }

    // face: a quick blink every few seconds, a smile for pictures
    const face = this.vrm.expressionManager;
    const beat = t % 3.7;
    const smiling = pose === 'wave' || pose === 'cheer' || (bend !== undefined && pose !== 'zombie' && pose !== 'robot');
    face?.setValue('blink', pose === 'zombie' ? 0.65 : !smiling && beat < 0.16 ? Math.sin((beat / 0.16) * Math.PI) : 0);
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
