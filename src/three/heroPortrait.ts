import type Phaser from 'phaser';
import * as THREE from 'three';
import { animeHero, type AnimeHero, type HeroAge } from './animeHero';
import { buildCharacter, toon } from './models';
import { STAGE_BODY, animateRig, strikePose, takePicture } from './World3D';

/**
 * The anime hero turning on a small stage, for the character creator.
 * Drawn by the game's own 3D renderer into a 2D canvas (which the creator shows as a picture).
 */
/** seconds: says hello, then turns around once */
const HELLO = 2.4;
const TURN = 5;

export class HeroPortrait {
  /** the age on the stage now */
  age: HeroAge;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  /** the invisible simple hero that the anime hero copies */
  private rig = buildCharacter({ skin: '#fff', hair: '#fff', hairStyle: 0, outfit: '#fff', pants: '#fff', size: 1, headScale: 1 });
  private hero: AnimeHero | null = null;
  private since = 0;
  private time = 0;

  constructor(
    private game: Phaser.Game,
    private canvas: HTMLCanvasElement,
    /** the ages to show, one after the other */
    private ages: HeroAge[],
  ) {
    this.age = ages[0];
    this.scene.background = new THREE.Color('#2b2147');
    this.scene.add(new THREE.HemisphereLight(0xe8e0ff, 0x6a5a80, 1.9));
    const sun = new THREE.DirectionalLight(0xfff0d0, 2);
    sun.position.set(2, 4, 5);
    this.scene.add(sun);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.08, 48), toon('#c9a64a'));
    floor.position.y = -0.06;
    this.scene.add(floor, this.rig.root);
    this.camera = new THREE.PerspectiveCamera(28, canvas.width / canvas.height, 0.1, 30);
    this.camera.position.set(0, 1.3, 5);
    this.camera.lookAt(0, 1.08, 0);
  }

  /** Draws the chosen hero. False while there is nothing to show (classic, or still downloading). */
  draw(dt: number): boolean {
    const hero = animeHero();
    if (hero !== this.hero) {
      this.hero?.leave();
      this.hero = hero;
      if (hero) this.enter(this.ages[0]);
    }
    if (!hero) return false;
    this.time += dt;
    this.since += dt;
    // says hello first, then turns around slowly
    if (this.since > HELLO + TURN) this.enter(this.ages[(this.ages.indexOf(this.age) + 1) % this.ages.length]);
    const pose = this.since < HELLO ? 'wave' : 'none';
    this.rig.root.rotation.y = (Math.max(0, this.since - HELLO) / TURN) * Math.PI * 2;
    animateRig(this.rig, 0, 0, this.time);
    strikePose(this.rig, pose, this.time);
    hero.update(0, false, pose, dt, this.time);
    takePicture(this.game, this.scene, this.camera, this.canvas);
    return true;
  }

  private enter(age: HeroAge): void {
    this.age = age;
    this.since = 0;
    this.rig.root.scale.setScalar(age === 'child' ? STAGE_BODY.player.size : age === 'teen' ? STAGE_BODY.player_teen.size : 1);
    this.hero?.wear(this.rig, age);
    // no violet outline here (the world switches it on again)
    this.rig.root.traverse((o) => {
      if (o.name === 'silhouette') o.visible = false;
    });
  }

  /** Gives the hero back to the world. */
  close(): void {
    this.hero?.leave();
    this.hero = null;
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
    });
  }
}
