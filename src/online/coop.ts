import Phaser from 'phaser';
import type { Unsubscribe } from 'firebase/firestore';
import { cleanLook, heroName, lookFromMemory, type Look } from '../art/playerLook';
import { cleanWorn, type Worn } from '../items/clothes';
import { memory } from '../story/memory';
import { cleanHero, heroId, type HeroId } from '../three/animeHero';
import { onlineAvailable, onlinePlayer } from './account';

/**
 * Co-op: two players in the same world.
 *
 * The two browsers talk directly to each other (WebRTC), so nothing goes through a game server.
 * Firebase only introduces them: the host writes a "room" named with a 6-digit code, the friend
 * answers in it, and the room is deleted as soon as they are connected.
 *
 * This file is the telephone line. What is said over it is in src/coop/CoopWorld.ts.
 * Everything that comes from the friend is checked before it is used.
 */

export type CoopStatus = 'off' | 'waiting' | 'joining' | 'on';

export interface FriendInfo {
  name: string;
  look: Look;
  /** classic, or one of the anime heroes */
  hero: HeroId;
  /** the clothes of that hero (null: classic) */
  worn: Worn | null;
}

/** messages on the line: t says what it is */
export type Message = { t: string } & Record<string, unknown>;

/** change this when the messages change: two versions of the game cannot play together */
const VERSION = 1;
const ROOM_LIFE = 10 * 60_000;
const CONNECT_TIME = 25_000;
const MAX_MESSAGE = 20_000;
const MAX_QUEUE = 300;
const ICE: RTCConfiguration = {
  iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }],
};

/** What went wrong, in words a player understands. */
class CoopError extends Error {}

class Coop extends Phaser.Events.EventEmitter {
  status: CoopStatus = 'off';
  isHost = false;
  /** the code to give to a friend, while waiting */
  code = '';
  /** the last problem, shown in the menu */
  error = '';
  friend: FriendInfo | null = null;

  /** newest state of the friend and of their monsters (older ones are useless) */
  state: Message | null = null;
  stateAt = 0;
  monsters: Message | null = null;
  /** everything that must not be missed, waiting for the world to read it */
  private queue: Message[] = [];

  private pc: RTCPeerConnection | null = null;
  private sure: RTCDataChannel | null = null;
  private fast: RTCDataChannel | null = null;
  private stopListening: Unsubscribe | null = null;
  private timer = 0;
  /** changes at every new try, so that a slow answer of an old try is ignored */
  private attempt = 0;

  get connected(): boolean {
    return this.status === 'on';
  }

  /** Open a room. The code appears in `code`. */
  async host(): Promise<void> {
    this.reset();
    this.isHost = true;
    this.setStatus('waiting');
    const mine = this.attempt;
    try {
      const { db, uid } = await this.goOnline();
      const fs = await import('firebase/firestore');
      const pc = this.open();
      await pc.setLocalDescription(await pc.createOffer());
      const offer = await this.describe(pc);
      if (mine !== this.attempt) return;

      let code = '';
      for (let i = 0; i < 4 && !code; i++) {
        const c = newCode();
        try {
          await inTime(fs.setDoc(fs.doc(db, 'rooms', c), { host: uid, offer, created: fs.serverTimestamp() }));
          code = c;
        } catch (err) {
          // this code may already be used by someone else: try another one
          if (i === 3 || (err as { code?: string }).code !== 'permission-denied') throw err;
        }
      }
      const ref = fs.doc(db, 'rooms', code);
      const forget = () => void fs.deleteDoc(ref).catch(() => undefined);
      if (mine !== this.attempt) {
        forget();
        return;
      }
      this.code = code;
      this.emit('change');
      this.timer = window.setTimeout(() => this.fail('Nobody came in 10 minutes. Invite again when your friend is ready.'), ROOM_LIFE);
      let answered = false;
      const off = fs.onSnapshot(
        ref,
        (snap) => {
          const answer = snap.data()?.answer;
          if (answered || typeof answer !== 'string') return;
          answered = true;
          window.clearTimeout(this.timer);
          this.timer = window.setTimeout(() => this.fail(BLOCKED), CONNECT_TIME);
          pc.setRemoteDescription({ type: 'answer', sdp: answer }).catch(() => this.fail(BLOCKED));
        },
        () => this.fail('The connection to the room was lost.'),
      );
      this.stopListening = () => {
        off();
        forget();
      };
    } catch (err) {
      if (mine === this.attempt) this.fail(explain(err));
    }
  }

  /** Enter a friend's room. */
  async join(code: string): Promise<void> {
    this.reset();
    this.isHost = false;
    this.setStatus('joining');
    const mine = this.attempt;
    try {
      const { db, uid } = await this.goOnline();
      const fs = await import('firebase/firestore');
      const ref = fs.doc(db, 'rooms', code);
      const room = (await inTime(fs.getDoc(ref))).data();
      if (mine !== this.attempt) return;
      if (!room || typeof room.offer !== 'string') throw new CoopError('There is no room with this code. Check it with your friend.');
      if (room.guest) throw new CoopError('Someone already joined with this code. Ask for a new one.');
      const pc = this.open();
      await pc.setRemoteDescription({ type: 'offer', sdp: room.offer });
      await pc.setLocalDescription(await pc.createAnswer());
      const answer = await this.describe(pc);
      if (mine !== this.attempt) return;
      await inTime(fs.updateDoc(ref, { guest: uid, answer }));
      if (mine === this.attempt && this.status === 'joining') this.timer = window.setTimeout(() => this.fail(BLOCKED), CONNECT_TIME);
    } catch (err) {
      if (mine === this.attempt) this.fail(explain(err));
    }
  }

  /** Hang up (also cancels an invitation). */
  leave(): void {
    if (this.status === 'off') return;
    this.send({ t: 'bye' });
    this.reset();
    this.setStatus('off');
  }

  /** Important things: always arrive, in order. */
  send(m: Message): void {
    if (this.sure?.readyState === 'open') this.sure.send(JSON.stringify(m));
  }

  /** Positions: sent many times a second, a lost one does not matter. */
  sendFast(m: Message): void {
    if (this.fast?.readyState === 'open' && this.fast.bufferedAmount < 30_000) this.fast.send(JSON.stringify(m));
  }

  /** the messages since last time */
  read(): Message[] {
    const q = this.queue;
    this.queue = [];
    return q;
  }

  /** tell the friend who you are (again, after the mirror or a new hero) */
  introduce(): void {
    this.send({ t: 'hello', v: VERSION, name: heroName(memory), look: { ...lookFromMemory(memory) }, hero: heroId(), wear: String(memory.get('wear_' + heroId()) ?? '') });
  }

  // -------------------------------------------------------------- inside

  private async goOnline() {
    if (!onlineAvailable) throw new CoopError('Online play is not set up yet (see ONLINE_SETUP.md).');
    if (typeof RTCPeerConnection === 'undefined') throw new CoopError('This browser cannot play online.');
    return await inTime(onlinePlayer());
  }

  private open(): RTCPeerConnection {
    const pc = new RTCPeerConnection(ICE);
    this.pc = pc;
    this.sure = pc.createDataChannel('sure', { negotiated: true, id: 0 });
    this.fast = pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    this.sure.onopen = () => this.introduce();
    this.sure.onmessage = (e) => this.receive(e.data);
    this.fast.onmessage = (e) => this.receive(e.data);
    const lost = () => {
      if (this.pc === pc) this.hungUp();
    };
    this.sure.onclose = lost;
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') lost();
    };
    return pc;
  }

  /** our half of the connection, once the browser knows how it can be reached */
  private async describe(pc: RTCPeerConnection): Promise<string> {
    if (pc.iceGatheringState !== 'complete') {
      await new Promise<void>((done) => {
        const t = window.setTimeout(done, 3000);
        pc.addEventListener('icegatheringstatechange', () => {
          if (pc.iceGatheringState !== 'complete') return;
          window.clearTimeout(t);
          done();
        });
      });
    }
    return pc.localDescription!.sdp;
  }

  private receive(raw: unknown): void {
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) return;
    let m: Message;
    try {
      m = JSON.parse(raw) as Message;
    } catch {
      return;
    }
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'hello') this.meet(m);
    else if (!this.connected) return;
    else if (m.t === 'bye') this.hungUp();
    else if (m.t === 's') {
      this.state = m;
      this.stateAt = performance.now();
    } else if (m.t === 'e') this.monsters = m;
    else if (this.queue.length < MAX_QUEUE) this.queue.push(m);
  }

  private meet(m: Message): void {
    if (m.v !== VERSION) {
      this.fail('You and your friend have different versions of the game. Reload the page on both sides.');
      return;
    }
    const hero = cleanHero(m.hero);
    this.friend = { name: cleanName(m.name), look: cleanLook(m.look), hero, worn: cleanWorn(hero, m.wear) };
    if (this.connected) {
      this.emit('look');
      return;
    }
    window.clearTimeout(this.timer);
    this.closeRoom();
    memory.set('coopPlayed');
    this.setStatus('on');
    this.emit('joined', this.friend.name);
  }

  private hungUp(): void {
    const name = this.friend?.name;
    if (!name) {
      this.fail(BLOCKED);
      return;
    }
    this.reset();
    this.setStatus('off');
    this.emit('left', name);
  }

  private fail(text: string): void {
    this.reset();
    this.error = text;
    this.setStatus('off');
  }

  private closeRoom(): void {
    const stop = this.stopListening;
    this.stopListening = null;
    stop?.();
    this.code = '';
  }

  private reset(): void {
    this.attempt++;
    window.clearTimeout(this.timer);
    this.closeRoom();
    const pc = this.pc;
    this.pc = null;
    this.sure = null;
    this.fast = null;
    // a moment for the last message to leave
    if (pc) window.setTimeout(() => pc.close(), 200);
    this.friend = null;
    this.state = null;
    this.monsters = null;
    this.queue = [];
    this.error = '';
  }

  private setStatus(s: CoopStatus): void {
    this.status = s;
    this.emit('change');
  }
}

const BLOCKED = 'You found each other, but one of the networks blocks direct play.\nTry another Wi-Fi, or the phone’s own connection.';

const newCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');

/** Firebase waits forever without internet: give up after a while. */
function inTime<T>(p: Promise<T>): Promise<T> {
  return Promise.race([
    p,
    new Promise<never>((_, no) => window.setTimeout(() => no(new CoopError('No answer from the internet. Check your connection.')), 15_000)),
  ]);
}

function explain(err: unknown): string {
  if (err instanceof CoopError) return err.message;
  console.warn('Co-op:', err);
  const code = (err as { code?: string }).code ?? '';
  if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation' || code === 'auth/configuration-not-found')
    return 'Guests cannot play online yet: "Anonymous" sign-in is off in Firebase.\nSign in with Google, or see ONLINE_SETUP.md.';
  if (code === 'permission-denied') return 'Firebase refused the room. Its rules must be updated (see ONLINE_SETUP.md).';
  if (code === 'unavailable' || code === 'auth/network-request-failed') return 'No internet connection.';
  return 'Could not connect. Please try again.';
}

function cleanName(v: unknown): string {
  const s = typeof v === 'string' ? v.replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 12) : '';
  return s || 'Friend';
}

export const coop = new Coop();

// an invitation link: …/?join=123456
let invited = '';
if (typeof window !== 'undefined') {
  const code = new URLSearchParams(window.location.search).get('join') ?? '';
  if (/^\d{6}$/.test(code)) {
    invited = code;
    // used once: a reload does not try an old code again
    window.history.replaceState(null, '', window.location.pathname);
  }
  window.addEventListener('pagehide', () => coop.leave());
}

/** the code of the invitation link the game was opened with (only once) */
export function takeInvitation(): string {
  const c = invited;
  invited = '';
  return c;
}

export const invitationLink = (code: string) => `${window.location.origin}${window.location.pathname}?join=${code}`;
