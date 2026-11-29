import Phaser from 'phaser';
import { sound } from '../audio/sound';

const FONT = 'Georgia, "Times New Roman", serif';

export interface CutsceneData {
  /** text screens, shown one after the other */
  cards: string[];
  /** scene to start when it ends. Without it, the World and UI scenes are resumed. */
  next?: { key: string; data?: object };
}

/**
 * Story told as text on a black screen (intro, chapter endings).
 * E / Space / Enter: next.  Esc: skip.
 */
export class CutsceneScene extends Phaser.Scene {
  private cards: string[] = [];
  private next: CutsceneData['next'];
  private index = 0;
  private text!: Phaser.GameObjects.Text;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private startedAt = 0;
  private finishing = false;

  constructor() {
    super('Cutscene');
  }

  init(data: CutsceneData): void {
    this.cards = data.cards ?? [];
    this.next = data.next;
    this.index = 0;
    this.finishing = false;
  }

  create(): void {
    const { width, height } = this.scale;
    this.scene.bringToTop();
    sound.music('ending');
    this.add.rectangle(0, 0, width, height, 0x0a0810).setOrigin(0);

    this.text = this.add
      .text(width / 2, height / 2 - 10, '', {
        fontFamily: FONT,
        fontSize: '26px',
        color: '#fff4d6',
        align: 'center',
        lineSpacing: 10,
        wordWrap: { width: 760 },
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height - 30, 'E / Space / Enter: continue        Esc: skip', {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#6d6d7a',
      })
      .setOrigin(0.5);

    this.keys = this.input.keyboard!.addKeys('E,SPACE,ENTER,ESC') as Record<
      string,
      Phaser.Input.Keyboard.Key
    >;
    this.input.on('pointerdown', () => this.advance());

    this.startedAt = this.time.now;
    this.showCard();
  }

  private showCard(): void {
    this.text.setText(this.cards[this.index] ?? '');
    this.text.setAlpha(0);
    this.tweens.killTweensOf(this.text);
    this.tweens.add({ targets: this.text, alpha: 1, duration: 700 });
  }

  private advance(): void {
    if (this.finishing) return;
    this.index++;
    if (this.index >= this.cards.length) this.finish();
    else this.showCard();
  }

  private finish(): void {
    if (this.finishing) return;
    this.finishing = true;
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (this.next) {
        this.scene.start(this.next.key, this.next.data);
      } else {
        this.scene.wake('UI');
        this.scene.resume('World');
        this.scene.stop();
      }
    });
  }

  update(): void {
    const k = this.keys;
    const just = Phaser.Input.Keyboard.JustDown;
    const confirm = [k.E, k.SPACE, k.ENTER].map((key) => just(key)).some(Boolean);
    const skip = just(k.ESC);
    if (this.time.now - this.startedAt < 300) return; // ignore the key that opened it
    if (skip) this.finish();
    else if (confirm) this.advance();
  }
}
