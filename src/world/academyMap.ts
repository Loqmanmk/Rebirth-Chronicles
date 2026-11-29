import { TILE, Tile } from '../art/textures';
import { MapKit } from './mapKit';
import type { WorldMap } from './types';

/**
 * The Lunaris Academy of Magic, east of Willowbrook.
 *
 *   north-west: dormitory + infirmary     north: great hall      north-east: library, old ruins
 *   west: road to Willowbrook             centre: courtyard + fountain
 *   south-west: training yard (sand)                              south-east: gardens
 */

const W = 60;
const H = 44;

/** where the straw targets of the entrance trial appear (training yard) */
export const ACADEMY_TARGET_SPOTS = [
  { x: 7 * TILE + 8, y: 30 * TILE + 8 },
  { x: 11 * TILE + 8, y: 30 * TILE },
  { x: 15 * TILE + 8, y: 30 * TILE + 8 },
  { x: 6 * TILE + 8, y: 34 * TILE },
  { x: 16 * TILE + 8, y: 34 * TILE },
  { x: 8 * TILE + 8, y: 37 * TILE + 8 },
  { x: 12 * TILE, y: 38 * TILE },
  { x: 15 * TILE + 8, y: 37 * TILE + 8 },
];

/** where Cassius waits for the duel (training yard centre) */
export const DUEL_SPOT = { x: 11 * TILE + 8, y: 34 * TILE + 8 };

export function buildAcademy(): WorldMap {
  const k = new MapKit(W, H, 4041, 'grass');

  // --- roads and courtyard
  k.fill(0, 22, 17, 23, Tile.PATH); // road west to Willowbrook
  k.fill(18, 14, 42, 31, Tile.COBBLE); // courtyard
  k.fill(9, 13, 10, 21, Tile.PATH); // dormitory path
  k.fill(10, 24, 11, 27, Tile.PATH); // to the training yard
  k.fill(43, 15, 52, 16, Tile.PATH); // east path
  k.fill(51, 8, 52, 14, Tile.PATH); // up to the ruins
  k.fill(46, 13, 47, 14, Tile.PATH); // library door
  k.fill(43, 25, 50, 26, Tile.PATH); // into the gardens
  k.fill(43, 22, W - 1, 23, Tile.PATH); // road east to Lunaris City
  k.reserve(42, 21, W - 1, 24);
  k.reserve(0, 20, 18, 25);
  k.reserve(17, 13, 43, 32);
  k.reserve(8, 12, 11, 22);
  k.reserve(9, 24, 12, 28);
  k.reserve(42, 14, 53, 17);
  k.reserve(50, 7, 53, 14);

  // --- great hall (8 x 6 tiles)
  k.add({ key: 'academy_hall', x: 30 * TILE, y: 14 * TILE, solid: { w: 124, h: 50 } });
  k.reserve(24, 6, 35, 14);

  // --- dormitory (with the infirmary) and library
  k.add({ key: 'dorm', x: 10 * TILE, y: 13 * TILE, solid: { w: 56, h: 36 } });
  k.reserve(6, 7, 13, 14);
  k.add({ key: 'library', x: 47 * TILE, y: 13 * TILE, solid: { w: 56, h: 36 } });
  k.reserve(43, 7, 50, 14);

  // --- courtyard decoration
  k.add({ key: 'fountain', x: 30 * TILE, y: 24 * TILE, solid: { w: 34, h: 12 } });
  for (const [tx, ty] of [[19, 15], [41, 15], [19, 30], [41, 30]]) {
    k.add({ key: 'lamp', ...k.at(tx, ty), solid: { w: 4, h: 3 } });
  }

  // --- training yard
  k.fill(5, 28, 17, 39, Tile.SAND);
  k.reserve(4, 27, 18, 40);
  for (let x = 5; x <= 17; x++) {
    if (x === 10 || x === 11) continue; // the gate
    k.add({ key: 'fence_h', ...k.at(x, 27), solid: { w: 16, h: 5 } });
  }
  for (let y = 28; y <= 39; y++) {
    k.add({ key: 'fence_v', ...k.at(4, y), solid: { w: 4, h: 16 } });
    k.add({ key: 'fence_v', ...k.at(18, y), solid: { w: 4, h: 16 } });
  }

  // --- gardens
  k.reserve(44, 27, 56, 38);
  for (const [tx, ty] of [[46, 29], [51, 29], [46, 33], [51, 33], [46, 37], [51, 37]]) {
    k.add({ key: 'flowerbed', ...k.at(tx, ty), solid: { w: 30, h: 8 } });
  }
  for (const [tx, ty] of [[55, 31], [55, 36], [44, 36]]) k.tree(tx, ty);

  // --- the old ruins over the Undercroft
  k.fill(49, 4, 55, 8, Tile.STONE_FLOOR);
  k.reserve(47, 3, 57, 9);
  k.add({ key: 'stairs_down', x: 52 * TILE, y: 7 * TILE });
  for (const [tx, ty] of [[49, 8], [55, 8], [49, 5], [55, 5]]) {
    k.add({ key: 'pillar', ...k.at(tx, ty), solid: { w: 10, h: 5 } });
  }

  // --- people of the academy
  const npc = (id: string, tx: number, ty: number) => {
    k.reserve(tx - 1, ty - 1, tx + 1, ty + 1);
    return { id, key: `npc_${id}`, ...k.at(tx, ty) };
  };
  const npcs = [
    npc('headmistress', 30, 15),
    npc('nurse', 12, 15),
    { ...npc('lyra', 49, 14), hideIf: 'wildlandsOpen' },
    { ...npc('cassius', 35, 27), hideIf: 'duelWon' },
    { ...npc('cassius', 13, 32), id: 'cassius', showIf: 'duelWon' }, // trains in the yard afterwards
    npc('instructor', 8, 29),
    { ...npc('toma', 23, 20), showIf: 'gameComplete', hideIf: 'appr_toma' },
  ];

  k.scatterNature(0.03);

  return {
    id: 'academy',
    name: 'Lunaris Academy',
    region: 'Lunaris Kingdom',
    width: W,
    height: H,
    ground: k.ground,
    objects: k.objects,
    npcs,
    enemies: [],
    shrines: [],
    entries: {
      west: { x: 2 * TILE + 8, y: 23 * TILE + 4 },
      dorm: { x: 10 * TILE, y: 16 * TILE },
      undercroft: { x: 52 * TILE, y: 9 * TILE + 8 },
      east: { x: (W - 3) * TILE, y: 23 * TILE + 4 },
    },
    exits: [
      { x: 0, y: 21 * TILE, w: 6, h: 4 * TILE, to: 'village', entry: 'east' },
      {
        x: 52 * TILE - 12,
        y: 7 * TILE - 20,
        w: 24,
        h: 14,
        to: 'undercroft',
        entry: 'top',
        lockedUnless: 'undercroftKey',
        lockedText: 'Heavy chains and a glowing seal block the stairs.',
      },
      {
        x: W * TILE - 6,
        y: 21 * TILE,
        w: 6,
        h: 4 * TILE,
        to: 'lunaris',
        entry: 'west',
        lockedUnless: 'chapter2Done',
        lockedText: 'The road to Lunaris City.\nFinish your studies first.',
      },
    ],
    music: 'academy',
    faint: {
      map: 'academy',
      entry: 'dorm',
      text: 'You wake up in the infirmary.\nSister Oona shakes her head at you.',
    },
  };
}
