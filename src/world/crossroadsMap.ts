import { TILE, Tile } from '../art/textures';
import { MapKit } from './mapKit';
import type { EnemySpawn, WorldMap } from './types';

/**
 * The Wildlands Crossroads, south of Lunaris City.
 * North: Lunaris.  West: Eldra Woods.  East: Drake Peaks.  South: the mist of the Abyss (closed).
 * The road wardens camp near the crossing.
 */

const W = 50;
const H = 40;

export function buildCrossroads(): WorldMap {
  const k = new MapKit(W, H, 3131, 'grass');

  // --- roads
  k.fill(24, 0, 25, 33, Tile.DIRT);
  k.fill(0, 20, W - 1, 21, Tile.DIRT);
  k.reserve(22, 0, 27, 35);
  k.reserve(0, 18, W - 1, 23);

  // --- the wardens' camp
  k.fill(28, 12, 39, 18, Tile.DIRT);
  k.reserve(27, 10, 40, 19);
  k.add({ key: 'tent_vanguard', x: 31 * TILE, y: 15 * TILE, solid: { w: 40, h: 16 } });
  k.add({ key: 'tent_vanguard', x: 37 * TILE, y: 15 * TILE, solid: { w: 40, h: 16 } });
  k.add({ key: 'campfire', ...k.at(34, 17), anim: 'campfire-burn', solid: { w: 12, h: 5 } });

  // --- signposts at the crossing
  k.add({ key: 'sign', ...k.at(23, 19), solid: { w: 6, h: 4 } });
  k.add({ key: 'sign', ...k.at(26, 22), solid: { w: 6, h: 4 } });

  // --- the mist of the Abyss, at the end of the south road
  k.fill(20, 33, 29, 37, Tile.ASH);
  k.reserve(18, 31, 31, H - 1);
  k.add({ key: 'mist_gate', x: 25 * TILE, y: 37 * TILE, anim: 'mist-swirl', solid: { w: 76, h: 22 } });

  // --- wild animals
  const enemy = (kind: EnemySpawn['kind'], tx: number, ty: number): EnemySpawn => ({ kind, ...k.center(tx, ty) });
  const enemies: EnemySpawn[] = [
    enemy('wolf', 9, 9),
    enemy('wolf', 13, 12),
    enemy('wolf', 7, 14),
    enemy('wolf', 41, 29),
    enemy('wolf', 44, 33),
    enemy('slime', 9, 29),
    enemy('slime', 13, 33),
    enemy('slime', 15, 28),
  ];
  for (const e of enemies) k.reserve(Math.floor(e.x / TILE) - 1, Math.floor(e.y / TILE) - 1, Math.floor(e.x / TILE) + 1, Math.floor(e.y / TILE) + 1);

  k.scatterNature(0.035);

  return {
    id: 'crossroads',
    name: 'The Crossroads',
    region: 'The Wildlands',
    width: W,
    height: H,
    ground: k.ground,
    objects: k.objects,
    npcs: [
      { id: 'rhea', key: 'npc_rhea', ...k.at(34, 15) },
      { id: 'lyra', key: 'npc_lyra', ...k.at(32, 18) },
      { id: 'stranger', key: 'npc_stranger', ...k.at(36, 18), showIf: 'drakeheart', hideIf: 'strangerMet' },
      { id: 'mist', key: 'sign', ...k.at(21, 34), static: true, solid: { w: 6, h: 4 } },
    ],
    enemies,
    shrines: [],
    entries: {
      north: { x: 25 * TILE, y: 2 * TILE + 8 },
      west: { x: 2 * TILE, y: 21 * TILE + 4 },
      east: { x: (W - 2) * TILE, y: 21 * TILE + 4 },
      camp: { x: 34 * TILE, y: 19 * TILE + 8 },
      abyss: { x: 25 * TILE, y: 31 * TILE },
    },
    exits: [
      { x: 24 * TILE, y: 0, w: 2 * TILE, h: 6, to: 'lunaris', entry: 'south' },
      {
        // walk into the black mist
        x: 23 * TILE,
        y: 34 * TILE + 8,
        w: 4 * TILE,
        h: 14,
        to: 'abyss',
        entry: 'south',
        lockedUnless: 'strangerMet',
        lockedText: 'The mist pushes you back.\nNot yet.',
      },
      {
        x: 0,
        y: 19 * TILE,
        w: 6,
        h: 4 * TILE,
        to: 'eldra',
        entry: 'east',
        lockedUnless: 'metRhea',
        lockedText: "The wardens' camp is just east of here.\nTalk to Captain Rhea first.",
        minLevel: 12,
      },
      {
        x: W * TILE - 6,
        y: 19 * TILE,
        w: 6,
        h: 4 * TILE,
        to: 'drake',
        entry: 'west',
        lockedUnless: 'sylvanBlessing',
        lockedText: 'Rhea: "One seal at a time.\nEldra Woods first."',
        minLevel: 15,
      },
    ],
    music: 'wild',
    faint: {
      map: 'crossroads',
      entry: 'camp',
      text: "You wake up by the wardens' campfire.\nCaptain Rhea is cleaning her sword.",
    },
  };
}
