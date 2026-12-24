import Phaser from 'phaser';
import { memory } from '../story/memory';
import { worldScale } from '../systems/rebirth';

/** someone a monster can go for: you, or your friend in co-op */
export interface Target {
  x: number;
  y: number;
  dead: boolean;
  busy: boolean;
}

/** co-op: what the friend's game says about one of its monsters */
export interface RemoteState {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  damage: number;
  alive: boolean;
  angry: boolean;
  slowed: boolean;
}

/**
 * Every enemy of the game uses this class. What changes is its config below.
 *
 * Chapter 1: slime, king (King Slime boss), dummy (straw target)
 * Chapter 2: bat, wisp (shoots fire), sentinel (stone guard), golem (Undercroft boss),
 *            duelist (Cassius, during the duel)
 *
 * Enemies that attack from afar do not create the attack themselves: they emit
 *   'shoot'  (x, y, angle, speed, damage, color)
 *   'slam'   (x, y, radius, delay, damage)
 *   'summon' (x, y, count, kind)
 *   'blink'  (x, y)  a boss vanished and appeared somewhere else
 * and the world scene makes it happen.
 */
export type EnemyKind =
  | 'slime' | 'king' | 'dummy' | 'bat' | 'wisp' | 'sentinel' | 'golem' | 'duelist'
  // chapter 4: the Wildlands
  | 'wolf' | 'thornling' | 'salamander' | 'rockback' | 'blightwood' | 'ashwyrm'
  // chapter 5: the Abyss
  | 'shade' | 'voideye' | 'voidknight' | 'hollow'
  // the Master years: Sky Haven
  | 'griffin' | 'stormwisp' | 'skyguard' | 'stormwyrm'
  // secrets: the hidden legends, and a slime that runs away
  | 'mossback' | 'moonhorn' | 'prism' | 'goldslime';

type Behavior = 'chase' | 'flutter' | 'ranged' | 'boss' | 'duelist' | 'flee' | 'none';

interface EnemyConfig {
  name: string;
  texture: string;
  frame?: string;
  /** looping animation (slime bounce, bat wings...) */
  anim?: string;
  /** walks with a character's walk animations (texture key) */
  walker?: boolean;
  behavior: Behavior;
  hp: number;
  scale: number;
  body: { w: number; h: number; ox: number; oy: number };
  wanderSpeed: number;
  chaseSpeed: number;
  /** moves in little hops (slimes) */
  hops?: boolean;
  /** starts chasing when the player is this close (pixels) */
  sight: number;
  /** gives up when the player is this far from the enemy's home */
  leash: number;
  /** hearts lost when it touches the player */
  damage: number;
  xp: number;
  /** comes back after this many ms (0 = never) */
  respawnTime: number;
  /** how far hits push it (1 = normal, 0 = not at all) */
  weight: number;
  tint?: number;
  death: 'squish' | 'fade';
  /** ranged attack */
  /** ranged attack; spread = number of projectiles in a fan (default 1) */
  shot?: { every: number; speed: number; damage: number; color: number; keepAway: number; spread?: number };
  /** boss ground slam */
  slam?: { every: number; radius: number; delay: number; damage: number };
  /** boss: helpers it calls at half health */
  summon?: { kind: EnemyKind; count: number };
  /** boss: vanishes and reappears next to the player every so many ms */
  blink?: number;
}

const CONFIG: Record<EnemyKind, EnemyConfig> = {
  slime: {
    name: 'Slime', texture: 'slime', frame: 'a', anim: 'slime-idle', behavior: 'chase', hops: true,
    hp: 3, scale: 1, body: { w: 12, h: 8, ox: 2, oy: 4 },
    wanderSpeed: 16, chaseSpeed: 36, sight: 75, leash: 130,
    damage: 1, xp: 5, respawnTime: 25000, weight: 1, death: 'squish',
  },
  king: {
    name: 'King Slime', texture: 'slime', frame: 'a', anim: 'slime-idle', behavior: 'chase', hops: true,
    hp: 24, scale: 2.6, body: { w: 12, h: 8, ox: 2, oy: 4 },
    wanderSpeed: 12, chaseSpeed: 46, sight: 120, leash: 220,
    damage: 2, xp: 60, respawnTime: 0, weight: 0.35, tint: 0xffe060, death: 'squish',
  },
  dummy: {
    name: 'Target', texture: 'target', behavior: 'none',
    hp: 1, scale: 1, body: { w: 10, h: 12, ox: 3, oy: 2 },
    wanderSpeed: 0, chaseSpeed: 0, sight: 0, leash: 0,
    damage: 0, xp: 0, respawnTime: 0, weight: 0, death: 'squish',
  },
  bat: {
    name: 'Cave Bat', texture: 'bat', frame: 'a', anim: 'bat-fly', behavior: 'flutter',
    hp: 2, scale: 1, body: { w: 10, h: 6, ox: 3, oy: 3 },
    wanderSpeed: 22, chaseSpeed: 58, sight: 90, leash: 160,
    damage: 1, xp: 7, respawnTime: 0, weight: 1.3, death: 'fade',
  },
  wisp: {
    name: 'Ember Wisp', texture: 'wisp', frame: 'a', anim: 'wisp-float', behavior: 'ranged',
    hp: 4, scale: 1, body: { w: 8, h: 8, ox: 3, oy: 6 },
    wanderSpeed: 14, chaseSpeed: 34, sight: 120, leash: 170,
    damage: 1, xp: 10, respawnTime: 0, weight: 1, death: 'fade',
    shot: { every: 2800, speed: 70, damage: 1, color: 0xff7a30, keepAway: 64 },
  },
  sentinel: {
    name: 'Stone Sentinel', texture: 'sentinel', behavior: 'chase',
    hp: 9, scale: 1, body: { w: 10, h: 6, ox: 3, oy: 13 },
    wanderSpeed: 0, chaseSpeed: 24, sight: 70, leash: 120,
    damage: 2, xp: 15, respawnTime: 0, weight: 0.4, death: 'fade',
  },
  golem: {
    name: 'Crystal Golem', texture: 'golem', behavior: 'boss',
    hp: 50, scale: 1.5, body: { w: 20, h: 8, ox: 6, oy: 22 },
    wanderSpeed: 0, chaseSpeed: 22, sight: 150, leash: 400,
    damage: 2, xp: 150, respawnTime: 0, weight: 0.12, death: 'fade',
    slam: { every: 3800, radius: 44, delay: 850, damage: 2 },
    summon: { kind: 'bat', count: 3 },
  },
  // ---------------------------------------------------- chapter 4
  wolf: {
    name: 'Grey Wolf', texture: 'wolf', frame: 'a', anim: 'wolf-run', behavior: 'chase',
    hp: 12, scale: 1, body: { w: 14, h: 6, ox: 4, oy: 10 },
    wanderSpeed: 20, chaseSpeed: 66, sight: 100, leash: 190,
    damage: 2, xp: 18, respawnTime: 40000, weight: 0.9, death: 'fade',
  },
  thornling: {
    name: 'Thornling', texture: 'thornling', frame: 'a', anim: 'thornling-walk', behavior: 'ranged',
    hp: 10, scale: 1, body: { w: 10, h: 6, ox: 3, oy: 12 },
    wanderSpeed: 10, chaseSpeed: 26, sight: 115, leash: 170,
    damage: 1, xp: 16, respawnTime: 0, weight: 0.8, death: 'fade',
    shot: { every: 2500, speed: 80, damage: 1, color: 0x7be09a, keepAway: 60 },
  },
  salamander: {
    name: 'Salamander', texture: 'salamander', frame: 'a', anim: 'salamander-walk', behavior: 'ranged',
    hp: 12, scale: 1, body: { w: 14, h: 6, ox: 4, oy: 6 },
    wanderSpeed: 18, chaseSpeed: 44, sight: 120, leash: 180,
    damage: 2, xp: 20, respawnTime: 0, weight: 0.9, death: 'fade',
    shot: { every: 2600, speed: 92, damage: 2, color: 0xff7a30, keepAway: 72 },
  },
  rockback: {
    name: 'Rockback', texture: 'rockback', behavior: 'chase',
    hp: 26, scale: 1, body: { w: 14, h: 6, ox: 3, oy: 13 },
    wanderSpeed: 0, chaseSpeed: 26, sight: 80, leash: 140,
    damage: 3, xp: 26, respawnTime: 0, weight: 0.3, death: 'fade',
  },
  blightwood: {
    name: 'The Blightwood', texture: 'blightwood', frame: 'a', anim: 'blightwood-sway', behavior: 'boss',
    hp: 140, scale: 1.5, body: { w: 22, h: 8, ox: 7, oy: 31 },
    wanderSpeed: 0, chaseSpeed: 18, sight: 170, leash: 400,
    damage: 3, xp: 250, respawnTime: 0, weight: 0.08, death: 'fade',
    slam: { every: 3600, radius: 52, delay: 900, damage: 3 },
    shot: { every: 3000, speed: 85, damage: 2, color: 0xc040e0, keepAway: 0, spread: 5 },
    summon: { kind: 'thornling', count: 2 },
  },
  ashwyrm: {
    name: 'The Ashwyrm', texture: 'ashwyrm', frame: 'a', anim: 'ashwyrm-fly', behavior: 'boss',
    hp: 170, scale: 1.4, body: { w: 24, h: 10, ox: 10, oy: 22 },
    wanderSpeed: 0, chaseSpeed: 30, sight: 180, leash: 400,
    damage: 3, xp: 320, respawnTime: 0, weight: 0.08, death: 'fade',
    slam: { every: 4600, radius: 56, delay: 850, damage: 3 },
    shot: { every: 2200, speed: 105, damage: 2, color: 0xff5a20, keepAway: 0, spread: 3 },
    summon: { kind: 'salamander', count: 2 },
  },
  // ---------------------------------------------------- chapter 5
  shade: {
    name: 'Shade', texture: 'shade', frame: 'a', anim: 'shade-float', behavior: 'flutter',
    hp: 18, scale: 1, body: { w: 10, h: 8, ox: 3, oy: 10 },
    wanderSpeed: 24, chaseSpeed: 68, sight: 110, leash: 200,
    damage: 2, xp: 30, respawnTime: 0, weight: 1, death: 'fade',
  },
  voideye: {
    name: 'Void Eye', texture: 'voideye', frame: 'a', anim: 'voideye-look', behavior: 'ranged',
    hp: 16, scale: 1, body: { w: 10, h: 8, ox: 4, oy: 8 },
    wanderSpeed: 12, chaseSpeed: 30, sight: 130, leash: 190,
    damage: 2, xp: 32, respawnTime: 0, weight: 0.8, death: 'fade',
    shot: { every: 2100, speed: 95, damage: 2, color: 0xa040e0, keepAway: 70 },
  },
  voidknight: {
    name: 'Void Knight', texture: 'voidknight', behavior: 'chase',
    hp: 40, scale: 1, body: { w: 12, h: 6, ox: 4, oy: 19 },
    wanderSpeed: 0, chaseSpeed: 32, sight: 90, leash: 160,
    damage: 3, xp: 45, respawnTime: 0, weight: 0.3, death: 'fade',
  },
  hollow: {
    name: 'The Hollow One', texture: 'hollow', frame: 'a', anim: 'hollow-float', behavior: 'boss',
    hp: 320, scale: 1.3, body: { w: 18, h: 8, ox: 8, oy: 37 },
    wanderSpeed: 0, chaseSpeed: 26, sight: 220, leash: 600,
    damage: 3, xp: 600, respawnTime: 0, weight: 0.05, death: 'fade',
    slam: { every: 4200, radius: 58, delay: 850, damage: 3 },
    shot: { every: 2000, speed: 100, damage: 2, color: 0xa040e0, keepAway: 0, spread: 5 },
    summon: { kind: 'shade', count: 3 },
    blink: 5500,
  },
  // ---------------------------------------------------- Sky Haven
  griffin: {
    name: 'Griffin', texture: 'griffin', frame: 'a', anim: 'griffin-fly', behavior: 'flutter',
    hp: 40, scale: 1, body: { w: 14, h: 8, ox: 5, oy: 9 },
    wanderSpeed: 26, chaseSpeed: 78, sight: 120, leash: 220,
    damage: 3, xp: 70, respawnTime: 60000, weight: 0.8, death: 'fade',
  },
  stormwisp: {
    name: 'Storm Wisp', texture: 'wisp', frame: 'a', anim: 'wisp-float', behavior: 'ranged', tint: 0x9fe8ff,
    hp: 32, scale: 1.2, body: { w: 8, h: 8, ox: 3, oy: 6 },
    wanderSpeed: 16, chaseSpeed: 38, sight: 140, leash: 200,
    damage: 3, xp: 65, respawnTime: 60000, weight: 0.8, death: 'fade',
    shot: { every: 2000, speed: 115, damage: 3, color: 0x9fe8ff, keepAway: 80 },
  },
  skyguard: {
    name: 'Skyguard', texture: 'sentinel', behavior: 'chase', tint: 0xf0e0a0,
    hp: 80, scale: 1.2, body: { w: 10, h: 6, ox: 3, oy: 13 },
    wanderSpeed: 0, chaseSpeed: 34, sight: 90, leash: 160,
    damage: 4, xp: 90, respawnTime: 60000, weight: 0.25, death: 'fade',
  },
  stormwyrm: {
    name: 'The Stormwyrm', texture: 'ashwyrm', frame: 'a', anim: 'ashwyrm-fly', behavior: 'boss', tint: 0x9fd0ff,
    hp: 450, scale: 1.6, body: { w: 24, h: 10, ox: 10, oy: 22 },
    wanderSpeed: 0, chaseSpeed: 34, sight: 220, leash: 600,
    damage: 4, xp: 1200, respawnTime: 0, weight: 0.05, death: 'fade',
    slam: { every: 4000, radius: 60, delay: 800, damage: 4 },
    shot: { every: 1900, speed: 115, damage: 3, color: 0x9fe8ff, keepAway: 0, spread: 5 },
    summon: { kind: 'griffin', count: 2 },
    blink: 7000,
  },
  // ---------------------------------------------------- secrets
  mossback: {
    name: 'Old Mossback', texture: 'mossback', frame: 'a', anim: 'mossback-move', behavior: 'boss',
    hp: 120, scale: 1.4, body: { w: 28, h: 9, ox: 8, oy: 23 },
    wanderSpeed: 0, chaseSpeed: 26, sight: 260, leash: 500,
    damage: 2, xp: 260, respawnTime: 0, weight: 0.06, death: 'fade',
    slam: { every: 3000, radius: 62, delay: 900, damage: 3 },
    shot: { every: 2800, speed: 80, damage: 2, color: 0x8ad04a, keepAway: 0, spread: 3 },
    summon: { kind: 'slime', count: 4 },
  },
  moonhorn: {
    name: 'Moonhorn', texture: 'moonhorn', frame: 'a', anim: 'moonhorn-move', behavior: 'boss',
    hp: 240, scale: 1.3, body: { w: 20, h: 8, ox: 8, oy: 32 },
    wanderSpeed: 0, chaseSpeed: 44, sight: 260, leash: 500,
    damage: 3, xp: 420, respawnTime: 0, weight: 0.08, death: 'fade',
    slam: { every: 4200, radius: 50, delay: 750, damage: 3 },
    shot: { every: 2300, speed: 110, damage: 2, color: 0x9fd0ff, keepAway: 0, spread: 5 },
    summon: { kind: 'wolf', count: 2 },
    blink: 5200,
  },
  prism: {
    name: 'The Prism Colossus', texture: 'golem', behavior: 'boss', tint: 0xe0b0ff,
    hp: 620, scale: 1.9, body: { w: 20, h: 8, ox: 6, oy: 22 },
    wanderSpeed: 0, chaseSpeed: 27, sight: 260, leash: 500,
    damage: 4, xp: 1500, respawnTime: 0, weight: 0.04, death: 'fade',
    slam: { every: 3300, radius: 66, delay: 850, damage: 4 },
    shot: { every: 2100, speed: 100, damage: 3, color: 0xe0a0ff, keepAway: 0, spread: 7 },
    summon: { kind: 'wisp', count: 4 },
  },
  goldslime: {
    name: 'Golden Slime', texture: 'goldslime', frame: 'a', anim: 'goldslime-move', behavior: 'flee', hops: true,
    hp: 6, scale: 1.1, body: { w: 12, h: 8, ox: 2, oy: 4 },
    wanderSpeed: 22, chaseSpeed: 74, sight: 100, leash: 9999,
    damage: 0, xp: 40, respawnTime: 0, weight: 0.5, death: 'squish',
  },
  duelist: {
    name: 'Cassius', texture: 'npc_cassius', frame: 'down0', walker: true, behavior: 'duelist',
    hp: 14, scale: 1, body: { w: 8, h: 5, ox: 4, oy: 13 },
    wanderSpeed: 0, chaseSpeed: 42, sight: 400, leash: 400,
    damage: 1, xp: 0, respawnTime: 0, weight: 0.7, death: 'fade',
    shot: { every: 2600, speed: 95, damage: 1, color: 0x4aa8ff, keepAway: 0 },
  },
};

export const isEnemyKind = (v: unknown): v is EnemyKind => typeof v === 'string' && Object.prototype.hasOwnProperty.call(CONFIG, v);

const STUN_TIME = 220;

/** these float or fly: their shadow is drawn a little below them */
export const FLYERS = new Set<EnemyKind>(['bat', 'wisp', 'stormwisp', 'griffin', 'shade', 'voideye', 'ashwyrm', 'stormwyrm', 'hollow']);
const KNOCKBACK_SPEED = 130;

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  readonly kind: EnemyKind;
  readonly displayName: string;
  damage: number;
  readonly xp: number;
  maxHp: number;
  hp: number;
  /** co-op: its name in the messages */
  netId = '';
  /** co-op: the friend's game moves it, ours only shows it */
  remote = false;
  private goal: RemoteState | null = null;
  /** what it is in our own world, to be itself again when the friend leaves */
  private self: { damage: number; maxHp: number } | null = null;
  /** id of the last player swing that hit this enemy */
  lastHitId = -1;

  private cfg: EnemyConfig;
  private dead = false;
  private home: Phaser.Math.Vector2;
  private extraDamage = 0;
  private wanderTimer = 0;
  private wanderDir = new Phaser.Math.Vector2();
  private stunUntil = 0;
  private slowUntil = 0;
  private actionUntil = 0;
  private nextShotAt = 0;
  private nextSlamAt = 0;
  private nextBlinkAt = 0;
  private enraged = false;
  private dodgeUntil = 0;
  private wobble = Math.random() * 1000;
  private barBack: Phaser.GameObjects.Rectangle;
  private barFill: Phaser.GameObjects.Rectangle;
  private barW: number;
  private shadow: Phaser.GameObjects.Image;
  private flying: boolean;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: EnemyKind = 'slime') {
    const cfg = CONFIG[kind];
    super(scene, x, y, cfg.texture, cfg.frame);
    this.kind = kind;
    this.cfg = cfg;
    this.displayName = cfg.name;
    // every new life of the hero, the monsters are tougher (straw targets are not)
    const scale = cfg.behavior === 'none' ? { hp: 1, damage: 0, reward: 1 } : worldScale(memory);
    this.maxHp = Math.round(cfg.hp * scale.hp);
    this.hp = this.maxHp;
    this.extraDamage = cfg.damage > 0 ? scale.damage : 0;
    this.damage = cfg.damage + this.extraDamage;
    this.xp = Math.round(cfg.xp * scale.reward);
    this.home = new Phaser.Math.Vector2(x, y);

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setScale(cfg.scale);
    this.flying = FLYERS.has(kind);
    this.shadow = scene.add
      .image(x, y, 'shadow')
      .setScale(Math.max(0.6, (this.displayWidth / 16) * 0.8), Math.max(0.6, this.displayWidth / 24))
      .setAlpha(this.flying ? 0.6 : 1);
    this.placeShadow();

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(cfg.body.w, cfg.body.h).setOffset(cfg.body.ox, cfg.body.oy);
    if (cfg.behavior === 'none') body.setImmovable(true);
    else body.setCollideWorldBounds(true);
    if (cfg.anim) this.play({ key: cfg.anim, startFrame: Math.random() < 0.5 ? 0 : 1 });
    this.refreshTint();

    // the first attacks come a little later, so you are not hit the moment you arrive
    const now = scene.time.now;
    this.nextShotAt = now + 1200 + Math.random() * 1200;
    this.nextSlamAt = now + 2500;
    this.nextBlinkAt = now + 4000;

    this.barW = cfg.behavior === 'boss' || kind === 'king' ? 30 : 12;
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

  get isBoss(): boolean {
    return this.cfg.behavior === 'boss' || this.kind === 'king';
  }

  /** Can be shared with a friend (straw targets and Cassius's duel are only yours). */
  get shared(): boolean {
    return this.cfg.behavior !== 'none' && this.cfg.behavior !== 'duelist';
  }

  get comesBack(): boolean {
    return this.cfg.respawnTime > 0;
  }

  get angry(): boolean {
    return this.enraged;
  }

  get slowed(): boolean {
    return this.scene.time.now < this.slowUntil;
  }

  // ------------------------------------------------------ co-op

  /** Hand this monster over to the friend's game, or take it back. */
  setRemote(on: boolean): void {
    if (this.remote === on) return;
    this.remote = on;
    this.goal = null;
    if (on) {
      this.self = { damage: this.damage, maxHp: this.maxHp };
      if (this.alive) this.setVelocity(0, 0);
      return;
    }
    if (this.self) {
      this.hp = Math.max(1, Math.round((this.hp / this.maxHp) * this.self.maxHp));
      this.damage = this.self.damage;
      this.maxHp = this.self.maxHp;
      this.self = null;
    }
    if (this.dead) this.comeBackLater();
  }

  setRemoteState(s: RemoteState): void {
    this.goal = s;
    this.damage = s.damage;
    this.maxHp = s.maxHp;
    this.hp = s.hp;
    if (s.alive && this.dead) {
      this.respawn();
      this.hp = s.hp;
      (this.body as Phaser.Physics.Arcade.Body).reset(s.x, s.y);
    } else if (!s.alive && !this.dead) this.fall();
    if (this.dead) return;
    if (s.angry !== this.enraged) {
      this.enraged = s.angry;
      this.refreshTint();
    }
    if (s.slowed) {
      if (!this.slowed) this.slow(400);
      else this.slowUntil = Math.max(this.slowUntil, this.scene.time.now + 400);
    }
  }

  /** It died in the friend's game. */
  fall(): void {
    if (this.dead) return;
    this.hp = 0;
    this.die();
  }

  /** Glide to where the friend's game says it is. */
  private followGoal(delta: number): void {
    const g = this.goal;
    if (!g) return;
    const far = Phaser.Math.Distance.Between(this.x, this.y, g.x, g.y);
    const k = far > 80 ? 1 : 1 - Math.exp(-delta / 80);
    const vx = g.x - this.x;
    const vy = g.y - this.y;
    this.setPosition(this.x + vx * k, this.y + vy * k);
    this.setVelocity(0, 0);
    if (this.cfg.walker) this.animateWalk(far > 1 ? vx * 10 : 0, far > 1 ? vy * 10 : 0);
  }

  /** True when touching this enemy should hurt the player. */
  get dangerous(): boolean {
    return this.alive && this.damage > 0 && this.scene.time.now >= this.stunUntil;
  }

  private placeShadow(): void {
    const bottom = this.y + this.displayHeight / 2;
    this.shadow.setPosition(this.x, this.flying ? bottom + 5 : bottom - 1).setDepth(this.y - 2);
  }

  tick(delta: number, player: Target): void {
    if (!this.alive || this.cfg.behavior === 'none') return;
    const now = this.scene.time.now;
    this.placeShadow();

    this.setDepth(this.y + 6);
    this.updateBar();

    if (this.slowUntil !== 0 && now >= this.slowUntil) {
      this.slowUntil = 0;
      this.refreshTint();
    }
    if (this.remote) {
      this.followGoal(delta);
      return;
    }
    if (now < this.stunUntil) return; // flying back after a hit
    if (now < this.actionUntil) {
      this.setVelocity(0, 0); // busy with an attack
      return;
    }

    const slow = now < this.slowUntil ? 0.4 : 1;
    const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
    const playerFromHome = Phaser.Math.Distance.Between(this.home.x, this.home.y, player.x, player.y);
    const sees =
      !player.dead && !player.busy && dist < this.cfg.sight && playerFromHome < this.cfg.leash;

    if (!sees) {
      this.wander(delta, slow);
    } else {
      switch (this.cfg.behavior) {
        case 'chase':
          this.chase(player, slow);
          break;
        case 'flutter':
          this.flutter(player, slow);
          break;
        case 'ranged':
          this.ranged(player, dist, slow);
          break;
        case 'boss':
          this.boss(player, dist, slow);
          break;
        case 'duelist':
          this.duel(player, dist, slow);
          break;
        case 'flee':
          this.flee(player, slow);
          break;
      }
    }
    if (this.cfg.walker) this.animateWalk();
  }

  // ------------------------------------------------------ behaviors

  private chase(player: Target, slow: number): void {
    const now = this.scene.time.now;
    const hop = this.cfg.hops ? 0.35 + 0.65 * Math.abs(Math.sin(now / 170)) : 1;
    this.scene.physics.moveTo(this, player.x, player.y, this.cfg.chaseSpeed * hop * slow);
  }

  /** the Golden Slime: away from you, sideways when a wall is in the way, and it gets tired now and then */
  private flee(player: Target, slow: number): void {
    const now = this.scene.time.now;
    const body = this.body as Phaser.Physics.Arcade.Body;
    let angle = Phaser.Math.Angle.Between(player.x, player.y, this.x, this.y);
    if (!body.blocked.none || !body.touching.none) this.dodgeUntil = now + 450;
    if (now < this.dodgeUntil) angle += (Math.floor((now + this.wobble) / 900) % 2 ? 1 : -1) * 1.5;
    const tired = (now + this.wobble) % 4200 > 3100 ? 0.35 : 1;
    const hop = 0.5 + 0.5 * Math.abs(Math.sin(now / 110));
    const speed = this.cfg.chaseSpeed * hop * slow * tired;
    this.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
  }

  /** bats: fly at you in a wobbly line */
  private flutter(player: Target, slow: number): void {
    const dir = new Phaser.Math.Vector2(player.x - this.x, player.y - this.y).normalize();
    const side = Math.sin((this.scene.time.now + this.wobble) / 140) * 0.9;
    dir.add(new Phaser.Math.Vector2(-dir.y * side, dir.x * side)).normalize();
    dir.scale(this.cfg.chaseSpeed * slow);
    this.setVelocity(dir.x, dir.y);
  }

  /** wisps: keep their distance and shoot */
  private ranged(player: Target, dist: number, slow: number): void {
    const shot = this.cfg.shot!;
    const dir = new Phaser.Math.Vector2(player.x - this.x, player.y - this.y).normalize();
    let move: Phaser.Math.Vector2;
    if (dist < shot.keepAway - 12) move = dir.clone().negate();
    else if (dist > shot.keepAway + 28) move = dir.clone();
    else {
      const side = Math.sin((this.scene.time.now + this.wobble) / 900) > 0 ? 1 : -1;
      move = new Phaser.Math.Vector2(-dir.y * side, dir.x * side).scale(0.6);
    }
    move.scale(this.cfg.chaseSpeed * slow);
    this.setVelocity(move.x, move.y);
    this.tryShoot(player);
  }

  /** the golem: walks at you, slams the ground, calls bats when hurt */
  private boss(player: Target, dist: number, slow: number): void {
    const now = this.scene.time.now;
    const slam = this.cfg.slam!;
    if (this.cfg.blink && now >= this.nextBlinkAt && dist > 50) {
      this.nextBlinkAt = now + this.cfg.blink * (this.enraged ? 0.6 : 1);
      const a = Math.random() * Math.PI * 2;
      const x = player.x + Math.cos(a) * 64;
      const y = player.y + Math.sin(a) * 48;
      this.emit('blink', this.x, this.y);
      this.setPosition(x, y);
      (this.body as Phaser.Physics.Arcade.Body).reset(x, y);
      this.emit('blink', x, y);
      this.actionUntil = now + 400;
      return;
    }
    if (now >= this.nextSlamAt && dist < 110) {
      this.setVelocity(0, 0);
      this.actionUntil = now + slam.delay + 350;
      this.nextSlamAt = now + slam.every * (this.enraged ? 0.7 : 1);
      this.emit('slam', this.x, this.y + this.displayHeight / 2 - 6, slam.radius, slam.delay, slam.damage + this.extraDamage);
      return;
    }
    const speed = this.cfg.chaseSpeed * (this.enraged ? 1.5 : 1) * slow;
    this.scene.physics.moveTo(this, player.x, player.y, speed);
    this.tryShoot(player);
  }

  /** Cassius: runs at you with his sword and throws water bolts */
  private duel(player: Target, dist: number, slow: number): void {
    this.scene.physics.moveTo(this, player.x, player.y, this.cfg.chaseSpeed * slow);
    if (dist > 45) this.tryShoot(player);
  }

  private tryShoot(player: Target): void {
    const now = this.scene.time.now;
    const shot = this.cfg.shot;
    if (!shot || now < this.nextShotAt) return;
    this.nextShotAt = now + shot.every + Math.random() * 500;
    const angle = Phaser.Math.Angle.Between(this.x, this.y, player.x, player.y + 2);
    const n = shot.spread ?? 1;
    for (let i = 0; i < n; i++) {
      const a = angle + (i - (n - 1) / 2) * 0.32;
      this.emit('shoot', this.x, this.y, a, shot.speed, shot.damage + this.extraDamage, shot.color);
    }
  }

  private wander(delta: number, slow: number): void {
    if (this.cfg.wanderSpeed === 0) {
      // guards stand still and go back to their post
      const fromHome = Phaser.Math.Distance.Between(this.x, this.y, this.home.x, this.home.y);
      if (fromHome > 6) this.scene.physics.moveTo(this, this.home.x, this.home.y, 20);
      else this.setVelocity(0, 0);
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

  private animateWalk(vx = this.body!.velocity.x, vy = this.body!.velocity.y): void {
    const key = this.cfg.texture;
    if (Math.abs(vx) < 2 && Math.abs(vy) < 2) {
      this.anims.play(`${key}-idle-down`, true);
      return;
    }
    const dir = Math.abs(vx) > Math.abs(vy) ? 'side' : vy < 0 ? 'up' : 'down';
    this.setFlipX(dir === 'side' && vx < 0);
    this.anims.play(`${key}-walk-${dir}`, true);
  }

  // --------------------------------------------------------- damage

  /** Move slowly for a while (water magic). */
  slow(duration: number): void {
    if (!this.alive || this.cfg.behavior === 'none') return;
    this.slowUntil = this.scene.time.now + duration;
    this.refreshTint();
    this.emit('slowed', duration);
  }

  private refreshTint(): void {
    if (this.alive && this.scene.time.now < this.slowUntil) this.setTint(0x80b8ff);
    else if (this.enraged) this.setTint(0xff9090);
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
    if (this.remote) {
      // only the flash: the friend's game counts the damage
      this.setTintFill(0xffffff);
      this.scene.time.delayedCall(90, () => {
        if (this.active) this.refreshTint();
      });
      return false;
    }
    this.hp -= damage;

    if (this.cfg.weight > 0) {
      const push = new Phaser.Math.Vector2(this.x - fromX, this.y - fromY);
      if (push.lengthSq() === 0) push.set(0, -1);
      push.normalize().scale((opts.knockback ?? KNOCKBACK_SPEED) * this.cfg.weight);
      this.setVelocity(push.x, push.y);
      this.stunUntil = this.scene.time.now + (opts.stun ?? STUN_TIME) * Math.min(1, this.cfg.weight);
    }

    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(90, () => {
      if (this.active) this.refreshTint();
    });

    // the golem gets angry at half health and calls for help
    if (this.cfg.behavior === 'boss' && !this.enraged && this.hp > 0 && this.hp <= this.maxHp / 2) {
      this.enraged = true;
      const help = this.cfg.summon ?? { kind: 'bat', count: 3 };
      this.emit('summon', this.x, this.y, help.count, help.kind);
    }

    if (this.hp > 0) return false;
    this.die();
    return true;
  }

  private die(): void {
    this.dead = true;
    this.setVelocity(0, 0);
    this.anims.stop();
    (this.body as Phaser.Physics.Arcade.Body).enable = false;
    this.barBack.setVisible(false);
    this.barFill.setVisible(false);
    this.scene.tweens.add({ targets: this.shadow, alpha: 0, duration: 400 });
    const squish = this.cfg.death === 'squish';
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleX: this.cfg.scale * (squish ? 1.5 : 1),
      scaleY: this.cfg.scale * (squish ? 0.3 : 1),
      y: squish ? this.y : this.y - 4,
      duration: squish ? 260 : 500,
      onComplete: () => this.setVisible(false),
    });
    this.comeBackLater();
  }

  private comeBackLater(): void {
    if (!this.comesBack || this.remote) return;
    this.scene.time.delayedCall(this.cfg.respawnTime, () => {
      if (this.active && this.dead && !this.remote) this.respawn();
    });
  }

  /** Come back to life at home with full health (also used when the player faints). */
  respawn(): void {
    this.dead = false;
    this.hp = this.maxHp;
    this.enraged = false;
    this.lastHitId = -1;
    this.stunUntil = 0;
    this.slowUntil = 0;
    this.actionUntil = 0;
    this.wanderTimer = 0;
    this.scene.tweens.killTweensOf(this);
    this.refreshTint();
    this.setPosition(this.home.x, this.home.y);
    this.setVisible(true).setAlpha(1).setScale(this.cfg.scale);
    this.scene.tweens.killTweensOf(this.shadow);
    this.shadow.setAlpha(this.flying ? 0.6 : 1);
    this.placeShadow();
    if (this.cfg.anim) this.play(this.cfg.anim);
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
    this.shadow.destroy();
    this.destroy();
  }

  private updateBar(): void {
    const show = this.alive && this.hp < this.maxHp;
    this.barBack.setVisible(show);
    this.barFill.setVisible(show);
    if (!show) return;
    const top = this.y - this.displayHeight / 2 - 3;
    this.barBack.setPosition(this.x, top).setDepth(this.depth + 1);
    this.barFill.setPosition(this.x - this.barW / 2, top).setDepth(this.depth + 2);
    this.barFill.width = this.barW * (this.hp / this.maxHp);
  }
}
