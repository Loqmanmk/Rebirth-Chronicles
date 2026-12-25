import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { GEAR, ITEMS, ITEM_ORDER, costText, equipped, type Gear, type Slot } from '../items/items';
import { heldWeapon, levelText } from '../items/weapons';
import { memory } from '../story/memory';
import { currentMeal } from '../systems/cooking';
import { fishCount } from '../systems/fishing';

const FONT = 'Georgia, "Times New Roman", serif';
const SLOT_NAMES: Record<Slot, string> = { weapon: 'Forged blade', armor: 'Armour', charm: 'Charm' };
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

/** Shared look of both panels. */
function panelBox(scene: Phaser.Scene, w: number, h: number, title: string) {
  const bg = scene.add.rectangle(0, 0, w, h, 0x1a1420, 0.95).setOrigin(0).setStrokeStyle(2, 0xc9a64a);
  const head = scene.add
    .text(w / 2, 12, title, { fontFamily: FONT, fontSize: '20px', color: '#ffd860' })
    .setOrigin(0.5, 0);
  return [bg, head];
}

// ------------------------------------------------------------ inventory

/** I: what you carry (materials, gold) and what you wear. */
export class InventoryPanel {
  open = false;
  private container: Phaser.GameObjects.Container;
  private rows: Phaser.GameObjects.Text[] = [];
  private gearText: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene) {
    const W = 420;
    const H = 374;
    const { width, height } = scene.scale;
    const parts: Phaser.GameObjects.GameObject[] = panelBox(scene, W, H, 'Bag');
    ITEM_ORDER.forEach((id, i) => {
      const y = 50 + i * 22;
      parts.push(scene.add.image(28, y + 8, 'item_icons', id).setScale(2));
      const t = scene.add.text(44, y, '', { fontFamily: FONT, fontSize: '15px', color: '#fff4d6' });
      this.rows.push(t);
      parts.push(t);
    });
    parts.push(
      scene.add.text(230, 50, 'Worn', { fontFamily: FONT, fontSize: '16px', color: '#ffd860' }),
    );
    this.gearText = scene.add.text(230, 76, '', {
      fontFamily: FONT,
      fontSize: '14px',
      color: '#fff4d6',
      lineSpacing: 4,
      wordWrap: { width: 175 },
    });
    parts.push(this.gearText);
    parts.push(
      scene.add
        .text(W / 2, H - 22, 'I or Esc: close', { fontFamily: FONT, fontSize: '13px', color: '#8d8d99' })
        .setOrigin(0.5, 0),
    );
    this.container = scene.add
      .container((width - W) / 2, (height - H) / 2, parts)
      .setDepth(120)
      .setVisible(false);
    (parts[0] as Phaser.GameObjects.Rectangle).setInteractive().on('pointerdown', () => this.close());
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

  refresh(): void {
    ITEM_ORDER.forEach((id, i) => {
      const n = memory.itemCount(id);
      this.rows[i].setText(`${ITEMS[id].plural}: ${n}`);
      this.rows[i].setAlpha(n > 0 ? 1 : 0.4);
    });
    const worn = equipped(memory);
    const meal = currentMeal(memory);
    const hand = heldWeapon(memory);
    this.gearText.setText(
      `In your hand: ${hand.name}\n${levelText(memory, hand.id, (this.scene.registry.get('level') as number | undefined) ?? 1)}\n\n` +
      (['weapon', 'armor', 'charm'] as Slot[])
        .map((slot) => {
          const g = worn[slot];
          return `${SLOT_NAMES[slot]}: ${g ? `${g.name}\n  (${g.text})` : 'nothing yet'}`;
        })
        .join('\n') +
        `\n\nFish: ${fishCount(memory)}` +
        (meal ? `\nMeal: ${meal.recipe.name}\n  (${meal.minutes} min left)` : ''),
    );
  }
}

// ------------------------------------------------------------ crafting

const ROW_H = 26;

/** The workbench at your homestead: turn materials into equipment. */
export class CraftPanel {
  open = false;
  private container: Phaser.GameObjects.Container;
  private names: Phaser.GameObjects.Text[] = [];
  private costs: Phaser.GameObjects.Text[] = [];
  private cursor: Phaser.GameObjects.Text;
  private goldText: Phaser.GameObjects.Text;
  private selected = 0;
  private openedAt = 0;

  constructor(
    private scene: Phaser.Scene,
    private onCraft: (gear: Gear) => void,
  ) {
    const W = 780;
    const H = 420;
    const { width, height } = scene.scale;
    const parts: Phaser.GameObjects.GameObject[] = panelBox(scene, W, H, 'Workbench');
    GEAR.forEach((_g, i: number) => {
      const y = 48 + i * ROW_H;
      const name = scene.add.text(40, y, '', { fontFamily: FONT, fontSize: '15px', color: '#fff4d6' }).setInteractive();
      // tap once to choose, tap again to craft
      name.on('pointerdown', () => {
        if (!this.open) return;
        if (this.selected === i) this.craft();
        else this.move(i - this.selected);
      });
      const cost = scene.add.text(W - 20, y + 1, '', { fontFamily: FONT, fontSize: '13px', color: '#8d8d99' }).setOrigin(1, 0);
      this.names.push(name);
      this.costs.push(cost);
      parts.push(name, cost);
    });
    this.cursor = scene.add.text(18, 48, '▶', { fontFamily: FONT, fontSize: '15px', color: '#ffd860' });
    this.goldText = scene.add.text(20, H - 30, '', { fontFamily: FONT, fontSize: '14px', color: '#ffd860' });
    parts.push(
      this.cursor,
      this.goldText,
      scene.add
        .text(W - 20, H - 30, 'Up/Down: choose    E or Enter: craft    Esc: close', {
          fontFamily: FONT,
          fontSize: '13px',
          color: '#8d8d99',
        })
        .setOrigin(1, 0),
    );
    this.container = scene.add
      .container((width - W) / 2, (height - H) / 2, parts)
      .setDepth(120)
      .setVisible(false);

    scene.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e.code));
  }

  show(): void {
    this.open = true;
    this.openedAt = this.scene.time.now;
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

  private onKey(code: string): void {
    if (!this.open || this.scene.time.now - this.openedAt < 200) return;
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'KeyZ') this.move(-1);
    else if (code === 'ArrowDown' || code === 'KeyS') this.move(1);
    else if (code === 'KeyE' || code === 'Enter' || code === 'Space') this.craft();
    else if (code === 'Escape') this.close();
  }

  private move(d: number): void {
    this.selected = (this.selected + d + GEAR.length) % GEAR.length;
    sound.sfx('select');
    this.refresh();
  }

  /** What is the state of this recipe? */
  private status(g: Gear): 'worn' | 'better' | 'ready' | 'missing' {
    const worn = equipped(memory)[g.slot];
    if (worn?.id === g.id) return 'worn';
    if (worn && worn.tier > g.tier) return 'better';
    return memory.canPay(g.cost) ? 'ready' : 'missing';
  }

  private craft(): void {
    const g = GEAR[this.selected];
    const st = this.status(g);
    if (st !== 'ready') {
      sound.sfx('hurt');
      this.scene.game.events.emit(
        'toast',
        st === 'missing' ? `Not enough materials for the ${g.name}.` : `You already wear something as good.`,
      );
      return;
    }
    memory.pay(g.cost);
    memory.set(`gear_${g.slot}`, g.id);
    memory.set(`crafted_${g.id}`);
    this.onCraft(g);
    this.refresh();
  }

  refresh(): void {
    GEAR.forEach((g, i) => {
      const st = this.status(g);
      const tag = st === 'worn' ? '  (worn)' : st === 'better' ? '  (you wear better)' : '';
      this.names[i].setText(`${g.name}  ·  ${SLOT_NAMES[g.slot]}  ·  ${g.text}${tag}`);
      this.names[i].setColor(st === 'worn' ? '#7be09a' : st === 'ready' ? '#fff4d6' : '#8d8d99');
      this.costs[i].setText(costText(g.cost));
      this.costs[i].setColor(st === 'ready' ? '#ffd860' : '#6d6d7a');
    });
    this.cursor.setY(48 + this.selected * ROW_H);
    this.goldText.setText(`Gold: ${memory.itemCount('gold')}`);
  }
}

/** colour of an item, for labels */
export function itemColor(id: keyof typeof ITEMS): string {
  return hex(ITEMS[id].color);
}
