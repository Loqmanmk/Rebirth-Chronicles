import Phaser from 'phaser';
import { driftingLights } from '../art/titleArt';
import { sound } from '../audio/sound';
import { memory } from '../story/memory';
import { petName } from '../story/pets';
import { beBornAgain, bondedPet, lifeNumber, powerBlocked, POWERS } from '../systems/rebirth';

const FONT = 'Georgia, "Times New Roman", serif';
const ROW_H = 38;
const TOP = 112;

/**
 * Behind the Door: choose the one power your soul keeps, then be born again.
 * Nothing changes until the player confirms; Esc goes back to the Abyss.
 */
export class RebirthScene extends Phaser.Scene {
  private level = 1;
  private selected = 0;
  /** null while choosing a power; then 0 = be born again, 1 = not yet */
  private confirm: number | null = null;
  private names: Phaser.GameObjects.Text[] = [];
  private infos: Phaser.GameObjects.Text[] = [];
  private buttons: Phaser.GameObjects.Text[] = [];
  private question!: Phaser.GameObjects.Text;
  private leaving = false;
  private openedAt = 0;

  constructor() {
    super('Rebirth');
  }

  init(data: { level?: number }): void {
    this.level = data?.level ?? 1;
    this.confirm = null;
    this.names = [];
    this.infos = [];
    this.buttons = [];
    this.leaving = false;
    this.selected = Math.max(0, POWERS.findIndex((p) => !powerBlocked(memory, p.id)));
  }

  create(): void {
    const { width, height } = this.scale;
    this.openedAt = this.time.now;
    this.scene.bringToTop();
    sound.music('ending');
    this.add.image(0, 0, 'cutscene_bg').setOrigin(0).setScale(width / 320, height / 180);
    driftingLights(this, [0xffffff, 0xc8b0ff], 0);
    this.add
      .text(width / 2, 36, 'What will your soul remember?', { fontFamily: FONT, fontSize: '30px', color: '#fff4d6' })
      .setOrigin(0.5)
      .setShadow(0, 0, '#c9a64a', 12, true, true);
    this.add
      .text(width / 2, 72, `Life ${lifeNumber(memory)} ends here. Choose one power for life ${lifeNumber(memory) + 1}.`, {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#c9c0d8',
      })
      .setOrigin(0.5);

    this.add.rectangle(width / 2, TOP - 12, 860, POWERS.length * ROW_H + 12, 0x07061a, 0.55).setOrigin(0.5, 0).setStrokeStyle(1, 0xc9a64a, 0.6);
    POWERS.forEach((p, i) => {
      const y = TOP + i * ROW_H;
      const name = this.add.text(70, y, '', { fontFamily: FONT, fontSize: '20px' }).setInteractive({ useHandCursor: true });
      const info = this.add.text(330, y + 3, '', { fontFamily: FONT, fontSize: '16px' }).setInteractive({ useHandCursor: true });
      for (const t of [name, info]) t.on('pointerdown', () => this.tap(i));
      this.names.push(name);
      this.infos.push(info);
    });

    this.question = this.add
      .text(width / 2, height - 100, '', { fontFamily: FONT, fontSize: '15px', color: '#c8c8d4', align: 'center', lineSpacing: 5 })
      .setOrigin(0.5, 0.5);
    ['Be born again', 'Not yet'].forEach((label, i) => {
      const b = this.add
        .text(width / 2 + (i ? 130 : -130), height - 48, label, { fontFamily: FONT, fontSize: '22px' })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      b.on('pointerdown', () => {
        if (this.confirm === null) return;
        this.confirm = i;
        this.choose();
      });
      this.buttons.push(b);
    });
    this.add
      .text(width / 2, height - 16, 'Arrows: choose    E / Enter: confirm    Esc: back', { fontFamily: FONT, fontSize: '13px', color: '#8d8d99' })
      .setOrigin(0.5);

    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e.code));
    this.draw();
    this.cameras.main.fadeIn(700, 255, 255, 255);
  }

  private onKey(code: string): void {
    if (this.leaving || this.time.now - this.openedAt < 400) return;
    const back = ['ArrowUp', 'ArrowLeft', 'KeyW', 'KeyZ', 'KeyA', 'KeyQ'].includes(code);
    const next = ['ArrowDown', 'ArrowRight', 'KeyS', 'KeyD'].includes(code);
    if (back || next) {
      if (this.confirm !== null) this.confirm = 1 - this.confirm;
      else this.selected = (this.selected + (next ? 1 : POWERS.length - 1)) % POWERS.length;
      sound.sfx('select');
      this.draw();
    }
    if (['KeyE', 'Enter', 'Space', 'NumpadEnter'].includes(code)) this.choose();
    if (code === 'Escape') {
      if (this.confirm !== null) this.ask(null);
      else this.goBack();
    }
  }

  private tap(i: number): void {
    if (this.leaving) return;
    const again = this.selected === i;
    this.selected = i;
    this.confirm = null;
    if (again) this.choose();
    else {
      sound.sfx('select');
      this.draw();
    }
  }

  private ask(value: number | null): void {
    this.confirm = value;
    this.draw();
  }

  private choose(): void {
    if (this.leaving) return;
    const power = POWERS[this.selected];
    if (this.confirm === null) {
      if (powerBlocked(memory, power.id)) {
        sound.sfx('hurt');
        return;
      }
      sound.sfx('confirm');
      // "Not yet" is the first answer: nobody should lose a life by pressing E twice
      this.ask(1);
    } else if (this.confirm === 1) {
      sound.sfx('select');
      this.ask(null);
    } else {
      this.leaving = true;
      sound.sfx('levelup');
      this.cameras.main.fadeOut(1500, 255, 255, 255);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        // the old life stays in the save until the new one has begun
        beBornAgain(memory, power.id, this.level);
        this.scene.start('Creator', { mode: 'new' });
      });
    }
  }

  private goBack(): void {
    this.leaving = true;
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('World', { load: true }));
  }

  private draw(): void {
    POWERS.forEach((p, i) => {
      const active = i === this.selected;
      const blocked = powerBlocked(memory, p.id);
      const pet = p.id === 'bond' && !blocked ? bondedPet(memory) : null;
      this.names[i].setText((active ? '▶ ' : '   ') + p.name).setColor(blocked ? '#6d6878' : active ? '#ffd860' : '#fff4d6');
      this.infos[i].setText(blocked ? `(${blocked})` : pet ? p.text.replace('Your pet', petName(memory, pet)) : p.text).setColor(blocked ? '#6d6878' : active ? '#fff4d6' : '#a8a0b8');
    });
    const asking = this.confirm !== null;
    this.question.setText(
      asking
        ? 'You leave behind: your level, gold, gear, guild, friendships and relics. This cannot be undone.'
        : 'You always keep: achievements, fish book, recipes, favourite gifts, and the decorations of your Homestead.\nMonsters will be tougher, and give more XP and gold.',
    );
    this.question.setColor(asking ? '#ffb0a0' : '#c8c8d4');
    this.buttons.forEach((b, i) => b.setVisible(asking).setColor(this.confirm === i ? '#ffd860' : '#8d8d99'));
  }
}
