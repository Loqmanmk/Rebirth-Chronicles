import Phaser from 'phaser';
import type { Player } from './Player';

/**
 * Enemies of chapter 1. They all share this class:
 *  - slime: weak, wanders, hurts on touch
 *  - king:  the chapter boss, a huge slime
 *  - dummy: a straw target for Elder Maren's lesson (does nothing)
 */
export type EnemyKind = 'slime' | 'king' | 'dummy';

interface EnemyConfig {
  texture: string;
  frame?: string;
  hp: number;
  scale: number;
  wanderSpeed: number;
  chaseSpeed: number;
  /** starts chasing when the player is this close (pixels) */
  sight: number;
  /** gives up when the player is this far from the enemy's home */
  leash: number;
  /** hearts lost when it touches the player */
  damage: number;
  xp: number;
  /** comes back after this many ms (0 = never) */
  respawnTime: number;
  tint?: number;
}

const CONFIG: Record<EnemyKind, EnemyConfig> = {
  slime: {
    texture: 'slime', frame: 'a', hp: 3, scale: 1,
    wanderSpeed: 16, chaseSpeed: 36, sight: 75, leash: 130,
    damage: 1, xp: 5, respawnTime: 25000,
  },
  king: {
    texture: 'slime', frame: 'a', hp: 24, scale: 2.6,
    wanderSpeed: 12, chaseSpeed: 46, sight: 120, leash: 220,
    damage: 2, xp: 60, respawnTime: 0, tint: 0xffe060,
  },
  dummy: {
    texture: 'target', hp: 1, scale: 1,
    wanderSpeed: 0, chaseSpeed: 0, sight: 0, leash: 0,
    damage: 0, xp: 0, respawnTime: 0,
  },
};

const STUN_TIME = 220;
const KNOCKBACK_SPEED = 130;

export class Slime extends Phaser.Physics.Arcade.Sprite {
  readonly kind: EnemyKind;
  readonly damage: number;
  readonly xp: number;
  hp: number;
  /** id of the last player swing that hit this enemy */
  lastHitId = -1;

  private cfg: EnemyConfig;
  private dead = false;
  private home: Phaser.Math.Vector2;
  private wanderTimer = 0;
  private wanderDir = new Phaser.Math.Vector2();
  private stunUntil = 0;
  private slowUntil = 0;
  private barBack: Phaser.GameObjects.Rectangle;
  private barFill: Phaser.GameObjects.Rectangle;
  private barW: number;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: EnemyKind = 'slime') {
    const cfg = CONFIG[kind];
    super(scene, x, y, cfg.texture, cfg.frame);
    this.kind = kind;
    this.cfg = cfg;
    this.hp = cfg.hp;
    this.damage = cfg.damage;
    this.xp = cfg.xp;
    this.home = new Phaser.Math.Vector2(x, y);

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setScale(cfg.scale);

    const body = this.body as Phaser.Physics.Arcade.Body;
    if (kind === 'dummy') {
      body.setSize(10, 12).setOffset(3, 2);
      body.setImmovable(true);
    } else {
      body.setSize(12, 8).setOffset(2, 4);
      body.setCollideWorldBounds(true);
      this.play({ key: 'slime-idle', startFrame: Math.random() < 0.5 ? 0 : 1 });
    }
    this.refreshTint();

    this.barW = kind === 'king' ? 30 : 12;
    this.barBack = scene.add.rectangle(x, y, this.barW + 2, 3, 0x1a1420).setVisible(false);
    this.barFill = scene.add
      .rectangle(x, y, this.barW, 1, 0xe0404a)
      .setOrigin(0, 0.5)
      .setVisible(false);
    this.setDepth(y + 6);
  }

  get alive(): boolean {
    return !this.dead;
  }

  /** True when touching this enemy should hurt the player. */
  get dangerous(): boolean {
    return this.alive && this.damage > 0 && this.scene.time.now >= this.stunUntil;
  }

  tick(delta: number, player: Player): void {
    if (!this.alive || this.kind === 'dummy') return;
    const now = this.scene.time.now;

    this.setDepth(this.y + 6);
    this.updateBar();

    if (this.slowUntil !== 0 && now >= this.slowUntil) {
      this.slowUntil = 0;
      this.refreshTint();
    }
    if (now < this.stunUntil) return; // flying back after a hit
    const slow = now < this.slowUntil ? 0.4 : 1;

    const toPlayer = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
    const playerFromHome = Phaser.Math.Distance.Between(this.home.x, this.home.y, player.x, player.y);

    if (!player.dead && !player.busy && toPlayer < this.cfg.sight && playerFromHome < this.cfg.leash) {
      // chase, moving in little hops
      const hop = 0.35 + 0.65 * Math.abs(Math.sin(now / 170));
      this.scene.physics.moveToObject(this, player, this.cfg.chaseSpeed * hop * slow);
      return;
    }

    this.wanderTimer -= delta;
    if (this.wanderTimer <= 0) {
      this.wanderTimer = Phaser.Math.Between(800, 2200);
      const fromHome = Phaser.Math.Distance.Between(this.x, this.y, this.home.x, this.home.y);
      if (fromHome > 40) {
        this.wanderDir.set(this.home.x - this.x, this.home.y - this.y).normalize();
      } else if (Math.random() < 0.4) {
        this.wanderDir.set(0, 0);
      } else {
        this.wanderDir.setToPolar(Math.random() * Math.PI * 2, 1);
      }
    }
    const speed = this.cfg.wanderSpeed * slow;
    this.setVelocity(this.wanderDir.x * speed, this.wanderDir.y * speed);
  }

  /** Move slowly for a while (water magic). */
  slow(duration: number): void {
    if (!this.alive || this.kind === 'dummy') return;
    this.slowUntil = this.scene.time.now + duration;
    this.refreshTint();
  }

  private refreshTint(): void {
    if (this.alive && this.scene.time.now < this.slowUntil) this.setTint(0x80b8ff);
    else if (this.cfg.tint !== undefined) this.setTint(this.cfg.tint);
    else this.clearTint();
  }

  /** Returns true if this hit killed the enemy. */
  takeHit(
    damage: number,
    fromX: number,
    fromY: number,
    opts: { knockback?: number; stun?: number } = {},
  ): boolean {
    if (!this.alive) return false;
    this.hp -= damage;

    if (this.kind !== 'dummy') {
      // the boss is heavy: it is pushed back less
      const weight = this.kind === 'king' ? 0.35 : 1;
      const push = new Phaser.Math.Vector2(this.x - fromX, this.y - fromY);
      if (push.lengthSq() === 0) push.set(0, -1);
      push.normalize().scale((opts.knockback ?? KNOCKBACK_SPEED) * weight);
      this.setVelocity(push.x, push.y);
      this.stunUntil = this.scene.time.now + (opts.stun ?? STUN_TIME) * weight;
    }

    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(90, () => {
      if (this.active) this.refreshTint();
    });

    if (this.hp > 0) return false;
    this.die();
    return true;
  }

  private die(): void {
    this.dead = true;
    this.setVelocity(0, 0);
    (this.body as Phaser.Physics.Arcade.Body).enable = false;
    this.barBack.setVisible(false);
    this.barFill.setVisible(false);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleX: this.cfg.scale * 1.5,
      scaleY: this.cfg.scale * 0.3,
      duration: 260,
      onComplete: () => this.setVisible(false),
    });
    if (this.cfg.respawnTime > 0) {
      this.scene.time.delayedCall(this.cfg.respawnTime, () => {
        if (this.active) this.respawn();
      });
    }
  }

  /** Come back to life at home with full health (also used when the player faints). */
  respawn(): void {
    this.dead = false;
    this.hp = this.cfg.hp;
    this.lastHitId = -1;
    this.stunUntil = 0;
    this.slowUntil = 0;
    this.wanderTimer = 0;
    this.scene.tweens.killTweensOf(this);
    this.refreshTint();
    this.setPosition(this.home.x, this.home.y);
    this.setVisible(true).setAlpha(1).setScale(this.cfg.scale);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    body.reset(this.home.x, this.home.y);
    this.updateBar();
  }

  /** Take this enemy out of the game for good. */
  remove(): void {
    this.scene.tweens.killTweensOf(this);
    this.barBack.destroy();
    this.barFill.destroy();
    this.destroy();
  }

  private updateBar(): void {
    const show = this.alive && this.hp < this.cfg.hp;
    this.barBack.setVisible(show);
    this.barFill.setVisible(show);
    if (!show) return;
    const top = this.y - this.displayHeight / 2 - 3;
    this.barBack.setPosition(this.x, top).setDepth(this.depth + 1);
    this.barFill.setPosition(this.x - this.barW / 2, top).setDepth(this.depth + 2);
    this.barFill.width = this.barW * (this.hp / this.cfg.hp);
  }
}
