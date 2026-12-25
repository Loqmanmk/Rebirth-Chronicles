import Phaser from 'phaser';
import { sound } from '../audio/sound';
import type { HeroId } from '../three/animeHero';
import { memory } from '../story/memory';
import { chestReady, chestsToBig, openChest, type Prize } from '../systems/chest';

const FONT = 'Georgia, "Times New Roman", serif';
/** where the chest stands on the screen (three/lobbyStage.ts puts the 3D one there) */
const AT = { x: 288, y: 452 };

interface Links {
  /** draws the 3D chest open or closed; null: the 2D view */
  stage: { chest(open: boolean): void; shake(): void } | null;
  hero: () => HeroId;
  /** the prize is given: save, count the money, let the hero dance */
  won: (p: Prize) => void;
}

/** The daily surprise chest in the lobby: tap it (or press C), once a day. */
export class DailyChest {
  private label: Phaser.GameObjects.Text;
  private flat: Phaser.GameObjects.Image | null = null;
  private card: Phaser.GameObjects.Container | null = null;
  private zone: Phaser.GameObjects.Zone;
  private opening = false;
  private shown = true;

  constructor(
    private scene: Phaser.Scene,
    private links: Links,
  ) {
    if (!links.stage) this.flat = scene.add.image(AT.x, AT.y + 16, 'chest', 'closed').setOrigin(0.5, 1).setScale(4);
    this.label = scene.add
      .text(AT.x + 14, AT.y - 54, '', { fontFamily: FONT, fontSize: '15px', color: '#2a1408', backgroundColor: '#ffd860', align: 'center', padding: { x: 9, y: 5 } })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    this.zone = scene.add.zone(AT.x, AT.y - 8, 110, 76).setInteractive({ useHandCursor: true });
    this.zone.on('pointerdown', () => this.open());
    this.label.on('pointerdown', () => this.open());
    scene.tweens.add({ targets: this.label, y: '-=6', duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.time.addEvent({ delay: 2200, loop: true, callback: () => chestReady(memory) && !this.opening && links.stage?.shake() });
    this.draw();
  }

  /** true while the prize is on the screen */
  get showing(): boolean {
    return this.opening || this.card !== null;
  }

  /** hidden while the market is open, or when you look closely at the hero */
  show(on: boolean): void {
    if (on === this.shown) return;
    this.shown = on;
    this.draw();
  }

  /** C, or a tap on the chest */
  open(): void {
    if (!this.shown || this.opening) return;
    if (this.card) return this.dismiss();
    const prize = openChest(memory, this.links.hero());
    if (!prize) {
      sound.sfx('select');
      const n = chestsToBig(memory);
      this.showCard('Empty! See you tomorrow', n === 1 ? 'Tomorrow is a BIG chest!' : `A BIG chest comes in ${n} days of opening.`, []);
      return;
    }
    // (given at once, so nothing is lost if the page closes during the show)
    this.opening = true;
    this.links.won(prize);
    this.label.setVisible(false);
    this.links.stage?.shake();
    sound.sfx('craft');
    this.scene.time.delayedCall(550, () => {
      this.opening = false;
      sound.sfx('quest');
      this.draw();
      this.fountain(prize);
      const lines: [string, string][] = [];
      if (prize.gold) lines.push(['gold', `+${prize.gold}`]);
      if (prize.diamonds) lines.push(['diamond', `+${prize.diamonds}`]);
      this.showCard(prize.title, prize.text, lines);
    });
  }

  dismiss(): void {
    this.card?.destroy();
    this.card = null;
  }

  private draw(): void {
    const ready = chestReady(memory);
    this.links.stage?.chest(!ready);
    this.flat?.setFrame(ready ? 'closed' : 'open').setVisible(this.shown);
    this.label.setText('Daily chest!  Open me').setVisible(this.shown && ready);
    if (this.shown) this.zone.setInteractive({ useHandCursor: true });
    else this.zone.disableInteractive();
  }

  /** Coins and diamonds jump out. */
  private fountain(prize: Prize): void {
    const n = 14 + Math.min(10, prize.diamonds * 2);
    for (let i = 0; i < n; i++) {
      const icon = i < prize.diamonds * 2 ? 'diamond' : 'gold';
      const o = this.scene.add.image(AT.x, AT.y - 16, 'item_icons', icon).setScale(2).setDepth(20);
      const side = (Math.random() - 0.5) * 230;
      const high = 90 + Math.random() * 130;
      const time = 850 + Math.random() * 350;
      this.scene.tweens.add({ targets: o, x: AT.x + side, angle: side * 2, duration: time });
      this.scene.tweens.add({ targets: o, y: AT.y - high, duration: time * 0.42, ease: 'Quad.easeOut' });
      this.scene.tweens.add({ targets: o, y: AT.y + 40, alpha: 0.2, duration: time * 0.58, delay: time * 0.42, ease: 'Quad.easeIn', onComplete: () => o.destroy() });
    }
  }

  private showCard(title: string, text: string, lines: [string, string][]): void {
    this.dismiss();
    const { scene } = this;
    const w = 326;
    const h = lines.length ? 132 : 88;
    const bg = scene.add.rectangle(0, 0, w, h, 0x1a1420, 0.95).setStrokeStyle(3, 0xffd860).setInteractive({ useHandCursor: true });
    const put = (y: number, s: string, size: number, color: string) => scene.add.text(0, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, align: 'center' }).setOrigin(0.5);
    const parts: Phaser.GameObjects.GameObject[] = [bg, put(-h / 2 + 26, title, 23, '#ffd860'), put(-h / 2 + 57, text, 15, '#fff4d6')];
    lines.forEach(([icon, n], i) => {
      const x = (i - (lines.length - 1) / 2) * 120;
      parts.push(scene.add.image(x - 24, h / 2 - 30, 'item_icons', icon).setScale(3));
      parts.push(put(h / 2 - 30, n, 22, icon === 'gold' ? '#ffe680' : '#8ff0ff').setX(x + 18));
    });
    const card = (this.card = scene.add.container(484, 446, parts).setDepth(30).setScale(0.3));
    bg.on('pointerdown', () => this.dismiss());
    scene.tweens.add({ targets: card, scale: 1, duration: 260, ease: 'Back.easeOut' });
    scene.time.delayedCall(lines.length ? 6500 : 2800, () => {
      if (this.card === card) this.dismiss();
    });
  }
}
