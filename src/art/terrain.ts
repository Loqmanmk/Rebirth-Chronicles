import Phaser from 'phaser';
import { TILE, Tile, disc, rect } from './textures';

/**
 * Polish for the ground:
 *  - soft edges where two kinds of ground meet (road borders, foam on water, glowing lava rims,
 *    cliff faces under floating islands, shadows under dungeon walls)
 *  - animated water, lava, sky and abyss cracks
 *  - a small shadow texture for characters
 */

type Kind = 'nature' | 'road' | 'water' | 'lava' | 'void' | 'sky' | 'wall' | 'floor';

function kindOf(t: number): Kind {
  switch (t) {
    case Tile.PATH:
    case Tile.DIRT:
    case Tile.SAND:
    case Tile.COBBLE:
    case Tile.ASH:
    case Tile.SOIL:
      return 'road';
    case Tile.WATER:
      return 'water';
    case Tile.LAVA:
      return 'lava';
    case Tile.VOID:
      return 'void';
    case Tile.SKY:
      return 'sky';
    case Tile.WALL:
      return 'wall';
    case Tile.STONE_FLOOR:
    case Tile.ABYSS:
    case Tile.ABYSS_CRACK:
    case Tile.CLOUD:
      return 'floor';
    default:
      return 'nature';
  }
}

const walkable = (k: Kind) => k === 'nature' || k === 'road' || k === 'floor';

/** Draws the edges once per map, just above the ground. */
export function drawTerrainEdges(scene: Phaser.Scene, ground: number[][]): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(-9);
  const H = ground.length;
  const W = ground[0].length;
  const at = (x: number, y: number): Kind | null => (x < 0 || y < 0 || x >= W || y >= H ? null : kindOf(ground[y][x]));

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = kindOf(ground[y][x]);
      const px = x * TILE;
      const py = y * TILE;
      const n = at(x, y - 1);
      const s = at(x, y + 1);
      const w = at(x - 1, y);
      const e = at(x + 1, y);

      if (k === 'road') {
        // a soft shadow and a few grass blades where the road meets grass
        g.fillStyle(0x000000, 0.13);
        if (n === 'nature') g.fillRect(px, py, TILE, 2);
        if (s === 'nature') g.fillRect(px, py + TILE - 1, TILE, 1);
        if (w === 'nature') g.fillRect(px, py, 2, TILE);
        if (e === 'nature') g.fillRect(px + TILE - 2, py, 2, TILE);
        g.fillStyle(0x4f9a40, 1);
        for (let i = 2; i < TILE; i += 5) {
          if (n === 'nature') g.fillRect(px + i, py, 1, 2);
          if (s === 'nature') g.fillRect(px + i + 1, py + TILE - 2, 1, 2);
          if (w === 'nature') g.fillRect(px, py + i, 2, 1);
          if (e === 'nature') g.fillRect(px + TILE - 2, py + i + 1, 2, 1);
        }
      }

      if (k === 'water') {
        // white foam along the shore
        g.fillStyle(0xd8eefc, 0.8);
        if (n && n !== 'water') g.fillRect(px, py, TILE, 2);
        if (s && s !== 'water') g.fillRect(px, py + TILE - 1, TILE, 1);
        if (w && w !== 'water') g.fillRect(px, py, 1, TILE);
        if (e && e !== 'water') g.fillRect(px + TILE - 1, py, 1, TILE);
      }

      if (k === 'lava') {
        // glowing rim
        g.fillStyle(0xffd860, 0.65);
        if (n && n !== 'lava') g.fillRect(px, py, TILE, 2);
        if (s && s !== 'lava') g.fillRect(px, py + TILE - 2, TILE, 2);
        if (w && w !== 'lava') g.fillRect(px, py, 2, TILE);
        if (e && e !== 'lava') g.fillRect(px + TILE - 2, py, 2, TILE);
      }

      if ((k === 'void' || k === 'sky') && n && walkable(n)) {
        // the cliff under a floating island
        const [face, deep] = k === 'void' ? [0x3a2a50, 0x241838] : [0xdce8f8, 0xb8d0ec];
        g.fillStyle(face, 1);
        g.fillRect(px, py, TILE, 4);
        g.fillStyle(deep, 1);
        g.fillRect(px, py + 4, TILE, 3);
        g.fillStyle(deep, 0.5);
        g.fillRect(px, py + 7, TILE, 2);
      }

      if (k === 'floor' || k === 'nature' || k === 'road') {
        // dark line at the edge of a floating island
        g.fillStyle(0x000000, 0.25);
        if (w === 'void' || w === 'sky') g.fillRect(px, py, 1, TILE);
        if (e === 'void' || e === 'sky') g.fillRect(px + TILE - 1, py, 1, TILE);
        if (n === 'void' || n === 'sky') g.fillRect(px, py, TILE, 1);
      }

      if (k === 'floor' && n === 'wall') {
        // walls cast a shadow on the dungeon floor
        g.fillStyle(0x000000, 0.32);
        g.fillRect(px, py, TILE, 4);
        g.fillStyle(0x000000, 0.15);
        g.fillRect(px, py + 4, TILE, 2);
      }

      if (k === 'wall' && s === 'floor') {
        // the visible face of a wall
        g.fillStyle(0x3c3848, 1);
        g.fillRect(px, py + TILE - 5, TILE, 5);
        g.fillStyle(0x4f4a5c, 1);
        g.fillRect(px, py + TILE - 5, TILE, 1);
      }
    }
  }
  return g;
}

// ------------------------------------------------------------ animation

/** Redraw the moving tiles (water, lava, sky, abyss cracks) at a new animation step. */
export function animateTiles(scene: Phaser.Scene, step: number): void {
  const tex = scene.textures.get('tiles') as Phaser.Textures.CanvasTexture;
  const ctx = tex.getContext();

  // water: ripples drift to the right
  let ox = Tile.WATER * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#3f8fd0');
  for (const [x, y, w, c] of [[2, 3, 5, '#6fb4e8'], [9, 8, 5, '#6fb4e8'], [3, 12, 4, '#6fb4e8'], [10, 2, 3, '#3379b5'], [1, 8, 4, '#3379b5'], [9, 13, 4, '#3379b5']] as const) {
    const sx = (x + step) % TILE;
    rect(ctx, ox + sx, y, Math.min(w, TILE - sx), 1, c);
    if (sx + w > TILE) rect(ctx, ox, y, sx + w - TILE, 1, c);
  }

  // lava: glowing blobs pulse
  ox = Tile.LAVA * TILE;
  rect(ctx, ox, 0, TILE, TILE, step % 2 ? '#c8401a' : '#d04a1e');
  const glow = step % 4;
  rect(ctx, ox + 2, 3, 6, 2, '#ff9a30');
  rect(ctx, ox + 9, 9, 5, 2, '#ff9a30');
  rect(ctx, ox + 3 + glow, 12, 3, 1, '#ffd860');
  rect(ctx, ox + 11 - glow, 5, 2, 1, '#ffd860');
  rect(ctx, ox + 11, 2, 3, 1, '#8a2a10');

  // sky: a wisp of cloud drifts by
  ox = Tile.SKY * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#7ab8f0');
  const cx = (step * 2) % TILE;
  rect(ctx, ox + cx, 6, Math.min(6, TILE - cx), 1, '#c8e4fc');
  if (cx + 6 > TILE) rect(ctx, ox, 6, cx + 6 - TILE, 1, '#c8e4fc');
  rect(ctx, ox + ((cx + 9) % (TILE - 3)), 11, 3, 1, '#a8d0f8');

  // abyss cracks: the purple light breathes
  ox = Tile.ABYSS_CRACK * TILE;
  const crack = ['#7a2ab0', '#a040e0', '#c870ff', '#a040e0'][step % 4];
  for (const [x, y] of [[3, 2], [4, 3], [5, 4], [5, 5], [6, 6], [8, 7], [9, 8], [11, 9], [12, 11]]) {
    rect(ctx, ox + x, y, 1, 1, crack);
  }

  tex.refresh();
}

/** A soft oval shadow, put under characters and monsters. */
export function makeShadow(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('shadow', 16, 6)!;
  disc(tex.getContext(), 8, 3, 7, 2.5, 'rgba(0,0,0,0.3)');
  tex.refresh();
}
