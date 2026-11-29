import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { memory } from '../story/memory';
import { WAYSTONES, type Waystone } from '../world/waystones';
import type { MapId } from '../world/types';

const FONT = 'Georgia, "Times New Roman", serif';
const ROW = 34;

/** The list of woken waystones you can travel to. */
export class TravelPanel {
  open = false;
  private container: Phaser.GameObjects.Container;
  private bg: Phaser.GameObjects.Rectangle;
  private rows: Phaser.GameObjects.Text[] = [];
  private choices: Waystone[] = [];
  private selected = 0;
  private openedAt = 0;

  constructor(
    private scene: Phaser.Scene,
    private onTravel: (map: MapId) => void,
  ) {
    const { width, height } = scene.scale;
    this.bg = scene.add.rectangle(width / 2, height / 2, 380, 100, 0x1a1420, 0.96).setStrokeStyle(2, 0x7fd8ff);
    const title = scene.add
      .text(width / 2, 0, 'Travel to...', { fontFamily: FONT, fontSize: '22px', color: '#7fd8ff' })
      .setOrigin(0.5, 0);
    title.setName('title');
    for (let i = 0; i < WAYSTONES.length + 1; i++) {
      const t = scene.add
        .text(width / 2, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#c8c8d4' })
        .setOrigin(0.5, 0)
        .setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => {
        this.selected = i;
        this.confirm();
      });
      this.rows.push(t);
    }
    this.container = scene.add.container(0, 0, [this.bg, title, ...this.rows]).setDepth(150).setVisible(false);
    scene.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e.code));
  }

  show(current: MapId): void {
    this.choices = WAYSTONES.filter((w) => w.map !== current && memory.has(`way_${w.map}`));
    this.selected = 0;
    this.open = true;
    this.openedAt = this.scene.time.now;
    this.layout();
    this.container.setVisible(true);
    this.scene.game.events.emit('player-busy', true);
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.container.setVisible(false);
    this.scene.game.events.emit('player-busy', false);
  }

  private layout(): void {
    const { height } = this.scene.scale;
    const n = this.choices.length + 1; // + "Stay here"
    const h = 70 + n * ROW;
    const top = height / 2 - h / 2;
    this.bg.setSize(380, h).setPosition(this.scene.scale.width / 2, height / 2).setOrigin(0.5);
    (this.container.getByName('title') as Phaser.GameObjects.Text).setY(top + 14);
    this.rows.forEach((t, i) => {
      t.setVisible(i < n);
      t.setY(top + 56 + i * ROW);
    });
    this.draw();
  }

  private draw(): void {
    const labels = [...this.choices.map((c) => c.name), 'Stay here'];
    this.rows.forEach((t, i) => {
      if (i >= labels.length) return;
      const active = i === this.selected;
      t.setText((active ? '▶  ' : '') + labels[i]);
      t.setColor(active ? '#7fd8ff' : '#c8c8d4');
    });
  }

  private onKey(code: string): void {
    if (!this.open || this.scene.time.now - this.openedAt < 150) return;
    const n = this.choices.length + 1;
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'KeyZ') {
      this.selected = (this.selected + n - 1) % n;
      sound.sfx('select');
      this.draw();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.selected = (this.selected + 1) % n;
      sound.sfx('select');
      this.draw();
    } else if (code === 'KeyE' || code === 'Enter' || code === 'Space') {
      this.confirm();
    }
  }

  private confirm(): void {
    const choice = this.choices[this.selected];
    this.close();
    if (choice) {
      sound.sfx('travel');
      this.onTravel(choice.map);
    }
  }
}
