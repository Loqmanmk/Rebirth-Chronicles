import Phaser from 'phaser';
import { sound } from '../audio/sound';
import {
  DEFAULT_NAME,
  HAIR_COLORS,
  LOOK_OPTIONS,
  OUTFITS,
  RANDOM_NAMES,
  SKIN_TONES,
  TROUSERS,
  buildPreview,
  heroName,
  lookFromMemory,
  saveLook,
  type Look,
} from '../art/playerLook';
import { HAIR_STYLES } from '../art/textures';
import { INTRO_CARDS } from '../story/chapter1';
import { memory } from '../story/memory';
import { lifeNumber, rebirthCards } from '../systems/rebirth';

const FONT = 'Georgia, "Times New Roman", serif';
const MAX_NAME = 12;

/** what the creator was opened for */
export interface CreatorData {
  /** 'new': a new game (then the story starts) · 'mirror': changing your look in the world */
  mode: 'new' | 'mirror';
}

type Row = 'name' | keyof Look | 'random' | 'done';
const ROWS: Row[] = ['name', 'hair', 'hairColor', 'skin', 'outfit', 'pants', 'random', 'done'];
const LABELS: Record<Row, string> = {
  name: 'Name',
  hair: 'Hair style',
  hairColor: 'Hair colour',
  skin: 'Skin',
  outfit: 'Outfit',
  pants: 'Trousers',
  random: 'Surprise me',
  done: 'Begin',
};

/**
 * The character creator: name, hair, skin, clothes, with a live preview.
 * Keys: Up/Down choose a row, Left/Right change it, type the name, Enter on "Begin".
 * Touch / mouse: tap the arrows, tap the name to type it.
 */
export class CreatorScene extends Phaser.Scene {
  private data_!: CreatorData;
  private look!: Look;
  private name = DEFAULT_NAME;
  private selected = 0;
  private labels: Phaser.GameObjects.Text[] = [];
  private values: Phaser.GameObjects.Text[] = [];
  private swatches: (Phaser.GameObjects.Rectangle | null)[] = [];
  private child!: Phaser.GameObjects.Sprite;
  private adult!: Phaser.GameObjects.Sprite;
  private turn = 0;
  private openedAt = 0;

  constructor() {
    super('Creator');
  }

  init(data: CreatorData): void {
    this.data_ = data ?? { mode: 'new' };
    this.selected = 0;
    this.turn = 0;
    // this scene can open many times: forget the texts of the last time
    this.labels = [];
    this.values = [];
    this.swatches = [];
  }

  create(): void {
    const { width, height } = this.scale;
    this.look = lookFromMemory(memory);
    this.name = heroName(memory);
    this.openedAt = this.time.now;
    this.scene.bringToTop();

    this.add.image(0, 0, 'cutscene_bg').setOrigin(0).setScale(width / 320, height / 180);
    this.add
      .text(width / 2, 34, this.data_.mode === 'new' ? 'Who will you be in this new life?' : 'The mirror shows a familiar face...', {
        fontFamily: FONT,
        fontSize: '28px',
        color: '#fff4d6',
      })
      .setOrigin(0.5)
      .setShadow(0, 0, '#c9a64a', 12, true, true);

    // --- live preview: the child you start as, and the grown-up you will become
    this.add.ellipse(190, 400, 120, 22, 0x000000, 0.35);
    this.add.ellipse(370, 400, 140, 24, 0x000000, 0.35);
    buildPreview(this, this.look);
    this.child = this.add.sprite(190, 400, 'preview_child', 'down0').setOrigin(0.5, 1).setScale(7);
    this.adult = this.add.sprite(370, 400, 'preview_adult', 'down0').setOrigin(0.5, 1).setScale(8);
    this.add.text(190, 420, 'Now', { fontFamily: FONT, fontSize: '15px', color: '#c8c8d4' }).setOrigin(0.5, 0);
    this.add.text(370, 420, 'Grown up', { fontFamily: FONT, fontSize: '15px', color: '#c8c8d4' }).setOrigin(0.5, 0);
    this.playPreview();
    // turn around every couple of seconds
    this.time.addEvent({
      delay: 1800,
      loop: true,
      callback: () => {
        this.turn = (this.turn + 1) % 4;
        this.playPreview();
      },
    });

    // --- the rows
    const x0 = 520;
    ROWS.forEach((row, i) => {
      const y = 100 + i * 46;
      const label = this.add
        .text(x0, y, LABELS[row], { fontFamily: FONT, fontSize: '19px', color: '#c8c8d4' })
        .setInteractive({ useHandCursor: true });
      const value = this.add
        .text(x0 + 330, y, '', { fontFamily: FONT, fontSize: '19px', color: '#fff4d6' })
        .setOrigin(0.5, 0)
        .setInteractive({ useHandCursor: true });
      const isChoice = row !== 'name' && row !== 'random' && row !== 'done';
      const swatch = isChoice && row !== 'hair' ? this.add.rectangle(x0 + 240, y + 12, 18, 18, 0xffffff).setStrokeStyle(2, 0x1a1420) : null;
      if (isChoice) {
        const left = this.add.text(x0 + 200, y, '◀', { fontFamily: FONT, fontSize: '20px', color: '#ffd860' }).setInteractive({ useHandCursor: true });
        const right = this.add.text(x0 + 420, y, '▶', { fontFamily: FONT, fontSize: '20px', color: '#ffd860' }).setInteractive({ useHandCursor: true });
        left.on('pointerdown', () => this.select(i) || this.change(-1));
        right.on('pointerdown', () => this.select(i) || this.change(1));
      }
      label.on('pointerdown', () => this.tapRow(i));
      value.on('pointerdown', () => this.tapRow(i));
      this.labels.push(label);
      this.values.push(value);
      this.swatches.push(swatch);
    });

    this.add
      .text(width / 2, height - 26, 'Up/Down: choose   Left/Right: change   type your name   Enter: begin', {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#8d8d99',
      })
      .setOrigin(0.5);

    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.draw();
    this.cameras.main.fadeIn(500, 0, 0, 0);
  }

  private playPreview(): void {
    const dir = ['down', 'side', 'up', 'side'][this.turn];
    const flip = this.turn === 3;
    for (const [sprite, key] of [[this.child, 'preview_child'], [this.adult, 'preview_adult']] as const) {
      sprite.setFlipX(flip);
      sprite.play(`${key}-walk-${dir}`, true);
    }
  }

  // ------------------------------------------------------------ input

  private onKey(e: KeyboardEvent): void {
    if (this.time.now - this.openedAt < 200) return;
    const row = ROWS[this.selected];
    if (e.code === 'ArrowUp') return this.move(-1);
    if (e.code === 'ArrowDown' || e.code === 'Tab') {
      e.preventDefault?.();
      return this.move(1);
    }
    if (row === 'name') {
      if (e.code === 'Enter') return this.move(1);
      if (e.code === 'Backspace') return this.setName(this.name.slice(0, -1));
      if (e.key.length === 1 && /[\p{L}\p{N} '.-]/u.test(e.key)) return this.setName(this.name + e.key);
      return;
    }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyQ') return this.change(-1);
    if (e.code === 'ArrowRight' || e.code === 'KeyD') return this.change(1);
    if (e.code === 'KeyW' || e.code === 'KeyZ') return this.move(-1);
    if (e.code === 'KeyS') return this.move(1);
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') this.activate(row);
  }

  /** returns false, so it can be chained in tap handlers */
  private select(i: number): false {
    this.selected = i;
    this.draw();
    return false;
  }

  private tapRow(i: number): void {
    this.select(i);
    const row = ROWS[i];
    if (row === 'name') {
      // phones have no keyboard here: ask with the browser's own box
      const typed = window.prompt('Your name', this.name);
      if (typed !== null) this.setName(typed);
    } else if (row === 'random' || row === 'done') {
      this.activate(row);
    } else {
      this.change(1);
    }
  }

  private move(d: number): void {
    this.selected = (this.selected + d + ROWS.length) % ROWS.length;
    sound.sfx('select');
    this.draw();
  }

  private setName(name: string): void {
    this.name = name.replace(/\s+/g, ' ').slice(0, MAX_NAME);
    this.draw();
  }

  private change(d: number): void {
    const row = ROWS[this.selected];
    if (row === 'name' || row === 'random' || row === 'done') return;
    const n = LOOK_OPTIONS[row];
    this.look[row] = (this.look[row] + d + n) % n;
    sound.sfx('select');
    this.refreshPreview();
  }

  private activate(row: Row): void {
    if (row === 'random') {
      const r = (n: number) => Math.floor(Math.random() * n);
      this.look = {
        hair: r(LOOK_OPTIONS.hair),
        hairColor: r(LOOK_OPTIONS.hairColor),
        skin: r(LOOK_OPTIONS.skin),
        outfit: r(LOOK_OPTIONS.outfit),
        pants: r(LOOK_OPTIONS.pants),
      };
      if (this.data_.mode === 'new') this.name = RANDOM_NAMES[r(RANDOM_NAMES.length)];
      sound.sfx('confirm');
      this.refreshPreview();
    }
    if (row === 'done') this.finish();
  }

  private refreshPreview(): void {
    // the preview textures are drawn again: point the sprites at the new ones
    buildPreview(this, this.look);
    this.child.setTexture('preview_child', 'down0');
    this.adult.setTexture('preview_adult', 'down0');
    this.playPreview();
    this.draw();
  }

  private finish(): void {
    if (!this.name.trim()) {
      sound.sfx('hurt');
      this.selected = 0;
      this.draw();
      return;
    }
    sound.sfx('confirm');
    memory.set('heroName', this.name.trim());
    saveLook(memory, this.look);
    this.input.keyboard!.removeAllListeners('keydown');
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (this.data_.mode === 'new') {
        // a new life starts with the story of how the old one ended
        this.scene.start('Cutscene', { cards: lifeNumber(memory) > 1 ? rebirthCards(memory) : INTRO_CARDS, next: { key: 'World', data: { load: false } } });
        return;
      }
      // back to the world, with the new look
      this.scene.stop();
      this.scene.resume('World');
      this.scene.wake('UI');
      this.game.events.emit('look-changed');
    });
  }

  // ------------------------------------------------------------ drawing

  private valueOf(row: Row): string {
    switch (row) {
      case 'name':
        return (this.name || ' ') + (ROWS[this.selected] === 'name' && Math.floor(this.time.now / 500) % 2 ? '|' : ' ');
      case 'hair':
        return HAIR_STYLES[this.look.hair];
      case 'hairColor':
        return HAIR_COLORS[this.look.hairColor].name;
      case 'skin':
        return SKIN_TONES[this.look.skin].name;
      case 'outfit':
        return OUTFITS[this.look.outfit].name;
      case 'pants':
        return TROUSERS[this.look.pants].name;
      default:
        return '';
    }
  }

  private swatchColor(row: Row): string | null {
    if (row === 'hairColor') return HAIR_COLORS[this.look.hairColor].color;
    if (row === 'skin') return SKIN_TONES[this.look.skin].color;
    if (row === 'outfit') return OUTFITS[this.look.outfit].color;
    if (row === 'pants') return TROUSERS[this.look.pants].color;
    return null;
  }

  private draw(): void {
    ROWS.forEach((row, i) => {
      const active = i === this.selected;
      this.labels[i].setText((active ? '▶ ' : '  ') + LABELS[row]);
      this.labels[i].setColor(active ? '#ffd860' : row === 'done' ? '#7be09a' : '#c8c8d4');
      this.values[i].setText(this.valueOf(row));
      const c = this.swatchColor(row);
      if (c) this.swatches[i]?.setFillStyle(parseInt(c.slice(1), 16));
    });
    if (this.data_.mode === 'mirror') this.labels[ROWS.indexOf('done')].setText((ROWS[this.selected] === 'done' ? '▶ ' : '  ') + 'Done');
  }

  update(): void {
    // the blinking cursor in the name
    if (ROWS[this.selected] === 'name') this.values[0].setText(this.valueOf('name'));
  }
}
