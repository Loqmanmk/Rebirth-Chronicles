import Phaser from 'phaser';
import { LEVEL_NAMES, sound } from '../audio/sound';
import { arrowEnabled, setArrowEnabled } from './ObjectiveMarker';
import { setUse3D, use3D } from '../three/World3D';
import { changeHero, heroChoice } from '../three/animeHero';
import { coop } from '../online/coop';

const FONT = 'Georgia, "Times New Roman", serif';

const CONTROLS = [
  ['Move', 'Arrows / WASD / ZQSD'],
  ['Run', 'Shift'],
  ['Attack', 'Space or J'],
  ['Change weapon', 'X'],
  ['Cast spell', 'K or F'],
  ['Choose spell', '1-5, or R for the next'],
  ['Talk / confirm / fish / cook', 'E'],
  ['Friends: gifts, side missions', 'T'],
  ['Your pet', 'P'],
  ['Decorate your Homestead', 'B'],
  ['Guild technique', 'G'],
  ['Bag', 'I'],
  ['Journey: goals, friends, secrets', 'H'],
  ['Photo mode', 'V'],
  ['Play with a friend / quick words', 'O / 6-0'],
  ['Stats', 'C'],
  ['World map', 'Tab'],
  ['Music / sounds on-off', 'M / N'],
  ['Pause menu', 'Esc'],
];

type Item = 'resume' | 'progress' | 'market' | 'coop' | 'music' | 'sfx' | 'arrow' | 'view' | 'hero' | 'controls' | 'title';

/**
 * Esc: pause the game. Resume, volume levels, the list of controls,
 * or save and go back to the title screen.
 */
export class PauseMenu {
  open = false;
  private container: Phaser.GameObjects.Container;
  private controls: Phaser.GameObjects.Container;
  private texts: Phaser.GameObjects.Text[] = [];
  private heroTimer = 0;
  private items: Item[] = ['resume', 'progress', 'market', 'coop', 'music', 'sfx', 'arrow', 'view', 'hero', 'controls', 'title'];
  private selected = 0;
  private showingControls = false;
  private still = false;

  constructor(
    private scene: Phaser.Scene,
    private onTitle: () => void,
    private onMarket: () => void,
  ) {
    const { width, height } = scene.scale;
    const W = 380;
    const H = 492;
    const dim = scene.add.rectangle(0, 0, width, height, 0x07061a, 0.55).setOrigin(0);
    const bg = scene.add
      .rectangle((width - W) / 2, (height - H) / 2, W, H, 0x1a1420, 0.96)
      .setOrigin(0)
      .setStrokeStyle(2, 0xc9a64a);
    const title = scene.add
      .text(width / 2, (height - H) / 2 + 18, 'Paused', { fontFamily: FONT, fontSize: '26px', color: '#ffd860' })
      .setOrigin(0.5, 0);
    this.texts = this.items.map((_, i) => {
      const t = scene.add
        .text(width / 2, (height - H) / 2 + 68 + i * 36, '', { fontFamily: FONT, fontSize: '19px', color: '#c8c8d4' })
        .setOrigin(0.5, 0)
        .setInteractive();
      t.on('pointerdown', () => {
        if (!this.open || this.showingControls) return;
        this.selected = i;
        this.confirm(this.items[i]);
      });
      return t;
    });
    const help = scene.add
      .text(width / 2, (height + H) / 2 - 26, 'Up/Down: choose   Left/Right: volume   E: confirm   Esc: resume', {
        fontFamily: FONT,
        fontSize: '12px',
        color: '#8d8d99',
      })
      .setOrigin(0.5, 0);
    this.container = scene.add.container(0, 0, [dim, bg, title, ...this.texts, help]).setDepth(200).setVisible(false);

    // the controls page
    const cW = 460;
    const cH = 524;
    const cBg = scene.add
      .rectangle((width - cW) / 2, (height - cH) / 2, cW, cH, 0x1a1420, 0.98)
      .setOrigin(0)
      .setStrokeStyle(2, 0xc9a64a);
    const cTitle = scene.add
      .text(width / 2, (height - cH) / 2 + 14, 'Controls', { fontFamily: FONT, fontSize: '22px', color: '#ffd860' })
      .setOrigin(0.5, 0);
    const rows = CONTROLS.flatMap(([what, key], i) => {
      const y = (height - cH) / 2 + 50 + i * 23.2;
      return [
        scene.add.text((width - cW) / 2 + 30, y, what, { fontFamily: FONT, fontSize: '16px', color: '#fff4d6' }),
        scene.add
          .text((width + cW) / 2 - 30, y, key, { fontFamily: FONT, fontSize: '16px', color: '#ffd860' })
          .setOrigin(1, 0),
      ];
    });
    const cHelp = scene.add
      .text(width / 2, (height + cH) / 2 - 26, 'E or Esc: back', { fontFamily: FONT, fontSize: '12px', color: '#8d8d99' })
      .setOrigin(0.5, 0);
    cBg.setInteractive().on('pointerdown', () => this.hideControls());
    this.controls = scene.add.container(0, 0, [cBg, cTitle, ...rows, cHelp]).setDepth(201).setVisible(false);

    scene.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e.code));
  }

  show(): void {
    this.open = true;
    this.selected = 0;
    this.showingControls = false;
    this.draw();
    this.container.setVisible(true);
    // with a friend the world cannot stop: you only stand still (and nothing hurts you)
    this.still = coop.connected;
    if (this.still) this.scene.game.events.emit('player-busy', true);
    else this.scene.scene.pause('World');
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.container.setVisible(false);
    this.controls.setVisible(false);
    this.goOn();
  }

  private goOn(): void {
    if (this.still) this.scene.game.events.emit('player-busy', false);
    else this.scene.scene.resume('World');
  }

  private label(item: Item): string {
    switch (item) {
      case 'resume':
        return 'Resume';
      case 'progress':
        return 'Achievements and daily quests';
      case 'market':
        return 'Market: clothes, weapons, hats';
      case 'coop':
        return coop.connected ? `Playing with ${coop.friend?.name}` : 'Play with a friend';
      case 'music':
        return `Music:  ◀ ${LEVEL_NAMES[sound.musicLevel]} ▶`;
      case 'sfx':
        return `Sound effects:  ◀ ${LEVEL_NAMES[sound.sfxLevel]} ▶`;
      case 'arrow':
        return `Objective arrow:  ${arrowEnabled() ? 'On' : 'Off'}`;
      case 'view':
        return `View:  ${use3D() ? '3D' : '2D (classic)'}`;
      case 'hero':
        return use3D() ? `Hero:  ◀ ${heroChoice()} ▶` : 'Hero:  Classic (anime needs 3D)';
      case 'controls':
        return 'Controls';
      case 'title':
        return 'Save and return to title';
    }
  }

  private draw(): void {
    this.texts.forEach((t, i) => {
      const active = i === this.selected;
      t.setText((active ? '▶  ' : '') + this.label(this.items[i]));
      t.setColor(active ? '#ffd860' : '#c8c8d4');
    });
  }

  /** Escape is handled by the UI scene (it also closes the bag, the workbench...). */
  private onKey(code: string): void {
    if (!this.open || code === 'Escape') return;
    if (this.showingControls) {
      if (code === 'KeyE' || code === 'Enter' || code === 'Space') this.hideControls();
      return;
    }
    const item = this.items[this.selected];
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'KeyZ') this.move(-1);
    else if (code === 'ArrowDown' || code === 'KeyS') this.move(1);
    else if (code === 'ArrowLeft' || code === 'KeyA' || code === 'KeyQ') this.volume(item, -1);
    else if (code === 'ArrowRight' || code === 'KeyD') this.volume(item, 1);
    else if (code === 'KeyE' || code === 'Enter' || code === 'Space') this.confirm(item);
  }

  /** Esc: back from the controls page, or resume. */
  back(): void {
    if (this.showingControls) this.hideControls();
    else this.close();
  }

  private move(d: number): void {
    this.selected = (this.selected + d + this.items.length) % this.items.length;
    sound.sfx('select');
    this.draw();
  }

  private volume(item: Item, d: number): void {
    if (item === 'music') sound.setMusicLevel(sound.musicLevel + d);
    else if (item === 'sfx') sound.setSfxLevel(sound.sfxLevel + d);
    else if (item === 'arrow') setArrowEnabled(!arrowEnabled());
    else if (item === 'hero') {
      if (!use3D()) return;
      changeHero(d);
      // tell the co-op friend, once the choice is made
      window.clearTimeout(this.heroTimer);
      this.heroTimer = window.setTimeout(() => coop.introduce(), 800);
    } else if (item === 'view') {
      // switching the view reloads the map from the save
      setUse3D(!use3D());
      this.open = false;
      this.container.setVisible(false);
      this.goOn();
      this.scene.game.events.emit('view-changed');
      return;
    } else return;
    sound.sfx('select');
    this.draw();
  }

  private confirm(item: Item): void {
    sound.sfx('confirm');
    if (item === 'resume') this.close();
    else if (item === 'progress') {
      this.close();
      this.scene.game.events.emit('open-progress');
    }
    else if (item === 'market') {
      this.open = false;
      this.onMarket();
    }
    else if (item === 'coop') {
      this.close();
      this.scene.game.events.emit('open-coop');
    }
    else if (item === 'music') this.volume('music', sound.musicLevel >= 3 ? -3 : 1);
    else if (item === 'sfx') this.volume('sfx', sound.sfxLevel >= 3 ? -3 : 1);
    else if (item === 'arrow') this.volume('arrow', 1);
    else if (item === 'view') this.volume('view', 1);
    else if (item === 'hero') this.volume('hero', 1);
    else if (item === 'controls') {
      this.showingControls = true;
      this.controls.setVisible(true);
    } else if (item === 'title') {
      this.open = false;
      this.onTitle();
    }
  }

  private hideControls(): void {
    this.showingControls = false;
    this.controls.setVisible(false);
  }
}
