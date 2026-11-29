import { ALL_MAPS, buildMap } from './maps';
import type { Exit, MapId } from './types';

/**
 * Finding the way between maps, for the objective arrow.
 * The links are the exits of every map (built once, the first time they are needed),
 * plus the skyship between Lunaris and Sky Haven.
 */

let links: Map<MapId, Exit[]> | null = null;

function graph(): Map<MapId, Exit[]> {
  if (!links) {
    links = new Map();
    for (const id of ALL_MAPS) links.set(id, buildMap(id).exits);
  }
  return links;
}

/** The first step from one map toward another: an exit to walk into, or someone to talk to. */
export function nextStep(from: MapId, to: MapId): { exit: Exit } | { npc: string } | null {
  if (from === to) return null;
  // the skyship is not an exit: you sail with Captain Aldric
  if (from === 'skyhaven') return { npc: 'aldric_sky' };
  if (to === 'skyhaven') {
    if (from === 'lunaris') return { npc: 'aldric' };
    to = 'lunaris';
  }

  // breadth-first search over the exits, remembering the first exit taken
  const g = graph();
  const seen = new Set<MapId>([from]);
  const queue: { map: MapId; first: Exit }[] = [];
  for (const exit of g.get(from) ?? []) {
    if (!seen.has(exit.to)) {
      seen.add(exit.to);
      queue.push({ map: exit.to, first: exit });
    }
  }
  while (queue.length > 0) {
    const { map, first } = queue.shift()!;
    if (map === to) return { exit: first };
    for (const exit of g.get(map) ?? []) {
      if (!seen.has(exit.to)) {
        seen.add(exit.to);
        queue.push({ map: exit.to, first });
      }
    }
  }
  return null;
}
