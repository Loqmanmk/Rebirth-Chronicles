import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { touch } from '../input/touch';
import { EMOTES, ownsEmote, type EmoteId } from '../items/emotes';
import { memory } from '../story/memory';

const FONT = 'Georgia, "Times New Roman", serif';
const W = 480;
const H = 336;
const COLUMNS = 2;

/** L: choose a dance. The ones you do not have yet are in the daily chest. */
export class EmotePanel {
  open = false;
  private container: Phaser.GameObjects.Container;
  private cells: { box: Phaser.GameObjects.Rectangle; text: Phaser.GameObjects.Text }[] = [];
  private help: Phaser.GameObjects.Text;
  private selected = 0;
  private openedAt = 0;

  constructor(
    private scene: Phaser.Scene,
    private play: (id: EmoteId) => void,
  ) {
    const { width, height } = scene.scale;
    const bg = scene.add.rectangle(0, 0, W, H, 0x1a1420, 0.94).setOrigin(0).setStrokeStyle(2, 0xffb0d0).setInteractive();
    const title = scene.add.text(W / 2, 12, 'Show your moves!', { fontFamily: FONT, fontSize: '22px', color: '#ffb0d0' }).setOrigin(0.5, 0);
    const close = scene.add.text(W - 12, 8, '✕', { fontFamily: FONT, fontSize: '20px', color: '#c8c8d4' }).setOrigin(1, 0).setPadding(10, 6, 10, 6).setInteractive({ useHandCursor: true });
    close.on('pointerdown', () => this.close());
    EMOTES.forEach((_, i) => {
      const x = 16 + (i % COLUMNS) * (W / 2 - 8);
      const y = 52 + Math.floor(i / COLUMNS) * 48;
      const box = scene.add.rectangle(x, y, W / 2 - 24, 42, 0xffffff, 0.06).setOrigin(0).setInteractive({ useHandCursor: true });
      box.on('pointerdown', () => {
        this.selected = i;
        this.confirm();
      });
      const text = scene.add.text(x + (W / 2 - 24) / 2, y + 21, '', { fontFamily: FONT, fontSize: '18px' }).setOrigin(0.5);
      this.cells.push({ box, text });
    });
    this.help = scene.add.text(W / 2, H - 22, '', { fontFamily: FONT, fontSize: '13px', color: '#8d8d99' }).setOrigin(0.5);
    this.container = scene.add
      .container((width - W) / 2, (height - H) / 2, [bg, title, close, ...this.cells.flatMap((c) => [c.box, c.text]), this.help])
      .setDepth(150)
      .setVisible(false);
    scene.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e.code));
  }

  show(): void {
    this.open = true;
    this.openedAt = this.scene.time.now;
    this.container.setVisible(true);
    this.scene.game.events.emit('player-busy', true);
    this.draw();
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.container.setVisible(false);
    this.scene.game.events.emit('player-busy', false);
  }

  private onKey(code: string): void {
    if (!this.open || this.scene.time.now - this.openedAt < 150) return;
    const n = EMOTES.length;
    const by = { ArrowUp: -COLUMNS, ArrowDown: COLUMNS, ArrowLeft: -1, ArrowRight: 1 }[code];
    if (by) {
      this.selected = (this.selected + by + n) % n;
      sound.sfx('select');
      this.draw();
    } else if (code === 'KeyL') this.close();
    // (not Space: it would also swing the weapon, and stop the dance)
    else if (code === 'KeyE' || code === 'Enter' || code === 'NumpadEnter') this.confirm();
  }

  private confirm(): void {
    if (!this.open) return;
    const { id } = EMOTES[this.selected];
    if (!ownsEmote(memory, id)) {
      sound.sfx('hurt');
      this.draw();
      this.help.setText('This one is hiding in the daily chest, in the lobby.').setColor('#ffb0a0');
      return;
    }
    this.close();
    this.play(id);
  }

  private draw(): void {
    this.cells.forEach(({ box, text }, i) => {
      const e = EMOTES[i];
      const mine = ownsEmote(memory, e.id);
      const on = i === this.selected;
      box.setFillStyle(on ? 0x6a3a68 : 0xffffff, on ? 1 : 0.06).setStrokeStyle(on ? 2 : 1, on ? 0xffb0d0 : 0x5d5e70);
      text.setText(mine ? e.name : '?  ?  ?').setColor(mine ? '#fff4d6' : '#8d8d99');
    });
    this.help.setText(touch.active ? 'Tap a dance' : 'Arrows: choose    E: dance    Esc: close').setColor('#8d8d99');
  }
}
