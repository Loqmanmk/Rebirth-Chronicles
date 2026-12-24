import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { memory } from '../story/memory';
import { canCook, cook, currentMeal, recipeCost, RECIPES, type Recipe } from '../systems/cooking';
import { fishCount } from '../systems/fishing';

const FONT = 'Georgia, "Times New Roman", serif';
const ROW_H = 46;

/** A cooking pot: choose a recipe, eat at once. */
export class CookPanel {
  open = false;
  private container: Phaser.GameObjects.Container;
  private names: Phaser.GameObjects.Text[] = [];
  private costs: Phaser.GameObjects.Text[] = [];
  private cursor: Phaser.GameObjects.Text;
  private info: Phaser.GameObjects.Text;
  private selected = 0;
  private openedAt = 0;

  constructor(
    private scene: Phaser.Scene,
    private onCook: (r: Recipe) => void,
  ) {
    const W = 640;
    const H = 96 + RECIPES.length * ROW_H;
    const { width, height } = scene.scale;
    const bg = scene.add.rectangle(0, 0, W, H, 0x1a1420, 0.96).setOrigin(0).setStrokeStyle(2, 0xc9a64a).setInteractive();
    const title = scene.add.text(W / 2, 12, 'Cooking Pot', { fontFamily: FONT, fontSize: '20px', color: '#ffd860' }).setOrigin(0.5, 0);
    const parts: Phaser.GameObjects.GameObject[] = [bg, title];
    RECIPES.forEach((_r, i) => {
      const y = 48 + i * ROW_H;
      const name = scene.add.text(44, y, '', { fontFamily: FONT, fontSize: '16px', color: '#fff4d6' }).setInteractive();
      // tap once to choose, tap again to cook
      name.on('pointerdown', () => {
        if (!this.open) return;
        if (this.selected === i) this.make();
        else this.move(i - this.selected);
      });
      const cost = scene.add.text(44, y + 20, '', { fontFamily: FONT, fontSize: '13px', color: '#8d8d99' });
      this.names.push(name);
      this.costs.push(cost);
      parts.push(name, cost);
    });
    this.cursor = scene.add.text(20, 48, '▶', { fontFamily: FONT, fontSize: '16px', color: '#ffd860' });
    this.info = scene.add.text(20, H - 32, '', { fontFamily: FONT, fontSize: '13px', color: '#ffd860' });
    const help = scene.add
      .text(W - 20, H - 32, 'E: cook    Esc: close', { fontFamily: FONT, fontSize: '13px', color: '#8d8d99' })
      .setOrigin(1, 0)
      .setInteractive();
    help.on('pointerdown', () => this.close());
    parts.push(this.cursor, this.info, help);
    this.container = scene.add.container((width - W) / 2, (height - H) / 2, parts).setDepth(120).setVisible(false);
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
    else if (code === 'KeyE' || code === 'Enter' || code === 'Space') this.make();
    else if (code === 'Escape') this.close();
  }

  private move(d: number): void {
    this.selected = (this.selected + d + RECIPES.length) % RECIPES.length;
    sound.sfx('select');
    this.refresh();
  }

  private make(): void {
    const r = RECIPES[this.selected];
    if (!cook(memory, r)) {
      sound.sfx('hurt');
      this.scene.game.events.emit('toast', `You need ${recipeCost(r)} for that.`);
      return;
    }
    this.onCook(r);
    this.refresh();
  }

  private refresh(): void {
    RECIPES.forEach((r, i) => {
      const ready = canCook(memory, r);
      this.names[i].setText(`${r.name}  ·  ${r.text}`).setColor(ready ? '#fff4d6' : '#8d8d99');
      this.costs[i].setText('Needs: ' + recipeCost(r)).setColor(ready ? '#7be09a' : '#6d6d7a');
    });
    this.cursor.setY(48 + this.selected * ROW_H);
    const meal = currentMeal(memory);
    const fish = `Fish: ${fishCount(memory, 0)} common, ${fishCount(memory, 1)} uncommon, ${fishCount(memory, 2)} rare`;
    this.info.setText(fish + (meal ? `      Meal: ${meal.recipe.name} (${meal.minutes} min left)` : ''));
  }
}
