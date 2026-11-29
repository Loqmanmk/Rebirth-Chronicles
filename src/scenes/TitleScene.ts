import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { driftingLights } from '../art/titleArt';
import { INTRO_CARDS } from '../story/chapter1';
import { PRESETS, applyPreset } from '../dev/presets';
import { memory } from '../story/memory';
import { ageForLevel, stageForLevel } from '../systems/progression';
import { clearSave, readSave } from '../systems/save';

const FONT = 'Georgia, "Times New Roman", serif';

interface MenuItem {
  label: string;
  action: () => void;
}

/** First screen: continue the saved game or start a new one. */
export class TitleScene extends Phaser.Scene {
  private items: MenuItem[] = [];
  private texts: Phaser.GameObjects.Text[] = [];
  private selected = 0;
  private note!: Phaser.GameObjects.Text;
  private band!: Phaser.GameObjects.Rectangle;
  private heading!: Phaser.GameObjects.Text;
  private subheading!: Phaser.GameObjects.Text;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;

  constructor() {
    super('Title');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#120e18');
    // Aetheria at night, seen from Willowbrook
    this.add.image(0, 0, 'title_bg').setOrigin(0).setScale(width / 320, height / 180);
    driftingLights(this, [0xd8ff80, 0xffe680], 0);

    // twinkling stars in the sky
    for (let i = 0; i < 40; i++) {
      const star = this.add.rectangle(
        Phaser.Math.Between(0, width),
        Phaser.Math.Between(0, height * 0.45),
        2,
        2,
        0xfff4d6,
        Phaser.Math.FloatBetween(0.15, 0.7),
      );
      this.tweens.add({
        targets: star,
        alpha: 0.1,
        duration: Phaser.Math.Between(900, 2600),
        yoyo: true,
        repeat: -1,
      });
    }

    this.heading = this.add
      .text(width / 2, height * 0.26, 'Rebirth Chronicles', {
        fontFamily: FONT,
        fontSize: '64px',
        color: '#fff4d6',
        stroke: '#c9a64a',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setShadow(0, 0, '#c9a64a', 18, true, true);
    this.subheading = this.add
      .text(width / 2, height * 0.26 + 56, 'A second life in the world of Aetheria', {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#e8e0f0',
        fontStyle: 'italic',
      })
      .setOrigin(0.5)
      .setShadow(0, 2, '#07061a', 6, true, true);

    // a dark band behind the menu, so it stays readable over the painting
    this.band = this.add
      .rectangle(width / 2, height * 0.63, 520, 150, 0x07061a, 0.55)
      .setStrokeStyle(1, 0xc9a64a, 0.6);

    this.note = this.add
      .text(width / 2, height - 36, '', { fontFamily: FONT, fontSize: '15px', color: '#8d8d99' })
      .setOrigin(0.5);

    this.keys = this.input.keyboard!.addKeys('UP,DOWN,W,S,Z,E,SPACE,ENTER') as Record<
      string,
      Phaser.Input.Keyboard.Key
    >;
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e.code));

    this.showMainMenu();
    sound.music('title');
    this.cameras.main.fadeIn(600, 0, 0, 0);
  }

  private showMainMenu(): void {
    const save = readSave();
    if (save) {
      const { level } = save.player;
      this.setMenu(
        [
          {
            label: `Continue   (Level ${level}, age ${ageForLevel(level)}, ${stageForLevel(level)})`,
            action: () => {
              memory.load(save.memory);
              this.startGame(true);
            },
          },
          { label: 'New Game', action: () => this.showEraseMenu() },
          ...this.devItems(),
        ],
        'Up / Down to choose,  Enter to confirm',
      );
    } else {
      this.setMenu(
        [{ label: 'New Game', action: () => this.newGame() }, ...this.devItems()],
        'Press Enter to begin your second life',
      );
    }
  }

/** "Test menu" appears only with npm run dev, never in the published game. */
  private devItems(): MenuItem[] {
    if (!import.meta.env.DEV) return [];
    return [{ label: 'Test menu (dev only)', action: () => this.showTestMenu() }];
  }

  private showTestMenu(): void {
    this.setMenu(
      [
        ...PRESETS.map((p) => ({
          label: p.name,
          action: () => {
            applyPreset(p);
            memory.load(readSave()!.memory);
            this.startGame(true);
          },
        })),
        { label: 'Back', action: () => this.showMainMenu() },
      ],
      'TEST MENU: jump to any point of the story (this erases your save)',
      true,
    );
  }

  private showEraseMenu(): void {
    this.setMenu(
      [
        { label: 'No, keep my save', action: () => this.showMainMenu() },
        { label: 'Yes, erase it and start again', action: () => this.newGame() },
      ],
      'A new game erases your saved game.',
    );
  }

  private newGame(): void {
    clearSave();
    memory.reset();
    this.startGame(false);
  }

  private startGame(load: boolean): void {
    this.items = []; // ignore more key presses
    this.cameras.main.fadeOut(500, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (load) {
        this.scene.start('World', { load: true });
      } else {
        // a new life starts with the story of how the old one ended
        this.scene.start('Cutscene', {
          cards: INTRO_CARDS,
          next: { key: 'World', data: { load: false } },
        });
      }
    });
  }

  private setMenu(items: MenuItem[], note: string, compact = false): void {
    const { width, height } = this.scale;
    this.texts.forEach((t) => t.destroy());
    this.items = items;
    this.selected = 0;
    this.note.setText(note);
    // the long test list uses small rows over most of the screen
    const top = compact ? 104 : height * 0.58 - (items.length > 2 ? 22 : 0);
    const step = compact ? 29 : 44;
    this.band.setPosition(width / 2, compact ? height / 2 + 8 : height * 0.63).setSize(compact ? 640 : 520, compact ? 390 : items.length > 2 ? 190 : 150);
    this.band.setOrigin(0.5);
    // the long test list needs the whole screen
    this.heading.setVisible(!compact);
    this.subheading.setVisible(!compact);
    this.texts = items.map((item, i) => {
      const text = this.add
        .text(width / 2, top + i * step, item.label, { fontFamily: FONT, fontSize: compact ? '17px' : '26px' })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      text.on('pointerover', () => {
        this.selected = i;
        this.drawMenu();
      });
      text.on('pointerdown', () => item.action());
      return text;
    });
    this.drawMenu();
  }

  private drawMenu(): void {
    this.texts.forEach((text, i) => {
      const active = i === this.selected;
      text.setColor(active ? '#ffd860' : '#8d8d99');
      text.setText((active ? '▶  ' : '') + this.items[i].label);
    });
  }

  private onKey(code: string): void {
    if (this.items.length === 0) return;
    const up = code === 'ArrowUp' || code === 'KeyW' || code === 'KeyZ';
    const down = code === 'ArrowDown' || code === 'KeyS';
    const confirm = code === 'KeyE' || code === 'Space' || code === 'Enter' || code === 'NumpadEnter';

    if (up || down) {
      const n = this.items.length;
      this.selected = (this.selected + (down ? 1 : n - 1)) % n;
      sound.sfx('select');
      this.drawMenu();
    }
    if (confirm) {
      sound.sfx('confirm');
      this.items[this.selected].action();
    }
  }
}
