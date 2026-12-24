import type { EnemyKind } from '../entities/Enemy';
import type { ItemId } from '../items/items';
import type { Memory } from '../story/memory';
import type { MapId } from '../world/types';

/**
 * Secrets of Aetheria:
 * - three legends, hidden bosses that only wake when you do the right thing;
 * - the Golden Slime, somewhere else every game day;
 * - ten buried treasures, one on (almost) every map, each with a riddle.
 * The "Your Journey" page (H) shows the rumours and the riddles.
 */

// ---------------------------------------------------------------- legends

export interface Legend {
  id: 'toad' | 'moon' | 'prism';
  kind: EnemyKind;
  name: string;
  rumour: string;
  relic: string;
  /** what the relic gives, for good */
  bonus: { hp?: number; strength?: number; magic?: number; mana?: number };
  text: string;
}

export const LEGENDS: Legend[] = [
  {
    id: 'toad', kind: 'mossback', name: 'Old Mossback',
    rumour: 'Never fish in the Willowbrook pond at midnight, they say.',
    relic: 'Toad Crown', bonus: { hp: 1 }, text: '+1 heart',
  },
  {
    id: 'moon', kind: 'moonhorn', name: 'Moonhorn',
    rumour: 'At night, something comes to stand before the healed Heart Tree.',
    relic: 'Moon Antler', bonus: { mana: 10, magic: 1 }, text: '+1 spell damage, +10 max mana',
  },
  {
    id: 'prism', kind: 'prism', name: 'The Prism Colossus',
    rumour: 'Sing the five elements to the Crystal Core, quickly. Be very strong.',
    relic: 'Prism Heart', bonus: { strength: 2, magic: 2 }, text: '+2 sword and spell damage',
  },
];

export const hasRelic = (m: Memory, id: Legend['id']) => m.has('relic_' + id);
export const relicsFound = (m: Memory) => LEGENDS.filter((l) => hasRelic(m, l.id)).length;

export function relicBonus(m: Memory): { hp: number; strength: number; magic: number; mana: number } {
  const total = { hp: 0, strength: 0, magic: 0, mana: 0 };
  for (const l of LEGENDS) {
    if (!hasRelic(m, l.id)) continue;
    total.hp += l.bonus.hp ?? 0;
    total.strength += l.bonus.strength ?? 0;
    total.magic += l.bonus.magic ?? 0;
    total.mana += l.bonus.mana ?? 0;
  }
  return total;
}

// ---------------------------------------------------------------- the Golden Slime

const GOLD_MAPS: MapId[] = ['village', 'academy', 'crossroads', 'eldra', 'drake', 'homestead'];

/** where it hides today: one of the places you already know */
export function goldenSlimeMap(m: Memory, day: number): MapId | null {
  const known = GOLD_MAPS.filter((map) => m.has('visited_' + map));
  return known.length ? known[(day * 7 + 3) % known.length] : null;
}

// ---------------------------------------------------------------- buried treasures

export interface Treasure {
  map: MapId;
  riddle: string;
  /** a landmark of the map (object or person), or nothing for fixed tiles */
  anchor?: string;
  /** tiles from the landmark, or the tile itself without one */
  at: [number, number];
  gold: number;
  items: Partial<Record<ItemId, number>>;
}

export const TREASURES: Treasure[] = [
  { map: 'village', riddle: 'Where the north road ends and the wind begins, look left of the stone.', at: [28, 6], gold: 40, items: { flower: 3, cake: 1 } },
  { map: 'academy', riddle: 'Broken pillars still guard an empty floor in the north-east. Why?', at: [52, 6], gold: 60, items: { crystal: 1, book: 1 } },
  { map: 'undercroft', riddle: 'The chest that held the key had a neighbour on its right.', anchor: 'chest', at: [3, 0], gold: 80, items: { stone: 3, crystal: 1 } },
  { map: 'lunaris', riddle: 'The city drinks here. Three steps towards the sunrise, a coin rolled away.', anchor: 'fountain', at: [3, 0], gold: 100, items: { crystal: 2 } },
  { map: 'crossroads', riddle: 'Five steps from the wardens’ fire, towards the sunrise.', anchor: 'campfire', at: [5, 0], gold: 100, items: { pelt: 4 } },
  { map: 'eldra', riddle: 'The great tree gave its heart away. Its left foot kept a gift.', anchor: 'heart_tree', at: [-4, 1], gold: 120, items: { bark: 4, flower: 5 } },
  { map: 'drake', riddle: 'On the summit, beside the flame that would not die. The right side.', anchor: 'sacred_flame', at: [4, 0], gold: 140, items: { ember: 6 } },
  { map: 'abyss', riddle: 'Before the Door between two worlds, someone dropped their last hope.', anchor: 'void_door', at: [3, 3], gold: 160, items: { essence: 5 } },
  { map: 'homestead', riddle: 'Your pupils train right above it, in the far south-east corner.', at: [19, 25], gold: 120, items: { stone: 4, cake: 2 } },
  { map: 'skyhaven', riddle: 'Above the clouds, where the skyship lands, two steps from the captain.', anchor: 'aldric_sky', at: [2, 1], gold: 200, items: { skysteel: 3 } },
];

export const treasureFound = (m: Memory, t: Treasure) => m.has('treasure_' + t.map);
export const treasuresFound = (m: Memory) => TREASURES.filter((t) => treasureFound(m, t)).length;
