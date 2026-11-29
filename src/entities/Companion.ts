import Phaser from 'phaser';
import { sound } from '../audio/sound';
import type { WorldApi } from '../story/world';
import type { Enemy } from './Enemy';

const FOLLOW_GAP = 22; // she stays this close
const HEAL_EVERY = 9000; // ms
const BOLT_EVERY = 2200; // ms
const BOLT_RANGE = 120;

/**
 * Lyra, fighting at your side in the Abyss.
 * She follows you, heals one heart every few seconds when you are hurt,
 * and throws bolts of light at the nearest enemy. Enemies do not target her.
 */
export class Companion extends Phaser.Physics.Arcade.Sprite {
  private nextHealAt = 0;
  private nextBoltAt = 0;
  private shadow: Phaser.GameObjects.Image;

  constructor(private world: WorldApi) {
    super(world.scene, world.player.x - 16, world.player.y + 4, 'npc_lyra', 'down0');
    world.scene.add.existing(this);
    world.scene.physics.add.existing(this);
    this.shadow = world.scene.add.image(this.x, this.y, 'shadow');
    const now = world.scene.time.now;
    this.nextHealAt = now + HEAL_EVERY;
    this.nextBoltAt = now + 1500;
  }

  tick(): void {
    const p = this.world.player;
    const now = this.scene.time.now;
    this.setDepth(this.y + 8);
    this.shadow.setPosition(this.x, this.y + this.height / 2 - 1).setDepth(this.depth - 1);

    // follow
    const dist = Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y);
    if (dist > 220) {
      this.setPosition(p.x - 16, p.y + 4);
      (this.body as Phaser.Physics.Arcade.Body).reset(p.x - 16, p.y + 4);
    } else if (dist > FOLLOW_GAP) {
      this.scene.physics.moveToObject(this, p, dist > 70 ? 130 : 80);
    } else {
      this.setVelocity(0, 0);
    }
    this.animate();
    if (p.dead) return;

    // heal
    if (now >= this.nextHealAt && p.hp < p.maxHp) {
      this.nextHealAt = now + HEAL_EVERY;
      p.heal(1);
      this.world.burst(p.x, p.y, 0x7be09a, 10);
      sound.sfx('heal');
    }

    // light bolt
    if (now >= this.nextBoltAt) {
      const target = this.nearestEnemy();
      if (target) {
        this.nextBoltAt = now + BOLT_EVERY;
        this.bolt(target);
      }
    }
  }

  private nearestEnemy(): Enemy | null {
    let best: Enemy | null = null;
    let bestDist = BOLT_RANGE;
    for (const e of this.world.enemies) {
      if (!e.active || !e.alive || e.kind === 'dummy') continue;
      const d = Phaser.Math.Distance.Between(this.x, this.y, e.x, e.y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private bolt(target: Enemy): void {
    const orb = this.scene.add.image(this.x, this.y - 4, 'orb').setTint(0xfff4a0).setDepth(8600);
    sound.sfx('cast');
    this.scene.tweens.add({
      targets: orb,
      x: target.x,
      y: target.y,
      duration: 180,
      onComplete: () => {
        orb.destroy();
        if (!target.active || !target.alive) return;
        const damage = 2 + Math.floor(this.world.player.level / 6);
        this.world.hit(target, damage, this.x, this.y, { knockback: 60, source: 'lyra' });
        this.world.burst(target.x, target.y, 0xfff4a0, 6);
      },
    });
  }

  private animate(): void {
    const v = (this.body as Phaser.Physics.Arcade.Body).velocity;
    if (Math.abs(v.x) < 2 && Math.abs(v.y) < 2) {
      this.anims.play('npc_lyra-idle-down', true);
      return;
    }
    const dir = Math.abs(v.x) > Math.abs(v.y) ? 'side' : v.y < 0 ? 'up' : 'down';
    this.setFlipX(dir === 'side' && v.x < 0);
    this.anims.play(`npc_lyra-walk-${dir}`, true);
  }
}
