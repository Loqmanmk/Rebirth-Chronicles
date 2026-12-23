import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { memory } from '../story/memory';
import {
  ACHIEVEMENTS,
  DAILY_BONUS,
  DAILY_GOLD,
  DAILY_XP,
  dailyView,
  loginStreak,
  unlocked,
  type Facts,
} from '../systems/achievements';

const FONT = 'Georgia, "Times New Roman", serif';
const PER_PAGE = 12;

/** H: today's daily quests, the login streak, and every achievement. */
export class ProgressPanel {
  open = false;
  private container: Phaser.GameObjects.Container;
  private daily: Phaser.GameObjects.Text;
  private rows: Phaser.GameObjects.Text[] = [];
  private head: Phaser.GameObjects.Text;
  private pageLabel: Phaser.GameObjects.Text;
  private page = 0;

  constructor(
    private scene: Phaser.Scene,
    private facts: () => Facts,
  ) {
    const W = 860;
    const H = 450;
    const { width, height } = scene.scale;
    const bg = scene.add.rectangle(0, 0, W, H, 0x1a1420, 0.96).setOrigin(0).setStrokeStyle(2, 0xc9a64a);
    bg.setInteractive();
    const title = scene.add.text(W / 2, 12, 'Your Journey', { fontFamily: FONT, fontSize: '22px', color: '#ffd860' }).setOrigin(0.5, 0);
    const line = scene.add.rectangle(292, 52, 1, H - 100, 0xc9a64a, 0.4).setOrigin(0);

    const dailyHead = scene.add.text(20, 52, 'Today', { fontFamily: FONT, fontSize: '18px', color: '#ffd860' });
    this.daily = scene.add.text(20, 82, '', {
      fontFamily: FONT,
      fontSize: '14px',
      color: '#fff4d6',
      lineSpacing: 6,
      wordWrap: { width: 255 },
    });

    this.head = scene.add.text(310, 52, '', { fontFamily: FONT, fontSize: '18px', color: '#ffd860' });
    for (let i = 0; i < PER_PAGE; i++) {
      const t = scene.add.text(310, 84 + i * 26, '', { fontFamily: FONT, fontSize: '14px', color: '#fff4d6' });
      this.rows.push(t);
    }
    const prev = scene.add.text(310, H - 42, '◀', { fontFamily: FONT, fontSize: '20px', color: '#ffd860' }).setInteractive({ useHandCursor: true });
    const next = scene.add.text(W - 30, H - 42, '▶', { fontFamily: FONT, fontSize: '20px', color: '#ffd860' }).setInteractive({ useHandCursor: true });
    prev.on('pointerdown', () => this.turn(-1));
    next.on('pointerdown', () => this.turn(1));
    this.pageLabel = scene.add.text((310 + W - 30) / 2 + 10, H - 38, '', { fontFamily: FONT, fontSize: '13px', color: '#8d8d99' }).setOrigin(0.5, 0);
    const help = scene.add
      .text(20, H - 30, 'H or Esc: close    Left / Right: pages', { fontFamily: FONT, fontSize: '12px', color: '#8d8d99' });

    this.container = scene.add
      .container((width - W) / 2, (height - H) / 2, [bg, title, line, dailyHead, this.daily, this.head, ...this.rows, prev, next, this.pageLabel, help])
      .setDepth(125)
      .setVisible(false);

    scene.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
      if (!this.open) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyQ') this.turn(-1);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.turn(1);
    });
  }

  toggle(): void {
    if (this.open) this.close();
    else this.show();
  }

  show(): void {
    this.open = true;
    this.refresh();
    this.container.setVisible(true);
    this.scene.game.events.emit('player-busy', true);
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.container.setVisible(false);
    this.scene.game.events.emit('player-busy', false);
  }

  private turn(d: number): void {
    const pages = Math.ceil(ACHIEVEMENTS.length / PER_PAGE);
    this.page = (this.page + d + pages) % pages;
    sound.sfx('select');
    this.refresh();
  }

  private refresh(): void {
    const f = this.facts();
    const quests = dailyView(memory, f);
    const streak = loginStreak(memory);
    const lines = quests.map((q) => `${q.done ? '✔' : '○'}  ${q.text}\n      ${q.progress} / ${q.goal}`);
    const allDone = quests.every((q) => q.done);
    this.daily.setText(
      [
        'Daily quests (new ones every day):',
        '',
        ...lines,
        '',
        `Each quest: +${DAILY_GOLD} gold, +${DAILY_XP} XP`,
        allDone ? 'All done today! Come back tomorrow.' : `All three: +${DAILY_BONUS} gold more`,
        '',
        `Daily reward: ${streak} day${streak === 1 ? '' : 's'} in a row`,
        'Play every day for bigger gifts.',
      ].join('\n'),
    );

    const got = ACHIEVEMENTS.filter((a) => unlocked(memory, a.id)).length;
    this.head.setText(`Achievements   ${got} / ${ACHIEVEMENTS.length}`);
    const pages = Math.ceil(ACHIEVEMENTS.length / PER_PAGE);
    this.pageLabel.setText(`page ${this.page + 1} / ${pages}`);
    this.rows.forEach((row, i) => {
      const a = ACHIEVEMENTS[this.page * PER_PAGE + i];
      if (!a) {
        row.setText('');
        return;
      }
      const done = unlocked(memory, a.id);
      if (!done && a.secret) {
        row.setText('?   A secret achievement').setColor('#6d6878');
        return;
      }
      const value = Math.min(a.goal, Math.floor(a.value(memory, f)));
      const progress = done ? '' : a.goal > 1 ? `   (${value} / ${a.goal})` : '';
      row.setText(`${done ? '★' : '☆'}  ${a.name}  —  ${a.desc}${progress}`).setColor(done ? '#ffd860' : '#c8c8d4');
    });
  }
}
