import { TILE } from '../art/textures';
import type { NpcSpawn, WorldMap } from './types';

/** Things of the side missions (story/friends.ts), animals to befriend (story/pets.ts) and cooking pots. */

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
  { map: 'village', tx: 34, ty: 8, spawn: { id: 'pet_fox', key: 'pet_fox', hideIf: 'pet_fox' } },
  { map: 'village', tx: 17, ty: 26, spawn: { id: 'pet_slime', key: 'pet_slime', showIf: 'kingSlimeDefeated', hideIf: 'pet_slime' } },
  { map: 'academy', tx: 44, ty: 18, spawn: { id: 'pet_owl', key: 'pet_owl', showIf: 'enrolled', hideIf: 'pet_owl' } },
  { map: 'drake', tx: 14, ty: 33, spawn: { id: 'pet_drake', key: 'pet_drake', showIf: 'fragment2', hideIf: 'pet_drake' } },
  ...([['village', 37, 20], ['academy', 20, 29], ['lunaris', 40, 32], ['crossroads', 37, 16], ['eldra', 38, 25], ['drake', 14, 39], ['homestead', 25, 16]] as const).map(
    ([map, tx, ty]) => ({ map, tx, ty, spawn: { id: 'cookpot', key: 'cookpot' } }),
  ),
];

const NATURE = new Set(['tree', 'pine', 'bush', 'rock', 'mushroom', 'crag', 'boulder']);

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
    map.npcs.push({ ...o.spawn, x, y, static: true, solid: { w: 8, h: 4 }, ...(o.spawn.key.startsWith('pet_') ? { frame: 'a' } : {}) });
  }
}
