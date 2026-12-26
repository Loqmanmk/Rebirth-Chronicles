import Phaser from 'phaser';
import type { EmoteId } from '../items/emotes';
import { sound } from '../audio/sound';
import { consume, touch } from '../input/touch';
import { SPELLS, SPELL_BY_ID, type SpellDef, type SpellId } from '../magic/spells';
import {
  MAX_LEVEL,
  STAGE_SKIN,
  ageForLevel,
  stageForLevel,
  statsFor,
  statsForLevel,
  xpToNext,
  type Stage,
} from '../systems/progression';
import type { PlayerSave } from '../systems/save';
import { awakeLevel, heldWeapon, weaponCooldown, type Weapon } from '../items/weapons';
import { memory } from '../story/memory';
import { drawSwing } from './swing';
import type { GuildId } from '../guilds/guilds';

export type Facing = 'down' | 'up' | 'left' | 'right';

const WALK_SPEED = 60;
const RUN_SPEED = 95;

const INVULNERABLE_TIME = 1000; // safe time after being hit (ms)
const KNOCKBACK_TIME = 160;
const KNOCKBACK_SPEED = 150;

const MANA_REGEN = 1.2; // mana per second
const CAST_TIME = 160; // stand still this long when casting (ms)
const SPELL_COOLDOWN = 450; // time between two spells (ms)
const NUMBER_KEYS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'];

const DIRS: Record<Facing, { x: number; y: number; angle: number }> = {
  right: { x: 1, y: 0, angle: 0 },
  down: { x: 0, y: 1, angle: 90 },
  left: { x: -1, y: 0, angle: 180 },
  up: { x: 0, y: -1, angle: 270 },
};

/**
 * The reincarnated hero.
 * Controls: arrows, WASD (QWERTY) or ZQSD (AZERTY). Shift = run. Space or J = sword.
 * K or F = cast the selected spell. 1-5 or R = choose a spell. (E = talk, see VillageScene)
 * G = guild technique (once you are in a guild).
 * Emits 'died' when health reaches 0, 'cast' (with the spell) when a spell is cast
 * and 'technique' when G is pressed.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  level = 1;
  xp = 0;
  stats = statsForLevel(1);

  maxHp = this.stats.maxHp;
  hp = this.maxHp;
  dead = false;
  /** where the fishing float lies, while fishing */
  fishing: { x: number; y: number } | null = null;
  /** true while talking: no control, cannot be hurt */
  busy = false;
  /** during a mini-game: one speed for everybody, no magic, and the attack button is the game's */
  sport: { speed: number; still: boolean } | null = null;
  /** the dance going on (world/EmoteShow.ts) */
  emote: EmoteId | null = null;

  maxMana = this.stats.maxMana;
  mana = this.maxMana;
  /** spells the player has learned */
  readonly known = new Set<SpellId>();
  selected: SpellId | null = null;

  /** guild (step 9): changes the stats */
  guild: GuildId | null = null;
  guildRank = 1;
  /** Iron Skin: nothing hurts until then */
  shieldUntil = 0;
  /** Flame Blade: the sword burns until then */
  flameUntil = 0;
  /** permanent rewards: story blessings (chapter 4) and crafted equipment */
  bonus: { hp: number; strength: number; magic: number; mana: number; speed?: number; regen?: number } = { hp: 0, strength: 0, magic: 0, mana: 0 };

  /** Area hit by the current swing, or null when not attacking. */
  attackHitbox: Phaser.Geom.Rectangle | null = null;
  /** The weapon of the current swing. */
  weapon: Weapon = heldWeapon(memory);
  weaponLevel = 1;
  /** Changes on every swing, so one swing can hit an enemy only once. */
  attackId = 0;

  private keys: Record<string, Phaser.Input.Keyboard.Key>;
  private facing: Facing = 'down';
  private attackUntil = 0;
  private nextAttackAt = 0;
  private knockUntil = 0;
  private invulnerableUntil = 0;
  private nextSpellAt = 0;
  private skin = STAGE_SKIN.Child;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'player', 'down0');
    scene.add.existing(this);
    scene.physics.add.existing(this);

    // Only the feet collide, so the head can overlap things behind the player.
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(8, 5).setOffset(4, 11);
    body.setCollideWorldBounds(true);

    this.keys = scene.input.keyboard!.addKeys(
      'UP,DOWN,LEFT,RIGHT,W,A,S,D,Z,Q,SHIFT,SPACE,J,K,F,R,G,ONE,TWO,THREE,FOUR,FIVE',
    ) as Record<string, Phaser.Input.Keyboard.Key>;

    this.publishHp();
    this.publishMagic();
    this.publishProgress();
  }

  get stage(): Stage {
    return stageForLevel(this.level);
  }

  /** Unit vector of the direction the player is looking at. */
  get facingDir(): { x: number; y: number; angle: number } {
    return DIRS[this.facing];
  }

  private get animDir(): string {
    return this.facing === 'left' || this.facing === 'right' ? 'side' : this.facing;
  }

  update(delta: number): void {
    const now = this.scene.time.now;
    this.setDepth(this.y + 8); // lower on screen = drawn in front

    if (this.dead) return;

    this.mana = Math.min(this.maxMana, this.mana + (MANA_REGEN * this.stats.regen * delta) / 1000);
    this.scene.registry.set('mana', this.mana);

    // blink while invulnerable
    this.setAlpha(now < this.invulnerableUntil && Math.floor(now / 80) % 2 === 0 ? 0.35 : 1);
    // guild techniques show on the body
    if (now < this.shieldUntil) this.setTint(0xb8c0d8);
    else if (now < this.flameUntil) this.setTint(Math.floor(now / 120) % 2 ? 0xffb080 : 0xffd0a0);
    else if (this.isTinted && this.tintTopLeft !== 0xff6060) this.clearTint();

    if (now < this.knockUntil) return; // being pushed back, no control

    if (this.busy) {
      // taps made while talking or in a menu are not kept for later
      for (const b of ['attack', 'cast', 'technique', 'spell'] as const) consume(b);
      this.setVelocity(0, 0);
      this.attackHitbox = null;
      this.anims.play(`${this.skin}-idle-${this.animDir}`, true);
      return;
    }

    if (this.attackHitbox && now >= this.attackUntil) this.attackHitbox = null;

    const k = this.keys;
    const sport = this.sport;
    if (sport) this.readSportKeys(sport.still);
    else this.readFightKeys();

    if (now < this.attackUntil || sport?.still) {
      this.setVelocity(0, 0); // stand still while swinging
      if (sport) this.anims.play(`${this.skin}-idle-${this.animDir}`, true);
      return;
    }
    const left = k.LEFT.isDown || k.A.isDown || k.Q.isDown;
    const right = k.RIGHT.isDown || k.D.isDown;
    const up = k.UP.isDown || k.W.isDown || k.Z.isDown;
    const down = k.DOWN.isDown || k.S.isDown;

    const move = new Phaser.Math.Vector2(
      (right ? 1 : 0) - (left ? 1 : 0),
      (down ? 1 : 0) - (up ? 1 : 0),
    );
    // the on-screen joystick (phones)
    if (move.lengthSq() === 0 && (touch.dx !== 0 || touch.dy !== 0)) move.set(touch.dx, touch.dy);

    if (move.lengthSq() === 0) {
      this.setVelocity(0, 0);
      this.anims.play(`${this.skin}-idle-${this.animDir}`, true);
      return;
    }

    const running = sport !== null || k.SHIFT.isDown || touch.run;
    move.normalize().scale(sport ? sport.speed : (running ? RUN_SPEED : WALK_SPEED) * this.stats.speed);
    this.setVelocity(move.x, move.y);

    if (move.x !== 0) this.facing = move.x < 0 ? 'left' : 'right';
    else this.facing = move.y < 0 ? 'up' : 'down';
    this.setFlipX(this.facing === 'left');

    this.anims.play(`${this.skin}-walk-${this.animDir}`, true);
    this.anims.timeScale = running ? 1.5 : 1;
  }

  /** Weapon, spells and technique. */
  private readFightKeys(): void {
    const k = this.keys;
    if (Phaser.Input.Keyboard.JustDown(k.SPACE) || Phaser.Input.Keyboard.JustDown(k.J) || consume('attack')) {
      this.tryAttack();
    }

    // choose a spell: number keys, or R for the next one
    NUMBER_KEYS.forEach((name, i) => {
      if (Phaser.Input.Keyboard.JustDown(k[name])) this.select(SPELLS[i].id);
    });
    if (Phaser.Input.Keyboard.JustDown(k.R) || consume('spell')) this.selectNext();
    if (Phaser.Input.Keyboard.JustDown(k.K) || Phaser.Input.Keyboard.JustDown(k.F) || consume('cast')) {
      this.tryCast();
    }
    if ((Phaser.Input.Keyboard.JustDown(k.G) || consume('technique')) && this.guild) this.emit('technique');
  }

  /** Only the attack button counts; the others are read and forgotten, so nothing happens after the game. */
  private readSportKeys(still: boolean): void {
    const just = (name: string) => Phaser.Input.Keyboard.JustDown(this.keys[name]);
    const hit = [just('SPACE'), just('J'), consume('attack')].some(Boolean);
    for (const name of ['K', 'F', 'R', 'G', ...NUMBER_KEYS]) just(name);
    for (const b of ['cast', 'technique', 'spell'] as const) consume(b);
    if (hit && !still) this.emit('sport-hit');
  }

  /** The weapon moves, but hits nothing and does not stop you (mini-games). */
  swingForShow(): void {
    this.weapon = heldWeapon(memory);
    this.weaponLevel = awakeLevel(memory, this.weapon.id, this.level);
    this.attackId++;
    sound.sfx('swing');
    drawSwing(this.scene, this.weapon, this.x, this.y, DIRS[this.facing], this.y + 40);
  }

  face(dir: Facing): void {
    this.facing = dir;
    this.setFlipX(dir === 'left');
  }

  /** Swing the weapon in the direction the player is facing. */
  tryAttack(): boolean {
    const now = this.scene.time.now;
    if (this.dead || now < this.nextAttackAt || now < this.knockUntil) return false;

    const weapon = (this.weapon = heldWeapon(memory));
    this.weaponLevel = awakeLevel(memory, weapon.id, this.level);
    this.attackUntil = now + weapon.time;
    sound.sfx('swing');
    this.nextAttackAt = now + weaponCooldown(weapon, this.weaponLevel);
    this.attackId++;
    this.setVelocity(0, 0);
    this.anims.play(`${this.skin}-idle-${this.animDir}`, true);

    const dir = DIRS[this.facing];
    // from just in front of the body, or all around
    const at = weapon.style === 'spin' ? 0 : 3 + weapon.reach / 2;
    const w = dir.x !== 0 ? weapon.reach : weapon.width;
    const h = dir.x !== 0 ? weapon.width : weapon.reach;
    this.attackHitbox = new Phaser.Geom.Rectangle(this.x + dir.x * at - w / 2, this.y + 2 + dir.y * at - h / 2, w, h);
    drawSwing(this.scene, weapon, this.x, this.y, dir, this.y + 40);
    return true;
  }

  // -------------------------------------------------------------- save

  toSave(): PlayerSave {
    return {
      level: this.level,
      xp: this.xp,
      hp: this.hp,
      mana: this.mana,
      known: [...this.known],
      selected: this.selected,
      x: Math.round(this.x),
      y: Math.round(this.y),
    };
  }

  /** Put the player back as they were in a saved game. */
  restore(data: PlayerSave): void {
    this.level = Phaser.Math.Clamp(Math.floor(data.level), 1, MAX_LEVEL);
    this.xp = Math.max(0, data.xp);
    this.stats = this.computeStats();
    this.maxHp = this.stats.maxHp;
    this.maxMana = this.stats.maxMana;
    this.hp = Phaser.Math.Clamp(data.hp, 1, this.maxHp);
    this.mana = Phaser.Math.Clamp(data.mana, 0, this.maxMana);

    this.known.clear();
    for (const id of data.known) if (SPELL_BY_ID[id]) this.known.add(id);
    this.selected = data.selected && this.known.has(data.selected) ? data.selected : null;

    this.applySkin();
    this.setPosition(data.x, data.y);
    (this.body as Phaser.Physics.Arcade.Body).reset(data.x, data.y);

    this.publishHp();
    this.publishMagic();
    this.publishProgress();
  }

  // ------------------------------------------------------- progression

  /** Gain experience. Levels up (maybe several times) when the bar is full. */
  gainXp(amount: number): void {
    if (this.level >= MAX_LEVEL) return;
    this.xp += amount;
    while (this.level < MAX_LEVEL && this.xp >= xpToNext(this.level)) {
      this.xp -= xpToNext(this.level);
      this.levelUp();
    }
    if (this.level >= MAX_LEVEL) this.xp = 0;
    this.publishProgress();
  }

  /** Time skip: jump straight to a level (used when years pass in the story). */
  growTo(level: number): void {
    if (this.level >= level) return;
    this.xp = 0;
    while (this.level < Math.min(level, MAX_LEVEL)) this.levelUp(true);
  }

  private levelUp(silent = false): void {
    const oldStage = this.stage;
    this.level++;
    this.stats = this.computeStats();
    this.maxHp = this.stats.maxHp;
    this.maxMana = this.stats.maxMana;
    if (!this.dead) this.hp = this.maxHp; // a level up heals you
    this.mana = this.maxMana;

    const stageChanged = this.stage !== oldStage;
    if (stageChanged) this.applySkin();

    this.publishHp();
    this.publishMagic();
    this.publishProgress();
    if (!silent) this.emit('levelup', this.level, stageChanged);
  }

  /** The hero's body grows with each life stage. */
  private applySkin(): void {
    this.skin = STAGE_SKIN[this.stage];
    this.setTexture(this.skin, 'down0');
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(8, 5).setOffset(4, this.height - 5);
  }

  private publishProgress(): void {
    const r = this.scene.registry;
    r.set('xp', this.xp);
    r.set('xpNext', this.level >= MAX_LEVEL ? 0 : xpToNext(this.level));
    r.set('age', ageForLevel(this.level));
    r.set('stage', this.stage);
    r.set('stats', this.stats);
    r.set('level', this.level); // last: the UI redraws on this one
  }

  // ------------------------------------------------------------- magic

  /** Learn a new spell. Returns false if it was already known. */
  learn(id: SpellId): boolean {
    if (this.known.has(id)) return false;
    this.known.add(id);
    this.selected = id;
    this.publishMagic();
    return true;
  }

  select(id: SpellId): void {
    if (!this.known.has(id)) return;
    this.selected = id;
    this.publishMagic();
  }

  selectNext(): void {
    const known = SPELLS.filter((s) => this.known.has(s.id));
    if (known.length === 0) return;
    const i = known.findIndex((s) => s.id === this.selected);
    this.select(known[(i + 1) % known.length].id);
  }

  /** Cast the selected spell if possible. The scene creates the effect. */
  tryCast(): SpellDef | null {
    const now = this.scene.time.now;
    if (this.dead || !this.selected || now < this.nextSpellAt || now < this.knockUntil) return null;
    if (now < this.attackUntil) return null;

    const spell = SPELL_BY_ID[this.selected];
    if (this.mana < spell.cost) {
      this.scene.game.events.emit('mana-fail');
      return null;
    }
    if (spell.id === 'spirit' && this.hp >= this.maxHp) {
      this.scene.game.events.emit('toast', 'You are not hurt.');
      this.nextSpellAt = now + SPELL_COOLDOWN;
      return null;
    }

    this.mana -= spell.cost;
    this.scene.registry.set('mana', this.mana);
    this.nextSpellAt = now + SPELL_COOLDOWN;
    this.attackUntil = now + CAST_TIME; // stand still, like a sword swing
    this.attackHitbox = null;
    this.setVelocity(0, 0);
    this.anims.play(`${this.skin}-idle-${this.animDir}`, true);
    this.emit('cast', spell);
    sound.sfx(spell.id === 'spirit' ? 'heal' : 'cast');
    return spell;
  }

  heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
    this.publishHp();
  }

  // ------------------------------------------------------------- guild

  private computeStats() {
    const s = statsFor(this.level, this.guild, this.guildRank);
    s.maxHp += this.bonus.hp;
    s.strength += this.bonus.strength;
    s.magic += this.bonus.magic;
    s.maxMana += this.bonus.mana;
    s.speed *= 1 + (this.bonus.speed ?? 0);
    s.regen *= 1 + (this.bonus.regen ?? 0);
    return s;
  }

  /** Set the permanent story rewards. Stats change at once. */
  setBonus(bonus: Player['bonus']): void {
    this.bonus = { ...bonus };
    this.setGuild(this.guild, this.guildRank);
  }

  /** Join (or leave, with null) a guild, or change rank. Stats change at once. */
  setGuild(guild: GuildId | null, rank: number): void {
    this.guild = guild;
    this.guildRank = rank;
    this.stats = this.computeStats();
    this.maxHp = this.stats.maxHp;
    this.maxMana = this.stats.maxMana;
    this.hp = Math.min(this.hp, this.maxHp);
    this.mana = Math.min(this.mana, this.maxMana);
    this.publishHp();
    this.publishMagic();
    this.publishProgress();
  }

  /** Shadow Step: a quick dash where the player looks, untouchable. */
  dash(speed: number, time: number): void {
    const now = this.scene.time.now;
    const dir = DIRS[this.facing];
    this.setVelocity(dir.x * speed, dir.y * speed);
    this.knockUntil = now + time;
    this.invulnerableUntil = Math.max(this.invulnerableUntil, now + time + 120);
    this.attackHitbox = null;
  }

  spendMana(amount: number): boolean {
    if (this.mana < amount) {
      this.scene.game.events.emit('mana-fail');
      return false;
    }
    this.mana -= amount;
    this.scene.registry.set('mana', this.mana);
    return true;
  }

  // ------------------------------------------------------------ damage

  /** Take damage from something at (fromX, fromY). */
  hurt(damage: number, fromX: number, fromY: number): void {
    const now = this.scene.time.now;
    if (this.dead || this.busy || now < this.invulnerableUntil || now < this.shieldUntil) return;

    this.hp = Math.max(0, this.hp - damage);
    sound.sfx('hurt');
    this.emit('hurt', damage);
    this.publishHp();
    this.attackHitbox = null;
    this.attackUntil = 0;

    const push = new Phaser.Math.Vector2(this.x - fromX, this.y - fromY);
    if (push.lengthSq() === 0) push.set(0, 1);
    push.normalize().scale(KNOCKBACK_SPEED);
    this.setVelocity(push.x, push.y);
    this.knockUntil = now + KNOCKBACK_TIME;
    this.invulnerableUntil = now + INVULNERABLE_TIME;

    this.setTint(0xff6060);
    this.scene.time.delayedCall(140, () => this.clearTint());
    this.scene.cameras.main.shake(120, 0.004);

    if (this.hp === 0) this.die();
  }

  private die(): void {
    this.dead = true;
    this.setVelocity(0, 0);
    this.setAlpha(1);
    this.anims.play(`${this.skin}-idle-${this.animDir}`, true);
    (this.body as Phaser.Physics.Arcade.Body).enable = false;
    this.emit('died');
  }

  /** Bring the player back with full health at the given position. */
  revive(x: number, y: number): void {
    this.dead = false;
    this.hp = this.maxHp;
    this.mana = this.maxMana;
    this.publishHp();
    this.facing = 'down';
    this.setFlipX(false);
    this.clearTint();
    this.setPosition(x, y);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    body.reset(x, y);
    this.invulnerableUntil = this.scene.time.now + 1500;
  }

  /** The UI reads health from the game registry. */
  private publishHp(): void {
    this.scene.registry.set('maxHp', this.maxHp);
    this.scene.registry.set('hp', this.hp);
  }

  private publishMagic(): void {
    this.scene.registry.set('maxMana', this.maxMana);
    this.scene.registry.set('mana', this.mana);
    this.scene.registry.set('knownSpells', [...this.known]);
    this.scene.registry.set('selectedSpell', this.selected);
  }
}
