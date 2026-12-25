import { DIAMONDS } from '../items/diamonds';
import Phaser from 'phaser';
import { SOLID_TILES, TILE } from '../art/textures';
import { sound } from '../audio/sound';
import type { Player } from '../entities/Player';
import { ITEMS, type ItemId } from '../items/items';
import { memory } from '../story/memory';
import { activePet, petName } from '../story/pets';
import { TREASURES, treasureFound, treasuresFound, type Treasure } from '../systems/secrets';
import type { WorldMap } from './types';

const DIG_RANGE = 20;
/** the ground starts to glitter */
const GLITTER_RANGE = 52;
/** your pet smells it */
const PET_RANGE = 110;

/** The buried treasure of a map: it only glitters when you are close, and your pet can smell it from farther away. */
export class BuriedTreasure {
  private treasure: Treasure | null;
  private spot = { x: 0, y: 0 };
  private glitter: Phaser.GameObjects.Image | null = null;
  private petTold = false;

  constructor(
    private scene: Phaser.Scene,
    private map: WorldMap,
    private player: Player,
    solids: Phaser.Physics.Arcade.StaticGroup,
  ) {
    this.treasure = TREASURES.find((t) => t.map === map.id && !treasureFound(memory, t)) ?? null;
    if (this.treasure) this.spot = this.place(this.treasure, solids);
  }

  /** the riddle's tile, or the closest free one */
  private place(t: Treasure, solids: Phaser.Physics.Arcade.StaticGroup): { x: number; y: number } {
    let [tx, ty] = t.at;
    if (t.anchor) {
      const a = this.map.npcs.find((n) => n.id === t.anchor || n.key === t.anchor) ?? this.map.objects.find((o) => o.key === t.anchor);
      if (a) {
        tx += Math.floor(a.x / TILE);
        ty += Math.floor((a.y - 1) / TILE);
      }
    }
    const zones = solids.getChildren() as Phaser.GameObjects.Zone[];
    const free = (x: number, y: number) => {
      const g = this.map.ground[y]?.[x];
      if (g === undefined || (SOLID_TILES as readonly number[]).includes(g)) return false;
      const px = x * TILE + TILE / 2;
      const py = y * TILE + TILE / 2;
      return !zones.some((z) => Math.abs(z.x - px) < z.width / 2 + 9 && Math.abs(z.y - py) < z.height / 2 + 9);
    };
    for (let r = 0; r < 6; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !free(tx + dx, ty + dy)) continue;
          return { x: (tx + dx) * TILE + TILE / 2, y: (ty + dy + 1) * TILE - 3 };
        }
      }
    }
    return { x: tx * TILE + TILE / 2, y: (ty + 1) * TILE };
  }

  /** Every frame. True when you stand on it (E digs). */
  update(): boolean {
    if (!this.treasure) return false;
    const p = this.player;
    const d = Phaser.Math.Distance.Between(p.x, p.y + 6, this.spot.x, this.spot.y);
    if (d < PET_RANGE && !this.petTold && !p.busy) {
      const pet = activePet(memory);
      if (pet) {
        this.petTold = true;
        this.scene.game.events.emit('toast', `${petName(memory, pet)} sniffs the ground. Something is buried close by!`);
      }
    }
    if (d < GLITTER_RANGE && !this.glitter) {
      this.glitter = this.scene.add.image(this.spot.x, this.spot.y, 'glitter').setOrigin(0.5, 1).setDepth(this.spot.y);
      this.scene.tweens.add({ targets: this.glitter, alpha: 0.25, duration: 500, yoyo: true, repeat: -1 });
    } else if (d >= GLITTER_RANGE && this.glitter) {
      this.scene.tweens.killTweensOf(this.glitter);
      this.glitter.destroy();
      this.glitter = null;
    }
    return d < DIG_RANGE;
  }

  dig(): void {
    const t = this.treasure;
    if (!t) return;
    this.treasure = null;
    if (this.glitter) {
      this.scene.tweens.killTweensOf(this.glitter);
      this.glitter.destroy();
    }
    memory.set('treasure_' + t.map);
    memory.addItem('gold', t.gold);
    memory.addItem('diamond', DIAMONDS.treasure);
    const list = Object.entries(t.items) as [ItemId, number][];
    for (const [id, n] of list) memory.addItem(id, n);
    const chest = this.scene.add.sprite(this.spot.x, this.spot.y, 'chest', 'open').setOrigin(0.5, 1).setDepth(this.spot.y).setData('decor', true);
    this.scene.time.delayedCall(4000, () => chest.destroy());
    sound.sfx('build');
    this.scene.time.delayedCall(250, () => sound.sfx('quest'));
    const things = list.map(([id, n]) => `${n} ${n === 1 ? ITEMS[id].name : ITEMS[id].plural}`).join(', ');
    this.scene.game.events.emit('toast', `A buried treasure! ${t.gold} gold, ${DIAMONDS.treasure} diamond, ${things}\n(${treasuresFound(memory)} of ${TREASURES.length} found)`);
    this.scene.game.events.emit('request-save');
  }
}
