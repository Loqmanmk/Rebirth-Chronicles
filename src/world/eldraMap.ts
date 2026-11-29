import { TILE, Tile } from '../art/textures';
import { MapKit } from './mapKit';
import type { EnemySpawn, NpcSpawn, WorldMap } from './types';

/**
 * Eldra Woods: the elves' forest, west of the Crossroads.
 *
 *   [Heart Tree grove] | thorn wall |   totems (north, middle, south)   [elf village] -- road east
 */

const W = 56;
const H = 44;

export function buildEldra(): WorldMap {
  const k = new MapKit(W, H, 5151, Tile.FOREST);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) if (k.rng() < 0.12) k.ground[y][x] = Tile.FOREST_FERN;
  }

  // --- road from the Crossroads and the elf village clearing
  k.fill(44, 22, W - 1, 23, Tile.DIRT);
  k.fill(18, 22, 34, 23, Tile.DIRT);
  k.fill(34, 14, 46, 30, Tile.GRASS);
  k.reserve(17, 20, W - 1, 25);
  k.reserve(33, 12, 47, 32);

  const hut = (tx: number, ty: number) => k.add({ key: 'elf_hut', ...k.at(tx, ty), solid: { w: 36, h: 16 } });
  hut(37, 17);
  hut(43, 17);
  hut(37, 28);
  hut(43, 28);
  for (const [tx, ty] of [[35, 21], [45, 20], [40, 30], [35, 25]]) k.add({ key: 'mushroom', ...k.at(tx, ty) });

  // --- clearings with the three blighted totems
  const totems: [number, number][] = [
    [28, 8], // north
    [21, 15], // middle, near the thorns
    [28, 36], // south
  ];
  totems.forEach(([tx, ty]) => {
    k.fill(tx - 3, ty - 3, tx + 3, ty + 2, Tile.GRASS);
    k.reserve(tx - 4, ty - 4, tx + 4, ty + 3);
  });
  k.fill(27, 10, 28, 21, Tile.DIRT); // path north
  k.fill(27, 24, 28, 33, Tile.DIRT); // path south
  k.reserve(26, 9, 29, 34);

  // --- the wall of pines and thorns that closes the Heart Tree grove
  for (let ty = 4; ty <= H - 3; ty += 2) {
    if (ty >= 19 && ty <= 26) continue;
    k.add({ key: 'pine', ...k.at(16, ty), solid: { w: 12, h: 8 } });
    k.add({ key: 'pine', x: 15 * TILE + 8, y: (ty + 2) * TILE - 4, solid: { w: 12, h: 8 } });
  }
  for (const ty of [20, 21, 22, 23, 24, 25]) {
    k.add({ key: 'thorns', ...k.at(16, ty), solid: { w: 20, h: 16 }, hideIf: 'totemsDone' });
  }
  k.reserve(13, 2, 18, H - 1);

  // --- the Heart Tree grove
  k.fill(3, 8, 13, 32, Tile.FOREST);
  k.reserve(2, 6, 14, 34);
  for (const [tx, ty] of [[4, 18], [12, 18], [4, 30], [12, 30], [8, 32]]) k.add({ key: 'mushroom', ...k.at(tx, ty) });

  const npcs: NpcSpawn[] = [
    { id: 'sylwen', key: 'npc_sylwen', ...k.at(40, 22) },
    { id: 'tael', key: 'npc_tael', ...k.at(44, 25) },
    ...totems.map(([tx, ty], i) => ({
      id: `totem${i + 1}`,
      key: 'totem',
      frame: 'blighted',
      frameIf: { flag: `totem${i + 1}`, frame: 'pure' },
      ...k.at(tx, ty),
      static: true,
      solid: { w: 12, h: 6 },
    })),
    {
      id: 'heart_tree',
      key: 'heart_tree',
      frame: 'blighted',
      frameIf: { flag: 'blightwoodDefeated', frame: 'healed' },
      x: 8 * TILE,
      y: 15 * TILE,
      static: true,
      solid: { w: 40, h: 16 },
    },
  ];

  const enemy = (kind: EnemySpawn['kind'], tx: number, ty: number, extra: Partial<EnemySpawn> = {}): EnemySpawn => ({
    kind,
    ...k.center(tx, ty),
    ...extra,
  });
  const enemies: EnemySpawn[] = [
    enemy('thornling', 25, 6),
    enemy('thornling', 31, 9),
    enemy('wolf', 30, 5),
    enemy('thornling', 19, 13),
    enemy('thornling', 23, 17),
    enemy('thornling', 25, 38),
    enemy('thornling', 31, 35),
    enemy('wolf', 26, 34),
    enemy('wolf', 22, 28),
    enemy('blightwood', 8, 24, { hideIf: 'blightwoodDefeated' }),
  ];

  k.scatterNature(0.06, undefined, 'pine', [{ key: 'mushroom', chance: 0.02 }]);

  return {
    id: 'eldra',
    name: 'Eldra Woods',
    region: 'Home of the Elves',
    width: W,
    height: H,
    ground: k.ground,
    objects: k.objects,
    npcs,
    enemies,
    shrines: [],
    entries: {
      east: { x: (W - 2) * TILE, y: 23 * TILE + 4 },
      village: { x: 40 * TILE, y: 25 * TILE },
    },
    exits: [{ x: W * TILE - 6, y: 21 * TILE, w: 6, h: 4 * TILE, to: 'crossroads', entry: 'west' }],
    music: 'wild',
    faint: {
      map: 'eldra',
      entry: 'village',
      text: 'The elves carried you to their village.\nTael shakes his head at you.',
    },
  };
}
