import { TILE, Tile, makeRng } from '../art/textures';
import type { MapObject } from './types';

/** Small toolbox to build maps in code. */
export class MapKit {
  readonly ground: number[][];
  readonly objects: MapObject[] = [];
  readonly rng: () => number;
  private reserved: boolean[][];

  constructor(
    readonly width: number,
    readonly height: number,
    seed: number,
    base: 'grass' | number,
  ) {
    this.rng = makeRng(seed);
    this.ground = [];
    for (let y = 0; y < height; y++) {
      const row: number[] = [];
      for (let x = 0; x < width; x++) {
        if (base !== 'grass') {
          row.push(base);
          continue;
        }
        const r = this.rng();
        row.push(r < 0.12 ? Tile.GRASS_TUFT : r < 0.17 ? Tile.GRASS_FLOWER : Tile.GRASS);
      }
      this.ground.push(row);
    }
    this.reserved = this.ground.map((row) => row.map(() => false));
  }

  /** bottom-centre pixel of a tile */
  at(tx: number, ty: number): { x: number; y: number } {
    return { x: tx * TILE + TILE / 2, y: (ty + 1) * TILE };
  }

  /** centre pixel of a tile */
  center(tx: number, ty: number): { x: number; y: number } {
    return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
  }

  fill(x0: number, y0: number, x1: number, y1: number, tile: number): void {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.ground[y][x] = tile;
  }

  /** nothing random (trees, rocks) will be placed here */
  reserve(x0: number, y0: number, x1: number, y1: number): void {
    // whole tiles only (callers may pass fractions)
    x0 = Math.floor(x0);
    y0 = Math.floor(y0);
    x1 = Math.ceil(x1);
    y1 = Math.ceil(y1);
    for (let y = Math.max(0, y0); y <= Math.min(this.height - 1, y1); y++)
      for (let x = Math.max(0, x0); x <= Math.min(this.width - 1, x1); x++) this.reserved[y][x] = true;
  }

  /** natural ground where trees may grow (grass, forest floor, mountain rock) */
  isGrass(tx: number, ty: number): boolean {
    const t = this.ground[ty]?.[tx];
    return (
      t === Tile.GRASS ||
      t === Tile.GRASS_TUFT ||
      t === Tile.GRASS_FLOWER ||
      t === Tile.FOREST ||
      t === Tile.FOREST_FERN ||
      t === Tile.ROCK
    );
  }

  add(obj: MapObject): void {
    this.objects.push(obj);
  }

  /** a tree needs free grass under and around it */
  private clearForTree(tx: number, ty: number): boolean {
    for (let y = ty - 2; y <= ty; y++) {
      for (let x = tx - 1; x <= tx + 1; x++) {
        if (x < 0 || y < 0 || x >= this.width || y >= this.height) continue;
        if (!this.isGrass(x, y) || this.reserved[y][x]) return false;
      }
    }
    return true;
  }

  tree(tx: number, ty: number, key = 'tree'): boolean {
    if (!this.clearForTree(tx, ty)) return false;
    const p = this.at(tx, ty);
    this.add({
      key,
      x: p.x + Math.floor(this.rng() * 5) - 2,
      y: p.y - Math.floor(this.rng() * 4),
      solid: { w: 10, h: 6 },
    });
    this.reserve(tx - 1, ty - 1, tx + 1, ty + 1);
    return true;
  }

  /** a thick forest around the map, then a few trees, bushes and rocks inside */
  scatterNature(
    treeChance: number,
    area?: { x0: number; y0: number; x1: number; y1: number },
    treeKey = 'tree',
    extra: { key: string; chance: number; solid?: boolean }[] = [],
  ): void {
    for (let ty = 0; ty < this.height; ty++) {
      for (let tx = 0; tx < this.width; tx++) {
        const border = tx < 3 || ty < 4 || tx >= this.width - 3 || ty >= this.height - 3;
        if (border && !area) {
          if (tx % 2 === 0 && ty % 2 === 0) this.tree(tx, ty, treeKey);
          continue;
        }
        if (area && (tx < area.x0 || tx > area.x1 || ty < area.y0 || ty > area.y1)) continue;
        if (border || !this.isGrass(tx, ty) || this.reserved[ty][tx]) continue;
        const r = this.rng();
        if (r < treeChance) {
          this.tree(tx, ty, treeKey);
          continue;
        }
        if (r < treeChance + 0.012) {
          this.add({ key: 'bush', ...this.at(tx, ty), solid: { w: 12, h: 5 } });
          this.reserved[ty][tx] = true;
          continue;
        }
        // other decorations (mushrooms, boulders...)
        let edge = treeChance + 0.012;
        for (const e of extra) {
          edge += e.chance;
          if (r < edge) {
            this.add({ key: e.key, ...this.at(tx, ty), solid: e.solid ? { w: 14, h: 5 } : undefined });
            this.reserved[ty][tx] = true;
            break;
          }
        }
      }
    }
  }
}
