import Phaser from 'phaser';
import { TILE, Tile } from '../art/textures';
import { sound } from '../audio/sound';
import type { CoopWorld } from '../coop/CoopWorld';
import type { Player } from '../entities/Player';
import type { EmoteId } from '../items/emotes';
import { coop, type Message } from '../online/coop';
import { memory } from '../story/memory';
import { CHECKPOINTS, PADS, PITCH, PITCH_CENTER, PUDDLES, SHORE, START } from '../world/fairMap';
import type { MapId, WorldMap } from '../world/types';
import { cleanGame, givePrize, table, type GameId, type Result } from './gameTable';

/**
 * Mini-games with a friend, at the Fairground: slime football, a race, a fishing contest.
 *
 * Inviting (O menu): ask -> yes / no -> both travel -> each says "ready" -> the host says "go".
 * Football: both games move the ball, and the host's one is right (the guest's follows it).
 * Race and fishing: everyone measures their own result and tells it at the end.
 */

const COUNTDOWN = 3600;
const GOALS = 3;
const FOOTBALL_TIME = 150_000;
const SOLO_TIME = 60_000;
const LAPS = 2;
const RACE_LIMIT = 150_000;
/** after the first one arrives, the other has this long */
const RACE_REST = 25_000;
const FISHING_TIME = 90_000;
/** how long we wait for each other at the Fairground */
const PATIENCE = 45_000;
/** everybody runs at the same speed here: a child can beat a master */
const PACE = 105;
const KICK = 300;
const KICK_REACH = 32;
const KICK_EVERY = 380;
const BALL_EVERY = 50;

const num = (v: unknown, min: number, max: number, or = min) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : or;
const seconds = (ms: number) => (ms / 1000).toFixed(1) + ' s';
const clock = (ms: number) => {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

type Ball = Phaser.GameObjects.Image & { vx: number; vy: number };

export interface GamesLink {
  scene: Phaser.Scene;
  map: WorldMap;
  player: Player;
  coop: () => CoopWorld;
  travel: (map: MapId) => void;
  travelling: () => boolean;
  emote: (id: EmoteId) => void;
  burst: (x: number, y: number, color: number, count: number) => void;
  ring: (x: number, y: number, color: number, size: number) => void;
  save: () => void;
}

interface Match {
  id: GameId;
  solo: boolean;
  phase: 'count' | 'play' | 'over';
  /** when the countdown ends */
  startAt: number;
  count: number;
  /** football: goals, fishing: centimetres, race: time (-1: did not arrive) */
  mine: number;
  theirs: number;
  /** race, fishing: the final result is known */
  myEnd: boolean;
  theirEnd: boolean;
  deadline: number;
  friendGoneAt: number;
}

export class FriendGames {
  private match: Match | null = null;
  private nextReady = 0;
  private askedAt = 0;
  private friendReady: GameId | null = null;

  // football
  private ball: Ball | null = null;
  private nextKick = 0;
  private nextBall = 0;
  private ballNo = 0;
  /** just after our own kick, the older news from the host is ignored */
  private trustUntil = 0;
  private pauseUntil = 0;

  // race
  private passed = 0;
  private friendPassed = 0;
  private boostUntil = 0;
  private nextProgress = 0;
  private marker: Phaser.GameObjects.Text | null = null;

  constructor(private link: GamesLink) {
    const { scene, player } = link;
    const onCatch = (cm: number) => this.caught(cm);
    scene.game.events.on('fish-caught', onCatch);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.game.events.off('fish-caught', onCatch);
      if (this.match) scene.game.events.emit('hud', null);
      this.match = null;
    });
    player.on('sport-hit', () => this.kick());
    if (this.atFair) this.drawFair();
  }

  private get atFair(): boolean {
    return this.link.map.id === 'fair';
  }

  /** where the 3D camera looks: between you and the ball */
  get focus(): { x: number; y: number } | null {
    if (!this.match || !this.ball) return null;
    const p = this.link.player;
    const feet = p.y + p.displayHeight / 2;
    return {
      x: p.x + Phaser.Math.Clamp((this.ball.x - p.x) * 0.4, -70, 70),
      y: feet + Phaser.Math.Clamp((this.ball.y - feet) * 0.4, -45, 45),
    };
  }

  // ------------------------------------------------------------ inviting

  /** From the O menu. */
  ask(id: GameId, solo: boolean): void {
    if (this.match) return this.toast('Finish this game first!');
    if (this.link.map.id === 'destiny') return this.toast('Not during your trial!');
    if (solo) {
      this.agree(id, true);
      return;
    }
    table.asked = id;
    table.invite = null;
    this.askedAt = performance.now();
    coop.send({ t: 'game', k: 'ask', id });
    this.toast(`You invite ${this.friendName} to play: ${cleanGame(id)!.name}`);
  }

  answer(yes: boolean): void {
    const id = table.invite;
    table.invite = null;
    if (!id) return;
    if (yes && this.link.map.id === 'destiny') {
      yes = false;
      this.toast('Not during your trial!');
    }
    coop.send({ t: 'game', k: yes ? 'yes' : 'no', id });
    if (yes) this.agree(id, false);
  }

  private agree(id: GameId, solo: boolean): void {
    table.asked = table.invite = null;
    table.next = { id, solo, since: performance.now() };
    this.friendReady = null;
    this.link.scene.game.events.emit('game-agreed');
  }

  private get friendName(): string {
    return coop.friend?.name ?? 'your friend';
  }

  private toast(text: string): void {
    this.link.scene.game.events.emit('toast', text);
  }

  private big(text: string, color = '#ffd860'): void {
    this.link.scene.game.events.emit('big-text', text, color);
  }

  // ------------------------------------------------------------ messages

  receive(msg: Message): void {
    const game = cleanGame(msg.id);
    const m = this.match && !this.match.solo ? this.match : null;
    switch (msg.k) {
      case 'ask':
        if (!game) return;
        if (this.link.map.id === 'destiny') {
          coop.send({ t: 'game', k: 'no', id: game.id });
          return;
        }
        // both asked at the same time: the host's idea wins
        if (table.asked && coop.isHost) return;
        table.asked = null;
        table.invite = game.id;
        sound.sfx('quest');
        this.toast(`${this.friendName} wants to play: ${game.name}!\nPress O to answer.`);
        coop.emit('game');
        return;
      case 'yes':
        if (game && table.asked === game.id) this.agree(game.id, false);
        return;
      case 'no':
        if (table.asked) this.toast(`${this.friendName} cannot play right now.`);
        table.asked = null;
        coop.emit('game');
        return;
      case 'stop':
        if (table.next && !table.next.solo) table.next = null;
        return;
      case 'ready':
        if (game) this.friendReady = game.id;
        return;
      case 'go':
        if (game && !coop.isHost && !this.match && this.atFair && table.next?.id === game.id) this.start(game.id, false);
        return;
    }
    // --- during a game
    if (!m || m.id !== msg.id || m.phase === 'over') return;
    const now = this.link.scene.time.now;
    switch (msg.k) {
      case 'ball': {
        const n = num(msg.n, 0, 1e9);
        const b = this.ball;
        if (coop.isHost || !b || n <= this.ballNo) return;
        this.ballNo = n;
        if (now < Math.max(this.trustUntil, this.pauseUntil)) return;
        b.vx = num(msg.vx, -500, 500, 0);
        b.vy = num(msg.vy, -500, 500, 0);
        const x = num(msg.x, 0, 1e4) + b.vx * 0.05;
        const y = num(msg.y, 0, 1e4) + b.vy * 0.05;
        const s = Phaser.Math.Distance.Between(x, y, b.x, b.y) > 60 ? 1 : 0.35;
        b.x += (x - b.x) * s;
        b.y += (y - b.y) * s;
        return;
      }
      case 'kick': {
        const f = this.link.coop().here;
        if (!coop.isHost || !this.ball || !f || m.phase !== 'play' || now < this.pauseUntil) return;
        if (Phaser.Math.Distance.Between(f.x, f.y + 6, this.ball.x, this.ball.y) > KICK_REACH + 28) return;
        this.shoot(num(msg.a, -10, 10, 0));
        return;
      }
      case 'goal':
        if (!coop.isHost && this.ball) this.goal(num(msg.g, 0, GOALS), num(msg.h, 0, GOALS));
        return;
      case 'end':
        if (coop.isHost || m.id !== 'football') return;
        m.mine = num(msg.g, 0, GOALS);
        m.theirs = num(msg.h, 0, GOALS);
        this.finish();
        return;
      case 'at':
        if (m.theirEnd) return;
        if (m.id === 'race') this.friendPassed = num(msg.p, 0, LAPS * CHECKPOINTS.length + 1);
        else m.theirs = Math.round(num(msg.p, 0, 9999));
        return;
      case 'done':
        m.theirs = Math.round(num(msg.r, -1, 1e6));
        m.theirEnd = true;
        if (m.id === 'race' && !m.myEnd && m.theirs >= 0) {
          this.toast(`${this.friendName} is there!  Hurry up!`);
          m.deadline = Math.min(m.deadline, now + RACE_REST);
        }
    }
  }

  // ------------------------------------------------------------ every frame

  update(delta: number): void {
    const now = this.link.scene.time.now;
    // (after a change of map we do not know when we asked: count from now)
    if (table.asked && !this.askedAt) this.askedAt = performance.now();
    if (table.asked && performance.now() - this.askedAt > 60_000) {
      table.asked = null;
      this.toast('No answer. Maybe later!');
    }
    if (!this.match) {
      if (table.next) this.gather();
      return;
    }
    const m = this.match;
    if (!m.solo && !this.friendStays(m)) return;
    if (m.phase === 'count') {
      const left = Math.ceil((m.startAt - now) / 900);
      if (left < m.count && left > 0) {
        m.count = left;
        this.big(String(left), '#ffffff');
        sound.sfx('select');
      }
      if (now < m.startAt) return;
      m.phase = 'play';
      this.link.player.sport!.still = false;
      this.big('GO!', '#7be09a');
      sound.sfx('confirm');
    }
    if (m.id === 'football') this.playFootball(m, Math.min(0.05, delta / 1000));
    else if (m.id === 'race') this.playRace(m);
    else this.playFishing(m);
  }

  /** Agreed: go to the Fairground, then wait for each other. */
  private gather(): void {
    const next = table.next!;
    const p = this.link.player;
    const giveUp = (why: string) => {
      table.next = null;
      if (!next.solo) coop.send({ t: 'game', k: 'stop' });
      this.toast(why);
    };
    if (!next.solo && performance.now() - next.since > PATIENCE) return giveUp('You did not find each other. Try again!');
    if (p.busy || p.dead || this.link.travelling()) return;
    if (!this.atFair) {
      if (this.link.map.id === 'destiny') return giveUp('Not during your trial!');
      this.link.travel('fair');
      return;
    }
    if (next.solo) {
      this.start(next.id, true);
      return;
    }
    if (!this.link.coop().here) return;
    const now = this.link.scene.time.now;
    if (now >= this.nextReady) {
      this.nextReady = now + 500;
      coop.send({ t: 'game', k: 'ready', id: next.id });
    }
    if (coop.isHost && this.friendReady === next.id) {
      coop.send({ t: 'game', k: 'go', id: next.id });
      this.start(next.id, false);
    }
  }

  /** false when the friend left in the middle */
  private friendStays(m: Match): boolean {
    const now = this.link.scene.time.now;
    if (coop.connected && this.link.coop().here) m.friendGoneAt = 0;
    else if (!m.friendGoneAt) m.friendGoneAt = now;
    if (!m.friendGoneAt || (coop.connected && now - m.friendGoneAt < 3000)) return true;
    this.abort('Your friend left the game. Nobody wins this time.');
    return false;
  }

  private start(id: GameId, solo: boolean): void {
    const { scene, player } = this.link;
    const info = cleanGame(id)!;
    const startAt = scene.time.now + COUNTDOWN;
    const lasts = id === 'football' ? (solo ? SOLO_TIME : FOOTBALL_TIME) : id === 'race' ? RACE_LIMIT : FISHING_TIME;
    table.next = null;
    this.friendReady = null;
    scene.game.events.emit('game-agreed'); // (closes the menu, if it was opened again)
    this.match = { id, solo, phase: 'count', startAt, count: 4, mine: 0, theirs: 0, myEnd: false, theirEnd: solo, deadline: startAt + lasts, friendGoneAt: 0 };
    player.emote = null;
    player.sport = { speed: PACE, still: true };
    this.passed = this.friendPassed = 0;
    this.boostUntil = this.pauseUntil = this.trustUntil = 0;
    this.ballNo = 0;
    if (id === 'football') {
      this.ball = Object.assign(scene.add.image(PITCH_CENTER.x, PITCH_CENTER.y, 'slimeball').setDepth(PITCH_CENTER.y), { vx: 0, vy: 0 });
    } else if (id === 'race') {
      this.marker = scene.add
        .text(0, 0, '▼', { fontFamily: 'Georgia, serif', fontSize: '18px', color: '#ffd860', stroke: '#1a1420', strokeThickness: 4 })
        .setOrigin(0.5, 1)
        .setResolution(4)
        .setDepth(9000);
    }
    this.takePlaces();
    this.showScore();
    this.toast(`${info.name}\n${solo ? info.solo : info.how}`);
  }

  /** Everyone to their starting place. The host is on the left. */
  private takePlaces(): void {
    const { id, solo } = this.match!;
    const left = solo || coop.isHost;
    const p = this.link.player;
    const spot =
      id === 'football' ? { x: PITCH_CENTER.x + (left ? -70 : 70), y: PITCH_CENTER.y - 6 } : id === 'race' ? START[left ? 0 : 1] : SHORE[left ? 0 : 1];
    (p.body as Phaser.Physics.Arcade.Body).reset(spot.x, spot.y);
    p.face(id === 'fishing' ? 'down' : id === 'race' || left ? 'right' : 'left');
    this.placeMarker();
  }

  // ------------------------------------------------------------ football

  private kick(): void {
    const m = this.match;
    const b = this.ball;
    const now = this.link.scene.time.now;
    if (!m || !b || m.phase !== 'play' || now < this.nextKick || now < this.pauseUntil) return;
    this.nextKick = now + KICK_EVERY;
    const p = this.link.player;
    p.swingForShow();
    const dx = b.x - p.x;
    const dy = b.y - (p.y + 6);
    const d = Math.hypot(dx, dy) || 1;
    const dir = p.facingDir;
    if (d > KICK_REACH || (d > 14 && (dx * dir.x + dy * dir.y) / d < -0.1)) return;
    // half where you look, half where the ball is: easy to aim, still a bit wild
    const a = Math.atan2(dir.y * 1.1 + dy / d, dir.x * 1.1 + dx / d);
    this.trustUntil = now + 180;
    this.shoot(a);
    if (!m.solo && !coop.isHost) coop.send({ t: 'game', k: 'kick', id: m.id, a: Math.round(a * 100) / 100 });
  }

  private shoot(a: number): void {
    const b = this.ball!;
    b.vx = Math.cos(a) * KICK;
    b.vy = Math.sin(a) * KICK;
    this.link.burst(b.x, b.y, 0x7be09a, 8);
    sound.sfx('hit');
  }

  private playFootball(m: Match, dt: number): void {
    const now = this.link.scene.time.now;
    const b = this.ball!;
    const boss = m.solo || coop.isHost;
    if (this.pauseUntil) {
      this.roll(b, dt, true);
      if (now < this.pauseUntil) return;
      this.pauseUntil = 0;
      if (boss && !m.solo && Math.max(m.mine, m.theirs) >= GOALS) return this.endFootball(m);
      this.link.player.sport!.still = false;
      b.setPosition(PITCH_CENTER.x, PITCH_CENTER.y);
      b.vx = b.vy = 0;
      if (!m.solo) this.takePlaces();
    }
    const f = m.solo ? null : this.link.coop().here;
    const p = this.link.player;
    this.push(b, p.x, p.y + 6);
    if (f) this.push(b, f.x, f.y + 6);
    this.roll(b, dt, false);
    if (boss) {
      const out = b.x < PITCH.left - 10 ? -1 : b.x > PITCH.right + 10 ? 1 : 0;
      if (out) {
        // the host defends the left goal; alone, both goals count
        const g = m.mine + (m.solo || out > 0 ? 1 : 0);
        const h = m.theirs + (!m.solo && out < 0 ? 1 : 0);
        if (!m.solo) coop.send({ t: 'game', k: 'goal', id: m.id, g: h, h: g });
        this.goal(g, h);
        return;
      }
      if (!m.solo && now >= this.nextBall) {
        this.nextBall = now + BALL_EVERY;
        const r = (v: number) => Math.round(v * 10) / 10;
        coop.sendFast({ t: 'game', k: 'ball', id: m.id, n: ++this.ballNo, x: r(b.x), y: r(b.y), vx: r(b.vx), vy: r(b.vy) });
      }
      if (now >= m.deadline) return this.endFootball(m);
    } else if (now > m.deadline + 8000) return this.abort('The game got lost. Nobody wins this time.');
    this.showScore();
  }

  /** running into the slime pushes it */
  private push(b: Ball, x: number, y: number): void {
    const dx = b.x - x;
    const dy = b.y - y;
    const d = Math.hypot(dx, dy);
    const near = 12;
    if (d >= near) return;
    const nx = d > 0.1 ? dx / d : 1;
    const ny = d > 0.1 ? dy / d : 0;
    b.x = x + nx * near;
    b.y = y + ny * near;
    const along = b.vx * nx + b.vy * ny;
    if (along < 120) {
      b.vx += nx * (120 - along);
      b.vy += ny * (120 - along);
    }
  }

  private roll(b: Ball, dt: number, inNet: boolean): void {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const slow = Math.exp(-(inNet ? 6 : 0.9) * dt);
    b.vx *= slow;
    b.vy *= slow;
    const r = 6;
    const mouth = Math.abs(b.y - PITCH_CENTER.y) < PITCH.goal - 2;
    const outside = b.x < PITCH.left || b.x > PITCH.right;
    const bounce = () => {
      if (Math.hypot(b.vx, b.vy) > 60) sound.sfx('select');
    };
    if (outside && (mouth || inNet)) {
      b.x = Phaser.Math.Clamp(b.x, PITCH.left - 14, PITCH.right + 14);
      b.y = Phaser.Math.Clamp(b.y, PITCH_CENTER.y - PITCH.goal + 3, PITCH_CENTER.y + PITCH.goal - 3);
    } else if (!mouth) {
      if (b.x < PITCH.left + r || b.x > PITCH.right - r) {
        b.vx = (b.x < PITCH_CENTER.x ? 1 : -1) * Math.abs(b.vx) * 0.8;
        b.x = Phaser.Math.Clamp(b.x, PITCH.left + r, PITCH.right - r);
        bounce();
      }
      if (b.y < PITCH.top + r || b.y > PITCH.bottom - r) {
        b.vy = (b.y < PITCH_CENTER.y ? 1 : -1) * Math.abs(b.vy) * 0.8;
        b.y = Phaser.Math.Clamp(b.y, PITCH.top + r, PITCH.bottom - r);
        bounce();
      }
    }
    b.setDepth(b.y + 2);
    b.rotation += (b.vx * dt) / 7;
  }

  private goal(g: number, h: number): void {
    const m = this.match!;
    const iScored = g > m.mine;
    m.mine = g;
    m.theirs = h;
    this.pauseUntil = this.link.scene.time.now + 2000;
    this.link.player.sport!.still = !m.solo;
    const b = this.ball!;
    this.link.burst(b.x, b.y, iScored ? 0xffd860 : 0x9fe8ff, 40);
    this.link.ring(b.x, b.y, 0xffe680, 90);
    sound.sfx(iScored ? 'levelup' : 'quest');
    this.big(iScored ? 'GOAL!' : `Goal for ${this.friendName}!`, iScored ? '#ffd860' : '#9fe8ff');
    this.showScore();
  }

  private endFootball(m: Match): void {
    if (!m.solo) coop.send({ t: 'game', k: 'end', id: m.id, g: m.theirs, h: m.mine });
    this.finish();
  }

  // ------------------------------------------------------------ race

  private playRace(m: Match): void {
    const now = this.link.scene.time.now;
    const p = this.link.player;
    if (!m.myEnd) {
      const y = p.y + 6;
      const on = (o: { x: number; y: number }, hx: number, hy: number) => Math.abs(p.x - o.x) < hx && Math.abs(y - o.y) < hy;
      if (now > this.boostUntil - 700 && PADS.some((o) => on(o, 13, 13))) {
        this.boostUntil = now + 1000;
        this.link.burst(p.x, y, 0xffd860, 8);
        sound.sfx('technique');
      }
      const track = this.link.map.ground[Math.floor(y / TILE)]?.[Math.floor(p.x / TILE)] === Tile.DIRT;
      const slow = PUDDLES.some((o) => on(o, 15, 9)) ? 0.5 : track ? 1 : 0.6;
      p.sport!.speed = PACE * slow * (now < this.boostUntil ? 1.6 : 1);

      const c = CHECKPOINTS[this.passed % CHECKPOINTS.length];
      if (on(c, c.hx, c.hy)) {
        this.passed++;
        if (this.passed === LAPS * CHECKPOINTS.length) this.arrive(m, now - m.startAt);
        else if (this.passed % CHECKPOINTS.length === 0) {
          this.big('Last lap!');
          sound.sfx('quest');
        }
        this.placeMarker();
      }
      if (!m.myEnd && now >= m.deadline) this.arrive(m, -1);
      if (!m.solo && now >= this.nextProgress) {
        this.nextProgress = now + 200;
        coop.sendFast({ t: 'game', k: 'at', id: m.id, p: Math.round(this.progress() * 100) / 100 });
      }
    } else if (now > m.deadline + 10_000) m.theirEnd = true; // no news: they did not arrive
    if (m.myEnd && m.theirEnd) return this.finish();
    this.showScore();
  }

  /** checkpoints passed, and how far you are on the way to the next one */
  private progress(): number {
    const n = CHECKPOINTS.length;
    const c = CHECKPOINTS[this.passed % n];
    const last = CHECKPOINTS[(this.passed + n - 1) % n];
    const p = this.link.player;
    const whole = Phaser.Math.Distance.Between(c.x, c.y, last.x, last.y);
    return this.passed + Phaser.Math.Clamp(1 - Phaser.Math.Distance.Between(p.x, p.y + 6, c.x, c.y) / whole, 0, 0.99);
  }

  private arrive(m: Match, time: number): void {
    const p = this.link.player;
    m.myEnd = true;
    m.mine = Math.round(time);
    if (!m.theirEnd) m.theirs = -1;
    m.deadline = Math.min(m.deadline, this.link.scene.time.now + RACE_REST);
    p.sport!.speed = PACE * 0.6;
    if (!m.solo) coop.send({ t: 'game', k: 'done', id: m.id, r: m.mine });
    if (time < 0) return;
    this.link.burst(p.x, p.y, 0xffd860, 30);
    sound.sfx('levelup');
    this.big(seconds(time));
  }

  private placeMarker(): void {
    if (!this.marker || !this.match) return;
    const c = CHECKPOINTS[this.passed % CHECKPOINTS.length];
    this.marker.setVisible(!this.match.myEnd).setPosition(c.x, c.y);
  }

  // ------------------------------------------------------------ fishing

  private caught(cm: number): void {
    const m = this.match;
    if (!m || m.id !== 'fishing' || m.phase !== 'play' || m.myEnd) return;
    m.mine += cm;
    this.big(`+${cm} cm`);
    if (!m.solo) coop.send({ t: 'game', k: 'at', id: m.id, p: m.mine });
  }

  private playFishing(m: Match): void {
    const now = this.link.scene.time.now;
    if (!m.myEnd && now >= m.deadline) {
      m.myEnd = true;
      this.link.scene.game.events.emit('fishing-stop');
      this.big('Time is up!');
      if (!m.solo) coop.send({ t: 'game', k: 'done', id: m.id, r: m.mine });
    }
    // (a very slow line: the last score we heard counts)
    if (m.myEnd && now > m.deadline + 8000) m.theirEnd = true;
    if (m.myEnd && m.theirEnd) return this.finish();
    this.showScore();
  }

  // ------------------------------------------------------------ the end

  private showScore(): void {
    const m = this.match!;
    const now = this.link.scene.time.now;
    const left = clock(m.deadline - Math.max(now, m.startAt));
    const name = this.friendName;
    let text: string;
    if (m.id === 'football') text = m.solo ? `Goals: ${m.mine}     ${left}` : `You  ${m.mine} - ${m.theirs}  ${name}     ${left}`;
    else if (m.id === 'fishing') text = m.solo ? `${m.mine} cm     ${left}` : `You  ${m.mine} cm  -  ${m.theirs} cm  ${name}     ${left}`;
    else if (m.myEnd) text = `Waiting for ${name}...     ${left}`;
    else {
      const lap = Math.min(LAPS, Math.floor(this.passed / CHECKPOINTS.length) + 1);
      const first = !m.theirEnd && this.progress() >= this.friendPassed;
      text = `Lap ${lap} / ${LAPS}     ${seconds(Math.max(0, now - m.startAt))}` + (m.solo ? '' : first ? '     You are 1st!' : '     You are 2nd');
    }
    this.link.scene.game.events.emit('hud', text);
  }

  private finish(): void {
    const m = this.match!;
    m.phase = 'over';
    this.clear();
    if (m.solo) this.endPractice(m);
    else this.endMatch(m);
    this.link.save();
  }

  private endPractice(m: Match): void {
    const show = (v: number) => (m.id === 'race' ? seconds(v) : m.id === 'football' ? `${v} goal${v === 1 ? '' : 's'}` : `${v} cm`);
    const key = 'mgBest_' + m.id;
    const best = memory.num(key);
    const record = m.id === 'race' ? m.mine >= 0 && (!best || m.mine < best) : m.mine > best;
    if (record) memory.set(key, m.mine);
    this.toast(`${m.mine < 0 ? 'You did not arrive.' : show(m.mine)}\n${record ? 'Your new record!' : best ? 'Your record: ' + show(best) : 'Try again!'}`);
    if (record) this.link.scene.time.delayedCall(300, () => this.link.emote('cheer'));
  }

  private endMatch(m: Match): void {
    const { scene } = this.link;
    // race: the smaller time wins, and -1 means "did not arrive"
    const points = (v: number) => (m.id === 'race' ? (v < 0 ? -1e9 : -v) : v);
    const by = points(m.mine) - points(m.theirs);
    const result: Result = by === 0 ? 'draw' : by > 0 ? 'win' : 'lose';
    if (result === 'win') table.mine++;
    if (result === 'lose') table.theirs++;
    const show = (v: number) => (m.id === 'race' ? (v < 0 ? 'not there' : seconds(v)) : m.id === 'fishing' ? `${v} cm` : String(v));
    const prize = givePrize(memory, result);
    const title = result === 'win' ? 'You win!' : result === 'draw' ? 'A draw!' : `${this.friendName} wins!`;
    const diamonds = prize.diamonds ? `, +${prize.diamonds} diamond${prize.diamonds > 1 ? 's' : ''}` : '';
    this.big(title, result === 'lose' ? '#9fe8ff' : '#ffd860');
    this.toast(`${show(m.mine)}  -  ${show(m.theirs)}      +${prize.gold} gold${diamonds}\nPress O to play again.`);
    sound.sfx(result === 'lose' ? 'quest' : 'levelup');
    scene.registry.set('itemsChanged', Date.now());
    scene.time.delayedCall(300, () => this.link.emote(result === 'lose' ? 'wave' : 'cheer'));
  }

  private abort(why: string): void {
    this.clear();
    this.toast(why);
  }

  private clear(): void {
    if (this.match?.id === 'fishing') this.link.scene.game.events.emit('fishing-stop');
    this.match = null;
    this.link.player.sport = null;
    this.ball?.destroy();
    this.ball = null;
    this.marker?.destroy();
    this.marker = null;
    this.link.scene.game.events.emit('hud', null);
  }

  // ------------------------------------------------------------ the place

  /** Lines, arrows and mud: pictures that lie on the ground. */
  private drawFair(): void {
    const { scene } = this.link;
    const flat = (x: number, y: number, key: string, angle = 0) => scene.add.image(x, y, key).setDepth(-5).setAngle(angle);
    flat(400, 288, 'racetrack').setDepth(-6);
    flat(PITCH_CENTER.x, PITCH_CENTER.y, 'pitchlines').setDisplaySize(PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    flat(400, 464, 'startline');
    for (const p of PADS) flat(p.x, p.y, 'boostpad', p.angle);
    for (const p of PUDDLES) flat(p.x, p.y, 'mudpool');
    if (!table.next)
      scene.time.delayedCall(1500, () => {
        if (!this.match && !table.next) this.toast('Welcome to the Fairground!\nPress O to choose a game.');
      });
  }
}
