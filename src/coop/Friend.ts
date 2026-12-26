import Phaser from 'phaser';
import { FlatHat } from '../art/hatArt';
import { ensureFriendLook } from '../art/playerLook';
import type { FriendInfo } from '../online/coop';
import type { Weapon } from '../items/weapons';
import { drawSwing } from '../entities/swing';
import type { EmoteId } from '../items/emotes';
import type { HatId } from '../items/hats';
import { PETS, type PetId } from '../story/pets';
import { use3D } from '../three/World3D';
import { STAGE_SKIN, stageForLevel } from '../systems/progression';

const LABEL_DEPTH = 9000;
/** 0 right, 1 down, 2 left, 3 up (the angle / 90) */
const DIRS = [
  { x: 1, y: 0, angle: 0 },
  { x: 0, y: 1, angle: 90 },
  { x: -1, y: 0, angle: 180 },
  { x: 0, y: -1, angle: 270 },
];

export interface FriendState {
  x: number;
  y: number;
  dir: number;
  attack: number;
  weapon: Weapon;
  weaponLevel: number;
  level: number;
  busy: boolean;
  dead: boolean;
  pet: string | null;
  petHat: HatId | null;
  emote: EmoteId | null;
}

/**
 * The other player, as seen in our world. Only a picture that follows the messages:
 * it has no body, cannot be hurt here, and does not decide anything.
 */
export class Friend {
  x: number;
  y: number;
  dead = false;
  busy = false;
  emote: EmoteId | null = null;
  facingDir = DIRS[1];
  /** (the spell effects read this) */
  readonly stats = { magic: 0 };

  private sprite: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Image;
  private label: Phaser.GameObjects.Text;
  private pet: Phaser.GameObjects.Sprite | null = null;
  private flatHat = new FlatHat();
  private petId: string | null = null;
  private bubble: Phaser.GameObjects.Text | null = null;
  private skin = '';
  private movedAt = 0;

  constructor(
    private scene: Phaser.Scene,
    private info: FriendInfo,
    x: number,
    y: number,
  ) {
    ensureFriendLook(scene, info.look);
    this.x = x;
    this.y = y;
    this.sprite = scene.add.sprite(x, y, 'friend', 'down0');
    // the 3D view reads these to choose the hero, swing the sword and lie down
    this.sprite.setData({ friend: true, hero: info.hero, worn: info.worn, attackId: 0, dead: false });
    this.shadow = scene.add.image(x, y, 'shadow');
    this.label = scene.add
      .text(x, y, info.name, { fontFamily: 'Georgia, serif', fontSize: '8px', color: '#9fe8ff', stroke: '#1a1420', strokeThickness: 2 })
      .setOrigin(0.5, 1)
      .setResolution(4)
      .setDepth(LABEL_DEPTH);
  }

  follow(s: FriendState, delta: number): void {
    const now = this.scene.time.now;
    const skin = STAGE_SKIN[stageForLevel(s.level)].replace('player', 'friend');
    if (skin !== this.skin) {
      this.skin = skin;
      this.sprite.setTexture(skin, 'down0');
    }
    const far = Phaser.Math.Distance.Between(this.x, this.y, s.x, s.y);
    const k = far > 90 ? 1 : 1 - Math.exp(-delta / 70); // glide between two messages; jump when they teleport
    const dx = (s.x - this.x) * k;
    const dy = (s.y - this.y) * k;
    this.x += dx;
    this.y += dy;
    if (far > 1.2) this.movedAt = now;
    this.dead = s.dead;
    this.busy = s.busy;
    this.emote = s.dead ? null : s.emote;
    this.facingDir = DIRS[s.dir];

    const sprite = this.sprite;
    const side = s.dir === 0 || s.dir === 2;
    sprite.setPosition(this.x, this.y).setDepth(this.y + 8).setFlipX(s.dir === 2);
    sprite.anims.play(`${skin}-${now - this.movedAt < 120 ? 'walk' : 'idle'}-${side ? 'side' : s.dir === 3 ? 'up' : 'down'}`, true);
    sprite.setAngle(s.dead ? 90 : this.emote && !use3D() ? Math.sin(now / 90) * 14 : 0);
    sprite.setData('emote', this.emote);
    sprite.setData('weapon', s.weapon.id);
    sprite.setData('weaponLevel', s.weaponLevel);
    if (s.attack !== sprite.getData('attackId')) {
      if (sprite.getData('met')) drawSwing(this.scene, s.weapon, this.x, this.y, this.facingDir, this.y + 40);
      sprite.setData('attackId', s.attack);
    }
    sprite.setData('met', true);
    sprite.setData('dead', s.dead);
    this.shadow.setPosition(this.x, this.y + sprite.height / 2 - 1).setDepth(sprite.depth - 1);

    const text = this.info.name + (s.dead ? '  (fainted)' : s.busy ? '  …' : '');
    if (this.label.text !== text) this.label.setText(text);
    const top = this.y - sprite.height / 2 - 6 - this.taller();
    this.label.setPosition(this.x, top);
    this.bubble?.setPosition(this.x, top - 9);
    this.walkPet(s.pet, s.petHat, delta);
  }

  /** An anime hero is taller than the 2D picture: their name goes higher, not over the face. */
  private taller(): number {
    if (this.info.hero === 'classic' || !use3D()) return 0;
    return this.skin === 'friend' ? 0 : this.skin === 'friend_teen' ? 5 : 9;
  }

  /** Their pet trots behind them. */
  private walkPet(id: string | null, hat: HatId | null, delta: number): void {
    if (id !== this.petId) {
      this.petId = id;
      this.pet?.destroy();
      this.pet = null;
      this.flatHat.destroy();
      if (id && Object.prototype.hasOwnProperty.call(PETS, id)) {
        this.pet = this.scene.add.sprite(this.x - 14, this.y + 6, 'pet_' + id, 'a').setScale(0.9);
        this.pet.play(`pet_${id}-move`);
      }
    }
    if (!this.pet) return;
    const d = Phaser.Math.Distance.Between(this.pet.x, this.pet.y, this.x, this.y + 5);
    if (d > 18) {
      const step = Math.min(d - 18, (delta / 1000) * (d > 60 ? 220 : 85));
      const a = Phaser.Math.Angle.Between(this.pet.x, this.pet.y, this.x, this.y + 5);
      this.pet.x += Math.cos(a) * step;
      this.pet.y += Math.sin(a) * step;
      this.pet.setFlipX(Math.cos(a) < 0);
    }
    this.pet.setDepth(this.pet.y + 6);
    this.pet.setData('hat', hat);
    if (!use3D()) this.flatHat.update(this.pet, id as PetId, hat);
  }

  say(text: string): void {
    this.bubble?.destroy();
    const b = Friend.makeBubble(this.scene, text).setPosition(this.x, this.y - this.sprite.height / 2 - 15 - this.taller());
    this.bubble = b;
    this.scene.time.delayedCall(2600, () => {
      if (this.bubble === b) this.bubble = null;
      b.destroy();
    });
  }

  static makeBubble(scene: Phaser.Scene, text: string): Phaser.GameObjects.Text {
    return scene.add
      .text(0, 0, text, { fontFamily: 'Georgia, serif', fontSize: '9px', color: '#1a1420', backgroundColor: '#fff4d6', padding: { x: 4, y: 2 } })
      .setOrigin(0.5, 1)
      .setResolution(4)
      .setDepth(LABEL_DEPTH + 1);
  }

  // what a spell does to the one who casts it: their own game takes care of the hearts
  heal(): void {}
  setTint(color: number): void {
    this.sprite.setTint(color);
  }
  clearTint(): void {
    if (this.sprite.active) this.sprite.clearTint();
  }

  destroy(): void {
    for (const o of [this.sprite, this.shadow, this.label, this.pet, this.bubble]) o?.destroy();
    this.bubble = null;
    this.flatHat.destroy();
  }
}
