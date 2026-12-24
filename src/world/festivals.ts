import { TILE } from '../art/textures';
import { currentEvent } from '../systems/clock';
import { clearNature } from './sideObjects';
import type { WorldMap } from './types';

/**
 * Festival decorations, added to the maps while a festival is on (real calendar):
 * - Winter Festival (15 Dec - 6 Jan): a lit-up tree with a present for you
 *   in Willowbrook and Lunaris;
 * - Harvest Night (24 Oct - 3 Nov): pumpkin lanterns in the villages.
 */

const at = (tx: number, ty: number) => ({ x: tx * TILE + TILE / 2, y: (ty + 1) * TILE });

const TREES: Partial<Record<WorldMap['id'], [number, number]>> = {
  village: [27, 20],
  lunaris: [24, 22],
  homestead: [23, 19], // beside the path, not in the training yard
};

const PUMPKINS: Partial<Record<WorldMap['id'], [number, number][]>> = {
  village: [[12, 14], [14, 14], [37, 14], [42, 14], [21, 32], [44, 32], [29, 25], [33, 25]],
  lunaris: [[22, 24], [26, 24], [30, 26]],
  homestead: [[14, 19], [18, 19]],
};

export function addFestival(map: WorldMap): void {
  const event = currentEvent();
  if (event === 'winter-festival') {
    const spot = TREES[map.id];
    if (!spot) return;
    clearNature(map, at(spot[0], spot[1]), 2.2);
    map.npcs.push({ id: 'festival_tree', key: 'festival_tree', ...at(spot[0], spot[1]), static: true, solid: { w: 20, h: 8 } });
  } else if (event === 'harvest-night') {
    for (const [tx, ty] of PUMPKINS[map.id] ?? []) map.objects.push({ key: 'pumpkin', ...at(tx, ty) });
  }
}
