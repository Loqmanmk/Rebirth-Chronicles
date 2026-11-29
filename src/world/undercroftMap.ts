import { TILE, Tile } from '../art/textures';
import { MapKit } from './mapKit';
import type { EnemySpawn, WorldMap } from './types';

/**
 * The Undercroft: old ruins under the academy. The first dungeon.
 *
 *          B (bat hall) ──── C (wisp chamber) ──[gate]── E (golem hall)
 *          |                 |
 *          A (stairs up)     D (key room, chest)
 */

const W = 50;
const H = 40;

export function buildUndercroft(): WorldMap {
  const k = new MapKit(W, H, 777, Tile.WALL);
  const floor = (x0: number, y0: number, x1: number, y1: number) =>
    k.fill(x0, y0, x1, y1, Tile.STONE_FLOOR);

  floor(3, 29, 12, 37); // A: entrance
  floor(7, 21, 8, 28); // A -> B
  floor(3, 12, 17, 20); // B: bat hall
  floor(18, 15, 23, 16); // B -> C
  floor(24, 9, 36, 21); // C: wisp chamber
  floor(29, 22, 30, 27); // C -> D
  floor(25, 28, 35, 36); // D: key room
  floor(37, 15, 41, 16); // C -> E (through the gate)
  floor(42, 4, 48, 27); // E: golem hall

  // stairs back up to the academy
  k.add({ key: 'stairs_up', x: 8 * TILE, y: 38 * TILE });
  // a second way up, behind the golem (blocked until it falls)
  k.add({ key: 'stairs_up', x: 45 * TILE, y: 6 * TILE });

  // torches on the walls
  for (const [tx, ty] of [
    [5, 28], [10, 28], [5, 11], [15, 11], [27, 8], [33, 8],
    [26, 27], [34, 27], [43, 3], [47, 3],
  ]) {
    k.add({ key: 'torch', ...k.at(tx, ty), anim: 'torch-burn' });
  }

  // broken pillars in the big rooms
  for (const [tx, ty] of [[27, 12], [33, 12], [27, 18], [33, 18], [43, 20], [47, 20]]) {
    k.add({ key: 'pillar', ...k.at(tx, ty), solid: { w: 10, h: 5 } });
  }

  const enemy = (kind: EnemySpawn['kind'], tx: number, ty: number, extra: Partial<EnemySpawn> = {}) => ({
    kind,
    ...k.center(tx, ty),
    ...extra,
  });

  const enemies: EnemySpawn[] = [
    // B
    enemy('bat', 6, 14),
    enemy('bat', 12, 15),
    enemy('bat', 15, 18),
    enemy('bat', 9, 18),
    // C
    enemy('wisp', 26, 11),
    enemy('wisp', 34, 11),
    enemy('wisp', 30, 20),
    enemy('sentinel', 30, 15),
    // D
    enemy('sentinel', 27, 31),
    enemy('sentinel', 33, 31),
    enemy('bat', 30, 35),
    // E
    enemy('golem', 45, 14, { hideIf: 'golemDefeated' }),
  ];

  return {
    id: 'undercroft',
    name: 'The Undercroft',
    region: 'Beneath the Academy',
    width: W,
    height: H,
    ground: k.ground,
    objects: k.objects,
    npcs: [
      { id: 'chest', key: 'chest', frame: 'closed', frameIf: { flag: 'runeKey', frame: 'open' }, ...k.at(30, 30), static: true, solid: { w: 14, h: 8 } },
      {
        id: 'gate',
        key: 'gate',
        x: 40 * TILE + 8,
        y: 17 * TILE + 2,
        static: true,
        solid: { w: 16, h: 34 },
        hideIf: 'gateOpen',
      },
      { id: 'core', key: 'crystal_core', ...k.at(45, 14), static: true, showIf: 'golemDefeated' },
    ],
    enemies,
    shrines: [],
    entries: {
      top: { x: 8 * TILE, y: 34 * TILE },
      boss: { x: 45 * TILE, y: 8 * TILE + 8 },
    },
    exits: [
      { x: 8 * TILE - 12, y: 38 * TILE - 20, w: 24, h: 14, to: 'academy', entry: 'undercroft' },
      {
        x: 45 * TILE - 12,
        y: 6 * TILE - 20,
        w: 24,
        h: 14,
        to: 'academy',
        entry: 'undercroft',
        lockedUnless: 'golemDefeated',
        lockedText: 'Fallen crystal blocks these stairs.',
      },
    ],
    music: 'dungeon',
    faint: {
      map: 'academy',
      entry: 'dorm',
      text: 'You wake up in the infirmary.\nSomeone carried you out of the Undercroft.',
    },
    dark: true,
  };
}
