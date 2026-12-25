import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { OUTFITS, TROUSERS, ensurePlayerLook, heroName, lookFromMemory, saveLook, type Look } from '../art/playerLook';
import { playerGuild, GUILD_BY_ID } from '../guilds/guilds';
import { changeClothes, outfitOf, outfitsFor, wornBy } from '../items/clothes';
import { isTouchDevice } from '../input/touch';
import { INTRO_CARDS } from '../story/chapter1';
import { memory } from '../story/memory';
import { dailyView, loginStreak } from '../systems/achievements';
import { STAGE_SKIN, ageForLevel, stageForLevel } from '../systems/progression';
import { lifeNumber, rebirthCards } from '../systems/rebirth';
import { readSave, writeSave } from '../systems/save';
import { animeOn, heroFailed, heroId, retryHeroes, type HeroAge } from '../three/animeHero';
import { LobbyStage } from '../three/lobbyStage';
import { use3D } from '../three/World3D';

const FONT = 'Georgia, "Times New Roman", serif';
const PANEL = { x: 668, w: 272 };
/** the part of the screen where the hero can be turned */
const STAGE_AREA = { x: 250, y: 50, w: 410, h: 440 };

export interface LobbyData {
  /** 'new': after the character creator, before the story · 'continue': a saved game */
  mode: 'new' | 'continue';
}

/** One line of the wardrobe. */
interface Row {
  label: string;
  value: string;
  /** colours to click (none: only the arrows) */
  colours: string[];
  index: number;
  pick: (d: number) => void;
}

/** what the hero says when you tap them */
const LINES = [
  ['wave', 'Hello, you!'],
  ['cheer', 'Adventure time!'],
  ['hero', 'Do I look heroic?'],
  ['sit', 'Just a little break...'],
  ['wave', 'Hey, that tickles!'],
  ['cheer', 'New clothes! New me!'],
  ['hero', 'Slimes, beware!'],
] as const;

/**
 * The page before the game: see your hero, turn them all the way around, change their clothes, then PLAY.
 * Mouse / finger: drag the hero, wheel to come closer, tap them for a surprise.
 * Keys: Up/Down a line, Left/Right change it, A/D turn, Enter to play, Esc back to the title.
 */
export class LobbyScene extends Phaser.Scene {
  private mode: LobbyData['mode'] = 'new';
  private look!: Look;
  private stage: LobbyStage | null = null;
  /** the 2D view: the pixel hero, turned in 4 steps */
  private flat: Phaser.GameObjects.Sprite | null = null;
  private flatYaw = 0;
  private rows: Phaser.GameObjects.Container[] = [];
  private caption!: Phaser.GameObjects.Text;
  private bubble!: Phaser.GameObjects.Text;
  private play!: Phaser.GameObjects.Container;
  private playBox!: Phaser.GameObjects.Rectangle;
  /** 0, 1: the clothes · 2: the play button */
  private selected = 2;
  private leaving = false;
  private dragged = 0;
  private lineNo = 0;
  /** between two fingers, at the last frame (0: not two fingers) */
  private pinch = 0;
  private turnKeys!: Record<string, Phaser.Input.Keyboard.Key>;

  constructor() {
    super('Lobby');
  }

  init(data: LobbyData): void {
    this.mode = data?.mode ?? 'continue';
    this.selected = 2;
    this.leaving = false;
    this.rows = [];
    this.stage = null;
    this.flat = null;
    this.flatYaw = 0;
    this.pinch = 0;
    retryHeroes();
  }

  create(): void {
    const { width, height } = this.scale;
    this.look = lookFromMemory(memory);
    const save = this.mode === 'continue' ? readSave() : null;
    const level = save?.player.level ?? 1;
    const stage = stageForLevel(level);
    const age: HeroAge = stage === 'Child' ? 'child' : stage === 'Teen' ? 'teen' : 'adult';

    if (use3D()) {
      this.stage = new LobbyStage(this.game, age);
      this.stage.strike('wave', 2.4);
    } else {
      this.add.image(0, 0, 'cutscene_bg').setOrigin(0).setScale(width / 320, height / 180);
      ensurePlayerLook(this, this.look);
      this.add.ellipse(455, 420, 150, 26, 0x000000, 0.35);
      this.flat = this.add.sprite(455, 420, STAGE_SKIN[stage], 'down0').setOrigin(0.5, 1).setScale(8);
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stage?.close();
      this.stage = null;
    });

    this.caption = this.add.text(455, 270, '', { fontFamily: FONT, fontSize: '15px', color: '#fff4d6', align: 'center' }).setOrigin(0.5).setShadow(0, 2, '#07061a', 6, true, true);
    this.bubble = this.add
      .text(455, 62, '', { fontFamily: FONT, fontSize: '16px', color: '#2a1f30', backgroundColor: '#fff4d6', padding: { x: 12, y: 7 } })
      .setOrigin(0.5)
      .setVisible(false);

    this.drawHeroCard(level, stage, save?.player.known.length ?? 0);
    this.drawWardrobe();
    this.drawPlay();
    this.listen();

    this.add
      .text(455, height - 22, `Drag to turn your hero  ·  ${!use3D() ? '' : isTouchDevice() ? 'two fingers to come closer  ·  ' : 'wheel to come closer  ·  '}tap to say hello`, { fontFamily: FONT, fontSize: '13px', color: '#e8e0f0' })
      .setOrigin(0.5)
      .setShadow(0, 2, '#07061a', 4, true, true);
    sound.music('title');
    this.cameras.main.fadeIn(500, 0, 0, 0);
  }

  // ------------------------------------------------------------ left: who you are, and today's quests

  private box(x: number, y: number, w: number, h: number): Phaser.GameObjects.Rectangle {
    return this.add.rectangle(x, y, w, h, 0x120e24, 0.72).setOrigin(0).setStrokeStyle(1, 0xc9a64a, 0.7);
  }

  private label(x: number, y: number, text: string, size: number, color: string): Phaser.GameObjects.Text {
    return this.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color, wordWrap: { width: 204 } });
  }

  private drawHeroCard(level: number, stage: string, spells: number): void {
    const back = this.label(20, 14, '◀  Back', 16, '#c9c0d8').setInteractive({ useHandCursor: true });
    back.on('pointerdown', () => this.leave('back'));

    const guild = playerGuild(memory);
    const life = lifeNumber(memory);
    const facts = [
      `Level ${level}  ·  age ${ageForLevel(level)}  ·  ${stage}`,
      ...(guild ? [GUILD_BY_ID[guild.id].name] : []),
      ...(life > 1 ? [`Life ${life}`] : []),
      `${memory.itemCount('gold')} gold`,
    ];
    this.box(18, 48, 228, 46 + facts.length * 20);
    this.label(30, 56, heroName(memory), 22, '#ffd860');
    facts.forEach((f, i) => this.label(30, 86 + i * 20, f, 14, f.endsWith(' gold') ? '#ffe680' : '#e8e0f0'));
    if (this.mode === 'new') return;

    // a reason to play today
    const quests = dailyView(memory, { level, spells, day: 0 });
    let y = 116 + facts.length * 20;
    const panel = this.box(18, y, 228, 10);
    this.label(30, y + 8, "Today's quests", 16, '#ffd860');
    y += 34;
    for (const q of quests) {
      const t = this.label(30, y, `${q.done ? '✔' : '•'} ${q.text}${q.done ? '' : `  (${q.progress}/${q.goal})`}`, 13, q.done ? '#7be09a' : '#e8e0f0');
      y += t.height + 5;
    }
    const streak = loginStreak(memory);
    if (streak > 1) {
      this.label(30, y + 2, `${streak} days in a row!`, 13, '#ffb0d0');
      y += 22;
    }
    panel.setSize(228, y + 6 - panel.y);
  }

  // ------------------------------------------------------------ right: the clothes

  private wardrobe(): Row[] {
    const worn = use3D() && animeOn() ? wornBy(memory, heroId()) : null;
    if (worn) {
      const hero = heroId() as Exclude<ReturnType<typeof heroId>, 'classic'>;
      const sets = outfitsFor(hero);
      const outfit = outfitOf(worn);
      return [
        { label: 'Outfit', value: outfit.name, colours: [], index: sets.indexOf(outfit), pick: (d) => changeClothes(memory, hero, 'set', d) },
        {
          label: 'Colour',
          value: outfit.dyes[worn.dye].name,
          colours: outfit.dyes.map((d) => d.swatch),
          index: worn.dye,
          pick: (d) => changeClothes(memory, hero, 'dye', d),
        },
      ];
    }
    const classic = (key: 'outfit' | 'pants', label: string, all: { name: string; color: string }[]): Row => ({
      label,
      value: all[this.look[key]].name,
      colours: all.map((o) => o.color),
      index: this.look[key],
      pick: (d) => {
        this.look[key] = (((this.look[key] + d) % all.length) + all.length) % all.length;
        saveLook(memory, this.look);
        if (this.flat) {
          const texture = this.flat.texture.key;
          ensurePlayerLook(this, this.look);
          this.flat.setTexture(texture, 'down0');
        }
      },
    });
    return [classic('outfit', 'Outfit', OUTFITS), classic('pants', 'Trousers', TROUSERS)];
  }

  private drawWardrobe(): void {
    this.rows.forEach((r) => r.destroy());
    const { x, w } = PANEL;
    const rows = this.wardrobe();
    let y = 48;
    this.rows = rows.map((row, i) => {
      const h = row.colours.length ? 112 : 76;
      const on = i === this.selected;
      const c = this.add.container(x, y);
      const text = (tx: number, ty: number, s: string, size: number, color: string) => this.add.text(tx, ty, s, { fontFamily: FONT, fontSize: `${size}px`, color }).setOrigin(0.5);
      c.add(this.add.rectangle(0, 0, w, h, 0x120e24, 0.72).setOrigin(0).setStrokeStyle(on ? 2 : 1, on ? 0xffd860 : 0xc9a64a, on ? 1 : 0.6));
      c.add(text(w / 2, 18, row.label, 15, on ? '#ffd860' : '#c9c0d8'));
      c.add(text(w / 2, 48, row.value, 19, '#fff4d6'));
      for (const [ax, sign, d] of [[24, '◀', -1], [w - 24, '▶', 1]] as const) {
        const arrow = text(ax, 48, sign, 22, '#ffd860').setPadding(12, 8, 12, 8).setInteractive({ useHandCursor: true });
        arrow.on('pointerdown', () => this.change(i, d));
        c.add(arrow);
      }
      const step = 30;
      row.colours.forEach((col, k) => {
        const cx = w / 2 + (k - (row.colours.length - 1) / 2) * step;
        const dot = this.add
          .circle(cx, 86, 10, parseInt(col.slice(1), 16))
          .setStrokeStyle(k === row.index ? 3 : 1, k === row.index ? 0xffffff : 0x07061a)
          .setInteractive({ useHandCursor: true });
        dot.on('pointerdown', () => this.change(i, k - row.index));
        c.add(dot);
      });
      y += h + 14;
      return c;
    });
    this.playBox?.setStrokeStyle(this.selected === 2 ? 4 : 2, this.selected === 2 ? 0xffffff : 0xfff4d6);
  }

  private change(row: number, d: number): void {
    if (this.leaving) return;
    this.selected = row;
    if (d !== 0) this.wardrobe()[row].pick(d);
    sound.sfx('select');
    this.drawWardrobe();
  }

  // ------------------------------------------------------------ play

  private drawPlay(): void {
    const { x, w } = PANEL;
    this.playBox = this.add.rectangle(0, 0, w, 76, 0xe8a030).setStrokeStyle(4, 0xffffff).setInteractive({ useHandCursor: true });
    const text = this.add.text(0, 0, 'PLAY', { fontFamily: FONT, fontSize: '38px', fontStyle: 'bold', color: '#2a1408' }).setOrigin(0.5);
    this.play = this.add.container(x + w / 2, 452, [this.playBox, text]);
    this.playBox.on('pointerdown', () => this.leave('play'));
    this.tweens.add({ targets: this.play, scale: 1.04, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private leave(to: 'play' | 'back'): void {
    if (this.leaving) return;
    this.leaving = true;
    sound.sfx('confirm');
    if (this.mode === 'continue') {
      // the clothes are part of the save
      const save = readSave();
      if (save) writeSave(save.player, memory.toJSON());
    }
    if (to === 'play') this.stage?.strike('cheer', 2);
    this.cameras.main.fadeOut(to === 'play' ? 700 : 300, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (to === 'back') this.scene.start(this.mode === 'new' ? 'Creator' : 'Title', { mode: 'new' });
      else if (this.mode === 'continue') this.scene.start('World', { load: true });
      else {
        // a new life starts with the story of how the old one ended
        this.scene.start('Cutscene', { cards: lifeNumber(memory) > 1 ? rebirthCards(memory) : INTRO_CARDS, next: { key: 'World', data: { load: false } } });
      }
    });
  }

  // ------------------------------------------------------------ turning the hero, and keys

  private listen(): void {
    const { x, y, w, h } = STAGE_AREA;
    const area = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true, draggable: true });
    area.on('pointerdown', () => {
      this.dragged = 0;
      if (this.stage) this.stage.spin = 0;
    });
    let lastX = 0;
    area.on('dragstart', (p: Phaser.Input.Pointer) => (lastX = p.x));
    area.on('drag', (p: Phaser.Input.Pointer) => {
      const dx = p.x - lastX;
      lastX = p.x;
      if (this.pinch) return;
      this.dragged += Math.abs(dx);
      // the whole width of the stage is one full turn
      const turn = (dx / w) * Math.PI * 2;
      this.turn(turn);
      if (this.stage) this.stage.spin = Phaser.Math.Clamp((turn * 1000) / Math.max(8, this.game.loop.delta), -9, 9);
    });
    area.on('dragend', (p: Phaser.Input.Pointer) => {
      // held still before letting go: no more spin
      if (this.stage && this.time.now - p.moveTime > 80) this.stage.spin = 0;
    });
    area.on('pointerup', () => {
      if (this.dragged < 6) this.greet();
    });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      if (this.stage) this.stage.zoom = Phaser.Math.Clamp(this.stage.zoom - Math.sign(dy) * 0.2, 0, 1);
    });
    this.turnKeys = this.input.keyboard!.addKeys('A,Q,D') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e.code));
  }

  private turn(by: number): void {
    if (this.stage) {
      this.stage.face(false);
      this.stage.yaw += by;
    }
    this.flatYaw += by;
  }

  private onKey(code: string): void {
    if (this.leaving) return;
    if (code === 'Escape') return this.leave('back');
    if (code === 'ArrowUp' || code === 'ArrowDown') {
      this.selected = (this.selected + (code === 'ArrowDown' ? 1 : 2)) % 3;
      sound.sfx('select');
      this.drawWardrobe();
    } else if ((code === 'ArrowLeft' || code === 'ArrowRight') && this.selected < 2) {
      this.change(this.selected, code === 'ArrowRight' ? 1 : -1);
    } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space' || code === 'KeyE') {
      this.leave('play');
    }
  }

  /** The hero answers when you tap them. */
  private greet(): void {
    if (this.leaving) return;
    const [pose, line] = LINES[this.lineNo++ % LINES.length];
    this.stage?.face(true);
    this.flatYaw = 0;
    this.stage?.strike(pose, 2.2);
    sound.sfx('select');
    this.bubble.setText(line).setVisible(true).setAlpha(1);
    this.tweens.killTweensOf(this.bubble);
    this.tweens.add({ targets: this.bubble, alpha: 0, delay: 1800, duration: 400 });
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 100) / 1000;
    const { A, Q, D } = this.turnKeys;
    const turning = (D.isDown ? 1 : 0) - (A.isDown || Q.isDown ? 1 : 0);
    if (turning) this.turn(turning * dt * 2.6);
    const { pointer1: a, pointer2: b } = this.input;
    const apart = a?.isDown && b?.isDown ? Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y) : 0;
    if (this.stage && apart && this.pinch) {
      this.stage.zoom = Phaser.Math.Clamp(this.stage.zoom + (apart - this.pinch) / 220, 0, 1);
      this.dragged = 99; // not a tap
    }
    this.pinch = apart;
    if (this.stage) {
      this.stage.draw(dt, this.look);
      this.caption.setText(
        !this.stage.waiting ? '' : heroFailed() ? 'Your hero could not be downloaded.\nYou can still play as Classic.' : 'Your hero is getting dressed...',
      );
    } else if (this.flat) {
      // the pixel hero has four sides
      const side = ((Math.round(this.flatYaw / (Math.PI / 2)) % 4) + 4) % 4;
      this.flat.setFlipX(side === 3).play(`${this.flat.texture.key}-walk-${['down', 'side', 'up', 'side'][side]}`, true);
    }
  }
}
