import { TILE, Tile } from '../art/textures';
import { MapKit } from './mapKit';
import type { EnemySpawn, WorldMap } from './types';

/**
 * Sky Haven: the ruins of a city above the clouds. Only for strong heroes (level 25).
 *
 *                 [Storm temple: the Stormwyrm]
 *                          |
 *   [west island] ---- [central ruins] ---- [east island]
 *                          |
 *                    [skyship dock]
 */

const W = 56;
const H = 44;

export function buildSkyHaven(): WorldMap {
  const k = new MapKit(W, H, 2929, Tile.SKY);
  const island = (x0: number, y0: number, x1: number, y1: number) => {
    k.fill(x0, y0, x1, y1, Tile.CLOUD);
    for (let y = y0 + 1; y < y1; y++) {
      for (let x = x0 + 1; x < x1; x++) k.ground[y][x] = k.rng() < 0.15 ? Tile.GRASS_FLOWER : Tile.GRASS;
    }
  };

  island(22, 34, 33, 41); // dock
  k.fill(27, 29, 28, 34, Tile.CLOUD); // bridge north
  island(15, 17, 40, 29); // central ruins
  k.fill(12, 21, 15, 22, Tile.CLOUD);
  island(3, 15, 12, 27); // west
  k.fill(40, 21, 44, 22, Tile.CLOUD);
  island(44, 15, 52, 27); // east
  k.fill(27, 11, 28, 17, Tile.CLOUD); // bridge to the temple
  k.fill(18, 2, 37, 11, Tile.COBBLE); // storm temple
  k.fill(18, 2, 37, 2, Tile.CLOUD);

  k.add({ key: 'skyship', x: 28 * TILE, y: 43 * TILE });
  for (const [tx, ty] of [[18, 20], [37, 20], [18, 27], [37, 27], [6, 17], [49, 17], [20, 4], [35, 4]]) {
    k.add({ key: 'sky_arch', ...k.at(tx, ty), solid: { w: 36, h: 6 } });
  }
  for (const [tx, ty] of [[20, 9], [35, 9], [24, 23], [31, 23]]) {
    k.add({ key: 'pillar', ...k.at(tx, ty), solid: { w: 10, h: 5 } });
  }

  const enemy = (kind: EnemySpawn['kind'], tx: number, ty: number, extra: Partial<EnemySpawn> = {}): EnemySpawn => ({
    kind,
    ...k.center(tx, ty),
    ...extra,
  });
  const enemies: EnemySpawn[] = [
    enemy('griffin', 20, 21),
    enemy('griffin', 34, 25),
    enemy('griffin', 27, 19),
    enemy('stormwisp', 22, 26),
    enemy('stormwisp', 33, 19),
    enemy('skyguard', 6, 21),
    enemy('skyguard', 9, 25),
    enemy('stormwisp', 8, 18),
    enemy('griffin', 47, 19),
    enemy('griffin', 50, 24),
    enemy('skyguard', 47, 25),
    enemy('stormwyrm', 28, 6, { hideIf: 'stormwyrmDefeated' }),
  ];

  return {
    id: 'skyhaven',
    name: 'Sky Haven',
    region: 'Above the Clouds',
    width: W,
    height: H,
    ground: k.ground,
    objects: k.objects,
    npcs: [{ id: 'aldric_sky', key: 'npc_aldric', ...k.at(24, 37) }],
    enemies,
    shrines: [],
    entries: {
      dock: { x: 28 * TILE, y: 37 * TILE },
    },
    exits: [],
    music: 'sky',
    faint: {
      map: 'lunaris',
      entry: 'dock',
      text: 'You wake up on the skyship deck, back in Lunaris.\nCaptain Aldric shakes his head.',
    },
  };
}
