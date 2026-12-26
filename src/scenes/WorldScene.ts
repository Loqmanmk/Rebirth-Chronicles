import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { SOLID_TILES, TILE, Tile } from '../art/textures';
import { animateTiles, drawTerrainEdges } from '../art/terrain';
import { Enemy, type EnemyKind } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { playerGuild } from '../guilds/guilds';
import { blessings } from '../story/chapter4';
import { ensurePlayerLook, lookFromMemory } from '../art/playerLook';
import { GEAR_BY_ID, ITEMS, rollLoot } from '../items/items';
import { weaponDamage } from '../items/weapons';
import { winDiamonds } from '../items/diamonds';
import { resetTechnique, useTechnique } from '../guilds/techniques';
import { SpellCaster, type HitOptions } from '../magic/SpellCaster';
import { SPELLS, SPELL_BY_ID, type SpellDef, type SpellId } from '../magic/spells';
import { STORY_HOOKS } from '../story/chapters';
import { memory } from '../story/memory';
import type { WorldApi } from '../story/world';
import { readSave, writeSave, type PlayerSave } from '../systems/save';
import { buildMap, isMapId } from '../world/maps';
import { nextStep } from '../world/routes';
import { consume } from '../input/touch';
import { currentTarget } from '../story/targets';
import { ObjectiveMarker } from '../ui/ObjectiveMarker';
import { World3D, use3D } from '../three/World3D';
import { advanceClock, clockNow, currentEvent, hasSky } from '../systems/clock';
import { checkProgress, claimLogin, type Reward } from '../systems/achievements';
import { FRIEND_BY_ID, friendMark, hasMet } from '../story/friends';
import { FlowerField } from '../world/flowers';
import { HomeDecor } from '../world/HomeDecor';
import { goldScale, hasPower } from '../systems/rebirth';
import { coop } from '../online/coop';
import { CoopWorld, landNextToFriend } from '../coop/CoopWorld';
import { EmoteShow } from '../world/EmoteShow';
import type { EmoteId } from '../items/emotes';
import { FriendGames } from '../minigames/FriendGames';
import type { GameId } from '../minigames/gameTable';
import { BuriedTreasure } from '../world/BuriedTreasure';
import type { PhotoTarget } from '../ui/PhotoMode';
import { visitorsToday } from '../world/visitors';
import { liquidOf, type Liquid } from '../systems/fishing';
import { mealEnded, type Recipe } from '../systems/cooking';
import type { MapView } from '../ui/WorldMapPanel';
import type { Conditional, MapId, MapObject, NpcSpawn, WorldMap } from '../world/types';

const ZOOM = 3;
const SHRINE_XP = 10;
const TALK_RANGE = 24;
const AUTOSAVE_EVERY = 20000; // ms
const FX_DEPTH = 8500; // above the dungeon darkness
const LABEL_DEPTH = 9000;
/** co-op names of the monsters that are not part of the map */
let nextNetId = 1;
const isWide = (npc: Npc) => (npc.spawn.solid?.w ?? 0) > 40;
/** the festival message is shown once per game session */
let festivalAnnounced = false;
/** the daily login reward is looked at once per game session */
let loginChecked = false;

/** What the scene is started with. */
export interface WorldData {
  /** continue the saved game */
  load?: boolean;
  map?: MapId;
  /** entry point name in the map */
  entry?: string;
  /** the player as they left the previous map */
  carry?: PlayerSave;
  /** message to show on arrival */
  toast?: string;
}

interface Npc {
  spawn: NpcSpawn;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image | null;
  zone: Phaser.GameObjects.Zone;
  /** hidden by story code (e.g. Cassius during the duel) */
  forcedHidden: boolean;
  visible: boolean;
}

interface Placed {
  def: MapObject;
  image: Phaser.GameObjects.Sprite;
  zone: Phaser.GameObjects.Zone | null;
}

interface Shrine {
  spell: SpellId;
  x: number;
  y: number;
  icon: Phaser.GameObjects.Image;
}

/** true when the memory says this thing exists right now */
function present(c: Conditional): boolean {
  if (c.showIf && !memory.has(c.showIf)) return false;
  if (c.hideIf && memory.has(c.hideIf)) return false;
  return true;
}

/**
 * The world: one map at a time (village, academy, undercroft...).
 * Travelling to another map restarts this scene with the new map.
 */
export class WorldScene extends Phaser.Scene {
  private mapId: MapId = 'village';
  private map!: WorldMap;
  private startData: WorldData = {};

  private player!: Player;
  private enemies: Enemy[] = [];
  private npcs: Npc[] = [];
  private placed: Placed[] = [];
  private shrines: Shrine[] = [];
  private ground!: Phaser.Tilemaps.TilemapLayer;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private enemyShots!: Phaser.Physics.Arcade.Group;

  private hitSparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private gooSparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private levelSparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private colorSparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private darkness: Phaser.GameObjects.Image | null = null;

  private talkPrompt!: Phaser.GameObjects.Text;
  private talkKey!: Phaser.Input.Keyboard.Key;
  /** T: gifts and side missions, next to someone you have met */
  private friendKey!: Phaser.Input.Keyboard.Key;
  /** "!" and "?" above people of the side missions */
  private friendMarks: { npc: Npc; label: Phaser.GameObjects.Text }[] = [];
  private flowers!: FlowerField;
  private treasure!: BuriedTreasure;
  /** your decorations (Homestead only) */
  private decor: HomeDecor | null = null;
  /** the float, the line (2D view) and the "!" while fishing */
  private fishingParts: Phaser.GameObjects.GameObject[] = [];
  private nextTalkAt = 0;
  private arrivedAt = 0;
  private nextLockedMsgAt = 0;
  private travelling = false;
  /** things to do when the current conversation closes */
  private afterDialogue: (() => void)[] = [];
  private api!: WorldApi;
  private playerShadow!: Phaser.GameObjects.Image;
  private objective!: ObjectiveMarker;
  private objectivePoint: { x: number; y: number } | null = null;
  private nextObjectiveCheck = 0;
  private nextMusicCheck = 0;
  /** the 3D view of this map (null in the classic 2D view) */
  private world3d: World3D | null = null;
  /** the friend and the shared monsters */
  private coop!: CoopWorld;
  private emotes!: EmoteShow;
  private games!: FriendGames;
  private nextClockPublish = 0;
  /** achievements, daily quests and gifts waiting to be shown (one at a time) */
  private rewards: Reward[] = [];
  private nextProgressCheck = 0;
  private nextRewardAt = 0;

  constructor() {
    super('World');
  }

  init(data: WorldData): void {
    this.startData = data ?? {};
    this.travelling = false;
    this.afterDialogue = [];
    this.enemies = [];
    this.npcs = [];
    this.placed = [];
    this.shrines = [];
    this.darkness = null;
  }

  create(): void {
    const data = this.startData;
    const save = data.load ? readSave() : null;
    const saved = save?.player;

    this.mapId = data.map ?? (isMapId(saved?.map) ? saved.map : 'village');
    memory.set(`visited_${this.mapId}`);
    this.map = buildMap(this.mapId);
    const map = this.map;
    const worldW = map.width * TILE;
    const worldH = map.height * TILE;
    this.cameras.main.setBackgroundColor(map.dark ? '#08060e' : '#120e18');

    // --- ground
    const tilemap = this.make.tilemap({ data: map.ground, tileWidth: TILE, tileHeight: TILE });
    const tileset = tilemap.addTilesetImage('tiles', 'tiles', TILE, TILE, 0, 0)!;
    this.ground = tilemap.createLayer(0, tileset, 0, 0)!;
    this.ground.setDepth(-10);
    this.ground.setCollision(SOLID_TILES);
    drawTerrainEdges(this, map.ground);
    let tileStep = 0;
    this.time.addEvent({ delay: 280, loop: true, callback: () => animateTiles(this, tileStep++) });

    // --- objects (trees, houses, torches...) with their collision boxes
    this.solids = this.physics.add.staticGroup();
    for (const def of map.objects) {
      const image = this.add.sprite(def.x, def.y, def.key, def.frame).setOrigin(0.5, 1).setDepth(def.y);
      if (def.anim) image.play({ key: def.anim, startFrame: Math.floor(Math.random() * 2) });
      if (def.tint !== undefined) image.setTint(def.tint);
      let zone: Phaser.GameObjects.Zone | null = null;
      if (def.solid) {
        const { w, h, offsetY = 0 } = def.solid;
        zone = this.add.zone(def.x, def.y - h / 2 + offsetY, w, h);
        this.physics.add.existing(zone, true);
        this.solids.add(zone);
      }
      this.placed.push({ def, image, zone });
    }

    // --- people and things you can talk to
    this.npcs = map.npcs.map((spawn) => {
      const sprite = this.add
        .image(spawn.x, spawn.y, spawn.key, spawn.frame ?? (spawn.static ? undefined : 'down0'))
        .setOrigin(0.5, 1)
        .setDepth(spawn.y);
      const size = spawn.solid ?? { w: 10, h: 6 };
      const zone = this.add.zone(spawn.x, spawn.y - size.h / 2, size.w, size.h);
      this.physics.add.existing(zone, true);
      this.solids.add(zone);
      const shadow = spawn.static ? null : this.add.image(spawn.x, spawn.y - 1, 'shadow').setDepth(spawn.y - 2);
      return { spawn, sprite, shadow, zone, forcedHidden: false, visible: true };
    });
    this.talkPrompt = this.add
      .text(0, 0, 'E', {
        fontFamily: 'Georgia, serif',
        fontSize: '8px',
        color: '#1a1420',
        backgroundColor: '#ffd860',
        padding: { x: 2, y: 0 },
      })
      .setOrigin(0.5, 1)
      .setResolution(4)
      .setDepth(LABEL_DEPTH)
      .setVisible(false);
    this.talkKey = this.input.keyboard!.addKey('E');
    this.friendKey = this.input.keyboard!.addKey('T');
    this.friendMarks = this.npcs
      .filter((npc) => FRIEND_BY_ID[npc.spawn.id] || npc.spawn.id.startsWith('pet_'))
      .map((npc) => ({
        npc,
        label: this.add
          .text(npc.spawn.x + 9, npc.spawn.y - npc.sprite.height + 2, '!', {
            fontFamily: 'Georgia, serif',
            fontSize: '13px',
            fontStyle: 'bold',
            color: '#ff8ab0',
            stroke: '#1a1420',
            strokeThickness: 3,
          })
          .setOrigin(0.5, 1)
          .setResolution(4)
          .setDepth(LABEL_DEPTH)
          .setVisible(false),
      }));

    // --- player
    this.physics.world.setBounds(0, 0, worldW, worldH);
    const entry = map.entries[data.entry ?? ''] ?? Object.values(map.entries)[0];
    ensurePlayerLook(this, lookFromMemory(memory));
    this.player = new Player(this, entry.x, entry.y);
    this.physics.add.collider(this.player, this.ground);
    this.physics.add.collider(this.player, this.solids);
    this.player.on('died', () => this.onPlayerDied());
    this.player.on('hurt', (dmg: number) => this.popNumber(this.player.x, this.player.y - 12, '-' + dmg, '#ff6060', true));
    this.playerShadow = this.add.image(entry.x, entry.y, 'shadow');
    this.objective = new ObjectiveMarker(this);
    this.objectivePoint = null;
    this.nextObjectiveCheck = 0;
    const guild = playerGuild(memory);
    this.player.guild = guild?.id ?? null;
    this.player.guildRank = guild?.rank ?? 1;
    this.player.bonus = blessings(memory);
    if (data.carry) {
      this.player.restore({ ...data.carry, x: entry.x, y: entry.y });
    } else if (saved) {
      this.player.restore(saved);
    } else if (hasPower(memory, 'elements')) {
      // a new life that remembers its spells
      for (const s of SPELLS) this.player.learn(s.id);
      this.player.select(SPELLS[0].id);
    }
    if (memory.has('chapter1Done')) this.player.growTo(6); // the time skip, if the game closed during it
    if (memory.has('chapter2Done')) this.player.growTo(10);
    this.player.setGuild(this.player.guild, this.player.guildRank);
    if (!data.carry && !saved) {
      // a new life starts with every heart, also the ones your soul brought along
      this.player.mana = this.player.maxMana;
      this.player.heal(99);
    }
    resetTechnique();
    this.registry.set('techniqueReady', { at: 0, duration: 1 });
    this.time.addEvent({ delay: AUTOSAVE_EVERY, loop: true, callback: () => this.saveGame() });

    // --- hit effects
    const burst = (tint: number) =>
      this.add
        .particles(0, 0, 'spark', {
          speed: { min: 25, max: 70 },
          lifespan: 320,
          scale: { start: 1, end: 0 },
          tint,
          emitting: false,
        })
        .setDepth(FX_DEPTH);
    this.hitSparks = burst(0xffffff);
    this.gooSparks = burst(0x4fc878);
    this.levelSparks = burst(0xffe680);
    this.colorSparks = burst(0xffffff);
    this.player.on('levelup', (level: number, stageChanged: boolean) =>
      this.onLevelUp(level, stageChanged),
    );

    // --- enemies and their attacks
    this.enemyShots = this.physics.add.group();
    this.physics.add.overlap(this.player, this.enemyShots, (_p, shot) => {
      const orb = shot as Phaser.Physics.Arcade.Image;
      if (!orb.active) return;
      this.player.hurt(orb.getData('damage') as number, orb.x, orb.y);
      this.popShot(orb);
    });
    this.physics.add.collider(this.enemyShots, this.solids, (shot) =>
      this.popShot(shot as Phaser.Physics.Arcade.Image),
    );
    this.physics.add.collider(
      this.enemyShots,
      this.ground,
      (shot) => this.popShot(shot as Phaser.Physics.Arcade.Image),
      (_shot, tile) => (tile as Phaser.Tilemaps.Tile).index === Tile.WALL,
    );

    map.enemies.forEach((spawn, i) => {
      // the same name in both games, so that co-op friends fight the same one
      if (present(spawn)) this.addEnemy(spawn.kind, spawn.x, spawn.y, 'm' + i);
    });
    this.physics.add.collider(this.enemies, this.ground);
    this.physics.add.collider(this.enemies, this.solids);
    this.physics.add.collider(this.enemies, this.enemies);
    this.physics.add.overlap(this.player, this.enemies, (_player, obj) => {
      const enemy = obj as Enemy;
      if (enemy.dangerous) this.player.hurt(enemy.damage, enemy.x, enemy.y);
    });

    // --- magic
    this.coop = this.makeCoop();
    this.emotes = new EmoteShow(this, this.player, () => this.npcs, () => this.coop);
    this.games = new FriendGames({
      scene: this,
      map,
      player: this.player,
      coop: () => this.coop,
      travel: (to) => this.goTo(to, 'waystone'),
      travelling: () => this.travelling,
      emote: (id) => this.emotes.play(id, true),
      burst: (x, y, color, count) => {
        this.colorSparks.setParticleTint(color);
        this.colorSparks.explode(count, x, y);
      },
      ring: (x, y, color, size) => this.ringAt(x, y, color, size),
      save: () => this.saveGame(),
    });
    const caster = new SpellCaster(this, this.player, this.enemies, this.solids, this.ground, (e, dmg, x, y, opts) =>
      this.hitEnemy(e, dmg, x, y, opts),
    );
    this.player.on('technique', () => useTechnique(this.api));
    this.player.on('cast', (spell: SpellDef) => {
      memory.bump('casts', spell.id);
      caster.cast(spell);
      this.coop.sendCast(spell.id);
    });

    this.shrines = map.shrines.map(({ spell, x, y }) => {
      this.add.image(x, y, 'pedestal').setOrigin(0.5, 1).setDepth(y - 6);
      const icon = this.add.image(x, y - 16, 'elements', spell).setDepth(y + 20);
      if (this.player.known.has(spell)) icon.setVisible(false); // already learned
      this.tweens.add({ targets: icon, y: icon.y - 3, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      return { spell, x, y, icon };
    });

    // --- darkness (dungeons): you only see around you
    if (map.dark) this.darkness = this.add.image(this.player.x, this.player.y, 'darkness').setDepth(8000);

    // --- conversations run in the UI scene and tell us what happened
    this.listenToGame();

    // --- story
    this.api = this.makeApi();
    for (const hooks of STORY_HOOKS) hooks.create?.(this.api);
    this.refresh();
    this.decor = map.id === 'homestead' ? new HomeDecor(this, map, this.player, this.solids, this.placed) : null;
    this.treasure = new BuriedTreasure(this, map, this.player, this.solids);
    this.flowers = new FlowerField(this, map, this.solids, this.player);

    // --- camera
    const cam = this.cameras.main;
    cam.setZoom(ZOOM);
    cam.setBounds(0, 0, worldW, worldH);
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.fadeIn(700, 0, 0, 0);
    this.arrivedAt = this.time.now;

    // --- the 3D view: the game runs as before, World3D draws it in 3D every frame
    if (use3D()) {
      const skip = new Set<Phaser.GameObjects.GameObject>([this.ground, this.playerShadow]);
      if (this.darkness) skip.add(this.darkness);
      this.world3d = new World3D({
        scene: this,
        map,
        player: this.player,
        enemies: () => this.enemies,
        npcs: () => this.npcs,
        placed: () => this.placed,
        focus: () => this.decor?.focus ?? this.games.focus,
        skip,
      });
      cam.setAlpha(0); // the 2D world is not drawn (but its fades and shakes still run)
      const draw3d = (_t: number, delta: number) => this.world3d?.sync(delta);
      this.events.on('postupdate', draw3d);
      this.events.once('shutdown', () => {
        this.events.off('postupdate', draw3d);
        this.world3d?.dispose();
        this.world3d = null;
      });
    }

    this.scene.launch('UI', { location: map.name, region: map.region });
    sound.music(map.music);
    this.nextMusicCheck = 0;
    this.registry.set('hasSky', hasSky(this.mapId));
    this.registry.set('mapId', this.mapId);
    this.rewards = [];
    if (this.decor) this.welcomeVisitors();
    this.nextProgressCheck = this.time.now + 1500;
    this.nextRewardAt = this.time.now + 2500;
    if (data.map && !data.load) memory.set('travels', memory.num('travels') + 1);
    if (!loginChecked) {
      loginChecked = true;
      const gift = claimLogin(memory);
      if (gift) this.rewards.push(gift);
    }
    this.registry.set('clock', clockNow(memory, this.mapId));
    // festivals (real calendar): say it once per game session
    const festival = currentEvent();
    if (festival && !festivalAnnounced && (map.id === 'village' || map.id === 'lunaris' || map.id === 'homestead')) {
      festivalAnnounced = true;
      const text =
        festival === 'winter-festival'
          ? 'The Winter Festival has begun!\nFind the lit-up tree: there is a present with your name.'
          : 'Harvest Night! Pumpkin lanterns glow all over the village.';
      this.time.delayedCall(data.toast ? 4200 : 2200, () => this.game.events.emit('toast', text));
    }
    if (data.toast) {
      const text = data.toast;
      this.time.delayedCall(900, () => this.game.events.emit('toast', text));
    }
    // a new map is a good moment to save
    if (!data.load) this.time.delayedCall(200, () => this.saveGame());
  }

  update(_time: number, delta: number): void {
    this.updateMusic();
    advanceClock(memory, delta);
    if (this.time.now >= this.nextClockPublish) {
      this.nextClockPublish = this.time.now + 500;
      this.registry.set('clock', clockNow(memory, this.mapId));
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (!this.enemies[i].active) this.enemies.splice(i, 1);
    }
    this.player.update(delta);
    this.coop.update(delta);
    this.emotes.update();
    this.games.update(delta);
    // (a shared monster may just have been taken away)
    for (const enemy of this.enemies) if (enemy.active) enemy.tick(delta, this.coop.targetFor(enemy));
    this.resolveSwordHits();
    this.checkShrines();
    this.checkTalk();
    this.flowers.update();
    this.checkExits();
    for (const hooks of STORY_HOOKS) hooks.update?.(this.api, delta);
    this.darkness?.setPosition(this.player.x, this.player.y);
    const p = this.player;
    this.playerShadow.setPosition(p.x, p.y + p.height / 2 - 1).setDepth(p.depth - 1);
    if (this.time.now >= this.nextObjectiveCheck) {
      this.nextObjectiveCheck = this.time.now + 250;
      this.objectivePoint = this.findObjectivePoint();
    }
    this.objective.update(p.busy ? null : this.objectivePoint, p);
    this.updateProgress();
  }

/** Everything the world map panel needs about this map. */
  mapView(): MapView {
    const target = currentTarget(memory, { level: this.player.level, spells: [...this.player.known] });
    return {
      map: this.map,
      player: { x: this.player.x, y: this.player.y },
      npcs: this.npcs
        .filter((n) => n.visible)
        .map((n) => ({ x: n.spawn.x, y: n.spawn.y - 4, waystone: n.spawn.id.startsWith('waystone_') })),
      buildings: this.placed
        .filter((p) => p.image.visible && p.def.solid && p.def.solid.w >= 30)
        .map((p) => ({ x: p.def.x - p.image.width / 2, y: p.def.y - p.image.height, w: p.image.width, h: p.image.height })),
      objective: this.objectivePoint,
      objectiveMap: target ? target.map : null,
    };
  }

  /** Where the current objective is on this map, or the exit (or person) that leads toward it. */
  private findObjectivePoint(): { x: number; y: number } | null {
    const target = currentTarget(memory, {
      level: this.player.level,
      spells: [...this.player.known],
    });
    if (!target) return null;
    const npcPoint = (id: string) => {
      const npc = this.npcs.find((n) => n.spawn.id === id && n.visible);
      return npc ? { x: npc.spawn.x, y: npc.spawn.y - npc.sprite.height - 2 } : null;
    };

    if (target.map !== this.mapId) {
      const step = nextStep(this.mapId, target.map);
      if (!step) return null;
      if ('npc' in step) return npcPoint(step.npc);
      return { x: step.exit.x + step.exit.w / 2, y: step.exit.y + step.exit.h / 2 };
    }
    switch (target.kind) {
      case 'npc':
        return npcPoint(target.id);
      case 'enemy': {
        const p = this.player;
        const foes = this.enemies.filter((e) => e.active && e.alive && e.kind === target.enemy);
        foes.sort((a, b) => Phaser.Math.Distance.Between(a.x, a.y, p.x, p.y) - Phaser.Math.Distance.Between(b.x, b.y, p.x, p.y));
        const e = foes[0];
        return e ? { x: e.x, y: e.y - e.displayHeight / 2 - 4 } : null;
      }
      case 'shrine': {
        const s = this.shrines.find((sh) => !this.player.known.has(sh.spell));
        return s ? { x: s.x, y: s.y - 24 } : null;
      }
      default:
        return null;
    }
  }

  /** Boss music when a living boss is close, otherwise the music of the map. */
  private updateMusic(): void {
    if (this.time.now < this.nextMusicCheck) return;
    this.nextMusicCheck = this.time.now + 500;
    const bossNear = this.enemies.some(
      (e) => e.active && e.alive && e.isBoss && Phaser.Math.Distance.Between(e.x, e.y, this.player.x, this.player.y) < 190,
    );
    sound.music(bossNear ? 'boss' : this.map.music);
  }

  // ------------------------------------------------------------ events

  private listenToGame(): void {
    const ev = this.game.events;
    const onClose = () => {
      this.player.busy = false;
      this.nextTalkAt = this.time.now + 300;
      this.refresh();
      this.saveGame();
      const todo = this.afterDialogue;
      this.afterDialogue = [];
      todo.forEach((fn) => fn());
    };
    const onStory = (name: string) => {
      if (name === 'waystone-woken') {
        this.afterDialogue.push(() => {
          this.refresh();
          sound.sfx('quest');
          this.game.events.emit('toast', 'The waystone is awake!\nTouch any waystone to travel back here.');
          this.saveGame();
        });
        return;
      }
      if (name === 'wardrobe') {
        this.afterDialogue.push(() => this.openWardrobe());
        return;
      }
      if (name === 'travel-menu') {
        this.afterDialogue.push(() => this.game.events.emit('open-travel', this.mapId));
        return;
      }
      this.afterDialogue.push(() => {
        for (const hooks of STORY_HOOKS) hooks.onEvent?.(this.api, name);
      });
    };
    const onBusy = (busy: boolean) => {
      this.player.busy = busy;
      if (!busy) this.nextTalkAt = this.time.now + 300;
    };
    const onSaveRequest = () => this.saveGame();
    const onLook = () => {
      // the hero's textures are drawn again: point the sprite at the new ones
      const key = this.player.texture.key;
      ensurePlayerLook(this, lookFromMemory(memory));
      this.player.anims.stop();
      this.player.setTexture(key, 'down0');
      this.player.busy = false;
      this.nextTalkAt = this.time.now + 400;
      this.levelSparks.explode(16, this.player.x, this.player.y);
      this.saveGame();
      coop.introduce();
    };
    const onSelectSpell = (id: SpellId) => this.player.select(id);
    const onTravel = (map: MapId) => this.goTo(map, 'waystone');
    const onGear = (id: string) => {
      this.player.setBonus(blessings(memory));
      this.player.heal(99);
      this.levelSparks.explode(20, this.player.x, this.player.y);
      sound.sfx('craft');
      this.game.events.emit('toast', `You crafted the ${GEAR_BY_ID[id]?.name ?? 'item'} and put it on!`);
      this.saveGame();
    };
    const onDecor = {
      choose: (id: string) => this.decor?.choose(id),
      move: (dx: number, dy: number) => this.decor?.move(dx, dy),
      put: () => this.decor?.put(),
      pick: () => this.decor?.pick(),
      rest: () => this.decor?.rest(),
      leave: () => this.decor?.leave(),
    };
    for (const [name, fn] of Object.entries(onDecor)) ev.on('decor-' + name, fn);
    const onBite = () => this.fishBites();
    const onFishingEnd = () => {
      this.reelIn();
      this.nextRewardAt = this.time.now + 3000; // let the player read what they caught first
    };
    const onCook = (r: Recipe) => {
      sound.sfx('craft');
      if (r.gives) {
        this.game.events.emit('toast', `${r.name}! They smell wonderful. (+${r.gives.count} in your bag)`);
      } else {
        this.player.setBonus(blessings(memory));
        this.player.heal(99);
        this.game.events.emit('toast', `You eat the ${r.name}. Delicious!\n${r.text} (for 10 minutes)`);
      }
      this.nextRewardAt = this.time.now + 3000;
      this.levelSparks.explode(14, this.player.x, this.player.y);
      this.saveGame();
    };
    ev.on('fishing-bite', onBite);
    ev.on('fishing-end', onFishingEnd);
    ev.on('meal-cooked', onCook);
    const onXp = (amount: number) => this.giveXp(amount, this.player.x, this.player.y - 8);
    const onHeal = () => {
      sound.sfx('heal');
      this.player.heal(99);
      this.levelSparks.explode(10, this.player.x, this.player.y);
    };
    ev.on('dialogue-close', onClose);
    ev.on('story-xp', onXp);
    ev.on('story-heal', onHeal);
    ev.on('story-event', onStory);
    ev.on('player-busy', onBusy);
    ev.on('request-save', onSaveRequest);
    ev.on('gear-crafted', onGear);
    ev.on('travel-to', onTravel);
    ev.on('look-changed', onLook);
    ev.on('select-spell', onSelectSpell);
    // 2D / 3D switched in the pause menu: save, then reload this map in the new view
    const onView = () => {
      this.saveGame();
      this.travelling = true;
      this.scene.restart({ load: true } satisfies WorldData);
    };
    ev.on('view-changed', onView);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      ev.off('view-changed', onView);
      for (const [name, fn] of Object.entries(onDecor)) ev.off('decor-' + name, fn);
      ev.off('fishing-bite', onBite);
      ev.off('fishing-end', onFishingEnd);
      ev.off('meal-cooked', onCook);
      ev.off('dialogue-close', onClose);
      ev.off('story-xp', onXp);
      ev.off('story-heal', onHeal);
      ev.off('story-event', onStory);
      ev.off('player-busy', onBusy);
      ev.off('request-save', onSaveRequest);
      ev.off('gear-crafted', onGear);
      ev.off('travel-to', onTravel);
      ev.off('look-changed', onLook);
      ev.off('select-spell', onSelectSpell);
    });
  }

  /** What chapters may do with the world. */
  private makeApi(): WorldApi {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const scene = this;
    return {
      scene: this,
      get mapId() {
        return scene.mapId;
      },
      get map() {
        return scene.map;
      },
      get player() {
        return scene.player;
      },
      get enemies() {
        return scene.enemies;
      },
      addEnemy: (kind, x, y) => this.addEnemy(kind, x, y),
      hit: (enemy, damage, x, y, opts) => this.hitEnemy(enemy, damage, x, y, opts),
      giveXp: (amount, x, y) => this.giveXp(amount, x ?? this.player.x, y ?? this.player.y - 8),
      toast: (text) => this.game.events.emit('toast', text),
      save: () => this.saveGame(),
      refresh: () => this.refresh(),
      npcAt: (id) => {
        const npc = this.npcs.find((n) => n.spawn.id === id && n.visible);
        return npc ? { x: npc.spawn.x, y: npc.spawn.y } : null;
      },
      setNpcHidden: (id, hidden) => {
        for (const npc of this.npcs) if (npc.spawn.id === id) npc.forcedHidden = hidden;
        this.refresh();
      },
      talkTo: (id) => {
        if (!this.npcs.some((n) => n.spawn.id === id && n.visible)) return;
        this.player.busy = true;
        this.game.events.emit('dialogue-start', id);
      },
      cutscene: (cards, after) => this.playCutscene(cards, after),
      fade: (during) => {
        this.player.busy = true;
        const cam = this.cameras.main;
        cam.fadeOut(400, 0, 0, 0);
        cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          during();
          cam.fadeIn(400, 0, 0, 0);
          this.player.busy = false;
        });
      },
      goTo: (map, entry) => this.goTo(map, entry),
      burst: (x, y, color, count) => {
        this.colorSparks.setParticleTint(color);
        this.colorSparks.explode(count, x, y);
      },
    };
  }

  /** Show or hide people and things whose existence depends on the story. */
  private refresh(): void {
    for (const npc of this.npcs) {
      const visible = present(npc.spawn) && !npc.forcedHidden;
      npc.visible = visible;
      npc.sprite.setVisible(visible);
      npc.shadow?.setVisible(visible);
      (npc.zone.body as Phaser.Physics.Arcade.StaticBody).enable = visible;
    }
    for (const p of this.placed) {
      const visible = present(p.def) && !this.decor?.isCleared(p.image);
      p.image.setVisible(visible);
      if (p.zone) (p.zone.body as Phaser.Physics.Arcade.StaticBody).enable = visible;
    }
    this.drawFriendMarks();
    // things that change with the story: an opened chest, a lit beacon...
    for (const npc of this.npcs) {
      const alt = npc.spawn.frameIf;
      if (alt) npc.sprite.setFrame(memory.has(alt.flag) ? alt.frame : (npc.spawn.frame ?? 0));
    }
  }

  // ------------------------------------------------------------ enemies

  /** Co-op: what the friend's messages may do in this world. */
  private makeCoop(): CoopWorld {
    return new CoopWorld({
      scene: this,
      mapId: this.mapId,
      player: this.player,
      enemies: this.enemies,
      solids: this.solids,
      ground: this.ground,
      addPuppet: (kind, x, y) => this.addEnemy(kind, x, y),
      removeEnemy: (e) => e.remove(),
      hit: (e, damage, x, y, opts) => this.hitEnemy(e, damage, x, y, opts),
      reward: (e, source, story) => {
        sound.sfx('kill');
        this.killRewards(e, source, story);
      },
      shoot: (...a) => this.enemyShoot(...a),
      slam: (...a) => this.enemySlam(...a),
      blink: (x, y) => this.blinkAt(x, y),
      game: (m) => this.games.receive(m),
    });
  }

  private blinkAt(x: number, y: number): void {
    this.colorSparks.setParticleTint(0xa040e0);
    this.colorSparks.explode(16, x, y);
    sound.sfx('blink');
  }

  /** Jump to the friend's side (the co-op menu). */
  goToFriend(map: MapId): void {
    if (this.player.dead || this.travelling) return;
    if (map !== this.mapId) {
      landNextToFriend();
      this.goTo(map, 'waystone');
      return;
    }
    const f = this.coop.here;
    if (f) (this.player.body as Phaser.Physics.Arcade.Body).reset(f.x, f.y);
  }

  /** A dance (L). */
  playEmote(id: EmoteId): void {
    this.emotes.play(id);
  }

  /** A mini-game, from the co-op menu: with the friend, or alone to practise. */
  playGame(id: GameId, solo: boolean): void {
    this.games.ask(id, solo);
  }

  answerGame(yes: boolean): void {
    this.games.answer(yes);
  }

  /** One of the short co-op phrases. */
  sayToFriend(i: number): void {
    this.coop.say(i);
  }

  private addEnemy(kind: EnemyKind, x: number, y: number, netId = 'd' + nextNetId++): Enemy {
    const enemy = new Enemy(this, x, y, kind);
    enemy.netId = netId;
    enemy.on('shoot', (sx: number, sy: number, angle: number, speed: number, damage: number, color: number) => {
      this.enemyShoot(sx, sy, angle, speed, damage, color);
      if (enemy.shared) this.coop.sendShoot(sx, sy, angle, speed, damage, color);
    });
    enemy.on('slam', (sx: number, sy: number, radius: number, delay: number, damage: number) => {
      this.enemySlam(enemy, sx, sy, radius, delay, damage);
      this.coop.sendSlam(enemy, sx, sy, radius, delay, damage);
    });
    enemy.on('blink', (bx: number, by: number) => {
      this.blinkAt(bx, by);
      this.coop.sendBlink(bx, by);
    });
    enemy.on('slowed', (ms: number) => {
      if (enemy.remote && ms > 400) this.coop.sendSlow(enemy, ms);
    });
    enemy.on('summon', (sx: number, sy: number, count: number, kind: EnemyKind) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        this.addEnemy(kind, sx + Math.cos(a) * 34, sy + Math.sin(a) * 26);
      }
      this.game.events.emit('toast', `${enemy.displayName} roars and calls for help!`);
      sound.sfx('roar');
    });
    this.enemies.push(enemy);
    return enemy;
  }

  private enemyShoot(x: number, y: number, angle: number, speed: number, damage: number, color: number): void {
    const orb = this.enemyShots.create(x, y, 'orb') as Phaser.Physics.Arcade.Image;
    orb.setTint(color).setDepth(FX_DEPTH).setData('damage', damage).setData('color', color);
    sound.sfx('shot');
    (orb.body as Phaser.Physics.Arcade.Body).setCircle(3, 1, 1);
    orb.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    this.time.delayedCall(2600, () => this.popShot(orb));
  }

  private popShot(orb: Phaser.Physics.Arcade.Image): void {
    if (!orb.active) return;
    this.colorSparks.setParticleTint(orb.getData('color') as number);
    this.colorSparks.explode(6, orb.x, orb.y);
    orb.destroy();
  }

  /** A red circle warns you, then the ground breaks under it. */
  private enemySlam(enemy: Enemy, x: number, y: number, radius: number, delay: number, damage: number): void {
    const warn = this.add.ellipse(x, y, radius * 2, radius * 1.5, 0xe0404a, 0.15).setDepth(FX_DEPTH - 1);
    warn.setStrokeStyle(1, 0xe0404a, 0.9);
    this.tweens.add({ targets: warn, fillAlpha: 0.45, duration: delay, ease: 'Quad.easeIn' });
    this.time.delayedCall(delay, () => {
      warn.destroy();
      if (!enemy.alive) return;
      this.cameras.main.shake(220, 0.006);
      sound.sfx('slam');
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const spike = this.add
          .image(x + Math.cos(a) * radius * 0.7, y + Math.sin(a) * radius * 0.55, 'spike')
          .setOrigin(0.5, 1)
          .setTint(0x9fe8ff)
          .setDepth(FX_DEPTH)
          .setScale(1, 0);
        this.tweens.add({ targets: spike, scaleY: 1.4, duration: 90, hold: 220, yoyo: true, onComplete: () => spike.destroy() });
      }
      const dx = (this.player.x - x) / radius;
      const dy = (this.player.y + 6 - y) / (radius * 0.75);
      if (dx * dx + dy * dy <= 1) this.player.hurt(damage, x, y);
    });
  }

  private hitEnemy(enemy: Enemy, damage: number, fromX: number, fromY: number, opts?: HitOptions): void {
    if (enemy.remote) this.coop.sendHit(enemy, damage, fromX, fromY, opts);
    const killed = enemy.takeHit(damage, fromX, fromY, opts);
    if (enemy.kind !== 'dummy') {
      const top = enemy.y - enemy.displayHeight / 2 - 2;
      this.popNumber(enemy.x, top, String(damage), damage >= 8 ? '#ffd860' : '#ffffff', damage >= 8);
      if (opts?.source && opts.source !== 'sword') this.ringAt(enemy.x, enemy.y, 0xffffff, 20);
    }
    sound.sfx(killed ? 'kill' : 'hit');
    this.hitSparks.explode(5, enemy.x, enemy.y);
    if (!killed) return;
    this.coop.sendKill(enemy, opts?.friendSource);
    this.killRewards(enemy, opts?.source ?? 'sword', true);
  }

  /** XP, loot and story. story = false: we only helped a friend with their own boss. */
  private killRewards(enemy: Enemy, source: string, story: boolean): void {
    if (enemy.kind !== 'dummy') {
      memory.bump('kills', source);
      this.gooSparks.setParticleTint(enemy.kind === 'goldslime' ? 0xffd860 : enemy.kind === 'slime' || enemy.kind === 'king' ? 0x4fc878 : 0xc8c4d0);
      this.gooSparks.explode(enemy.isBoss ? 40 : 12, enemy.x, enemy.y);
      if (enemy.xp > 0) this.giveXp(enemy.xp, enemy.x, enemy.y);
      this.dropLoot(enemy, story);
    }
    if (story) for (const hooks of STORY_HOOKS) hooks.onEnemyKilled?.(this.api, enemy);
  }

  /** Damage every enemy touched by the current swing (once per swing). */
  private resolveSwordHits(): void {
    const hitbox = this.player.attackHitbox;
    if (!hitbox) return;
    for (const enemy of [...this.enemies]) {
      if (!enemy.active || !enemy.alive || enemy.lastHitId === this.player.attackId) continue;
      if (!Phaser.Geom.Rectangle.Overlaps(hitbox, enemy.getBounds())) continue;
      enemy.lastHitId = this.player.attackId;
      const flame = this.time.now < this.player.flameUntil ? 2 : 0;
      const p = this.player;
      const { knockback, stun, mana } = p.weapon;
      // ('sword' means any weapon, not a spell)
      this.hitEnemy(enemy, weaponDamage(p.weapon, p.stats.strength, p.weaponLevel) + flame, p.x, p.y, { source: 'sword', knockback, stun });
      if (mana && enemy.kind !== 'dummy') p.mana = Math.min(p.maxMana, p.mana + mana);
      if (flame) this.api.burst(enemy.x, enemy.y, 0xff7a30, 6);
    }
  }

  // ------------------------------------------------------------ the player

  /** Show the E prompt near someone and start a conversation on E. */
  private drawFriendMarks(): void {
    for (const { npc, label } of this.friendMarks) {
      // a heart above animals you can befriend
      const mark = !npc.visible ? null : npc.spawn.id.startsWith('pet_') ? '♥' : friendMark(memory, npc.spawn.id);
      label.setVisible(mark !== null);
      if (mark && label.text !== mark) label.setText(mark);
    }
  }

  private checkTalk(): void {
    const p = this.player;
    let near: Npc | null = null;
    let best = TALK_RANGE;
    for (const npc of this.npcs) {
      if (!npc.visible) continue;
      // very wide things (the Door of the Abyss) answer along their whole width
      const side = isWide(npc) ? Math.max(0, Math.abs(p.x - npc.spawn.x) - npc.spawn.solid!.w / 2 + 8) : p.x - npc.spawn.x;
      const d = Math.hypot(side, p.y + 6 - (npc.spawn.y - 4));
      if (d < best) {
        best = d;
        near = npc;
      }
    }

    const treasure = this.treasure.update();
    if (!near) {
      if (treasure && !p.busy && !p.dead) this.checkDigging();
      else this.checkFishing();
      return;
    }
    const canTalk = !p.busy && !p.dead && !this.travelling && this.time.now >= this.nextTalkAt;
    // a Talk tap far from anyone is dropped; while busy it is left for the conversation
    const pressed = Phaser.Input.Keyboard.JustDown(this.talkKey) || (canTalk && consume('talk'));
    // T: someone you have already talked with
    const friend = FRIEND_BY_ID[near.spawn.id] !== undefined && hasMet(memory, near.spawn.id);
    const pressedFriend = Phaser.Input.Keyboard.JustDown(this.friendKey) || (canTalk && friend && consume('friend'));
    if (!p.busy && !friend) consume('friend');
    const promptText = friend ? 'E talk   T friend' : near.spawn.id === 'cookpot' ? 'E cook' : 'E';
    if (canTalk && this.talkPrompt.text !== promptText) this.talkPrompt.setText(promptText);
    this.talkPrompt.setVisible(canTalk);
    if (!canTalk) return;
    if (isWide(near)) this.talkPrompt.setPosition(p.x, p.y - p.displayHeight / 2 - 3);
    else this.talkPrompt.setPosition(near.spawn.x, near.spawn.y - near.sprite.height - 2);
    if (!pressed && !(friend && pressedFriend)) return;

    // people turn to look at you
    if (!near.spawn.static) {
      const dx = p.x - near.spawn.x;
      const dy = p.y + 6 - near.spawn.y;
      if (Math.abs(dx) > Math.abs(dy)) near.sprite.setFrame('side0').setFlipX(dx < 0);
      else near.sprite.setFrame(dy < 0 ? 'up0' : 'down0').setFlipX(false);
    }

    p.busy = true;
    if (near.spawn.id === 'cookpot') {
      this.game.events.emit('open-cooking');
      return;
    }
    if (!pressed) {
      this.game.events.emit('dialogue-start', 'friend:' + near.spawn.id);
      return;
    }
    memory.set('talks', memory.num('talks') + 1);
    if (FRIEND_BY_ID[near.spawn.id]) memory.set('met_' + near.spawn.id);
    this.game.events.emit('dialogue-start', near.spawn.id);
  }

  /** Photo mode asks what to photograph. */
  photoTarget(): PhotoTarget {
    return { view: this.world3d, map: this.map };
  }

  /** Standing on the glitter: E digs. */
  private checkDigging(): void {
    const p = this.player;
    if (this.talkPrompt.text !== 'E dig') this.talkPrompt.setText('E dig');
    this.talkPrompt.setVisible(true).setPosition(p.x, p.y - p.displayHeight / 2 - 3);
    const pressed = Phaser.Input.Keyboard.JustDown(this.talkKey) || consume('talk');
    if (!pressed || this.time.now < this.nextTalkAt) return;
    this.nextTalkAt = this.time.now + 500;
    this.treasure.dig();
    this.nextRewardAt = this.time.now + 4000;
    this.colorSparks.setParticleTint(0xffd860);
    this.colorSparks.explode(30, p.x, p.y);
  }

  /** Nobody to talk to: E fishes when you stand in front of water, lava, the void or the sky. */
  private checkFishing(): void {
    const p = this.player;
    const dir = p.facingDir;
    const x = p.x + dir.x * 26;
    const y = p.y + 6 + dir.y * 22;
    const tile = (tx: number, ty: number) => this.map.ground[Math.floor(ty / TILE)]?.[Math.floor(tx / TILE)];
    const liquid = liquidOf(tile(p.x + dir.x * 15, p.y + 6 + dir.y * 13));
    const calm = !this.enemies.some((e) => e.active && e.alive && Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < 80);
    const can =
      liquid !== null && liquidOf(tile(x, y)) === liquid && calm && !p.busy && !p.dead && !this.travelling && this.time.now >= this.nextTalkAt;
    const pressed = Phaser.Input.Keyboard.JustDown(this.talkKey) || (can && consume('talk'));
    // taps nobody uses are dropped (while busy they belong to the open window)
    if (!p.busy) {
      consume('talk');
      consume('friend');
    }
    Phaser.Input.Keyboard.JustDown(this.friendKey);
    if (can && this.talkPrompt.text !== 'E fish') this.talkPrompt.setText('E fish');
    this.talkPrompt.setVisible(can);
    if (!can) return;
    this.talkPrompt.setPosition(p.x, p.y - p.displayHeight / 2 - 3);
    if (!pressed) return;
    this.nextTalkAt = this.time.now + 300;
    // some waters are better left alone
    if (STORY_HOOKS.some((hooks) => hooks.onFish?.(this.api, liquid))) return;
    this.castLine(liquid, x, y);
  }

  private castLine(liquid: Liquid, x: number, y: number): void {
    const p = this.player;
    p.busy = true;
    p.fishing = { x, y };
    this.talkPrompt.setVisible(false);
    const float = this.add.image(p.x, p.y, 'bobber').setOrigin(0.5, 1).setDepth(y + 2);
    this.tweens.add({ targets: float, x, y, duration: 260, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: float, y: y + 1.5, delay: 300, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const line = this.add.graphics().setDepth(y + 1);
    line.lineStyle(0.6, 0xffffff, 0.7).lineBetween(p.x + (x > p.x ? 5 : x < p.x ? -5 : 4), p.y - 4, x, y - 6);
    this.fishingParts = [float, line];
    this.game.events.emit('start-fishing', this.mapId, liquid);
  }

  private fishBites(): void {
    const spot = this.player.fishing;
    if (!spot) return;
    const mark = this.add
      .text(spot.x, spot.y - 8, '!', { fontFamily: 'Georgia, serif', fontSize: '18px', fontStyle: 'bold', color: '#ffd860', stroke: '#1a1420', strokeThickness: 4 })
      .setOrigin(0.5, 1)
      .setResolution(4)
      .setDepth(LABEL_DEPTH);
    this.fishingParts.push(mark);
    this.time.delayedCall(1100, () => mark.destroy());
    this.ringAt(spot.x, spot.y, 0xffffff, 40);
  }

  private reelIn(): void {
    this.player.fishing = null;
    this.fishingParts.forEach((part) => {
      this.tweens.killTweensOf(part);
      part.destroy();
    });
    this.fishingParts = [];
  }

  /** Walking onto a shrine teaches its spell. */
  private checkShrines(): void {
    for (const shrine of this.shrines) {
      if (this.player.known.has(shrine.spell)) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y + 6, shrine.x, shrine.y - 4);
      if (d > 11) continue;

      this.player.learn(shrine.spell);
      const spell = SPELL_BY_ID[shrine.spell];
      this.tweens.killTweensOf(shrine.icon);
      this.tweens.add({
        targets: shrine.icon,
        y: shrine.icon.y - 14,
        alpha: 0,
        scale: 2,
        duration: 600,
        onComplete: () => shrine.icon.destroy(),
      });
      this.hitSparks.explode(14, shrine.x, shrine.y - 12);
      this.giveXp(SHRINE_XP, shrine.x, shrine.y - 20);
      this.saveGame();
      this.game.events.emit('toast', `You learned ${spell.name}!  (${spell.element} magic)\n${spell.description}`);
    }
  }

  /** Walking into an exit takes you to another map (if the way is open). */
  private checkExits(): void {
    const p = this.player;
    if (this.travelling || p.busy || p.dead || this.time.now - this.arrivedAt < 600) return;
    const fx = p.x;
    const fy = p.y + 6;
    for (const exit of this.map.exits) {
      if (fx < exit.x || fx > exit.x + exit.w || fy < exit.y || fy > exit.y + exit.h) continue;

      const flagLocked = exit.lockedUnless && !memory.has(exit.lockedUnless);
      const levelLocked = exit.minLevel !== undefined && p.level < exit.minLevel;
      if (flagLocked || levelLocked) {
        if (this.time.now >= this.nextLockedMsgAt) {
          this.nextLockedMsgAt = this.time.now + 2500;
          const text = flagLocked
            ? exit.lockedText ?? 'The way is closed.'
            : `The path ahead is too dangerous.
You need to be level ${exit.minLevel}.`;
          this.game.events.emit('toast', text);
        }
        // step back out of the exit
        const cx = exit.x + exit.w / 2;
        const cy = exit.y + exit.h / 2;
        const tall = exit.h > exit.w;
        const nx = tall ? p.x + Math.sign(p.x - cx || -1) * 3 : p.x;
        const ny = tall ? p.y : p.y + Math.sign(fy - cy || 1) * 3;
        p.setPosition(nx, ny);
        (p.body as Phaser.Physics.Arcade.Body).reset(nx, ny);
        return;
      }
      this.goTo(exit.to, exit.entry);
      return;
    }
  }

  /** Travel to another map. */
  private goTo(map: MapId, entry: string, toast?: string): void {
    if (this.travelling) return;
    this.travelling = true;
    // the way out of the Fairground leads back here
    if (map === 'fair' && this.mapId !== 'fair') memory.set('fairBack', this.mapId);
    this.player.busy = true;
    this.player.setVelocity(0, 0);
    const cam = this.cameras.main;
    cam.fadeOut(500, 0, 0, 0);
    sound.sfx('travel');
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const carry = this.player.toSave();
      this.scene.restart({ map, entry, carry, toast } satisfies WorldData);
    });
  }

/** The mirror: open the character creator over the paused world. */
  private openWardrobe(): void {
    this.player.busy = true;
    this.scene.sleep('UI');
    const age = this.player.texture.key === 'player' ? 'child' : this.player.texture.key === 'player_teen' ? 'teen' : 'adult';
    this.scene.launch('Creator', { mode: 'mirror', age });
    this.scene.pause();
  }

  private playCutscene(cards: string[], after?: () => void): void {
    this.player.busy = true;
    const cam = this.cameras.main;
    cam.fadeOut(900, 0, 0, 0);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.events.once(Phaser.Scenes.Events.RESUME, () => {
        this.player.busy = false;
        cam.fadeIn(900, 0, 0, 0);
        after?.();
      });
      this.scene.sleep('UI');
      this.scene.launch('Cutscene', { cards });
      this.scene.pause();
    });
  }

  /** The enemy's materials and gold go straight into the bag, with a small floating label. */
  private dropLoot(enemy: Enemy, mine: boolean): void {
    const diamonds = winDiamonds(memory, enemy.kind, mine);
    const loot = rollLoot(enemy.kind);
    if (diamonds) loot.push({ item: 'diamond', count: diamonds });
    loot.forEach((roll, i) => {
      const drop = roll.item === 'gold' ? { ...roll, count: Math.round(roll.count * goldScale(memory)) } : roll;
      memory.addItem(drop.item, drop.count);
      const def = ITEMS[drop.item];
      const label = this.add
        .text(enemy.x, enemy.y + 2 + i * 7, '+' + drop.count + ' ' + (drop.count === 1 ? def.name : def.plural), {
          fontFamily: 'Georgia, serif',
          fontSize: '7px',
          color: '#' + def.color.toString(16).padStart(6, '0'),
          stroke: '#1a1420',
          strokeThickness: 2,
        })
        .setOrigin(0.5)
        .setResolution(4)
        .setDepth(LABEL_DEPTH);
      this.tweens.add({
        targets: label,
        y: label.y - 12,
        alpha: 0,
        delay: 200 + i * 120,
        duration: 1000,
        onComplete: () => label.destroy(),
      });
    });
    this.registry.set('itemsChanged', Date.now());
  }

  /** A number that jumps out of someone and fades (damage dealt or taken). */
  private popNumber(x: number, y: number, text: string, color: string, big = false): void {
    const label = this.add
      .text(x + Phaser.Math.Between(-4, 4), y, text, {
        fontFamily: 'Georgia, serif',
        fontSize: big ? '10px' : '8px',
        fontStyle: 'bold',
        color,
        stroke: '#1a1420',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setResolution(4)
      .setDepth(LABEL_DEPTH);
    this.tweens.add({ targets: label, y: y - 10, duration: 260, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: label, alpha: 0, delay: 420, duration: 300, onComplete: () => label.destroy() });
  }

  /** A ring of light, for spell impacts and level-ups. */
  private ringAt(x: number, y: number, color: number, size: number): void {
    const r = this.add.image(x, y, 'ring').setTint(color).setDepth(FX_DEPTH).setScale(0.1).setAlpha(0.9);
    this.tweens.add({ targets: r, scale: size / 64, alpha: 0, duration: 320, ease: 'Quad.easeOut', onComplete: () => r.destroy() });
  }

  /** Friends who visit a cosy Homestead bring a small present, once a day. */
  private welcomeVisitors(): void {
    const here = visitorsToday().filter((id) => this.npcs.some((n) => n.spawn.id === id));
    const day = clockNow(memory, this.mapId).day;
    if (here.length === 0 || memory.num('visitDay') === day) return;
    memory.set('visitDay', day);
    memory.addItem('flower', here.length);
    memory.addItem('cake');
    const names = here.map((id) => FRIEND_BY_ID[id]!.name);
    const who = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
    this.rewards.push({ text: `${who} came to visit you!\nThey brought a Honey Cake and flowers.`, gold: 0, xp: 0 });
  }

  /** Achievements, daily quests, weather seen... checked every second; rewards shown one by one. */
  private updateProgress(): void {
    const now = this.time.now;
    const p = this.player;
    if (now >= this.nextProgressCheck) {
      this.nextProgressCheck = now + 1000;
      const c = clockNow(memory, this.mapId);
      if (hasSky(this.mapId)) {
        if (c.weather === 'snow') memory.set('saw_snow');
        if (c.weather === 'storm') memory.set('saw_storm');
        if (c.hour < 1 || c.hour >= 23.5) memory.set('saw_midnight');
      }
      this.flowers.newDay(c.day);
      if (mealEnded(memory)) {
        p.setBonus(blessings(memory));
        this.game.events.emit('toast', 'Your meal has worn off.');
      }
      this.drawFriendMarks();
      this.rewards.push(...checkProgress(memory, { level: p.level, spells: p.known.size, day: c.day }));
    }
    if (this.rewards.length && now >= this.nextRewardAt && !p.busy && !p.dead && !this.travelling) {
      const r = this.rewards.shift()!;
      this.nextRewardAt = now + 3400;
      if (r.gold) memory.addItem('gold', r.gold);
      if (r.diamonds) memory.addItem('diamond', r.diamonds);
      if (r.xp) this.giveXp(r.xp, p.x, p.y - 10);
      sound.sfx('quest');
      this.game.events.emit('toast', r.text);
      this.registry.set('itemsChanged', Date.now());
    }
  }

  /** Give XP to the player and show a small floating number. */
  private giveXp(amount: number, x: number, y: number): void {
    const label = this.add
      .text(x, y - 8, '+' + amount + ' XP', {
        fontFamily: 'Georgia, serif',
        fontSize: '8px',
        color: '#ffe680',
        stroke: '#1a1420',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setResolution(4)
      .setDepth(LABEL_DEPTH);
    this.tweens.add({ targets: label, y: label.y - 14, alpha: 0, duration: 900, onComplete: () => label.destroy() });
    this.player.gainXp(amount);
  }

  private onLevelUp(level: number, stageChanged: boolean): void {
    const p = this.player;
    this.levelSparks.explode(24, p.x, p.y);
    this.ringAt(p.x, p.y, 0xffe680, 70);
    this.time.delayedCall(120, () => this.ringAt(p.x, p.y, 0xffffff, 44));
    sound.sfx('levelup');
    this.cameras.main.flash(250, 255, 240, 180);
    const lines = ['Level ' + level + '!   You are now ' + this.registry.get('age') + ' years old.'];
    if (stageChanged) lines.push('A new stage of life begins: ' + p.stage + '.');
    this.game.events.emit('toast', lines.join('\n'));
    this.saveGame();
  }

  /** Write the game to the browser. Happens by itself: after talking, levelling, travelling... */
  private saveGame(): void {
    if (!this.player || this.player.dead || this.travelling) return;
    if (writeSave({ ...this.player.toSave(), map: this.mapId }, memory.toJSON())) {
      this.game.events.emit('saved');
    }
  }

  /** Fainting is not the end: you wake up somewhere safe with full health. */
  private onPlayerDied(): void {
    memory.counters.fainted++;
    let text = this.map.faint.text;
    for (const hooks of STORY_HOOKS) {
      const custom = hooks.onFainted?.(this.api);
      if (custom) text = custom;
    }
    const faint = this.map.faint;
    const cam = this.cameras.main;
    cam.fadeOut(900, 0, 0, 0);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (faint.map !== this.mapId) {
        // wake up on another map
        this.player.revive(0, 0);
        this.travelling = true;
        this.scene.restart({ map: faint.map, entry: faint.entry, carry: this.player.toSave(), toast: text } satisfies WorldData);
        return;
      }
      const spot = this.map.entries[faint.entry];
      this.player.revive(spot.x, spot.y);
      // a friend who is still fighting keeps the fight as it is
      const goesOn = this.coop.here !== null && !this.coop.here.dead;
      if (!goesOn) for (const enemy of this.enemies) if (enemy.active && enemy.alive && !enemy.remote) enemy.respawn();
      for (const shot of this.enemyShots.getChildren()) this.popShot(shot as Phaser.Physics.Arcade.Image);
      this.refresh();
      cam.fadeIn(900, 0, 0, 0);
      this.game.events.emit('toast', text);
      this.saveGame();
    });
  }
}
