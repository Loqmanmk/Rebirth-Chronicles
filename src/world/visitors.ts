import { TILE } from '../art/textures';
import { FRIENDS, hearts } from '../story/friends';
import { memory } from '../story/memory';
import { clockNow } from '../systems/clock';
import { cosyLevel, placedDecor } from '../systems/decor';
import type { WorldMap } from './types';

/**
 * Friends (3 hearts or more) come to visit a cosy Homestead: other people every game day,
 * up to 3 at a time. They stand where you left some room for them.
 */

const HEARTS = 3;
const SPOTS: [number, number][] = [[28, 13], [31, 16], [26, 17], [34, 13], [29, 18], [36, 17], [30, 11], [23, 17]];

export function visitorsToday(): string[] {
  const level = cosyLevel(memory);
  if (level === 0 || !memory.has('home1')) return [];
  const friends = FRIENDS.filter((f) => f.id !== 'hobb' && hearts(memory, f.id) >= HEARTS);
  const count = Math.min(friends.length, level >= 5 ? 3 : level >= 3 ? 2 : 1);
  const day = clockNow(memory, 'homestead').day;
  return Array.from({ length: count }, (_, i) => friends[(day + i) % friends.length].id);
}

export function addVisitors(map: WorldMap): void {
  if (map.id !== 'homestead') return;
  const decor = placedDecor(memory);
  const taken = (tx: number, ty: number) =>
    decor.some((d) => Math.abs(d.tx - tx) <= 1 && Math.abs(d.ty - ty) <= 1) ||
    map.npcs.some((n) => Math.hypot(n.x - tx * TILE, n.y - ty * TILE) < TILE * 2) ||
    map.objects.some((o) => o.solid && Math.hypot(o.x - (tx + 0.5) * TILE, o.y - (ty + 1) * TILE) < TILE * 1.5);
  // the nice spots first; in a full garden, any place with some room
  const anywhere: [number, number][] = [];
  for (let ty = 8; ty <= 24; ty++) for (let tx = 23; tx <= 35; tx++) if (ty < 14 || ty > 15) anywhere.push([tx, ty]);
  visitorsToday().forEach((id) => {
    const spot = [...SPOTS, ...anywhere].find(([tx, ty]) => !taken(tx, ty));
    if (spot) map.npcs.push({ id, key: 'npc_' + id, x: (spot[0] + 0.5) * TILE, y: (spot[1] + 1) * TILE });
  });
}
