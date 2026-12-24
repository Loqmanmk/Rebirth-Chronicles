import { TILE } from '../art/textures';
import type { NpcSpawn, WorldMap } from './types';

/** Things of the side missions (story/friends.ts) that lie or wait somewhere in the world. */

interface SideObject {
  map: WorldMap['id'];
  tx: number;
  ty: number;
  spawn: Pick<NpcSpawn, 'id' | 'key' | 'showIf' | 'hideIf'>;
}

const SIDE_OBJECTS: SideObject[] = [
  { map: 'village', tx: 25, ty: 37, spawn: { id: 'lost_cat', key: 'lost_cat', showIf: 'sm_cat_on', hideIf: 'sm_cat_found' } },
  { map: 'village', tx: 43, ty: 25, spawn: { id: 'biscuit', key: 'lost_cat', showIf: 'sm_cat_done' } },
  { map: 'eldra', tx: 24, ty: 31, spawn: { id: 'lost_flute', key: 'lost_flute', showIf: 'sm_flute_on', hideIf: 'sm_flute_found' } },
];

const NATURE = new Set(['tree', 'pine', 'bush', 'rock', 'mushroom']);

/** Takes away trees, bushes and rocks around a point. */
export function clearNature(map: WorldMap, p: { x: number; y: number }, tiles: number): void {
  map.objects = map.objects.filter((n) => !NATURE.has(n.key) || Math.hypot(n.x - p.x, n.y - p.y) > TILE * tiles);
}

export function addSideObjects(map: WorldMap): void {
  for (const o of SIDE_OBJECTS) {
    if (o.map !== map.id) continue;
    const x = o.tx * TILE + TILE / 2;
    const y = (o.ty + 1) * TILE;
    // a small clearing, so nothing hides it or blocks the way
    clearNature(map, { x, y }, 1.8);
    map.npcs.push({ ...o.spawn, x, y, static: true, solid: { w: 8, h: 4 } });
  }
}
