import { TILE, Tile } from '../art/textures';
import { MapKit } from './mapKit';
import type { WorldMap } from './types';

/**
 * Your Homestead, west of Willowbrook. It grows in three stages, built by Hobb:
 * 1 cottage (rest)  ·  2 workshop (crafting)  ·  3 training yard (apprentices)
 */

const W = 40;
const H = 30;

/** where the straw targets of a lesson appear (the training yard) */
export const YARD_TARGETS = [
  { x: 10 * TILE, y: 19 * TILE },
  { x: 14 * TILE, y: 18 * TILE + 8 },
  { x: 18 * TILE, y: 19 * TILE },
  { x: 10 * TILE, y: 24 * TILE },
  { x: 14 * TILE, y: 25 * TILE },
  { x: 18 * TILE, y: 24 * TILE },
];

export function buildHomestead(): WorldMap {
  const k = new MapKit(W, H, 4242, 'grass');

  // the road from Willowbrook, and the cleared plot
  k.fill(21, 14, W - 1, 15, Tile.DIRT);
  k.fill(10, 6, 21, 13, Tile.DIRT);
  k.reserve(8, 3, W - 1, 16);

  // stage 0: an empty plot with a sign
  k.add({ key: 'sign', ...k.at(15, 12), solid: { w: 6, h: 4 }, hideIf: 'home1' });

  // stage 1: the cottage
  k.add({ key: 'cottage', x: 15 * TILE, y: 11 * TILE, solid: { w: 56, h: 36 }, showIf: 'home1' });
  // stage 2: the workshop
  k.add({ key: 'workshop', x: 21 * TILE, y: 11 * TILE, solid: { w: 40, h: 12 }, showIf: 'home2' });
  // stage 3: the training yard
  k.fill(8, 17, 20, 26, Tile.SAND);
  k.reserve(6, 16, 22, 28);
  for (let x = 8; x <= 20; x++) {
    if (x === 14) continue;
    k.add({ key: 'fence_h', ...k.at(x, 16), solid: { w: 16, h: 5 }, showIf: 'home3' });
    k.add({ key: 'fence_h', ...k.at(x, 27), solid: { w: 16, h: 5 }, showIf: 'home3' });
  }
  for (let y = 17; y <= 26; y++) {
    k.add({ key: 'fence_v', ...k.at(7, y), solid: { w: 4, h: 16 }, showIf: 'home3' });
    k.add({ key: 'fence_v', ...k.at(21, y), solid: { w: 4, h: 16 }, showIf: 'home3' });
  }
  for (const [tx, ty] of [[26, 10], [33, 10], [26, 19], [33, 19]]) k.add({ key: 'flowerbed', ...k.at(tx, ty) });

  k.scatterNature(0.04);

  return {
    id: 'homestead',
    name: 'Your Homestead',
    region: 'West of Willowbrook',
    width: W,
    height: H,
    ground: k.ground,
    objects: k.objects,
    npcs: [
      { id: 'hobb', key: 'npc_hobb', ...k.at(24, 13) },
      { id: 'mirror', key: 'mirror', ...k.at(12, 12), static: true, solid: { w: 12, h: 5 }, showIf: 'home1' },
      { id: 'homedoor', key: 'sign', ...k.at(18, 12), static: true, solid: { w: 6, h: 4 }, showIf: 'home1' },
      { id: 'bench', key: 'workbench', ...k.at(23, 11), static: true, solid: { w: 24, h: 6 }, showIf: 'home2' },
      { id: 'pip', key: 'npc_pip', ...k.at(11, 22), showIf: 'appr_pip' },
      { id: 'toma', key: 'npc_toma', ...k.at(14, 22), showIf: 'appr_toma' },
      { id: 'ysolde', key: 'npc_ysolde', ...k.at(17, 22), showIf: 'appr_ysolde' },
    ],
    enemies: [],
    shrines: [],
    entries: {
      east: { x: (W - 2) * TILE, y: 15 * TILE + 4 },
      home: { x: 15 * TILE, y: 13 * TILE + 4 },
    },
    exits: [{ x: W * TILE - 6, y: 13 * TILE, w: 6, h: 4 * TILE, to: 'village', entry: 'west' }],
    music: 'village',
    faint: { map: 'homestead', entry: 'home', text: 'You wake up in your own bed.\nIt still smells of fresh wood.' },
  };
}
