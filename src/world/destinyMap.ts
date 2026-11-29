import { TILE, Tile } from '../art/textures';
import { GUILDS } from '../guilds/guilds';
import { MapKit } from './mapKit';
import type { WorldMap } from './types';

/**
 * Inside the Hall of Destiny: the Oracle's altar, seven braziers,
 * and a round floor where the Trial of Strength (and later the Proving Grounds) is fought.
 */

const W = 32;
const H = 26;

/** centre of the fighting floor */
export const ARENA_CENTER = { x: 16 * TILE, y: 14 * TILE };

export function buildDestiny(): WorldMap {
  const k = new MapKit(W, H, 1212, Tile.WALL);
  k.fill(3, 3, 28, 22, Tile.STONE_FLOOR);
  k.fill(9, 9, 22, 19, Tile.COBBLE); // the arena circle (square for now)

  // seven braziers, one per guild, behind the altar
  GUILDS.forEach((g, i) => {
    k.add({ key: 'brazier', x: (7 + i * 3) * TILE + 8, y: 5 * TILE, anim: 'brazier-burn', tint: g.color, solid: { w: 8, h: 4 } });
  });
  k.add({ key: 'altar', x: 16 * TILE, y: 7 * TILE + 4, solid: { w: 30, h: 6 } });

  for (const [tx, ty] of [[5, 10], [26, 10], [5, 18], [26, 18]]) {
    k.add({ key: 'pillar', ...k.at(tx, ty), solid: { w: 10, h: 5 } });
  }
  k.add({ key: 'stairs_up', x: 16 * TILE, y: 24 * TILE });

  return {
    id: 'destiny',
    name: 'Hall of Destiny',
    region: 'Lunaris City',
    width: W,
    height: H,
    ground: k.ground,
    objects: k.objects,
    npcs: [{ id: 'oracle', key: 'npc_oracle', x: 16 * TILE, y: 6 * TILE + 2 }],
    enemies: [],
    shrines: [],
    entries: {
      door: { x: 16 * TILE, y: 20 * TILE },
    },
    exits: [{ x: 16 * TILE - 12, y: 24 * TILE - 20, w: 24, h: 14, to: 'lunaris', entry: 'hall' }],
    music: 'city',
    faint: {
      map: 'lunaris',
      entry: 'hall',
      text: 'You wake up on the steps of the Hall of Destiny.\nThe Oracle will wait for you.',
    },
  };
}
