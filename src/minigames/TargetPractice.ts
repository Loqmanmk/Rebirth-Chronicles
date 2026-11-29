import Phaser from 'phaser';
import { Enemy } from '../entities/Enemy';

const TIME_LIMIT = 40000; // ms

/**
 * Elder Maren's lesson: straw targets appear around the plaza.
 * Break them all (spell or sword) before the time runs out.
 * The targets are added to the scene's enemy list, so every attack can hit them.
 */
export class TargetPractice {
  active = false;
  private endsAt = 0;
  private hits = 0;

  constructor(
    private scene: Phaser.Scene,
    private enemies: Enemy[],
    private spots: { x: number; y: number }[],
    private onEnd: (won: boolean) => void,
    private timeLimit = TIME_LIMIT,
  ) {}

  start(): void {
    if (this.active) return;
    this.active = true;
    this.hits = 0;
    this.endsAt = this.scene.time.now + this.timeLimit;
    for (const spot of this.spots) {
      const target = new Enemy(this.scene, spot.x, spot.y, 'dummy');
      target.setScale(0);
      this.scene.tweens.add({ targets: target, scale: 1, duration: 250, ease: 'Back.easeOut' });
      this.enemies.push(target);
    }
  }

  /** The scene calls this when a target is destroyed. */
  targetDown(): void {
    if (!this.active) return;
    this.hits++;
    // wait a moment: the enemy list must not change while an attack is still being resolved
    if (this.hits >= this.spots.length) {
      this.scene.time.delayedCall(60, () => {
        if (this.active) this.finish(true);
      });
    }
  }

  update(): void {
    if (!this.active) return;
    const left = Math.max(0, Math.ceil((this.endsAt - this.scene.time.now) / 1000));
    this.scene.game.events.emit(
      'hud',
      `Target practice     ${this.hits} / ${this.spots.length}     ${left}s`,
    );
    if (this.scene.time.now >= this.endsAt) this.finish(false);
  }

  private finish(won: boolean): void {
    this.active = false;
    this.scene.game.events.emit('hud', null);
    // take every target out of the enemy list (the list is shared, so edit it in place)
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (enemy.kind !== 'dummy') continue;
      this.enemies.splice(i, 1);
      if (enemy.alive) enemy.remove();
      else this.scene.time.delayedCall(400, () => enemy.remove());
    }
    this.onEnd(won);
  }
}
