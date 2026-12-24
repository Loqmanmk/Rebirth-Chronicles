import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { consume, touch } from '../input/touch';
import { memory } from '../story/memory';
import { CATEGORIES, cosyText, decorUnlocked, type DecorDef } from '../systems/decor';
import type { DecorInfo } from '../world/HomeDecor';

const FONT = 'Georgia, "Times New Roman", serif';
const ROWS = 7;
const ROW_H = 30;

type Mode = 'off' | 'list' | 'placing';

/**
 * B at your Homestead: choose a decoration from the list, then place it on the ground.
 * List:    Up / Down, Left / Right (kinds), E choose, Esc leave.
 * Placing: arrows move, E place, X pick up, B or Esc back to the list.
 */
export class DecorPanel {
  private mode: Mode = 'off';
  private list: Phaser.GameObjects.Container;
  private rows: Phaser.GameObjects.Text[] = [];
  private prices: Phaser.GameObjects.Text[] = [];
  private icons: Phaser.GameObjects.Image[] = [];
  private kind: Phaser.GameObjects.Text;
  private cursor: Phaser.GameObjects.Text;
  private info: Phaser.GameObjects.Text;

  private bar: Phaser.GameObjects.Container;
  private barText: Phaser.GameObjects.Text;
  private barHint: Phaser.GameObjects.Text;

  private page = 0;
  private selected = 0;
  private chosen: DecorDef = CATEGORIES[0].items[0];
  private changedAt = 0;
  private keys: Record<string, Phaser.Input.Keyboard.Key>;
  /** when a held arrow moves the cursor again */
  private nextMoveAt = 0;
  private lastDir = '';

  constructor(private scene: Phaser.Scene) {
    const { width, height } = scene.scale;
    const W = 560;
    const H = 140 + ROWS * ROW_H;
    const bg = scene.add.rectangle(0, 0, W, H, 0x1a1420, 0.96).setOrigin(0).setStrokeStyle(2, 0xc9a64a).setInteractive();
    const text = (x: number, y: number, size: number, color: string, value = '') =>
      scene.add.text(x, y, value, { fontFamily: FONT, fontSize: size + 'px', color });
    const title = text(W / 2, 12, 20, '#ffd860', 'Decorate your Homestead').setOrigin(0.5, 0);
    this.kind = text(W / 2, 44, 17, '#fff4d6').setOrigin(0.5, 0);
    const prev = text(120, 42, 20, '#ffd860', '◀').setInteractive({ useHandCursor: true });
    const next = text(W - 140, 42, 20, '#ffd860', '▶').setInteractive({ useHandCursor: true });
    prev.on('pointerdown', () => this.turn(-1));
    next.on('pointerdown', () => this.turn(1));
    const parts: Phaser.GameObjects.GameObject[] = [bg, title, this.kind, prev, next];
    for (let i = 0; i < ROWS; i++) {
      const y = 78 + i * ROW_H;
      const icon = scene.add.image(58, y + 10, 'bush');
      const row = text(84, y, 16, '#fff4d6').setInteractive();
      // tap once to choose, tap again to place
      row.on('pointerdown', () => {
        if (this.mode !== 'list') return;
        if (this.selected === i) this.confirm();
        else this.select(i);
      });
      const price = text(W - 24, y + 1, 15, '#ffd860').setOrigin(1, 0);
      this.icons.push(icon);
      this.rows.push(row);
      this.prices.push(price);
      parts.push(icon, row, price);
    }
    this.cursor = text(20, 78, 16, '#ffd860', '▶');
    this.info = text(20, H - 52, 14, '#ffd860');
    const help = text(20, H - 28, 13, '#8d8d99', 'Up/Down: choose    Left/Right: kind    E: place it');
    const close = text(W - 24, H - 28, 13, '#8d8d99', 'Esc: finish').setOrigin(1, 0).setInteractive();
    close.on('pointerdown', () => this.close());
    parts.push(this.cursor, this.info, help, close);
    this.list = scene.add.container((width - W) / 2, (height - H) / 2, parts).setDepth(120).setVisible(false);

    // the bar while placing
    const BW = 640;
    const barBg = scene.add.rectangle(0, 0, BW, 74, 0x1a1420, 0.92).setOrigin(0).setStrokeStyle(2, 0xc9a64a);
    this.barText = text(16, 10, 16, '#fff4d6');
    this.barHint = text(16, 42, 13, '#8d8d99', 'Arrows: move');
    const button = (x: number, label: string, act: () => void) => {
      const b = text(x, 40, 15, '#ffd860', label).setInteractive({ useHandCursor: true });
      b.on('pointerdown', act);
      return b;
    };
    this.bar = scene.add
      .container((width - BW) / 2, height - 86, [
        barBg,
        this.barText,
        this.barHint,
        button(150, '[E] Place', () => this.act('decor-put')),
        button(270, '[X] Pick up / clear', () => this.act('decor-pick')),
        button(470, '[B] Back to the list', () => this.showList()),
      ])
      .setDepth(110)
      .setVisible(false);

    this.keys = scene.input.keyboard!.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,Z,Q') as Record<string, Phaser.Input.Keyboard.Key>;
    scene.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e.code));
    const onInfo = (i: DecorInfo) => this.drawBar(i);
    scene.game.events.on('decor-info', onInfo);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.game.events.off('decor-info', onInfo));
  }

  get open(): boolean {
    return this.mode !== 'off';
  }

  show(): void {
    if (this.open) return;
    this.scene.game.events.emit('player-busy', true);
    this.showList();
  }

  private showList(): void {
    this.mode = 'list';
    this.changedAt = this.scene.time.now;
    this.bar.setVisible(false);
    this.list.setVisible(true);
    this.scene.game.events.emit('decor-rest');
    this.refresh();
  }

  close(): void {
    if (!this.open) return;
    this.mode = 'off';
    this.list.setVisible(false);
    this.bar.setVisible(false);
    this.scene.game.events.emit('decor-leave');
    this.scene.game.events.emit('player-busy', false);
    this.scene.game.events.emit('request-save');
  }

  /** Esc: from placing back to the list, from the list back to the game */
  back(): void {
    if (this.mode === 'placing') this.showList();
    else this.close();
  }

  private onKey(code: string): void {
    // the key that opened this must not also use it
    if (!this.open || this.scene.time.now - this.changedAt < 150) return;
    const ok = code === 'KeyE' || code === 'Enter' || code === 'Space';
    if (this.mode === 'placing') {
      if (ok) this.act('decor-put');
      else if (code === 'KeyX' || code === 'Delete' || code === 'Backspace') this.act('decor-pick');
      else if (code === 'KeyB') this.showList();
      return;
    }
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'KeyZ') this.select(this.selected - 1);
    else if (code === 'ArrowDown' || code === 'KeyS') this.select(this.selected + 1);
    else if (code === 'ArrowLeft' || code === 'KeyA' || code === 'KeyQ') this.turn(-1);
    else if (code === 'ArrowRight' || code === 'KeyD') this.turn(1);
    else if (ok) this.confirm();
    else if (code === 'KeyB') this.close();
  }

  private act(event: 'decor-put' | 'decor-pick'): void {
    if (this.mode === 'placing') this.scene.game.events.emit(event);
  }

  /** moving the cursor: held arrows and the touch joystick repeat */
  update(): void {
    if (this.mode !== 'placing') return;
    if (consume('talk')) this.act('decor-put');
    if (consume('attack')) this.act('decor-pick');
    const k = this.keys;
    let dx = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown || k.Q.isDown ? 1 : 0);
    let dy = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown || k.Z.isDown ? 1 : 0);
    if (Math.abs(touch.dx) > 0.4) dx = Math.sign(touch.dx);
    if (Math.abs(touch.dy) > 0.4) dy = Math.sign(touch.dy);
    const dir = `${dx},${dy}`;
    const now = this.scene.time.now;
    if (dir === '0,0') {
      this.lastDir = '';
      return;
    }
    if (dir !== this.lastDir) this.nextMoveAt = now;
    if (now < this.nextMoveAt) return;
    this.nextMoveAt = now + (dir === this.lastDir ? 90 : 230);
    this.lastDir = dir;
    this.scene.game.events.emit('decor-move', dx, dy);
  }

  // ---------------------------------------------------------------- the list

  private turn(d: number): void {
    if (this.mode !== 'list') return;
    this.page = (this.page + d + CATEGORIES.length) % CATEGORIES.length;
    this.selected = 0;
    sound.sfx('select');
    this.refresh();
  }

  private select(i: number): void {
    const n = CATEGORIES[this.page].items.length;
    this.selected = (i + n) % n;
    sound.sfx('select');
    this.refresh();
  }

  private confirm(): void {
    const d = CATEGORIES[this.page].items[this.selected];
    if (!decorUnlocked(memory, d)) {
      sound.sfx('hurt');
      this.scene.game.events.emit('toast', `To unlock the ${d.name}: ${d.needsText}.`);
      return;
    }
    sound.sfx('confirm');
    this.chosen = d;
    this.mode = 'placing';
    this.changedAt = this.scene.time.now;
    this.list.setVisible(false);
    this.bar.setVisible(true);
    this.scene.game.events.emit('decor-choose', d.id);
  }

  private refresh(): void {
    const c = CATEGORIES[this.page];
    this.kind.setText(`${c.name}   (${this.page + 1} / ${CATEGORIES.length})`);
    for (let i = 0; i < ROWS; i++) {
      const d = c.items[i];
      this.rows[i].setVisible(Boolean(d));
      this.prices[i].setVisible(Boolean(d));
      this.icons[i].setVisible(Boolean(d));
      if (!d) continue;
      const free = decorUnlocked(memory, d);
      const rich = memory.itemCount('gold') >= d.price;
      this.rows[i].setText(free ? d.name : `${d.name}  (${d.needsText})`).setColor(free ? '#fff4d6' : '#6d6878');
      this.prices[i].setText(`${d.price} gold`).setColor(free && rich ? '#ffd860' : '#8d8d99');
      const icon = this.icons[i].setTexture(d.key, d.frame).setAlpha(free ? 1 : 0.3);
      icon.setScale(Math.min(1.6, 26 / Math.max(icon.width, icon.height)));
    }
    this.cursor.setY(78 + this.selected * ROW_H);
    this.info.setText(`Gold: ${memory.itemCount('gold')}        ${cosyText(memory)}`);
  }

  private drawBar(i: DecorInfo): void {
    const d = this.chosen;
    const what = `${d.name}  -  ${d.price} gold   (you have ${memory.itemCount('gold')})`;
    this.barText.setText(i.problem || what + (i.under ? `      X: ${i.under}` : '')).setColor(i.problem ? '#ff9a9a' : '#fff4d6');
  }
}
