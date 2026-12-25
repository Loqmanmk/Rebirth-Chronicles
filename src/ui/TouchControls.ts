import Phaser from 'phaser';
import { isTouchDevice, pressButton, touch, type TouchButton } from '../input/touch';

const FONT = 'Georgia, "Times New Roman", serif';
const STICK_RADIUS = 56;

interface Button {
  label: string;
  x: number;
  y: number;
  r: number;
  color: number;
  /** a game button (read by the player), or a direct action (open the bag...) */
  press: TouchButton | (() => void);
}

/**
 * On-screen controls for touch screens: a joystick on the left, action buttons on the right,
 * and small Bag / Map / Pause buttons. Hidden until the screen is touched.
 */
export class TouchControls {
  private container: Phaser.GameObjects.Container;
  private base: Phaser.GameObjects.Arc;
  private thumb: Phaser.GameObjects.Arc;
  private stickPointer: number | null = null;
  private stickCenter = { x: 0, y: 0 };

  constructor(
    private scene: Phaser.Scene,
    actions: { bag: () => void; map: () => void; pet: () => void; decorate: () => void; photo: () => void; coop: () => void; dance: () => void; pause: () => void },
  ) {
    const { width, height } = scene.scale;
    this.stickCenter = { x: 120, y: height - 150 };
    this.base = scene.add.circle(this.stickCenter.x, this.stickCenter.y, STICK_RADIUS, 0xffffff, 0.12).setStrokeStyle(2, 0xffffff, 0.35);
    this.thumb = scene.add.circle(this.stickCenter.x, this.stickCenter.y, 24, 0xffffff, 0.35);

    const buttons: Button[] = [
      { label: 'Attack', x: width - 86, y: height - 150, r: 40, color: 0xe0404a, press: 'attack' },
      { label: 'Spell', x: width - 176, y: height - 112, r: 32, color: 0x4aa8ff, press: 'cast' },
      { label: 'Talk', x: width - 86, y: height - 240, r: 30, color: 0xffd860, press: 'talk' },
      { label: 'Guild', x: width - 170, y: height - 200, r: 26, color: 0xc890ff, press: 'technique' },
      { label: 'Friend', x: width - 152, y: height - 264, r: 26, color: 0xff8ab0, press: 'friend' },
      { label: '⟳', x: width - 250, y: height - 76, r: 22, color: 0x8d8d99, press: 'spell' },
      { label: 'Bag', x: width - 36, y: 190, r: 22, color: 0x8d8d99, press: actions.bag },
      { label: 'Map', x: width - 36, y: 242, r: 22, color: 0x8d8d99, press: actions.map },
      { label: 'II', x: width - 36, y: 294, r: 22, color: 0x8d8d99, press: actions.pause },
      { label: 'Pet', x: width - 36, y: 138, r: 22, color: 0xff8ab0, press: actions.pet },
      { label: 'Photo', x: width - 306, y: height - 76, r: 22, color: 0x8d8d99, press: actions.photo },
      { label: 'Duo', x: width - 362, y: height - 76, r: 22, color: 0x9fe8ff, press: actions.coop },
      { label: 'Dance', x: width - 418, y: height - 76, r: 22, color: 0xffb0d0, press: actions.dance },
      { label: 'Deco', x: width - 36, y: 346, r: 22, color: 0x7be09a, press: actions.decorate },
    ];
    const parts: Phaser.GameObjects.GameObject[] = [this.base, this.thumb];
    for (const b of buttons) {
      const circle = scene.add
        .circle(b.x, b.y, b.r, b.color, 0.28)
        .setStrokeStyle(2, b.color, 0.8)
        .setInteractive();
      const text = scene.add
        .text(b.x, b.y, b.label, { fontFamily: FONT, fontSize: b.r > 30 ? '16px' : '13px', color: '#ffffff' })
        .setOrigin(0.5);
      circle.on('pointerdown', () => {
        circle.setFillStyle(b.color, 0.6);
        if (typeof b.press === 'function') b.press();
        else pressButton(b.press);
      });
      const release = () => circle.setFillStyle(b.color, 0.28);
      circle.on('pointerup', release);
      circle.on('pointerout', release);
      parts.push(circle, text);
    }
    this.container = scene.add.container(0, 0, parts).setDepth(90).setVisible(false);

    // the joystick: any touch on the left half of the screen
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch && !touch.active) this.enable();
      if (!touch.active || this.stickPointer !== null) return;
      if (p.x < width * 0.4 && p.y > height * 0.35) {
        this.stickPointer = p.id;
        this.moveStick(p);
      }
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id === this.stickPointer) this.moveStick(p);
    });
    const end = (p: Phaser.Input.Pointer) => {
      if (p.id !== this.stickPointer) return;
      this.stickPointer = null;
      touch.dx = 0;
      touch.dy = 0;
      touch.run = false;
      this.thumb.setPosition(this.stickCenter.x, this.stickCenter.y);
    };
    scene.input.on('pointerup', end);
    scene.input.on('pointerupoutside', end);

    if (touch.active || isTouchDevice()) this.enable();
  }

  private enable(): void {
    touch.active = true;
    this.container.setVisible(true);
    this.scene.game.events.emit('touch-mode');
  }

  /** (also used by tests) move the stick as if a finger were at this point */
  moveStick(p: { x: number; y: number }): void {
    const dx = p.x - this.stickCenter.x;
    const dy = p.y - this.stickCenter.y;
    const len = Math.hypot(dx, dy);
    const k = len > STICK_RADIUS ? STICK_RADIUS / len : 1;
    this.thumb.setPosition(this.stickCenter.x + dx * k, this.stickCenter.y + dy * k);
    const dead = 10;
    touch.dx = len < dead ? 0 : (dx * k) / STICK_RADIUS;
    touch.dy = len < dead ? 0 : (dy * k) / STICK_RADIUS;
    touch.run = len > STICK_RADIUS * 1.15;
  }
}
