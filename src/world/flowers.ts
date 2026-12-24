import Phaser from 'phaser';
import { SOLID_TILES, TILE, Tile, makeRng } from '../art/textures';
import { sound } from '../audio/sound';
import type { Player } from '../entities/Player';
import { memory } from '../story/memory';
import { clockNow } from '../systems/clock';
import { activePet } from '../story/pets';
import type { WorldMap } from './types';

const PER_DAY = 5;
const GRASS = new Set<number>([Tile.GRASS, Tile.GRASS_TUFT, Tile.GRASS_FLOWER, Tile.FOREST, Tile.FOREST_FERN]);
const PICK_RANGE = 12;
/** how far the owl flies for a flower */
const OWL_RANGE = 90;

/**
 * Wildflowers to pick: a few on every grassy map, in new places each game day.
 * They only grow where you can really walk to.
 */
export class FlowerField {
  private flowers: { index: number; image: Phaser.GameObjects.Image }[] = [];
  private free: { tx: number; ty: number }[] | null = null;
  private day = 0;

  constructor(
    private scene: Phaser.Scene,
    private map: WorldMap,
    private solids: Phaser.Physics.Arcade.StaticGroup,
    private player: Player,
  ) {
    this.newDay(clockNow(memory, map.id).day);
  }

  /** called every second; only does something when a new day begins */
  newDay(day: number): void {
    if (day === this.day) return;
    this.day = day;
    this.flowers.forEach((f) => f.image.destroy());
    this.flowers = [];
    this.free ??= this.reachableGrass();
    if (this.free.length < 40) return; // no meadow here
    let seed = day * 7919;
    for (const ch of this.map.id) seed = seed * 31 + ch.charCodeAt(0);
    const rng = makeRng((Math.abs(seed) % 100000) + 1);
    const picked = this.picked();
    for (let i = 0; i < PER_DAY; i++) {
      const spot = this.free[Math.floor(rng() * this.free.length)];
      if (picked.includes(i)) continue;
      const y = (spot.ty + 1) * TILE - 3;
      const image = this.scene.add.image(spot.tx * TILE + TILE / 2, y, 'wildflower').setOrigin(0.5, 1).setDepth(y);
      this.flowers.push({ index: i, image });
    }
  }

  /** which flowers of today were already picked on this map */
  private picked(): number[] {
    const [day, list] = String(memory.get('flowers_' + this.map.id) ?? '').split(':');
    return Number(day) === this.day && list ? list.split(',').map(Number) : [];
  }

  update(): void {
    const p = this.player;
    if (p.busy || p.dead) return;
    const range = activePet(memory) === 'owl' ? OWL_RANGE : PICK_RANGE;
    for (const f of this.flowers) {
      const dist = Phaser.Math.Distance.Between(p.x, p.y + 6, f.image.x, f.image.y);
      if (dist > range) continue;
      memory.set('flowers_' + this.map.id, this.day + ':' + [...this.picked(), f.index].join(','));
      memory.addItem('flower');
      sound.sfx('select');
      this.scene.game.events.emit('toast', `You picked a wildflower (${memory.itemCount('flower')}).`);
      this.flowers = this.flowers.filter((x) => x !== f);
      if (dist <= PICK_RANGE) f.image.destroy();
      else this.scene.tweens.add({ targets: f.image, x: p.x, y: p.y, duration: 350, onComplete: () => f.image.destroy() });
      return;
    }
  }

  /** Every grass tile you can walk to from where you stand now. */
  private reachableGrass(): { tx: number; ty: number }[] {
    const { width: W, height: H, ground } = this.map;
    const blocked = ground.map((row) => row.map((t) => (SOLID_TILES as readonly number[]).includes(t)));
    for (const zone of this.solids.getChildren()) {
      const b = zone.body as Phaser.Physics.Arcade.StaticBody;
      if (!b.enable) continue;
      for (let ty = Math.floor((b.top - 4) / TILE); ty <= (b.bottom + 4) / TILE; ty++)
        for (let tx = Math.floor((b.left - 5) / TILE); tx <= (b.right + 5) / TILE; tx++) if (blocked[ty]?.[tx] === false) blocked[ty][tx] = true;
    }
    const start = { tx: Math.floor(this.player.x / TILE), ty: Math.floor((this.player.y + 6) / TILE) };
    const seen = ground.map((row) => row.map(() => false));
    const queue = [start];
    const out: { tx: number; ty: number }[] = [];
    if (seen[start.ty]?.[start.tx] === undefined) return out;
    seen[start.ty][start.tx] = true;
    for (let i = 0; i < queue.length; i++) {
      const { tx, ty } = queue[i];
      if (GRASS.has(ground[ty][tx]) && tx > 2 && ty > 2 && tx < W - 3 && ty < H - 3) out.push({ tx, ty });
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (seen[ny]?.[nx] !== false || blocked[ny][nx]) continue;
        seen[ny][nx] = true;
        queue.push({ tx: nx, ty: ny });
      }
    }
    // always the same order, wherever you came from
    return out.sort((a, b) => a.ty - b.ty || a.tx - b.tx);
  }
}
