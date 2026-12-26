import Phaser from 'phaser';
import { FlatHat } from '../art/hatArt';
import { sound } from '../audio/sound';
import { wornHat } from '../items/hats';
import { memory } from '../story/memory';
import { PETS, petLevel, type PetId } from '../story/pets';
import type { WorldApi } from '../story/world';
import { use3D } from '../three/World3D';
import type { Enemy } from './Enemy';

/** pets only fight what is near you, or what you already hit, so they never start a fight for you far away */
const DEFEND_RANGE = 70;
const HELP_RANGE = 120;
/** ms between two attacks */
const EVERY: Record<PetId, number> = { fox: 1500, slime: 1900, owl: 1900, drake: 2800 };
const FLYING = new Set<PetId>(['owl', 'drake']);

/** Your pet: follows you, helps in fights, and uses its own talent. Monsters do not attack it. */
export class Pet extends Phaser.Physics.Arcade.Sprite {
  private shadow: Phaser.GameObjects.Image;
  private nextAttackAt: number;
  private nextHealAt: number;
  /** the monster it is jumping at (fox, slime) */
  private target: Enemy | null = null;
  private giveUpAt = 0;
  private flatHat = new FlatHat();

  constructor(
    private world: WorldApi,
    readonly petId: PetId,
  ) {
    super(world.scene, world.player.x + 14, world.player.y + 6, 'pet_' + petId, 'a');
    world.scene.add.existing(this);
    world.scene.physics.add.existing(this);
    this.shadow = world.scene.add.image(this.x, this.y, 'shadow').setScale(0.7);
    this.play(`pet_${petId}-move`);
    const now = world.scene.time.now;
    this.nextAttackAt = now + 1200;
    this.nextHealAt = now + 6000;
  }

  private get level(): number {
    return petLevel(memory, this.petId);
  }

  private get damage(): number {
    return 1 + Math.floor((this.level - 1) / 2) + Math.floor(this.world.player.level / 8);
  }

  tick(): void {
    const p = this.world.player;
    const now = this.scene.time.now;
    this.setDepth(this.y + 6);
    this.shadow.setPosition(this.x, this.y + this.height / 2 + (FLYING.has(this.petId) ? 5 : -1)).setDepth(this.depth - 1);
    this.setScale(0.85 + this.level * 0.06); // it really grows

    if (this.target && (p.busy || p.dead || !this.target.active || !this.target.alive || now > this.giveUpAt)) this.target = null;
    if (this.target) this.pounce(this.target);
    else this.follow();
    const vx = (this.body as Phaser.Physics.Arcade.Body).velocity.x;
    if (Math.abs(vx) > 4) this.setFlipX(vx < 0);
    const hat = wornHat(memory, this.petId);
    this.setData('hat', hat);
    if (!use3D()) this.flatHat.update(this, this.petId, hat);
    if (p.dead || p.busy) return;

    if (this.petId === 'slime' && now >= this.nextHealAt && p.hp < p.maxHp) {
      this.nextHealAt = now + 16000 - this.level * 1500;
      p.heal(1);
      this.world.burst(p.x, p.y, 0x7fd8c0, 10);
      sound.sfx('heal');
    }
    if (!this.target && now >= this.nextAttackAt) {
      const enemy = this.findEnemy();
      if (enemy) {
        this.nextAttackAt = now + EVERY[this.petId];
        if (this.petId === 'owl') this.shoot(enemy);
        else if (this.petId === 'drake') this.breathe(enemy);
        else {
          this.target = enemy;
          this.giveUpAt = now + 900;
        }
      }
    }
  }

  private follow(): void {
    const p = this.world.player;
    const goal = { x: p.x + 14, y: p.y + 6 };
    const dist = Phaser.Math.Distance.Between(this.x, this.y, goal.x, goal.y);
    if (dist > 200) (this.body as Phaser.Physics.Arcade.Body).reset(goal.x, goal.y);
    else if (dist > 9) this.scene.physics.moveTo(this, goal.x, goal.y, dist > 60 ? 160 : dist > 22 ? 100 : 45);
    else this.setVelocity(0, 0);
  }

  private findEnemy(): Enemy | null {
    const p = this.world.player;
    let best: Enemy | null = null;
    let bestDist = HELP_RANGE;
    for (const e of this.world.enemies) {
      // practice targets and the duel are yours alone
      if (!e.active || !e.alive || e.kind === 'dummy' || e.kind === 'duelist') continue;
      const d = Phaser.Math.Distance.Between(p.x, p.y, e.x, e.y);
      if (d >= bestDist || (d > DEFEND_RANGE && e.hp >= e.maxHp)) continue;
      best = e;
      bestDist = d;
    }
    return best;
  }

  private strike(e: Enemy, damage = this.damage): void {
    if (!e.active || !e.alive) return;
    this.world.hit(e, damage, this.x, this.y, { knockback: 50, source: 'pet' });
    this.world.burst(e.x, e.y, PETS[this.petId].color, 6);
  }

  /** fox and slime: jump at the monster, bite, come back */
  private pounce(e: Enemy): void {
    const reach = 10 + e.displayWidth / 3;
    if (Phaser.Math.Distance.Between(this.x, this.y, e.x, e.y) > reach) {
      this.scene.physics.moveTo(this, e.x, e.y, 230);
      return;
    }
    this.target = null;
    this.strike(e);
    if (this.petId === 'slime') e.slow(2000);
  }

  private flyOrb(x: number, y: number, tint: number, ms: number, done?: () => void): void {
    const orb = this.scene.add.image(this.x, this.y - 4, 'orb').setTint(tint).setDepth(8600);
    this.scene.tweens.add({
      targets: orb,
      x,
      y,
      duration: ms,
      onComplete: () => {
        orb.destroy();
        done?.();
      },
    });
  }

  private shoot(e: Enemy): void {
    sound.sfx('shot');
    this.flyOrb(e.x, e.y, 0xd0b8ff, 220, () => this.strike(e));
  }

  /** drake: a cone of fire that burns everything close to the target */
  private breathe(e: Enemy): void {
    sound.sfx('cast');
    const angle = Phaser.Math.Angle.Between(this.x, this.y, e.x, e.y);
    const far = Phaser.Math.Distance.Between(this.x, this.y, e.x, e.y) + 8;
    for (let i = -2; i <= 2; i++) {
      this.flyOrb(this.x + Math.cos(angle + i * 0.18) * far, this.y + Math.sin(angle + i * 0.18) * far, i % 2 ? 0xffb040 : 0xff7a30, 260);
    }
    const { x, y } = e;
    this.scene.time.delayedCall(260, () => {
      for (const o of [...this.world.enemies]) {
        if (!o.active || !o.alive || o.kind === 'dummy' || o.kind === 'duelist') continue;
        if (o === e || Phaser.Math.Distance.Between(x, y, o.x, o.y) < 34) this.strike(o, this.damage + 1);
      }
    });
  }

  remove(): void {
    this.flatHat.destroy();
    this.shadow.destroy();
    this.destroy();
  }
}
