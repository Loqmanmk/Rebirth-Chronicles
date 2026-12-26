import type Phaser from 'phaser';
import * as THREE from 'three';
import { palette, type Look } from '../art/playerLook';
import type { Worn } from '../items/clothes';
import type { HatId } from '../items/hats';
import type { Weapon } from '../items/weapons';
import type { PetId } from '../story/pets';
import { animeHero, animeOn, type AnimeHero, type HeroAge } from './animeHero';
import { buildModel } from './buildings';
import { buildMonster, type MonsterRig } from './monsters';
import { buildBushes, buildCharacter, buildPines, buildRocks, mesh, toon, type CharRig } from './models';
import { STAGE_BODY, animateRig, drawStage, hideStage, strikePose, type Pose } from './World3D';

import { carryWeapon, poseSwing, restSwing, swingTime } from './weapons';

/** how tall the hero is on the stage, for the camera */
const TALL: Record<HeroAge, number> = { child: 1.45, teen: 1.7, adult: 1.95 };
const SHAPE: Record<HeroAge, { size: number; head: number }> = {
  child: STAGE_BODY.player,
  teen: STAGE_BODY.player_teen,
  adult: { size: 1, head: 1 },
};

const GROUND = -0.16;
/** where the pet sits: a small hero has a closer camera */
const PET_AT: Record<HeroAge, { x: number; z: number }> = {
  child: { x: 0.58, z: 0.6 },
  teen: { x: 0.64, z: 0.62 },
  adult: { x: 0.72, z: 0.62 },
};

/**
 * The lobby's stage: a clearing at dusk, and the hero on a golden stand.
 * The player turns the hero all the way around, and can come closer.
 */
export class LobbyStage {
  /** where the hero looks (radians): the lobby changes it while dragging */
  yaw = 0.35;
  /** still turning after a quick swipe */
  spin = 0;
  /** turning by themselves to look at you */
  private facing = false;
  /** 0 far (whole body) ... 1 close (face) */
  zoom = 0;
  /** true while an anime hero is still downloading */
  waiting = false;

  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.1, 60);
  private rig: CharRig | null = null;
  private rigKey = '';
  private hero: AnimeHero | null = null;
  private pose: Pose = 'none';
  private poseLeft = 0;
  /** 0..1 during a swing */
  private swingAt = 1;
  private left = false;
  private time = 0;
  private look = new THREE.Vector3();
  private spare = new THREE.Vector3();
  private shownZoom = 0;
  private flies: THREE.Points;
  private sky: THREE.CanvasTexture;
  /** the daily chest, in front of the stand (ui/DailyChest.ts) */
  private chestBox: THREE.Group | null = null;
  private chestOpen: boolean | null = null;
  private shaking = 0;
  /** your pet, next to the hero */
  private pet: MonsterRig | null = null;
  private petKey: PetId | null = null;
  private petSize = 1;
  private petFacing = false;
  /** seconds left of happy jumps */
  private petJoy = 0;
  /** the camera is with the pet (to try hats on), and turning turns the pet */
  petFirst = false;
  petYaw = 0;
  /** 0 hero ... 1 pet: where the camera is now */
  private atPet = 0;

  constructor(
    private game: Phaser.Game,
    private age: HeroAge,
  ) {
    // the hero stands in the middle of the free space, between the two panels
    this.camera.setViewOffset(960, 540, 24, 0, 960, 540);
    this.sky = dusk();
    this.scene.background = this.sky;
    this.scene.fog = new THREE.Fog('#4a3a6c', 9, 22);
    this.scene.add(new THREE.HemisphereLight(0xd8d0ff, 0x5a5070, 1.7));
    const sun = new THREE.DirectionalLight(0xffe2b8, 2.3);
    sun.position.set(2.5, 5, 4.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.002;
    const c = sun.shadow.camera;
    c.left = c.bottom = -3;
    c.right = c.top = 3;
    this.scene.add(sun);

    const grass = mesh(new THREE.CylinderGeometry(16, 16, 0.2, 48), toon('#4d7f5a'), false);
    grass.position.y = -0.26;
    const stand = mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.12, 48), toon('#6a5a90'));
    stand.position.y = -0.1;
    const top = mesh(new THREE.CylinderGeometry(0.72, 0.76, 0.05, 48), toon('#c9a64a'));
    top.position.y = -0.025;
    this.scene.add(grass, stand, top);
    this.scene.add(
      buildPines([
        { x: -5.4, z: -4.5, s: 1.06, rot: 1 }, { x: -3.6, z: -6, s: 1.22, rot: 2 }, { x: -7, z: -6.5, s: 0.98, rot: 3 }, { x: 4, z: -5.6, s: 1.14, rot: 4 }, { x: 5.8, z: -4.4, s: 0.90, rot: 5 },
        { x: 7.2, z: -6.6, s: 1.06, rot: 6 }, { x: 1.4, z: -8, s: 1.22, rot: 7 }, { x: -1.6, z: -8.6, s: 0.98, rot: 8 },
      ]),
      buildBushes([{ x: -2.7, z: -2.8, s: 1.14, rot: 9 }, { x: 3, z: -3.2, s: 0.90, rot: 10 }, { x: -4.4, z: -2.6, s: 1.06, rot: 11 }], () => 0.5),
      buildRocks([{ x: 2.3, z: -2.2, s: 1.22, rot: 12 }, { x: -1.9, z: -3.6, s: 0.98, rot: 13 }]),
    );
    for (const [key, x, z] of [['lamp', -1.35, -1.6], ['lamp', 1.35, -1.6], ['flowerbed', -1.75, -2.3], ['flowerbed', 1.75, -2.3]] as const) {
      const g = buildModel(key, '');
      if (!g) continue;
      g.position.set(x, -0.16, z);
      g.scale.setScalar(0.72);
      this.scene.add(g);
    }

    // fireflies
    const at: number[] = [];
    for (let i = 0; i < 46; i++) at.push((Math.random() - 0.5) * 7, Math.random() * 2.8, -0.6 - Math.random() * 4);
    this.flies = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)),
      new THREE.PointsMaterial({ color: 0xffe890, size: 0.045, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.scene.add(this.flies);
  }

  chest(open: boolean): void {
    if (open === this.chestOpen) return;
    this.chestOpen = open;
    if (this.chestBox) {
      this.scene.remove(this.chestBox);
      clear(this.chestBox);
    }
    this.chestBox = buildModel('chest', open ? 'open' : 'closed')!;
    this.chestBox.position.set(-0.78, -0.16, 0.92);
    this.chestBox.rotation.y = 0.35;
    this.chestBox.scale.setScalar(0.45);
    this.scene.add(this.chestBox);
  }

  /** Who stands next to the hero, and what they wear. (Call it whenever; only changes cost something.) */
  companion(id: PetId | null, hat: HatId | null, level: number): void {
    if (id !== this.petKey) {
      this.petKey = id;
      if (this.pet) {
        this.scene.remove(this.pet.root);
        clear(this.pet.root);
        this.pet.mats.forEach((m) => m.dispose());
      }
      this.pet = id ? buildMonster('pet_' + id) : null;
      if (this.pet) this.scene.add(this.pet.root);
      this.petYaw = 0;
      this.petJoy = 0;
    }
    this.petSize = (0.85 + level * 0.06) * 0.8; // it grows as in the world
    this.pet?.wear?.(hat);
  }

  /** The pet jumps for joy, looking at you. */
  petHappy(): void {
    this.petJoy = 1.3;
    this.petFacing = true;
  }

  /** You turn it yourself. */
  turnPet(by: number): void {
    this.petFacing = false;
    this.petYaw += by;
  }

  /** Where the pet's head is on the screen (960 x 540), for its words and your taps. */
  petSpot(): { x: number; y: number } | null {
    if (!this.pet) return null;
    const p = this.pet.root.position.clone();
    p.y += 0.45 * this.petSize;
    p.project(this.camera);
    return { x: ((p.x + 1) / 2) * 960, y: ((1 - p.y) / 2) * 540 };
  }

  private drawPet(dt: number): void {
    if (!this.pet) return;
    const joy = this.petJoy > 0;
    this.petJoy = Math.max(0, this.petJoy - dt);
    if (this.petFacing) this.petYaw += (0 - Math.atan2(Math.sin(this.petYaw), Math.cos(this.petYaw))) * Math.min(1, dt * 7);
    const { root, hover } = this.pet;
    const at = PET_AT[this.age];
    // (flying pets stay a little lower here, next to the hero's hand)
    const y = GROUND + hover * 0.75 * this.petSize + (joy ? Math.abs(Math.sin(this.petJoy * 7.25)) * 0.28 : 0);
    root.position.set(at.x, y, at.z);
    root.rotation.y = -0.22 + this.petYaw;
    root.scale.setScalar(this.petSize);
    this.pet.animate(this.time, this.time * 5, joy);
  }

  /** Something is moving inside! */
  shake(): void {
    this.shaking = 0.6;
  }

  /** Turns to the front, to talk to you. Stops when you turn them yourself. */
  face(on: boolean): void {
    this.facing = on;
    if (!on) return;
    this.spin = 0;
    // the shortest way around
    this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));
  }

  /** A little move, then back to standing. */
  strike(pose: Pose, seconds: number): void {
    this.pose = pose;
    this.poseLeft = seconds;
  }

  /** Show how the weapon moves. */
  swing(): void {
    this.strike('none', 0);
    this.swingAt = 0;
    this.left = !this.left;
  }

  draw(dt: number, look: Look, weapon: Weapon, weaponLevel: number, trying?: Worn): void {
    this.time += dt;
    const anime = animeOn() ? animeHero(trying) : null;
    this.waiting = animeOn() && !anime;
    // the simple hero carries the anime one: a new one for another look, hero or age
    const key = `${anime ? 'anime' : JSON.stringify(look)} ${weapon.id}${weaponLevel}`;
    if (key !== this.rigKey || anime !== this.hero) this.build(key, look, anime, weapon, weaponLevel);
    const rig = this.rig!;

    if (this.poseLeft > 0 && (this.poseLeft -= dt) <= 0) this.pose = 'none';
    if (this.facing) this.yaw += (0.15 - this.yaw) * Math.min(1, dt * 7);
    if (this.petFirst) this.petYaw += this.spin * dt;
    else this.yaw += this.spin * dt;
    this.spin *= Math.exp(-3.2 * dt);
    if (Math.abs(this.spin) < 0.01) this.spin = 0;
    rig.root.rotation.y = this.yaw;
    // the daggers strike twice; everything a little slower than in a fight, to see it well
    const swinging = this.swingAt < 1;
    rig.armR.userData.busy = swinging;
    restSwing(rig);
    animateRig(rig, 0, 0, this.time);
    if (swinging) {
      poseSwing(rig, weapon.style, this.swingAt, this.left);
      this.swingAt += dt / (swingTime(weapon.id) * 1.9);
    } else rig.armR.rotation.x = 0;
    strikePose(rig, this.pose, this.time);
    carryWeapon(rig, swinging || this.pose === 'hero');
    anime?.update(0, false, this.pose, dt, this.time);

    this.drawPet(dt);
    if (this.chestBox) {
      this.shaking = Math.max(0, this.shaking - dt);
      const k = this.shaking / 0.6;
      this.chestBox.rotation.z = Math.sin(this.time * 38) * 0.09 * k;
      this.chestBox.position.y = -0.16 + Math.abs(Math.sin(this.time * 19)) * 0.05 * k;
    }
    this.flies.position.set(Math.sin(this.time * 0.4) * 0.25, Math.sin(this.time * 0.7) * 0.15, 0);
    (this.flies.material as THREE.PointsMaterial).opacity = 0.65 + Math.sin(this.time * 2.1) * 0.3;

    this.shownZoom += (this.zoom - this.shownZoom) * Math.min(1, dt * 8);
    const z = this.shownZoom;
    const tall = TALL[this.age];
    const far = 3.1 + tall * 1.5;
    this.camera.position.set(0, THREE.MathUtils.lerp(tall * 0.68, tall * 0.88, z), THREE.MathUtils.lerp(far, 2.3, z));
    this.look.set(0, THREE.MathUtils.lerp(tall * 0.47, tall * 0.8, z), 0);
    // over to the pet, and back
    this.atPet += ((this.petFirst && this.pet ? 1 : 0) - this.atPet) * Math.min(1, dt * 6);
    if (this.atPet > 0.001 && this.pet) {
      const at = PET_AT[this.age];
      const middle = GROUND + (0.42 + this.pet.hover * 0.75) * this.petSize;
      const near = THREE.MathUtils.lerp(2.1, 1.45, z);
      this.camera.position.lerp(this.spare.set(at.x, middle + 0.28, at.z + near), this.atPet);
      this.look.lerp(this.spare.set(at.x, middle, at.z), this.atPet);
    }
    this.camera.lookAt(this.look);
    drawStage(this.game, this.scene, this.camera);
  }

  private build(key: string, look: Look, anime: AnimeHero | null, weapon: Weapon, weaponLevel: number): void {
    this.hero?.leave();
    if (this.rig) {
      this.scene.remove(this.rig.root);
      clear(this.rig.root);
    }
    this.hero = anime;
    this.rigKey = key;
    const colours = palette(look, this.age);
    const { size, head } = SHAPE[this.age];
    this.rig = buildCharacter({
      skin: colours.skin,
      hair: colours.hair,
      hairStyle: look.hair,
      outfit: colours.tunic,
      pants: colours.pants,
      size,
      headScale: head,
      weapon: { id: weapon.id, child: this.age === 'child', level: weaponLevel },
    });
    this.scene.add(this.rig.root);
    if (!anime) return;
    anime.wear(this.rig, this.age);
    // no violet outline here (the world switches it on again)
    this.rig.root.traverse((o) => {
      if (o.name === 'silhouette') o.visible = false;
    });
  }

  /** Gives the hero back to the world. */
  close(): void {
    this.hero?.leave();
    this.hero = null;
    clear(this.scene);
    this.sky.dispose();
    hideStage();
  }
}

function clear(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.Points) o.geometry.dispose();
  });
}

/** The evening sky: violet above, rose near the ground, a few stars. */
function dusk(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 288;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, '#1c1740');
  g.addColorStop(0.35, '#473a78');
  g.addColorStop(0.6, '#b0688e');
  g.addColorStop(0.75, '#f0b080');
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#fff4d6';
  for (let i = 0; i < 70; i++) {
    x.globalAlpha = 0.2 + Math.random() * 0.7;
    x.fillRect(Math.random() * c.width, Math.random() * c.height * 0.4, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
