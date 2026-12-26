import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { CHARACTER_STYLES } from '../art/textures';
import type { CoopWorld } from '../coop/CoopWorld';
import { Friend } from '../coop/Friend';
import type { Player } from '../entities/Player';
import { EMOTES, EMOTE_TIME, REACTIONS, ownsEmote, type EmoteId } from '../items/emotes';
import { memory } from '../story/memory';
import { animeOn } from '../three/animeHero';
import { use3D } from '../three/World3D';

const HEARS = 78;

interface Person {
  visible: boolean;
  sprite: Phaser.GameObjects.Image;
}

/** Dancing in the world: it goes on until you move or fight, and the people around you like it. */
export class EmoteShow {
  private until = 0;
  private startedAt = 0;
  private attackId = 0;
  private bubbles: { text: Phaser.GameObjects.Text; over: Phaser.GameObjects.Image; until: number }[] = [];
  private party = false;

  constructor(
    private scene: Phaser.Scene,
    private player: Player,
    private people: () => Person[],
    private coop: () => CoopWorld,
  ) {}

  /** quiet: no "dance party" message (after a mini-game, the result must stay readable) */
  play(id: EmoteId, quiet = false): void {
    const p = this.player;
    if (p.dead || p.busy || !ownsEmote(memory, id)) return;
    const now = this.scene.time.now;
    p.emote = id;
    this.startedAt = now;
    this.until = now + EMOTE_TIME;
    this.attackId = p.attackId;
    this.party = quiet;
    sound.sfx('confirm');
    this.clearBubbles();
    this.say(EMOTES.find((e) => e.id === id)!.line, p, 0);
    // the two closest people answer
    this.people()
      .filter((n) => n.visible && n.sprite.active && CHARACTER_STYLES[n.sprite.texture.key])
      .map((n) => ({ n, d: Phaser.Math.Distance.Between(n.sprite.x, n.sprite.y, p.x, p.y) }))
      .filter((o) => o.d < HEARS)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2)
      .forEach(({ n }, i) => this.say(Phaser.Utils.Array.GetRandom(REACTIONS), n.sprite, 1700 + i * 1300));
  }

  update(): void {
    const p = this.player;
    const now = this.scene.time.now;
    if (p.emote) {
      const v = (p.body as Phaser.Physics.Arcade.Body).velocity;
      // (a short grace: the arrow that chose it may still be pressed)
      const moved = v.lengthSq() > 1 && now - this.startedAt > 250;
      if (moved || now > this.until || p.dead || p.busy || p.attackId !== this.attackId) this.stop();
      else {
        if (!use3D()) p.setAngle(wobble(now));
        const friend = this.coop().here;
        if (friend?.emote && !this.party) {
          this.party = true;
          this.scene.game.events.emit('toast', 'Dance party!');
          sound.sfx('quest');
        }
      }
    }
    this.bubbles = this.bubbles.filter((b) => {
      if (now > b.until || !b.over.active) {
        b.text.destroy();
        return false;
      }
      b.text.setPosition(b.over.x, this.above(b.over));
      return true;
    });
  }

  private stop(): void {
    this.player.emote = null;
    if (!this.player.dead) this.player.setAngle(0);
  }

  private say(line: string, over: Phaser.GameObjects.Image, delay: number): void {
    this.scene.time.delayedCall(delay, () => {
      if (!over.active || !this.player.emote) return;
      const text = Friend.makeBubble(this.scene, line).setFontSize(7).setPosition(over.x, this.above(over));
      this.bubbles.push({ text, over, until: this.scene.time.now + (delay ? 1900 : 1500) });
    });
  }

  /** Over the head: an anime hero is taller than the 2D picture. */
  private above(o: Phaser.GameObjects.Image): number {
    const tall = !use3D() ? 0 : o === this.player && animeOn() ? (this.player.level > 10 ? 15 : this.player.level > 5 ? 10 : 4) : 5;
    return o.y - o.displayHeight / 2 - 4 - tall;
  }

  private clearBubbles(): void {
    this.bubbles.forEach((b) => b.text.destroy());
    this.bubbles = [];
  }
}

/** the 2D view has no dances: the hero rocks from side to side */
export const wobble = (now: number) => Math.sin(now / 90) * 14;
