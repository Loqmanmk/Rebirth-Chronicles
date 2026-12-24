import { Tile } from '../art/textures';
import type { Memory } from '../story/memory';
import type { MapId } from '../world/types';
import { clockNow, type ClockState } from './clock';

/**
 * Fish: what lives where, and when. You can fish in water, but also in lava,
 * in the void of the Abyss, and in the open sky.
 *
 * Fish are counted in the memory's items ('fish_<id>'). The best size is 'fishBest_<id>' (cm),
 * and every fish ever caught stays in 'caught_<id>' for the fish book.
 */

export type Liquid = 'water' | 'lava' | 'void' | 'sky';
/** 0 common, 1 uncommon, 2 rare */
export type Rank = 0 | 1 | 2;

export interface Fish {
  id: string;
  name: string;
  liquid: Liquid;
  rank: Rank;
  /** size in cm */
  size: [number, number];
  /** clue in the fish book */
  clue: string;
  when?: (c: ClockState) => boolean;
}

const night = (c: ClockState) => c.hour >= 20 || c.hour < 5;

export const FISH: Fish[] = [
  { id: 'minnow', name: 'Pond Minnow', liquid: 'water', rank: 0, size: [4, 11], clue: 'in the pond, always' },
  { id: 'whisker', name: 'Mudwhisker', liquid: 'water', rank: 0, size: [20, 48], clue: 'in the pond, always' },
  { id: 'moonfin', name: 'Moonfin', liquid: 'water', rank: 1, size: [18, 40], clue: 'in the pond, at night', when: night },
  { id: 'raindancer', name: 'Raindancer', liquid: 'water', rank: 1, size: [15, 36], clue: 'in the pond, in the rain', when: (c) => c.weather === 'rain' || c.weather === 'storm' },
  { id: 'frostscale', name: 'Frostscale', liquid: 'water', rank: 1, size: [22, 50], clue: 'in the pond, in the snow', when: (c) => c.weather === 'snow' },
  { id: 'kingcarp', name: 'Old King Carp', liquid: 'water', rank: 2, size: [70, 130], clue: 'in the pond, very rarely' },
  { id: 'emberfin', name: 'Emberfin', liquid: 'lava', rank: 0, size: [16, 38], clue: 'in lava' },
  { id: 'cindereel', name: 'Cinder Eel', liquid: 'lava', rank: 2, size: [90, 180], clue: 'in lava, very rarely' },
  { id: 'hollowfish', name: 'Hollowfish', liquid: 'void', rank: 1, size: [10, 30], clue: 'in the void of the Abyss' },
  { id: 'stareater', name: 'Star Eater', liquid: 'void', rank: 2, size: [100, 220], clue: 'in the void, very rarely' },
  { id: 'cloudray', name: 'Cloud Ray', liquid: 'sky', rank: 1, size: [40, 90], clue: 'in the sky around Sky Haven' },
  { id: 'thunderkoi', name: 'Thunder Koi', liquid: 'sky', rank: 2, size: [80, 160], clue: 'in the sky, very rarely' },
];

export const RANK_NAMES = ['common', 'uncommon', 'rare'] as const;
export const FISH_XP = [6, 15, 40];
const FISH_GOLD = [3, 9, 30];
/** how often each rank bites, when it is there at all */
const WEIGHT = [10, 6, 1.1];
const TREASURE_CHANCE = 0.07;

export function liquidOf(tile: number | undefined): Liquid | null {
  switch (tile) {
    case Tile.WATER:
      return 'water';
    case Tile.LAVA:
      return 'lava';
    case Tile.VOID:
      return 'void';
    case Tile.SKY:
      return 'sky';
    default:
      return null;
  }
}

/** What is on the hook this time: a fish, or a lost treasure. */
export function whatBites(m: Memory, map: MapId, liquid: Liquid, random = Math.random): Fish | 'treasure' {
  if (random() < TREASURE_CHANCE) return 'treasure';
  const c = clockNow(m, map);
  const here = FISH.filter((f) => f.liquid === liquid && (!f.when || f.when(c)));
  let r = random() * here.reduce((sum, f) => sum + WEIGHT[f.rank], 0);
  for (const f of here) {
    r -= WEIGHT[f.rank];
    if (r < 0) return f;
  }
  return here[0];
}

export interface Catch {
  size: number;
  first: boolean;
  record: boolean;
}

/** Puts the fish in the bag and in the fish book. */
export function keepFish(m: Memory, f: Fish, random = Math.random): Catch {
  const size = Math.round(f.size[0] + (f.size[1] - f.size[0]) * random());
  const first = !m.has('caught_' + f.id);
  const record = !first && size > m.num('fishBest_' + f.id);
  m.set('caught_' + f.id);
  if (first || record) m.set('fishBest_' + f.id, size);
  m.addItem('fish_' + f.id);
  return { size, first, record };
}

export const fishSpecies = (m: Memory) => FISH.filter((f) => m.has('caught_' + f.id)).length;

/** fish in the bag, of one rank or of all */
export function fishCount(m: Memory, rank?: Rank): number {
  return FISH.filter((f) => rank === undefined || f.rank === rank).reduce((n, f) => n + m.itemCount('fish_' + f.id), 0);
}

/**
 * Fish that can be used where this rank is asked for: the simplest first.
 * A rare fish is never used up by a recipe that does not ask for one.
 */
function usable(rank: Rank): Fish[] {
  return FISH.filter((f) => (rank === 2 ? f.rank === 2 : f.rank >= rank && f.rank < 2)).sort((a, b) => a.rank - b.rank);
}

export function usableFish(m: Memory, rank: Rank): number {
  return usable(rank).reduce((n, f) => n + m.itemCount('fish_' + f.id), 0);
}

export function takeFish(m: Memory, rank: Rank, count: number): boolean {
  if (usableFish(m, rank) < count) return false;
  for (const f of usable(rank)) {
    const n = Math.min(count, m.itemCount('fish_' + f.id));
    if (n > 0) m.addItem('fish_' + f.id, -n);
    count -= n;
  }
  return true;
}

/** Tobin buys everything except rare fish. */
export function fishValue(m: Memory): { count: number; gold: number } {
  const forSale = FISH.filter((f) => f.rank < 2);
  return {
    count: forSale.reduce((n, f) => n + m.itemCount('fish_' + f.id), 0),
    gold: forSale.reduce((n, f) => n + m.itemCount('fish_' + f.id) * FISH_GOLD[f.rank], 0),
  };
}

export function sellFish(m: Memory): void {
  const { gold } = fishValue(m);
  for (const f of FISH) if (f.rank < 2) m.items['fish_' + f.id] = 0;
  m.addItem('gold', gold);
}
