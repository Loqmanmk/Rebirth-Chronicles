import Phaser from 'phaser';
import { consume } from '../input/touch';

const FONT = 'Georgia, "Times New Roman", serif';
const PANEL_W = 480;
const PANEL_H = 150;
const BAR_W = 400;
const NEEDED = 5; // good presses to win
const MAX_SLIPS = 3; // bad presses before you lose

/**
 * Meditation mini-game (drawn in the UI scene).
 * A light drifts along a bar. Press E or Space while it is inside the calm zone.
 */
export class Meditation {
  active = false;
  private container: Phaser.GameObjects.Container;
  private zone: Phaser.GameObjects.Rectangle;
  private light: Phaser.GameObjects.Rectangle;
  private status: Phaser.GameObjects.Text;
  private keys: Record<string, Phaser.Input.Keyboard.Key>;

  private pos = 0; // 0..1 along the bar
  private dir = 1;
  private speed = 0.8; // bar lengths per second
  private zoneStart = 0.4;
  private zoneSize = 0.24;
  private good = 0;
  private slips = 0;
  private startedAt = 0;

  constructor(
    private scene: Phaser.Scene,
    private onEnd: (won: boolean) => void,
  ) {
    const { width, height } = scene.scale;
    const barX = (PANEL_W - BAR_W) / 2;
    const bg = scene.add
      .rectangle(0, 0, PANEL_W, PANEL_H, 0x1a1420, 0.95)
      .setOrigin(0)
      .setStrokeStyle(2, 0xc890ff);
    const title = scene.add
      .text(PANEL_W / 2, 14, 'Meditation — press E when the light is in the calm zone', {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#fff4d6',
      })
      .setOrigin(0.5, 0);
    const bar = scene.add.rectangle(barX, 62, BAR_W, 20, 0x26304a).setOrigin(0);
    this.zone = scene.add.rectangle(barX, 62, 10, 20, 0x4fc878).setOrigin(0);
    this.light = scene.add.rectangle(barX, 58, 6, 28, 0xffffff).setOrigin(0.5, 0);
    this.status = scene.add
      .text(PANEL_W / 2, 104, '', { fontFamily: FONT, fontSize: '16px', color: '#c8c8d4' })
      .setOrigin(0.5, 0);

    this.container = scene.add
      .container((width - PANEL_W) / 2, height * 0.62, [bg, title, bar, this.zone, this.light, this.status])
      .setDepth(90)
      .setVisible(false);

    this.keys = scene.input.keyboard!.addKeys('E,SPACE') as Record<string, Phaser.Input.Keyboard.Key>;
  }

  start(): void {
    if (this.active) return;
    this.active = true;
    this.good = 0;
    this.slips = 0;
    this.speed = 0.8;
    this.zoneSize = 0.24;
    this.pos = 0;
    this.dir = 1;
    this.startedAt = this.scene.time.now;
    this.moveZone();
    this.draw();
    this.container.setVisible(true);
    this.scene.game.events.emit('player-busy', true);
  }

  private moveZone(): void {
    this.zoneStart = Phaser.Math.FloatBetween(0.05, 0.95 - this.zoneSize);
  }

  private draw(): void {
    const barX = (PANEL_W - BAR_W) / 2;
    this.zone.setPosition(barX + this.zoneStart * BAR_W, 62);
    this.zone.width = this.zoneSize * BAR_W;
    this.light.setX(barX + this.pos * BAR_W);
    this.status.setText(`Calm: ${this.good} / ${NEEDED}        Slips: ${this.slips} / ${MAX_SLIPS}`);
  }

  update(delta: number): void {
    if (!this.active) return;
    const just = Phaser.Input.Keyboard.JustDown;
    const pressed = [this.keys.E, this.keys.SPACE].map((key) => just(key)).some(Boolean) || consume('talk') || consume('attack');

    this.pos += (this.dir * this.speed * delta) / 1000;
    if (this.pos >= 1) {
      this.pos = 1;
      this.dir = -1;
    } else if (this.pos <= 0) {
      this.pos = 0;
      this.dir = 1;
    }

    if (pressed && this.scene.time.now - this.startedAt > 400) this.press();
    if (this.active) this.draw();
  }

  /** The player pressed the key: is the light inside the calm zone? */
  press(): void {
    const inside = this.pos >= this.zoneStart && this.pos <= this.zoneStart + this.zoneSize;
    if (inside) {
      this.good++;
      this.speed += 0.12;
      this.zoneSize = Math.max(0.13, this.zoneSize - 0.025);
      this.moveZone();
      this.light.setFillStyle(0x7be09a);
    } else {
      this.slips++;
      this.light.setFillStyle(0xe0404a);
    }
    this.scene.time.delayedCall(160, () => this.light.setFillStyle(0xffffff));

    if (this.good >= NEEDED) this.finish(true);
    else if (this.slips >= MAX_SLIPS) this.finish(false);
  }

  private finish(won: boolean): void {
    this.active = false;
    this.container.setVisible(false);
    this.scene.game.events.emit('player-busy', false);
    this.onEnd(won);
  }
}
