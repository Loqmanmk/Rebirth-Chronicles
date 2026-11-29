import { TILE, Tile } from '../art/textures';
import { MapKit } from './mapKit';
import type { EnemySpawn, NpcSpawn, WorldMap } from './types';

/**
 * Drake Peaks: the dragonborn mountain, east of the Crossroads.
 * The path climbs from the camp (south-west) past three beacons to a stone gate,
 * then over a bridge through a ring of lava to the summit and the Sacred Flame.
 */

const W = 56;
const H = 44;

export function buildDrake(): WorldMap {
  // plain rock: the dark ash is kept for the climbing path, so it is easy to follow
  const k = new MapKit(W, H, 6161, Tile.ROCK);

  // --- the summit: a plateau inside a ring of lava, one bridge in the south
  k.fill(33, 0, W - 1, 18, Tile.LAVA);
  k.fill(37, 3, 52, 14, Tile.ROCK);
  k.fill(44, 15, 45, 18, Tile.ASH); // bridge
  k.reserve(32, 0, W - 1, 19);

  // --- the climbing path (ash), from the camp to the bridge
  const path = (x0: number, y0: number, x1: number, y1: number) => {
    k.fill(x0, y0, x1, y1, Tile.ASH);
    k.reserve(x0 - 1, y0 - 1, x1 + 1, y1 + 1);
  };
  path(0, 36, 16, 37); // road from the Crossroads
  path(10, 18, 11, 36); // north from the camp
  path(10, 17, 27, 18); // east
  path(26, 18, 27, 31); // south-east
  path(26, 30, 45, 31); // east
  path(44, 19, 45, 31); // north to the bridge

  // --- a few lava pools away from the path
  for (const [cx, cy, r] of [[20, 26, 2.6], [36, 23, 2.2], [17, 8, 2.4], [48, 36, 3], [36, 38, 2]] as const) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) k.ground[y][x] = Tile.LAVA;
      }
    }
    k.reserve(cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1);
  }

  // --- the dragonborn camp
  k.fill(4, 31, 17, 40, Tile.ASH);
  k.reserve(3, 30, 18, 41);
  k.add({ key: 'hide_tent', x: 7 * TILE, y: 34 * TILE, solid: { w: 40, h: 16 } });
  k.add({ key: 'hide_tent', x: 14 * TILE, y: 34 * TILE, solid: { w: 40, h: 16 } });
  k.add({ key: 'campfire', ...k.at(10, 38), anim: 'campfire-burn', solid: { w: 12, h: 5 } });

  // --- the stone gate in front of the bridge
  k.add({ key: 'rockgate', x: 45 * TILE, y: 19 * TILE, solid: { w: 32, h: 20 }, hideIf: 'beaconsDone' });

  const beacons: [number, number][] = [
    [12, 22], // above the camp
    [24, 16], // the ridge
    [29, 29], // the turn before the summit path
  ];

  const npcs: NpcSpawn[] = [
    { id: 'varra', key: 'npc_varra', ...k.at(10, 35) },
    { id: 'korr', key: 'npc_korr', ...k.at(15, 37) },
    ...beacons.map(([tx, ty], i) => ({
      id: `beacon${i + 1}`,
      key: 'beacon',
      frame: 'unlit',
      frameIf: { flag: `beacon${i + 1}`, frame: 'lit' },
      ...k.at(tx, ty),
      static: true,
      solid: { w: 12, h: 6 },
    })),
    {
      id: 'sacred_flame',
      key: 'sacred_flame',
      frame: 'cold',
      frameIf: { flag: 'fragment2', frame: 'lit' },
      ...k.at(45, 5),
      static: true,
      solid: { w: 22, h: 8 },
    },
  ];
  beacons.forEach(([tx, ty]) => k.reserve(tx - 1, ty - 1, tx + 1, ty + 1));

  const enemy = (kind: EnemySpawn['kind'], tx: number, ty: number, extra: Partial<EnemySpawn> = {}): EnemySpawn => ({
    kind,
    ...k.center(tx, ty),
    ...extra,
  });
  const enemies: EnemySpawn[] = [
    enemy('wolf', 7, 25),
    enemy('salamander', 14, 20),
    enemy('rockback', 18, 15),
    enemy('salamander', 22, 20),
    enemy('salamander', 29, 22),
    enemy('rockback', 30, 26),
    enemy('wolf', 22, 34),
    enemy('salamander', 36, 29),
    enemy('salamander', 41, 27),
    enemy('rockback', 46, 24),
    enemy('ashwyrm', 45, 10, { hideIf: 'ashwyrmDefeated' }),
  ];

  k.scatterNature(0.012, undefined, 'crag', [{ key: 'boulder', chance: 0.02, solid: true }]);

  return {
    id: 'drake',
    name: 'Drake Peaks',
    region: 'Land of the Dragonborn',
    width: W,
    height: H,
    ground: k.ground,
    objects: k.objects,
    npcs,
    enemies,
    shrines: [],
    entries: {
      west: { x: 2 * TILE, y: 37 * TILE + 4 },
      camp: { x: 10 * TILE, y: 39 * TILE },
    },
    exits: [{ x: 0, y: 35 * TILE, w: 6, h: 4 * TILE, to: 'crossroads', entry: 'east' }],
    music: 'wild',
    faint: {
      map: 'drake',
      entry: 'camp',
      text: 'The dragonborn dragged you back to their camp.\nKorr laughs, but he patched you up.',
    },
  };
}
