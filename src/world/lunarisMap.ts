import { TILE, Tile } from '../art/textures';
import { GUILDS } from '../guilds/guilds';
import { MapKit } from './mapKit';
import type { NpcSpawn, WorldMap } from './types';

/**
 * Lunaris City, the Guild Quarter.
 *
 *              Hall of Destiny (north)
 *   [boards]                         [boards]
 *   3 guild pavilions   fountain   3 guild pavilions
 *              1 pavilion (south)
 *              south gate to the Wildlands (closed)
 */

const W = 56;
const H = 40;

/** bottom-centre of each pavilion, in the same order as GUILDS */
const TENTS = [
  { x: 13 * TILE + 8, y: 16 * TILE }, // arcane
  { x: 13 * TILE + 8, y: 22 * TILE }, // vanguard
  { x: 13 * TILE + 8, y: 28 * TILE }, // shadow
  { x: 42 * TILE + 8, y: 16 * TILE }, // spirit
  { x: 42 * TILE + 8, y: 22 * TILE }, // crimson
  { x: 42 * TILE + 8, y: 28 * TILE }, // celestial
  { x: 28 * TILE, y: 33 * TILE }, // abyssal, a little apart
];

export function buildLunaris(): WorldMap {
  const k = new MapKit(W, H, 909, 'grass');

  // --- streets
  k.fill(0, 22, 10, 23, Tile.PATH); // west road from the Academy
  k.fill(10, 11, 45, 34, Tile.COBBLE); // guild quarter
  k.fill(27, 35, 28, H - 1, Tile.PATH); // south road (closed gate)
  k.reserve(0, 20, 11, 25);
  k.reserve(9, 4, 47, 36);
  k.reserve(25, 34, 30, H - 1);

  // --- the Hall of Destiny
  k.add({ key: 'destiny_hall', x: 28 * TILE, y: 11 * TILE, solid: { w: 104, h: 40, offsetY: -14 } });

  // --- pavilions of the seven guilds
  GUILDS.forEach((g, i) => {
    const t = TENTS[i];
    k.add({ key: `tent_${g.id}`, x: t.x, y: t.y, solid: { w: 40, h: 16 } });
  });

  // --- fountain, lamps, flower beds
  k.add({ key: 'fountain', x: 28 * TILE, y: 23 * TILE, solid: { w: 34, h: 12 } });
  for (const [tx, ty] of [[11, 12], [44, 12], [11, 33], [44, 33], [22, 18], [33, 18]]) {
    k.add({ key: 'lamp', ...k.at(tx, ty), solid: { w: 4, h: 3 } });
  }
  for (const [tx, ty] of [[20, 30], [35, 30]]) k.add({ key: 'flowerbed', ...k.at(tx, ty), solid: { w: 30, h: 8 } });

  // --- city houses around the quarter
  const house = (tx: number, ty: number, key: string) => {
    k.add({ key, x: (tx + 2) * TILE, y: (ty + 4) * TILE, solid: { w: 56, h: 36 } });
    k.reserve(tx - 1, ty - 1, tx + 4, ty + 5);
  };
  house(3, 9, 'house_blue');
  house(48, 8, 'house_green');
  house(48, 26, 'house_red');
  house(3, 28, 'library');

  // --- the closed south gate
  for (let x = 24; x <= 31; x++) {
    if (x === 27 || x === 28) continue;
    k.add({ key: 'fence_h', ...k.at(x, 36), solid: { w: 16, h: 5 } });
  }
  // the gate itself opens once the guard lets you through
  k.add({ key: 'fence_h', ...k.at(27, 37), solid: { w: 16, h: 5 }, hideIf: 'wildlandsOpen' });
  k.add({ key: 'fence_h', ...k.at(28, 37), solid: { w: 16, h: 5 }, hideIf: 'wildlandsOpen' });

  // --- the skyship dock (the Master years)
  k.reserve(45, 13, 55, 20);
  k.add({ key: 'skyship', x: 51 * TILE, y: 19 * TILE, showIf: 'gameComplete' });

  // --- people
  const npcs: NpcSpawn[] = GUILDS.map((g, i) => ({
    id: `envoy_${g.id}`,
    key: `envoy_${g.id}`,
    x: TENTS[i].x + (i < 3 ? 30 : i < 6 ? -30 : 0),
    y: TENTS[i].y + (i < 6 ? 0 : 22),
  }));
  npcs.push(
    { id: 'board', key: 'board', ...k.at(24, 13), static: true, solid: { w: 24, h: 6 } },
    { id: 'ranking', key: 'ranking', ...k.at(32, 13), static: true, solid: { w: 24, h: 6 } },
    { id: 'guard', key: 'npc_guard', ...k.at(29, 35) },
    { id: 'ysolde', key: 'npc_ysolde', ...k.at(20, 26), showIf: 'gameComplete', hideIf: 'appr_ysolde' },
    { id: 'aldric', key: 'npc_aldric', ...k.at(47, 17), showIf: 'gameComplete' },
  );

  k.scatterNature(0.03);

  return {
    id: 'lunaris',
    name: 'Lunaris City',
    region: 'The Guild Quarter',
    width: W,
    height: H,
    ground: k.ground,
    objects: k.objects,
    npcs,
    enemies: [],
    shrines: [],
    entries: {
      west: { x: 2 * TILE + 8, y: 23 * TILE + 4 },
      hall: { x: 28 * TILE, y: 13 * TILE },
      south: { x: 28 * TILE, y: 36 * TILE },
      dock: { x: 46 * TILE, y: 18 * TILE },
    },
    exits: [
      { x: 0, y: 21 * TILE, w: 6, h: 4 * TILE, to: 'academy', entry: 'east' },
      { x: 28 * TILE - 12, y: 11 * TILE - 16, w: 24, h: 12, to: 'destiny', entry: 'door' },
      {
        x: 27 * TILE,
        y: H * TILE - 8,
        w: 2 * TILE,
        h: 8,
        to: 'crossroads',
        entry: 'north',
        lockedUnless: 'wildlandsOpen',
        lockedText: 'The gate is closed.\nTalk to the guard.',
      },
    ],
    music: 'city',
    faint: {
      map: 'lunaris',
      entry: 'hall',
      text: 'You wake up on the steps of the Hall of Destiny.\nA priest has bandaged your wounds.',
    },
  };
}
