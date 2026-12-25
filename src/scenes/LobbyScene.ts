import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { OUTFITS, TROUSERS, ensurePlayerLook, heroName, lookFromMemory, saveLook, type Look } from '../art/playerLook';
import { playerGuild, GUILD_BY_ID } from '../guilds/guilds';
import { outfitOf, outfitsFor, putOn, wornBy } from '../items/clothes';
import { DIAMONDS } from '../items/diamonds';
import { EMOTES, emotesOwned } from '../items/emotes';
import { buy, marketFor, ownsClassic, ownsDye, ownsSet, shopState, upgradeMarket, weaponMarket, welcomeGift, type ShopItem } from '../items/market';
import {
  WEAPONS, awakeLevel, cleanWeapon, heldWeapon, holdWeapon, levelText, ownsWeapon,
  weaponBars, weaponCooldown, weaponDamage, weaponLevel, type Weapon,
} from '../items/weapons';
import { isTouchDevice } from '../input/touch';
import { INTRO_CARDS } from '../story/chapter1';
import { memory } from '../story/memory';
import { DAILY_DIAMONDS, dailyView, loginStreak } from '../systems/achievements';
import { blessings } from '../story/chapter4';
import { STAGE_SKIN, ageForLevel, stageForLevel, statsFor } from '../systems/progression';
import { lifeNumber, rebirthCards } from '../systems/rebirth';
import { readSave, writeSave } from '../systems/save';
import { animeOn, clothesState, heroFailed, heroId, type HeroId, retryHeroes, type HeroAge } from '../three/animeHero';
import { LobbyStage } from '../three/lobbyStage';
import { use3D, type Pose } from '../three/World3D';
import { DailyChest } from '../ui/DailyChest';
import type { Prize } from '../systems/chest';

const FONT = 'Georgia, "Times New Roman", serif';
const PANEL = { x: 668, w: 272 };
/** lines of a long market list */
const ROWS = 9;
/** the part of the screen where the hero can be turned */
const STAGE_AREA = { x: 250, y: 50, w: 410, h: 440 };

export interface LobbyData {
  /** 'new': after the character creator, before the story · 'continue': a saved game */
  mode: 'new' | 'continue';
  /** open the market at once (from the pause menu) */
  market?: boolean;
}

/** the lines you can choose with the keys: 0 outfit, 1 colour, 2 weapon, then */
const MARKET = 3;
const PLAY = 4;
type Tab = 'clothes' | 'weapons' | 'upgrades';
const TABS: Tab[] = ['clothes', 'weapons', 'upgrades'];

/** One line of the wardrobe. */
interface Row {
  label: string;
  value: string;
  /** colours to click (none: only the arrows) */
  colours: string[];
  index: number;
  owned: boolean[];
  wear: (i: number) => void;
  /** where the market sells it */
  shop: (i: number) => string;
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
 * The page before the game: see your hero, turn them all the way around, change their clothes and weapon, then PLAY.
 * The market opens here too: click something and the hero tries it on, before you buy.
 * Mouse / finger: drag the hero, wheel to come closer, tap them for a surprise.
 * A surprise chest waits next to the hero, once a day.
 * Keys: Up/Down a line, Left/Right change it, A/D turn, C the daily chest, L a dance, Enter to play (or buy), Esc back. In the market, Left/Right: clothes, weapons or upgrades.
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
  /** the 2D view: the weapon, next to the hero */
  private flatWeapon: Phaser.GameObjects.Image | null = null;
  private heroLevel = 1;
  private bubble!: Phaser.GameObjects.Text;
  private play!: Phaser.GameObjects.Container;
  private playBox!: Phaser.GameObjects.Rectangle;
  private marketButton!: Phaser.GameObjects.Container;
  private marketBox!: Phaser.GameObjects.Rectangle;
  private selected = PLAY;
  /** the market, while it is open */
  private shop: { tab: Tab; items: ShopItem[]; at: number; first: number; view: Phaser.GameObjects.Container } | null = null;
  private wallet: Phaser.GameObjects.Text[] = [];
  /** today's quests; the market shows how to earn diamonds there */
  private questPart: Phaser.GameObjects.GameObject[] = [];
  private tipPart: Phaser.GameObjects.GameObject[] = [];
  private openMarket = false;
  private chest!: DailyChest;
  private danceNo = 0;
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
    this.openMarket = data?.market === true;
    this.shop = null;
    this.wallet = [];
    this.questPart = [];
    this.tipPart = [];
    this.selected = PLAY;
    this.leaving = false;
    this.rows = [];
    this.stage = null;
    this.flat = null;
    this.flatWeapon = null;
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
    this.heroLevel = level;
    const age: HeroAge = stage === 'Child' ? 'child' : stage === 'Teen' ? 'teen' : 'adult';

    if (use3D()) {
      this.stage = new LobbyStage(this.game, age);
      this.stage.strike('wave', 2.4);
    } else {
      this.add.image(0, 0, 'cutscene_bg').setOrigin(0).setScale(width / 320, height / 180);
      ensurePlayerLook(this, this.look);
      this.add.ellipse(455, 420, 150, 26, 0x000000, 0.35);
      this.flat = this.add.sprite(455, 420, STAGE_SKIN[stage], 'down0').setOrigin(0.5, 1).setScale(8);
      this.flatWeapon = this.add.image(565, 385, 'weapon_icons', heldWeapon(memory).id).setScale(4);
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stage?.close();
      this.stage = null;
    });

    this.caption = this.add.text(455, 440, '', { fontFamily: FONT, fontSize: '15px', color: '#fff4d6', align: 'center' }).setOrigin(0.5).setShadow(0, 2, '#07061a', 6, true, true);
    this.bubble = this.add
      .text(455, 62, '', { fontFamily: FONT, fontSize: '16px', color: '#2a1f30', backgroundColor: '#fff4d6', align: 'center', padding: { x: 12, y: 7 } })
      .setOrigin(0.5)
      .setVisible(false);

    this.listen();
    this.chest = new DailyChest(this, { stage: this.stage, hero: () => (use3D() ? heroId() : 'classic'), won: (p) => this.won(p) });
    const gift = welcomeGift(memory);
    this.drawHeroCard(level, stage, save?.player.known.length ?? 0);
    this.drawWardrobe();
    this.drawPlay();
    if (gift) {
      this.save();
      this.time.delayedCall(700, () => this.say(`A gift for you: ${gift} diamonds!\nTry the market: clothes and weapons.`, 5000));
    }
    if (this.openMarket) this.enterMarket();

    this.add
      .text(455, height - 22, `Drag to turn your hero  ·  ${!use3D() ? '' : isTouchDevice() ? 'two fingers to come closer  ·  ' : 'wheel to come closer  ·  '}tap to say hello or dance`, { fontFamily: FONT, fontSize: '13px', color: '#e8e0f0' })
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
    ];
    this.box(18, 48, 228, 74 + facts.length * 20);
    this.label(30, 56, heroName(memory), 22, '#ffd860');
    facts.forEach((f, i) => this.label(30, 86 + i * 20, f, 14, '#e8e0f0'));
    let y = 86 + facts.length * 20;
    for (const [k, id] of (['gold', 'diamond'] as const).entries()) {
      this.add.image(39 + k * 100, y + 14, 'item_icons', id).setScale(2.5);
      this.wallet.push(this.label(56 + k * 100, y + 4, '', 17, id === 'gold' ? '#ffe680' : '#8ff0ff'));
    }
    this.countMoney();
    y += 50;
    this.drawTips(y);
    if (this.mode === 'new') return;
    const before = this.children.list.length;

    // a reason to play today
    const quests = dailyView(memory, { level, spells, day: 0 });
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
    this.questPart = this.children.list.slice(before);
  }

  private drawTips(y: number): void {
    const before = this.children.list.length;
    this.box(18, y, 228, 226);
    this.label(30, y + 8, 'How to earn diamonds', 16, '#8ff0ff');
    const tips = [
      ['Beat a boss for the first time', '3 to 8'],
      ['Help someone (side mission)', String(DIAMONDS.sideMission)],
      ['Finish a guild mission', String(DIAMONDS.guildMission)],
      ["All of today's quests", String(DAILY_DIAMONDS)],
      ['Play today', '1'],
      ['The daily chest', '0 to 5'],
      ['Play 7 days in a row', '5'],
      ['Treasure or Golden Slime', String(DIAMONDS.treasure)],
      ['Big achievements', '1 to 5'],
    ];
    tips.forEach(([what, n], i) => {
      this.label(30, y + 36 + i * 20, what, 13, '#e8e0f0');
      this.label(234, y + 36 + i * 20, n, 13, '#8ff0ff').setOrigin(1, 0);
    });
    this.tipPart = this.children.list.slice(before);
    this.tipPart.forEach((o) => (o as Phaser.GameObjects.Text).setVisible(false));
  }

  private countMoney(): void {
    this.wallet[0].setText(String(memory.itemCount('gold')));
    this.wallet[1].setText(String(memory.itemCount('diamond')));
  }

  // ------------------------------------------------------------ right: the clothes

  private wardrobe(): Row[] {
    return [...this.clothesRows(), this.weaponRow()];
  }

  private weaponRow(): Row {
    const held = heldWeapon(memory);
    return {
      label: 'Weapon',
      value: `${held.name}  ·  Lv ${weaponLevel(memory, held.id)}`,
      colours: [],
      index: WEAPONS.indexOf(held),
      owned: WEAPONS.map((w) => ownsWeapon(memory, w.id)),
      wear: (i) => {
        holdWeapon(memory, WEAPONS[i].id);
        this.stage?.face(true);
        this.stage?.swing();
      },
      shop: (i) => 'wpn_' + WEAPONS[i].id,
    };
  }

  /** What is in the hero's hand: the one they try, or their own. */
  private shownWeapon(): Weapon {
    const trying = this.shop?.items[this.shop.at].weapon;
    return trying ? cleanWeapon(trying) : heldWeapon(memory);
  }

  private clothesRows(): Row[] {
    const worn = use3D() && animeOn() ? wornBy(memory, heroId()) : null;
    if (worn) {
      const hero = heroId() as Exclude<HeroId, 'classic'>;
      const sets = outfitsFor(hero);
      const outfit = outfitOf(worn);
      return [
        {
          label: 'Outfit',
          value: outfit.name,
          colours: [],
          index: sets.indexOf(outfit),
          owned: sets.map((s) => ownsSet(memory, hero, s.id)),
          wear: (i) => putOn(memory, hero, { set: sets[i].id, dye: 0 }),
          shop: (i) => 'own_' + sets[i].id,
        },
        {
          label: 'Colour',
          value: outfit.dyes[worn.dye].name,
          colours: outfit.dyes.map((d) => d.swatch),
          index: worn.dye,
          owned: outfit.dyes.map((_, i) => ownsDye(memory, outfit.id, i)),
          wear: (i) => putOn(memory, hero, { set: outfit.id, dye: i }),
          shop: (i) => `own_${outfit.id}:${i}`,
        },
      ];
    }
    // (only yours are shown for the classic hero: the market has the others)
    const classic = (key: 'outfit' | 'pants', label: string, all: { name: string; color: string }[]): Row => {
      const mine = all.map((_, i) => i).filter((i) => key === 'pants' || ownsClassic(memory, i));
      return {
        label,
        value: all[this.look[key]].name,
        colours: mine.map((i) => all[i].color),
        index: mine.indexOf(this.look[key]),
        owned: mine.map(() => true),
        wear: (i) => {
          this.look[key] = mine[i];
          saveLook(memory, this.look);
          this.dressFlat(this.look);
        },
        shop: () => '',
      };
    };
    return [classic('outfit', 'Outfit', OUTFITS), classic('pants', 'Trousers', TROUSERS)];
  }

  /** The 2D view: draw the pixel hero again. */
  private dressFlat(look: Look): void {
    if (!this.flat) return;
    const texture = this.flat.texture.key;
    ensurePlayerLook(this, look);
    this.flat.setTexture(texture, 'down0');
  }

  private drawWardrobe(): void {
    this.rows.forEach((r) => r.destroy());
    const { x, w } = PANEL;
    const rows = this.wardrobe();
    let y = 40;
    this.rows = rows.map((row, i) => {
      const h = row.colours.length ? 100 : 66;
      const on = i === this.selected;
      const c = this.add.container(x, y);
      const text = (tx: number, ty: number, s: string, size: number, color: string) => this.add.text(tx, ty, s, { fontFamily: FONT, fontSize: `${size}px`, color }).setOrigin(0.5);
      c.add(this.add.rectangle(0, 0, w, h, 0x120e24, 0.72).setOrigin(0).setStrokeStyle(on ? 2 : 1, on ? 0xffd860 : 0xc9a64a, on ? 1 : 0.6));
      c.add(text(w / 2, 15, row.label, 15, on ? '#ffd860' : '#c9c0d8'));
      c.add(text(w / 2, 41, row.value, 19, '#fff4d6'));
      for (const [ax, sign, d] of [[24, '◀', -1], [w - 24, '▶', 1]] as const) {
        const arrow = text(ax, 41, sign, 22, '#ffd860').setPadding(12, 8, 12, 8).setInteractive({ useHandCursor: true });
        arrow.on('pointerdown', () => this.step(i, d));
        c.add(arrow);
      }
      const step = Math.min(30, (w - 30) / row.colours.length);
      row.colours.forEach((col, k) => {
        const cx = w / 2 + (k - (row.colours.length - 1) / 2) * step;
        const dot = this.add
          .circle(cx, 77, Math.min(10, step / 2 - 2), parseInt(col.slice(1), 16))
          .setAlpha(row.owned[k] ? 1 : 0.4)
          .setStrokeStyle(k === row.index ? 3 : 1, k === row.index ? 0xffffff : 0x07061a)
          .setInteractive({ useHandCursor: true });
        dot.on('pointerdown', () => this.choose(i, k));
        c.add(dot);
        if (!row.owned[k]) c.add(text(cx, 77, '+', 16, '#ffffff'));
      });
      y += h + 8;
      return c;
    });
    const on = (n: number) => this.selected === n;
    this.playBox?.setStrokeStyle(on(PLAY) ? 4 : 2, on(PLAY) ? 0xffffff : 0xfff4d6);
    this.marketBox?.setStrokeStyle(on(MARKET) ? 3 : 1, on(MARKET) ? 0xffffff : 0x8ff0ff);
  }

  /** The arrows: the next one you own. When there is no other, the market shows what you could have. */
  private step(row: number, d: number): void {
    const { owned, index } = this.wardrobe()[row];
    const n = owned.length;
    let k = index;
    do k = (k + d + n) % n;
    while (!owned[k]);
    this.choose(row, k === index ? (k + d + n) % n : k);
  }

  private choose(row: number, k: number): void {
    if (this.leaving || this.shop) return;
    this.selected = row;
    const r = this.wardrobe()[row];
    if (!r.owned[k]) return this.enterMarket(r.shop(k));
    r.wear(k);
    sound.sfx('select');
    this.drawWardrobe();
  }

  // ------------------------------------------------------------ the market

  private enterMarket(id?: string): void {
    if (this.leaving || this.shop) return;
    sound.sfx('confirm');
    this.shop = { tab: 'clothes', items: [], at: 0, first: 0, view: this.add.container(0, 0) };
    this.showMarket(true);
    this.openTab(id?.startsWith('wpn_') ? 'weapons' : 'clothes', id);
  }

  private openTab(tab: Tab, id?: string): void {
    if (!this.shop) return;
    const items = tab === 'weapons' ? weaponMarket() : tab === 'upgrades' ? upgradeMarket(memory) : marketFor(use3D() ? heroId() : 'classic');
    if (tab === 'upgrades') id ??= 'wlv_' + heldWeapon(memory).id;
    this.shop = { ...this.shop, tab, items };
    this.tryOn(Math.max(0, items.findIndex((i) => i.id === id)));
  }

  private showMarket(on: boolean): void {
    this.chest.dismiss();
    [...this.rows, this.marketButton, this.play].forEach((o) => o.setVisible(!on));
    this.questPart.forEach((o) => (o as Phaser.GameObjects.Text).setVisible(!on));
    this.tipPart.forEach((o) => (o as Phaser.GameObjects.Text).setVisible(on));
  }

  private leaveMarket(): void {
    this.shop?.view.destroy();
    this.shop = null;
    sound.sfx('select');
    this.dressFlat(this.look);
    this.drawWardrobe();
    this.showMarket(false);
  }

  /** The hero puts it on, bought or not. */
  private tryOn(at: number): void {
    if (!this.shop) return;
    const n = this.shop.items.length;
    this.shop.at = (at + n) % n;
    this.dressFlat(this.shownLook());
    if (this.shop.tab !== 'clothes') {
      this.stage?.face(true);
      this.stage?.swing();
    }
    this.drawMarket();
  }

  /** The classic hero's look, with what they are trying on. */
  private shownLook(): Look {
    const outfit = this.shop?.items[this.shop.at].outfit;
    return outfit === undefined ? this.look : { ...this.look, outfit };
  }

  private drawMarket(): void {
    const { tab, items, at, view } = this.shop!;
    // a long list shows ROWS at a time
    const long = tab === 'clothes' && items.length > ROWS + 1;
    const shown = long ? ROWS : items.length;
    const first = Phaser.Math.Clamp(this.shop!.first, Math.max(0, at - shown + 1), Math.min(at, items.length - shown));
    this.shop!.first = first;
    view.removeAll(true);
    const { x, w } = PANEL;
    const text = (tx: number, ty: number, s: string, size: number, color: string) => {
      const t = this.add.text(tx, ty, s, { fontFamily: FONT, fontSize: `${size}px`, color }).setOrigin(0, 0.5);
      view.add(t);
      return t;
    };
    const rowH = items.length > 7 && tab !== 'clothes' ? 32 : 36;
    view.add(this.add.rectangle(x, 14, w, 50 + shown * rowH + (long ? 30 : 0), 0x120e24, 0.86).setOrigin(0).setStrokeStyle(1, 0x8ff0ff, 0.8));
    const tabW = (w - 12) / TABS.length;
    TABS.forEach((t, i) => {
      const on = t === tab;
      const b = this.add.rectangle(x + 6 + i * tabW, 19, tabW, 34, on ? 0x2a6a90 : 0xffffff, on ? 1 : 0.06).setOrigin(0).setInteractive({ useHandCursor: true });
      b.on('pointerdown', () => {
        sound.sfx('select');
        this.openTab(t);
      });
      view.add(b);
      text(x + 6 + (i + 0.5) * tabW, 36, { clothes: 'Clothes', weapons: 'Weapons', upgrades: 'Upgrade' }[t], 16, on ? '#ffffff' : '#8ff0ff').setOrigin(0.5);
    });
    if (long) {
      const y = 58 + shown * rowH + 14;
      const page = (label: string, side: number, on: boolean, to: number) => {
        const b = this.add.rectangle(x + 6 + side * (w - 12) * 0.5, y, (w - 12) / 2 - 2, 28, 0xffffff, on ? 0.12 : 0.04).setOrigin(0, 0.5);
        view.add(b);
        text(x + 6 + (side + 0.5) * (w - 12) * 0.5, y, label, 14, on ? '#8ff0ff' : '#6a6478').setOrigin(0.5);
        if (!on) return;
        b.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
          sound.sfx('select');
          this.shop!.first = Phaser.Math.Clamp(to, 0, items.length - ROWS);
          this.tryOn(to);
        });
      };
      page('▲  Before', 0, first > 0, Math.max(0, first - ROWS));
      page('More  ▼', 1, first + ROWS < items.length, first + ROWS);
    }
    items.forEach((item, i) => {
      if (i < first || i >= first + shown) return;
      const y = 58 + (i - first) * rowH + rowH / 2;
      const state = shopState(memory, item, this.heroLevel);
      const row = this.add.rectangle(x + 6, y, w - 12, rowH - 4, i === at ? 0x4a3a78 : 0xffffff, i === at ? 1 : 0.05).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
      row.on('pointerdown', () => {
        sound.sfx('select');
        this.tryOn(i);
      });
      view.add(row);
      const colour = parseInt(item.swatch.slice(1), 16);
      // a whole outfit is a square, a colour is a circle
      if (item.weapon) view.add(this.add.image(x + 24, y, 'weapon_icons', item.weapon).setScale(1.6));
      else view.add((item.whole ? this.add.rectangle(x + 24, y, 18, 18, colour) : this.add.circle(x + 24, y, 9, colour)).setStrokeStyle(1, 0xffffff, 0.7));
      text(x + 42, y, item.name + (item.whole ? ' (outfit)' : ''), 15, state === 'needs' ? '#9a92ac' : '#fff4d6');
      if (item.upgrade) text(x + w - 14, y, state === 'owned' ? 'Lv 5  best!' : 'Lv ' + (item.upgrade.to - 1), 14, state === 'owned' ? '#ffd860' : '#c9c0d8').setOrigin(1, 0.5);
      else if (state === 'owned') text(x + w - 14, y, 'yours', 14, '#7be09a').setOrigin(1, 0.5);
      else {
        const kind = item.price.gold ? 'gold' : 'diamond';
        const n = item.price[kind];
        text(x + w - 34, y, String(n), 15, state === 'poor' ? '#ff9a8a' : kind === 'gold' ? '#ffe680' : '#8ff0ff').setOrigin(1, 0.5);
        view.add(this.add.image(x + w - 21, y, 'item_icons', kind).setScale(2));
      }
    });

    // what the weapon does
    const item = items[at];
    const state = shopState(memory, item, this.heroLevel);
    if (item.weapon && item.upgrade) this.drawUpgrade(view, item, state === 'owned', text);
    else if (item.weapon) {
      const weapon = cleanWeapon(item.weapon);
      const top = 322;
      view.add(this.add.rectangle(x, top, w, 94, 0x120e24, 0.86).setOrigin(0).setStrokeStyle(1, 0x8ff0ff, 0.8));
      text(x + w / 2, top + 16, weapon.text, 13, '#fff4d6').setOrigin(0.5);
      Object.entries(weaponBars(weapon)).forEach(([name, value], i) => {
        const y = top + 40 + i * 19;
        text(x + 14, y, name, 13, '#c9c0d8');
        view.add(this.add.rectangle(x + 84, y, w - 100, 8, 0xffffff, 0.12).setOrigin(0, 0.5));
        view.add(this.add.rectangle(x + 84, y, (w - 100) * value, 8, 0xffd860).setOrigin(0, 0.5));
      });
    }

    // the big button
    const [label, colour] = {
      ok: [item.upgrade ? 'UPGRADE' : 'BUY', 0x4ab8e0],
      owned: [item.weapon ? 'USE IT' : 'WEAR IT', 0x5aba78],
      poor: [memory.itemCount('gold') < (item.price.gold ?? 0) ? 'Not enough gold' : 'Not enough diamonds', 0x6a6478],
      needs: [item.upgrade ? `You must be level ${item.upgrade.hero}` : 'Buy the outfit first', 0x6a6478],
    }[state] as [string, number];
    const button = this.add.rectangle(x + w / 2, 452, w, 60, colour).setStrokeStyle(3, state === 'ok' || state === 'owned' ? 0xffffff : 0x9a92ac).setInteractive({ useHandCursor: true });
    button.on('pointerdown', () => this.pay());
    view.add(button);
    text(x + w / 2, 452, label, label.length > 8 ? 20 : 28, '#120e24').setOrigin(0.5);
    const close = text(x + w / 2, 506, '◀  Back to my hero', 16, '#fff4d6').setOrigin(0.5).setPadding(16, 8, 16, 8).setInteractive({ useHandCursor: true });
    close.setShadow(0, 2, '#07061a', 4, true, true);
    close.on('pointerdown', () => this.leaveMarket());
  }

  /** What the next level gives, and its price. */
  private drawUpgrade(
    view: Phaser.GameObjects.Container,
    item: ShopItem,
    best: boolean,
    text: (x: number, y: number, s: string, size: number, color: string) => Phaser.GameObjects.Text,
  ): void {
    const { x, w } = PANEL;
    const top = 322;
    const weapon = cleanWeapon(item.weapon);
    const to = item.upgrade!.to;
    const strength = statsFor(this.heroLevel, playerGuild(memory)?.id ?? null, playerGuild(memory)?.rank ?? 0).strength + blessings(memory).strength;
    const hits = (level: number) => (1000 / weaponCooldown(weapon, level)).toFixed(1);
    const damage = (level: number) => String(weaponDamage(weapon, strength, level));
    view.add(this.add.rectangle(x, top, w, 94, 0x120e24, 0.86).setOrigin(0).setStrokeStyle(1, 0x8ff0ff, 0.8));
    text(x + w / 2, top + 16, best ? 'As good as it can be!' : `Level ${to - 1}  ▶  level ${to}`, 15, '#ffd860').setOrigin(0.5);
    ([['Damage', damage], ['Hits per second', hits]] as const).forEach(([name, of], i) => {
      const y = top + 38 + i * 18;
      text(x + 14, y, name, 13, '#c9c0d8');
      text(x + w - 14, y, best ? of(to) : `${of(to - 1)}  ▶  ${of(to)}`, 14, '#7be09a').setOrigin(1, 0.5);
    });
    const y = top + 78;
    if (best) {
      const awake = awakeLevel(memory, weapon.id, this.heroLevel);
      if (awake < to) text(x + w / 2, y, levelText(memory, weapon.id, this.heroLevel), 13, '#fff4d6').setOrigin(0.5);
      return;
    }
    text(x + 14, y, 'Price', 13, '#c9c0d8');
    let right = x + w - 14;
    for (const kind of ['diamond', 'gold'] as const) {
      const n = item.price[kind];
      if (!n) continue;
      view.add(this.add.image(right - 7, y, 'item_icons', kind).setScale(2));
      const t = text(right - 20, y, String(n), 15, memory.itemCount(kind) < n ? '#ff9a8a' : kind === 'gold' ? '#ffe680' : '#8ff0ff').setOrigin(1, 0.5);
      right -= 36 + t.width;
    }
  }

  /** Buy what the hero is trying on, or wear it when it is already yours. */
  private pay(): void {
    if (this.leaving || !this.shop) return;
    const item = this.shop.items[this.shop.at];
    const state = shopState(memory, item, this.heroLevel);
    if (state === 'poor' || state === 'needs') {
      sound.sfx('hurt');
      const outfit = item.needs && outfitOf({ set: item.needs, dye: 0 }).name;
      if (state === 'needs' && item.upgrade) this.say(`I am still too small for that!\nLevel ${item.upgrade.hero} will do it.`, 2400);
      else this.say(state === 'needs' ? `This colour is for the ${outfit}.` : 'Let us earn a little more first!', 2200);
      return;
    }
    const bought = state === 'ok' && buy(memory, item, this.heroLevel);
    // (making another weapon stronger does not take it in your hand)
    if (item.weapon && !(item.upgrade && bought)) holdWeapon(memory, item.weapon);
    if (item.worn) putOn(memory, heroId(), item.worn);
    if (item.outfit !== undefined) {
      this.look.outfit = item.outfit;
      saveLook(memory, this.look);
    }
    this.save();
    this.countMoney();
    if (bought) {
      sound.sfx('quest');
      this.stage?.face(true);
      // (the hero pose holds the weapon up)
      this.stage?.strike(item.weapon ? 'hero' : 'cheer', 2.2);
      if (item.upgrade) this.say(`${item.name}: level ${item.upgrade.to}!`, 2400);
      else this.say(item.weapon === 'carp' ? 'It smells... powerful!' : 'I love it! Thank you!', 2400);
    } else sound.sfx('confirm');
    if (bought && item.upgrade) this.shop.items = upgradeMarket(memory);
    if (state === 'owned') this.leaveMarket();
    else this.drawMarket();
  }

  /** Clothes and money are part of the save. (A new life is saved when it begins.) */
  private save(): void {
    if (this.mode !== 'continue') return;
    const save = readSave();
    if (save) writeSave(save.player, memory.toJSON());
  }

  // ------------------------------------------------------------ play

  private drawPlay(): void {
    const { x, w } = PANEL;
    this.marketBox = this.add.rectangle(0, 0, w, 46, 0x1c3a5a, 0.92).setInteractive({ useHandCursor: true });
    this.marketBox.on('pointerdown', () => this.enterMarket());
    this.marketButton = this.add.container(x + w / 2, 358, [
      this.marketBox,
      this.add.image(-70, 0, 'item_icons', 'diamond').setScale(3),
      this.add.text(12, 0, 'Market', { fontFamily: FONT, fontSize: '21px', color: '#d8fbff' }).setOrigin(0.5),
    ]);
    this.playBox = this.add.rectangle(0, 0, w, 76, 0xe8a030).setStrokeStyle(4, 0xffffff).setInteractive({ useHandCursor: true });
    const text = this.add.text(0, 0, 'PLAY', { fontFamily: FONT, fontSize: '38px', fontStyle: 'bold', color: '#2a1408' }).setOrigin(0.5);
    this.play = this.add.container(x + w / 2, 452, [this.playBox, text]);
    this.drawWardrobe();
    this.playBox.on('pointerdown', () => this.leave('play'));
    this.tweens.add({ targets: this.play, scale: 1.04, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private leave(to: 'play' | 'back'): void {
    if (this.leaving) return;
    this.leaving = true;
    sound.sfx('confirm');
    this.save();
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
    const confirm = code === 'Enter' || code === 'NumpadEnter' || code === 'Space' || code === 'KeyE';
    if (this.shop) {
      if (code === 'Escape') this.leaveMarket();
      else if (code === 'ArrowUp' || code === 'ArrowDown') {
        sound.sfx('select');
        this.tryOn(this.shop.at + (code === 'ArrowDown' ? 1 : -1));
      } else if (code === 'ArrowLeft' || code === 'ArrowRight') {
        sound.sfx('select');
        this.openTab(TABS[(TABS.indexOf(this.shop.tab) + (code === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]);
      } else if (confirm) this.pay();
      return;
    }
    if (code === 'KeyC') return this.chest.open();
    if (code === 'KeyL') return this.dance();
    if (code === 'Escape' && this.chest.showing) return this.chest.dismiss();
    if (code === 'Escape') return this.leave('back');
    if (code === 'ArrowUp' || code === 'ArrowDown') {
      this.selected = (this.selected + (code === 'ArrowDown' ? 1 : PLAY)) % (PLAY + 1);
      sound.sfx('select');
      this.drawWardrobe();
    } else if ((code === 'ArrowLeft' || code === 'ArrowRight') && this.selected < MARKET) {
      this.step(this.selected, code === 'ArrowRight' ? 1 : -1);
    } else if (confirm) {
      if (this.selected === MARKET) this.enterMarket();
      else this.leave('play');
    }
  }

  /** The hero answers when you tap them. */
  private greet(): void {
    if (this.leaving) return;
    // one time out of two, a dance
    if (this.lineNo++ % 2) return this.dance();
    const [pose, line] = LINES[(this.lineNo >> 1) % LINES.length];
    this.perform(pose, line, 2.2);
  }

  /** The next dance you own (not the simple moves: LINES has those). */
  private dance(): void {
    const dances = emotesOwned(memory).slice(3);
    const e = dances[this.danceNo++ % dances.length];
    this.perform(e.id, e.line, 3.6);
  }

  private perform(pose: Pose, line: string, seconds: number): void {
    this.stage?.face(true);
    this.flatYaw = 0;
    this.stage?.strike(pose, seconds);
    sound.sfx('select');
    this.say(line, seconds * 1000 - 400);
  }

  /** What was in the daily chest. */
  private won(prize: Prize): void {
    this.save();
    this.time.delayedCall(550, () => {
      this.countMoney();
      this.drawWardrobe();
      const e = EMOTES.find((o) => o.id === prize.emote);
      this.stage?.face(true);
      this.stage?.strike(e?.id ?? 'cheer', e ? 6 : 2.6);
    });
  }

  private say(line: string, ms: number): void {
    this.bubble.setText(line).setVisible(true).setAlpha(1);
    this.tweens.killTweensOf(this.bubble);
    this.tweens.add({ targets: this.bubble, alpha: 0, delay: ms, duration: 400 });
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
    this.chest.show(!this.shop && (this.stage?.zoom ?? 0) < 0.3);
    if (this.stage) {
      const trying = this.shop?.items[this.shop.at].worn;
      this.stage.draw(dt, this.shownLook(), this.shownWeapon(), awakeLevel(memory, this.shownWeapon().id, this.heroLevel), trying);
      const worn = trying ?? (animeOn() ? wornBy(memory, heroId()) : null);
      const clothes = worn ? clothesState(worn.set) : 'ready';
      this.caption.setText(
        !this.stage.waiting
          ? clothes === 'loading' ? 'The clothes are on the way...' : clothes === 'failed' ? 'These clothes could not be downloaded.\nCheck your internet.' : ''
          : heroFailed() ? 'Your hero could not be downloaded.\nYou can still play as Classic.' : 'Your hero is getting dressed...',
      );
    } else if (this.flat) {
      this.flatWeapon?.setFrame(this.shownWeapon().id);
      // the pixel hero has four sides
      const side = ((Math.round(this.flatYaw / (Math.PI / 2)) % 4) + 4) % 4;
      this.flat.setFlipX(side === 3).play(`${this.flat.texture.key}-walk-${['down', 'side', 'up', 'side'][side]}`, true);
    }
  }
}
