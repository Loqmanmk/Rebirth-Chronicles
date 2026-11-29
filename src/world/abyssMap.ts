import { TILE, Tile } from '../art/textures';
import { MapKit } from './mapKit';
import type { EnemySpawn, WorldMap } from './types';

/**
 * The Abyss Realm: islands of stone floating in the void, joined by narrow bridges.
 *
 *                    [ the Door ]
 *                         | (veil until the three echoes are heard)
 *   [west island] --- [Hall of Echoes] --- [east island]
 *                         |
 *                  [south island, portal home]
 */

const W = 60;
const H = 50;

export function buildAbyss(): WorldMap {
  const k = new MapKit(W, H, 6666, Tile.VOID);
  const floor = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) k.ground[y][x] = k.rng() < 0.1 ? Tile.ABYSS_CRACK : Tile.ABYSS;
    }
  };

  floor(25, 41, 34, 47); // south island
  floor(29, 34, 30, 40); // bridge north
  floor(19, 22, 40, 33); // Hall of Echoes
  floor(11, 27, 18, 28); // bridge west
  floor(4, 20, 10, 34); // west island
  floor(41, 27, 48, 28); // bridge east
  floor(49, 20, 55, 34); // east island
  floor(29, 12, 30, 21); // bridge to the Door
  floor(18, 2, 41, 11); // the Door's island

  // the way home
  k.add({ key: 'void_portal', x: 30 * TILE, y: 47 * TILE, anim: 'portal-spin' });

  // purple crystals here and there
  for (const [tx, ty] of [[26, 43], [33, 44], [20, 23], [39, 23], [20, 32], [39, 32], [5, 33], [54, 33], [19, 3], [40, 3], [19, 10], [40, 10]]) {
    k.add({ key: 'void_crystal', ...k.at(tx, ty), solid: { w: 10, h: 4 } });
  }

  // the veil on the bridge to the Door
  k.add({ key: 'veil', x: 30 * TILE, y: 21 * TILE, anim: 'veil-pulse', solid: { w: 32, h: 18 }, hideIf: 'echoesDone' });

  const enemy = (kind: EnemySpawn['kind'], tx: number, ty: number, extra: Partial<EnemySpawn> = {}): EnemySpawn => ({
    kind,
    ...k.center(tx, ty),
    ...extra,
  });
  const enemies: EnemySpawn[] = [
    enemy('shade', 23, 26),
    enemy('shade', 36, 26),
    enemy('shade', 30, 31),
    enemy('voideye', 22, 30),
    enemy('voideye', 38, 29),
    enemy('voidknight', 30, 24),
    enemy('voidknight', 7, 30),
    enemy('voideye', 6, 25),
    enemy('shade', 52, 30),
    enemy('shade', 53, 25),
    enemy('voidknight', 51, 28),
    enemy('hollow', 30, 9, { hideIf: 'hollowDefeated' }),
  ];

  return {
    id: 'abyss',
    name: 'The Abyss',
    region: 'Between Two Worlds',
    width: W,
    height: H,
    ground: k.ground,
    objects: k.objects,
    npcs: [
      { id: 'echo1', key: 'echo_stone', frame: 'dim', frameIf: { flag: 'echo1', frame: 'lit' }, ...k.at(7, 22), static: true, solid: { w: 12, h: 6 } },
      { id: 'echo2', key: 'echo_stone', frame: 'dim', frameIf: { flag: 'echo2', frame: 'lit' }, ...k.at(30, 28), static: true, solid: { w: 12, h: 6 } },
      { id: 'echo3', key: 'echo_stone', frame: 'dim', frameIf: { flag: 'echo3', frame: 'lit' }, ...k.at(52, 22), static: true, solid: { w: 12, h: 6 } },
      {
        id: 'door',
        key: 'void_door',
        frame: 'shut',
        frameIf: { flag: 'doorOpen', frame: 'open' },
        x: 30 * TILE,
        y: 7 * TILE,
        static: true,
        solid: { w: 64, h: 14 },
      },
      { id: 'noah', key: 'npc_noah', ...k.at(32, 9), showIf: 'hollowDefeated' },
    ],
    enemies,
    shrines: [],
    entries: {
      south: { x: 30 * TILE, y: 42 * TILE + 8 },
      door: { x: 30 * TILE, y: 11 * TILE },
    },
    exits: [{ x: 30 * TILE - 12, y: 47 * TILE - 18, w: 24, h: 14, to: 'crossroads', entry: 'abyss' }],
    music: 'abyss',
    faint: {
      map: 'crossroads',
      entry: 'camp',
      text: 'You wake up by the wardens\' campfire.\nThe mist spat you out. Try again when you are ready.',
    },
    dark: true,
  };
}
