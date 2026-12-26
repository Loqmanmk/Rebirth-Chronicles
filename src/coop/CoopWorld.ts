import Phaser from 'phaser';
import { isEnemyKind, type Enemy, type EnemyKind, type Target } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import { SpellCaster, type HitOptions } from '../magic/SpellCaster';
import { SPELL_BY_ID, type SpellId } from '../magic/spells';
import { coop, type Message } from '../online/coop';
import { memory } from '../story/memory';
import { awakeLevel, cleanWeapon, cleanWeaponLevel, heldWeapon } from '../items/weapons';
import { activePet } from '../story/pets';
import { cleanEmote } from '../items/emotes';
import { cleanHat, wornHat } from '../items/hats';
import { ALL_MAP_NAMES } from '../world/mapNames';
import type { MapId } from '../world/types';
import { Friend } from './Friend';

/**
 * Co-op inside one map: your friend walks around, and the monsters are the same for both.
 *
 * Every monster belongs to one player, whose game moves it. The other one sees a "remote" monster:
 * it follows the messages, and hits on it are sent to its owner.
 *  - The monsters of the map belong to the host. If the host stops sending (a cutscene, another
 *    tab...), the guest's own monsters wake up again after a moment.
 *  - A monster that only one player has (a story boss, a wave in the arena) belongs to that player,
 *    and the friend can help.
 * When a monster dies both get XP and loot. Your story only moves on when it was your monster too.
 */

/** the Trial of Destiny measures you alone */
const ALONE = new Set<MapId>(['destiny']);
const STATE_EVERY = 80; // ms
const MONSTERS_EVERY = 100;
const FORGET_AFTER = 1500;

const ALIVE = 1;
const ANGRY = 2;
const SLOWED = 4;

/** short phrases (keys 6 to 0): no free text, so it is safe for children */
export const PHRASES = ['Hello!', 'Follow me!', 'Help!', 'Thank you!', '♥'];

export interface CoopLink {
  scene: Phaser.Scene;
  mapId: MapId;
  player: Player;
  enemies: Enemy[];
  solids: Phaser.Physics.Arcade.StaticGroup;
  ground: Phaser.Tilemaps.TilemapLayer;
  addPuppet(kind: EnemyKind, x: number, y: number): Enemy;
  removeEnemy(e: Enemy): void;
  hit(e: Enemy, damage: number, x: number, y: number, opts: HitOptions): void;
  /** a monster of the friend died; story = it was also ours */
  reward(e: Enemy, source: string, story: boolean): void;
  shoot(x: number, y: number, angle: number, speed: number, damage: number, color: number): void;
  slam(e: Enemy, x: number, y: number, radius: number, delay: number, damage: number): void;
  blink(x: number, y: number): void;
  /** about the mini-games (minigames/FriendGames.ts) */
  game(m: Message): void;
}

/** a number from the friend, inside limits */
function num(v: unknown, min: number, max: number, or = min): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : or;
}

/** goes to the friend right after the map has loaded */
let landOnFriend = false;

export const friendMap = (): MapId | null => {
  const m = coop.state?.m;
  return typeof m === 'string' && m in ALL_MAP_NAMES ? (m as MapId) : null;
};
export const friendHearts = () => ({ hp: Math.round(num(coop.state?.hp, 0, 99)), max: Math.round(num(coop.state?.mh, 1, 99)), level: Math.round(num(coop.state?.lv, 1, 99)) });

/** why you cannot jump to your friend, or null when you can */
export function cannotJoin(): string | null {
  const map = friendMap();
  if (!map) return 'Your friend is not in the world yet.';
  if (map === 'destiny') return 'Nobody can enter the Hall of Destiny during a trial.';
  if (map !== 'fair' && !memory.has('visited_' + map)) return `You have not discovered this place yet: ${ALL_MAP_NAMES[map]}.`;
  return null;
}
export const landNextToFriend = () => {
  landOnFriend = true;
};

export class CoopWorld {
  private friend: Friend | null = null;
  private caster: SpellCaster | null = null;
  /** monsters moved by the friend's game, by their id over there */
  private remotes = new Map<string, { enemy: Enemy; own: boolean; seenAt: number }>();
  private nextState = 0;
  private nextMonsters = 0;
  private lastMonsters: Message | null = null;
  /** the friend was on this map last frame */
  private together = false;
  /** the friend has been on another map while we were on this one */
  private wasAlone = false;
  private bubble: Phaser.GameObjects.Text | null = null;
  private late: Message[] = [];

  constructor(private link: CoopLink) {
    // what was said during the loading screen is about the last map (but not an invitation to play)
    this.late = coop.read().filter((m) => m.t === 'game');
    const look = () => {
      this.friend?.destroy();
      this.friend = null;
      this.caster = null;
    };
    coop.on('look', look);
    link.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      coop.off('look', look);
    });
  }

  /** the friend, when they stand on this map */
  get here(): Friend | null {
    return this.friend;
  }

  get sharing(): boolean {
    return this.friend !== null && !ALONE.has(this.link.mapId);
  }

  /** Who a monster goes for: the closest player who can fight. */
  targetFor(e: Enemy): Target {
    const p = this.link.player;
    const f = this.sharing ? this.friend : null;
    if (!f || f.dead || f.busy) return p;
    if (p.dead || p.busy) return f;
    const d = (t: Target) => Phaser.Math.Distance.Squared(e.x, e.y, t.x, t.y);
    return d(f) < d(p) ? f : p;
  }

  update(delta: number): void {
    const now = this.link.scene.time.now;
    if (!coop.connected) {
      if (this.together || this.friend) this.apart();
      this.placeBubble();
      return;
    }
    this.readFriend(delta);
    const messages = [...this.late, ...coop.read()];
    this.late = [];
    for (const m of messages) this.handle(m);
    if (this.friend && coop.monsters && coop.monsters !== this.lastMonsters) {
      this.lastMonsters = coop.monsters;
      this.readMonsters(coop.monsters);
    }
    this.forgetSilent();
    if (now >= this.nextState) {
      this.nextState = now + STATE_EVERY;
      this.sendState();
    }
    if (this.sharing && now >= this.nextMonsters) {
      this.nextMonsters = now + MONSTERS_EVERY;
      this.sendMonsters();
    }
    this.placeBubble();
  }

  // ------------------------------------------------------------ the friend

  private readFriend(delta: number): void {
    const s = coop.state;
    const here = s !== null && s.m === this.link.mapId;
    if (!here) {
      if (s) this.wasAlone = true;
      if (this.together || this.friend) this.apart();
      return;
    }
    if (!this.friend) {
      this.friend = new Friend(this.link.scene, coop.friend!, num(s.x, 0, 1e5), num(s.y, 0, 1e5));
      const { scene, solids, ground } = this.link;
      // their spells are only for show here: the hits come as messages
      this.caster = new SpellCaster(scene, this.friend as unknown as Player, [], solids, ground, () => undefined);
      if (landOnFriend) {
        landOnFriend = false;
        const p = this.link.player;
        (p.body as Phaser.Physics.Arcade.Body).reset(this.friend.x, this.friend.y);
        scene.cameras.main.centerOn(p.x, p.y);
      }
    }
    this.friend.follow(
      {
        x: num(s.x, 0, 1e5),
        y: num(s.y, 0, 1e5),
        dir: Math.round(num(s.f, 0, 3)),
        attack: num(s.a, 0, 1e9),
        weapon: cleanWeapon(s.w),
        weaponLevel: cleanWeaponLevel(s.wl),
        level: num(s.lv, 1, 99),
        busy: s.b === 1 || performance.now() - coop.stateAt > 2500,
        dead: s.d === 1,
        pet: typeof s.p === 'string' ? s.p : null,
        petHat: cleanHat(s.ph),
        emote: cleanEmote(s.em),
      },
      delta,
    );
    if (!this.together) {
      this.together = true;
      // the host just walked in on us: tell how our monsters are doing, so the fight goes on
      if (!coop.isHost && this.wasAlone) coop.send({ t: 'hand', m: this.link.mapId, e: this.mine().map((e) => this.entry(e)) });
    }
  }

  /** The friend went away: every monster is ours again. */
  private apart(): void {
    this.together = false;
    this.friend?.destroy();
    this.friend = null;
    this.caster = null;
    for (const id of [...this.remotes.keys()]) this.release(id);
  }

  private sendState(): void {
    const p = this.link.player;
    const pet = activePet(memory);
    coop.sendFast({
      t: 's',
      m: this.link.mapId,
      x: Math.round(p.x * 10) / 10,
      y: Math.round(p.y * 10) / 10,
      f: Math.round(p.facingDir.angle / 90) % 4,
      a: p.attackId,
      w: heldWeapon(memory).id,
      wl: awakeLevel(memory, heldWeapon(memory).id, p.level),
      hp: p.hp,
      mh: p.maxHp,
      lv: p.level,
      b: p.busy ? 1 : 0,
      d: p.dead ? 1 : 0,
      p: pet,
      ph: pet && wornHat(memory, pet),
      em: p.emote,
    });
  }

  // ------------------------------------------------------------ monsters

  /** the monsters our game moves, and that the friend may see */
  private mine(): Enemy[] {
    return this.link.enemies.filter((e) => e.active && !e.remote && e.shared && (e.alive || e.comesBack));
  }

  private entry(e: Enemy): unknown[] {
    return [
      e.netId,
      e.kind,
      Math.round(e.x),
      Math.round(e.y),
      e.hp,
      e.maxHp,
      e.damage,
      (e.alive ? ALIVE : 0) | (e.angry ? ANGRY : 0) | (e.slowed ? SLOWED : 0),
    ];
  }

  private sendMonsters(): void {
    coop.sendFast({ t: 'e', m: this.link.mapId, e: this.mine().map((e) => this.entry(e)) });
  }

  private readMonsters(m: Message): void {
    if (!this.sharing || m.m !== this.link.mapId || !Array.isArray(m.e)) return;
    const now = this.link.scene.time.now;
    for (const raw of m.e.slice(0, 80)) {
      if (!Array.isArray(raw)) continue;
      const id = String(raw[0]).slice(0, 12);
      const kind: unknown = raw[1];
      if (!isEnemyKind(kind)) continue;
      const alive = (Number(raw[7]) & ALIVE) !== 0;
      const x = num(raw[2], 0, 1e5);
      const y = num(raw[3], 0, 1e5);
      let r = this.remotes.get(id);
      if (!r) {
        const twin = this.twinOf(id, kind);
        if (twin && coop.isHost) continue; // both have it: the host's one counts
        if (twin) {
          twin.setRemote(true);
          r = { enemy: twin, own: true, seenAt: now };
        } else {
          if (!alive) continue;
          const enemy = this.link.addPuppet(kind, x, y);
          enemy.setRemote(true);
          r = { enemy, own: false, seenAt: now };
        }
        this.remotes.set(id, r);
      }
      r.seenAt = now;
      r.enemy.setRemoteState({
        x,
        y,
        hp: num(raw[4], 0, 1e5),
        maxHp: num(raw[5], 1, 1e5),
        damage: num(raw[6], 0, 6),
        alive,
        angry: (Number(raw[7]) & ANGRY) !== 0,
        slowed: (Number(raw[7]) & SLOWED) !== 0,
      });
    }
  }

  /** The same monster in our own world: same place on the map, or the same boss. */
  private twinOf(id: string, kind: EnemyKind): Enemy | undefined {
    return this.link.enemies.find((e) => {
      if (!e.active || e.remote || !e.shared || e.kind !== kind) return false;
      if (!e.alive && !e.comesBack) return false;
      return id.startsWith('m') ? e.netId === id : e.isBoss;
    });
  }

  /** Monsters the friend no longer talks about. */
  private forgetSilent(): void {
    const now = this.link.scene.time.now;
    for (const [id, r] of this.remotes) if (now - r.seenAt > FORGET_AFTER) this.release(id);
  }

  private release(id: string): void {
    const r = this.remotes.get(id);
    if (!r) return;
    this.remotes.delete(id);
    if (!r.enemy.active) return;
    if (r.own) r.enemy.setRemote(false);
    else this.link.removeEnemy(r.enemy);
  }

  private idOf(e: Enemy): string | null {
    for (const [id, r] of this.remotes) if (r.enemy === e) return id;
    return null;
  }

  // ------------------------------------------------------------ what we did

  /** We hit a monster that the friend's game moves. */
  sendHit(e: Enemy, damage: number, x: number, y: number, opts: HitOptions = {}): void {
    const id = this.idOf(e);
    if (id) coop.send({ t: 'hit', id, d: damage, x: Math.round(x), y: Math.round(y), k: opts.knockback, s: opts.stun, src: opts.source ?? 'sword' });
  }

  sendSlow(e: Enemy, ms: number): void {
    const id = this.idOf(e);
    if (id) coop.send({ t: 'slow', id, ms });
  }

  /** One of our monsters died. `by` = what the friend killed it with, when it was the friend. */
  sendKill(e: Enemy, by?: string): void {
    if (this.sharing && e.shared) coop.send({ t: 'kill', id: e.netId, by: by ?? null });
  }

  sendCast(id: SpellId): void {
    if (this.friend) coop.send({ t: 'cast', id });
  }

  sendShoot(x: number, y: number, a: number, v: number, d: number, c: number): void {
    if (this.sharing) coop.send({ t: 'shoot', x: Math.round(x), y: Math.round(y), a, v, d, c });
  }

  sendSlam(e: Enemy, x: number, y: number, r: number, w: number, d: number): void {
    if (this.sharing) coop.send({ t: 'slam', id: e.netId, x: Math.round(x), y: Math.round(y), r, w, d });
  }

  sendBlink(x: number, y: number): void {
    if (this.sharing) coop.send({ t: 'blink', x: Math.round(x), y: Math.round(y) });
  }

  /** One of the short phrases, in a bubble above your head. */
  say(i: number): void {
    if (!coop.connected || !PHRASES[i]) return;
    coop.send({ t: 'say', i });
    this.bubble?.destroy();
    this.bubble = Friend.makeBubble(this.link.scene, PHRASES[i]);
    this.placeBubble();
    this.link.scene.time.delayedCall(2600, () => {
      this.bubble?.destroy();
      this.bubble = null;
    });
  }

  private placeBubble(): void {
    const p = this.link.player;
    if (this.bubble?.active) this.bubble.setPosition(p.x, p.y - p.displayHeight / 2 - 4);
  }

  // ------------------------------------------------------------ what the friend did

  private handle(m: Message): void {
    const { scene, enemies, player } = this.link;
    if (m.t === 'game') {
      this.link.game(m);
      return;
    }
    if (m.t === 'say') {
      const text = PHRASES[Math.round(num(m.i, 0, PHRASES.length - 1))];
      if (this.friend) this.friend.say(text);
      else scene.game.events.emit('toast', `${coop.friend!.name}: ${text}`);
      return;
    }
    if (!this.friend) return;
    if (m.t === 'cast') {
      const spell = typeof m.id === 'string' ? SPELL_BY_ID[m.id as SpellId] : undefined;
      if (!spell || !this.caster) return;
      this.caster.cast(spell);
      // healing light reaches a friend who stands close
      if (spell.id === 'spirit' && !player.dead && Phaser.Math.Distance.Between(player.x, player.y, this.friend.x, this.friend.y) < 56) player.heal(1);
      return;
    }
    if (!this.sharing) return;
    const id = String(m.id).slice(0, 12);
    const x = num(m.x, 0, 1e5);
    const y = num(m.y, 0, 1e5);
    const own = () => enemies.find((e) => e.active && !e.remote && e.shared && e.netId === id);
    switch (m.t) {
      case 'hit': {
        const e = own();
        if (!e || !e.alive) return;
        const source = typeof m.src === 'string' ? m.src.slice(0, 12) : 'sword';
        this.link.hit(e, num(m.d, 0, 60), x, y, {
          knockback: m.k === undefined ? undefined : num(m.k, 0, 400),
          stun: m.s === undefined ? undefined : num(m.s, 0, 2000),
          source: 'friend',
          friendSource: source,
        });
        return;
      }
      case 'slow':
        own()?.slow(num(m.ms, 0, 5000));
        return;
      case 'kill': {
        const r = this.remotes.get(id);
        if (!r || !r.enemy.active || !r.enemy.alive) return;
        r.enemy.fall();
        this.link.reward(r.enemy, typeof m.by === 'string' ? m.by : 'friend', r.own);
        if (!r.own || !r.enemy.comesBack) {
          // it never comes back: nothing more to follow
          this.remotes.delete(id);
          if (!r.own) scene.time.delayedCall(700, () => r.enemy.active && this.link.removeEnemy(r.enemy));
        }
        return;
      }
      case 'shoot':
        this.link.shoot(x, y, num(m.a, -10, 10, 0), num(m.v, 0, 300), num(m.d, 0, 6), num(m.c, 0, 0xffffff));
        return;
      case 'slam': {
        const r = this.remotes.get(id);
        if (r) this.link.slam(r.enemy, x, y, num(m.r, 1, 120), num(m.w, 200, 3000), num(m.d, 0, 6));
        return;
      }
      case 'blink':
        this.link.blink(x, y);
        return;
      case 'hand':
        // we (the host) came to a map where the friend was already fighting: keep their fight going
        if (!coop.isHost || m.m !== this.link.mapId || !Array.isArray(m.e)) return;
        for (const raw of m.e.slice(0, 80)) {
          if (!Array.isArray(raw)) continue;
          const e = enemies.find((o) => o.active && !o.remote && o.shared && o.netId === raw[0] && o.kind === raw[1]);
          if (!e || !e.alive) continue;
          if ((Number(raw[7]) & ALIVE) === 0) {
            if (e.comesBack) e.fall();
          } else {
            e.hp = Math.min(e.maxHp, Math.max(1, num(raw[4], 1, 1e5)));
            (e.body as Phaser.Physics.Arcade.Body).reset(num(raw[2], 0, 1e5), num(raw[3], 0, 1e5));
          }
        }
    }
  }
}
