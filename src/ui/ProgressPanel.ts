import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { memory } from '../story/memory';
import {
  ACHIEVEMENTS,
  DAILY_BONUS, DAILY_DIAMONDS,
  DAILY_GOLD,
  DAILY_XP,
  dailyView,
  loginStreak,
  unlocked,
  type Achievement,
  type Facts,
} from '../systems/achievements';
import { ITEMS } from '../items/items';
import { FISH, fishSpecies, type Fish } from '../systems/fishing';
import { hasRelic, LEGENDS, relicsFound, TREASURES, treasureFound, treasuresFound } from '../systems/secrets';
import { canBeReborn, ENDING_NAMES, hasPower, lifeNumber, pastLives, POWERS, worldScale } from '../systems/rebirth';
import { ALL_MAP_NAMES } from '../world/mapNames';
import { friendMark, FRIENDS, hasMet, hearts, heartText, type Friend } from '../story/friends';

const FONT = 'Georgia, "Times New Roman", serif';
const PER_PAGE = 12;

interface Row {
  text: string;
  color: string;
}

/** H: today's daily quests, the login streak, every achievement, and your friends. */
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
    const pages = this.pages(this.facts()).length;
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
        allDone ? 'All done today! Come back tomorrow.' : `All three: +${DAILY_BONUS} gold, +${DAILY_DIAMONDS} diamonds`,
        '',
        `Daily reward: ${streak} day${streak === 1 ? '' : 's'} in a row`,
        'Play every day for bigger gifts.',
      ].join('\n'),
    );

    const pages = this.pages(f);
    this.page = Math.min(this.page, pages.length - 1);
    const page = pages[this.page];
    this.head.setText(page.head);
    this.pageLabel.setText(`page ${this.page + 1} / ${pages.length}`);
    this.rows.forEach((row, i) => row.setText(page.rows[i]?.text ?? '').setColor(page.rows[i]?.color ?? '#c8c8d4'));
  }

  private pages(f: Facts): { head: string; rows: Row[] }[] {
    const got = ACHIEVEMENTS.filter((a) => unlocked(memory, a.id)).length;
    const met = FRIENDS.filter((x) => hasMet(memory, x.id)).length;
    const out: { head: string; rows: Row[] }[] = [];
    const add = (head: string, rows: Row[]) => {
      for (let i = 0; i < rows.length; i += PER_PAGE) out.push({ head, rows: rows.slice(i, i + PER_PAGE) });
    };
    add(`Achievements   ${got} / ${ACHIEVEMENTS.length}`, ACHIEVEMENTS.map((a) => this.achievementRow(a, f)));
    add(`Friends   ${met} / ${FRIENDS.length} met    (press T next to them)`, this.metFirst().map((x) => this.friendRow(x)));
    add(`Fish book   ${fishSpecies(memory)} / ${FISH.length}    (press E in front of water)`, FISH.map((x) => this.fishRow(x)));
    const caught = memory.num('goldSlimes');
    add(`Rumours   ${relicsFound(memory)} / ${LEGENDS.length} legends`, [
      ...LEGENDS.map((l) =>
        hasRelic(memory, l.id)
          ? { text: `★   ${l.name}  —  ${l.relic}: ${l.text}`, color: '#ffd860' }
          : { text: `?   "${l.rumour}"`, color: '#c8b0e8' },
      ),
      {
        text: caught ? `★   The Golden Slime  —  caught ${caught} time${caught === 1 ? '' : 's'}` : '?   "A slime made of gold! It hides in another place every day."',
        color: caught ? '#ffd860' : '#c8b0e8',
      },
    ]);
    add(`Buried treasures   ${treasuresFound(memory)} / ${TREASURES.length}`, TREASURES.map((t) => {
      if (treasureFound(memory, t)) return { text: `★   ${ALL_MAP_NAMES[t.map]}  —  found`, color: '#ffd860' };
      return memory.has('visited_' + t.map)
        ? { text: `?   ${t.riddle}`, color: '#c8c8d4' }
        : { text: '?   Somewhere you have not been yet', color: '#6d6878' };
    }));
    const lives = pastLives(memory);
    if (lives.length || canBeReborn(memory)) {
      const rows: Row[] = lives.map((l, i) => ({
        text: `Life ${i + 1}   ${l.name}, level ${l.level}${l.guild ? `, ${l.guild}` : ''}${ENDING_NAMES[l.ending] ? `, ${ENDING_NAMES[l.ending]}` : ''}`,
        color: '#c8b0e8',
      }));
      if (lives.length) rows.push({ text: '', color: '#c8c8d4' });
      for (const p of POWERS) if (p.id !== 'none' && hasPower(memory, p.id)) rows.push({ text: `★   ${p.name}  —  ${p.text}`, color: '#ffd860' });
      const w = worldScale(memory);
      if (w.hp > 1) rows.push({ text: `Monsters in this life: +${Math.round((w.hp - 1) * 100)}% health, +${Math.round((w.reward - 1) * 100)}% XP and gold`, color: '#c8c8d4' });
      if (canBeReborn(memory)) rows.push({ text: 'The Door in the Abyss can give you a new life, with one power kept.', color: '#8ad0ff' });
      add(`Lives   (this is life ${lifeNumber(memory)})`, rows);
    }
    return out;
  }

  private fishRow(x: Fish): Row {
    if (!memory.has('caught_' + x.id)) return { text: `?   Something ${x.clue}`, color: '#6d6878' };
    const n = memory.itemCount('fish_' + x.id);
    return { text: `${x.rank === 2 ? '★' : '•'}   ${x.name}   best ${memory.num('fishBest_' + x.id)} cm${n ? `   (${n} in the bag)` : ''}`, color: '#8ad0ff' };
  }

  /** people you know, best friends first; then the ones still to meet */
  private metFirst(): Friend[] {
    const rank = (x: Friend) => (hasMet(memory, x.id) ? 10 + hearts(memory, x.id) : 0);
    return [...FRIENDS].sort((a, b) => rank(b) - rank(a));
  }

  private achievementRow(a: Achievement, f: Facts): Row {
    const done = unlocked(memory, a.id);
    if (!done && a.secret) return { text: '?   A secret achievement', color: '#6d6878' };
    const value = Math.min(a.goal, Math.floor(a.value(memory, f)));
    const progress = !done && a.goal > 1 ? `   (${value} / ${a.goal})` : '';
    return { text: `${done ? '★' : '☆'}  ${a.name}  —  ${a.desc}${progress}`, color: done ? '#ffd860' : '#c8c8d4' };
  }

  private friendRow(x: Friend): Row {
    if (!hasMet(memory, x.id)) return { text: '?   Someone you have not met', color: '#6d6878' };
    const loves = memory.has('knows_' + x.id) ? `   loves ${ITEMS[x.loved].plural}` : '';
    const mark = friendMark(memory, x.id);
    const problem = mark === '!' ? '   needs help!' : mark === '?' ? '   is waiting for you' : '';
    return { text: `${heartText(hearts(memory, x.id))}   ${x.name}${loves}${problem}`, color: '#ffb0c8' };
  }
}
