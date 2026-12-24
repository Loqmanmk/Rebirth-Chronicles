import type { Memory } from '../story/memory';

/**
 * Decorating your Homestead: what you can place, what it costs, and how cosy it makes the place.
 * What you placed is in the memory flag 'decor', wild trees you cleared are in 'decorCleared'.
 * Picking something up gives all its gold back, so you can change your mind as often as you like.
 */

export interface DecorDef {
  id: string;
  /** texture and 3D model */
  key: string;
  name: string;
  price: number;
  /** how much it adds to the cosiness */
  points: number;
  /** floor things lie under other things and can be walked on */
  floor?: boolean;
  /** collision box in pixels, from the bottom-centre */
  solid?: { w: number; h: number };
  frame?: string;
  anim?: string;
  /** trophies: only after this memory flag (or any flag that starts with it) */
  needs?: string;
  needsText?: string;
}

export const CATEGORIES: { name: string; items: DecorDef[] }[] = [
  {
    name: 'Garden',
    items: [
      { id: 'bush', key: 'bush', name: 'Bush', price: 5, points: 1, solid: { w: 12, h: 5 } },
      { id: 'tree', key: 'tree', name: 'Round Tree', price: 10, points: 1, solid: { w: 10, h: 6 } },
      { id: 'pine', key: 'pine', name: 'Pine', price: 10, points: 1, solid: { w: 12, h: 8 } },
      { id: 'rock', key: 'rock', name: 'Mossy Rock', price: 5, points: 1, solid: { w: 12, h: 5 } },
      { id: 'mushroom', key: 'mushroom', name: 'Glowing Mushrooms', price: 8, points: 1 },
      { id: 'flowerbed', key: 'flowerbed', name: 'Flower Bed', price: 20, points: 2, solid: { w: 28, h: 7 } },
      { id: 'snowman', key: 'snowman', name: 'Snowman (never melts)', price: 25, points: 2, solid: { w: 12, h: 6 } },
    ],
  },
  {
    name: 'Paths and fences',
    items: [
      { id: 'path', key: 'deco_path', name: 'Stone Path', price: 3, points: 0.25, floor: true },
      { id: 'deck', key: 'deco_wood', name: 'Wooden Floor', price: 4, points: 0.25, floor: true },
      { id: 'fence_h', key: 'fence_h', name: 'Fence (across)', price: 4, points: 0.25, solid: { w: 16, h: 5 } },
      { id: 'fence_v', key: 'fence_v', name: 'Fence (along)', price: 4, points: 0.25, solid: { w: 4, h: 15 } },
      { id: 'lamp', key: 'lamp', name: 'Lamp', price: 30, points: 3, solid: { w: 5, h: 4 } },
    ],
  },
  {
    name: 'Comfort',
    items: [
      { id: 'bench', key: 'deco_bench', name: 'Garden Bench', price: 30, points: 3, solid: { w: 22, h: 6 } },
      { id: 'table', key: 'deco_table', name: 'Picnic Table', price: 40, points: 3, solid: { w: 20, h: 8 } },
      { id: 'campfire', key: 'campfire', name: 'Campfire', price: 40, points: 3, solid: { w: 12, h: 5 }, frame: 'a', anim: 'campfire-burn' },
      { id: 'pumpkin', key: 'pumpkin', name: 'Pumpkin Lantern', price: 15, points: 2, solid: { w: 10, h: 5 } },
      { id: 'pethouse', key: 'pet_house', name: 'Pet House', price: 60, points: 4, solid: { w: 20, h: 9 }, needs: 'petActive', needsText: 'befriend a pet' },
      { id: 'well', key: 'well', name: 'Stone Well', price: 80, points: 5, solid: { w: 24, h: 12 } },
      { id: 'fountain', key: 'fountain', name: 'Fountain', price: 200, points: 8, solid: { w: 34, h: 12 } },
    ],
  },
  {
    name: 'Treasures',
    items: [
      { id: 'slimestatue', key: 'slime_statue', name: 'King Slime Statue', price: 100, points: 6, solid: { w: 16, h: 8 }, needs: 'kingSlimeDefeated', needsText: 'defeat the King Slime' },
      { id: 'crystal', key: 'crystal_core', name: 'Singing Crystal', price: 150, points: 7, solid: { w: 10, h: 5 }, needs: 'golemDefeated', needsText: 'defeat the Crystal Golem' },
      { id: 'skull', key: 'dragon_skull', name: 'Ashwyrm Skull', price: 250, points: 9, solid: { w: 26, h: 9 }, needs: 'ashwyrmDefeated', needsText: 'defeat the Ashwyrm' },
      { id: 'voidcrystal', key: 'void_crystal', name: 'Void Crystal', price: 120, points: 6, solid: { w: 10, h: 4 }, needs: 'hollowDefeated', needsText: 'defeat the Hollow One' },
      { id: 'arch', key: 'sky_arch', name: 'Sky Arch', price: 300, points: 9, solid: { w: 36, h: 6 }, needs: 'skyVisited', needsText: 'visit Sky Haven' },
      { id: 'festivaltree', key: 'festival_tree', name: 'Festival Tree', price: 150, points: 7, solid: { w: 20, h: 8 }, needs: 'festivalGift', needsText: 'open a Winter Festival present' },
    ],
  },
  {
    name: 'Legends',
    items: [
      { id: 'goldslime', key: 'gold_slime_statue', name: 'Golden Slime Statue', price: 200, points: 7, solid: { w: 14, h: 6 }, needs: 'goldSlimes', needsText: 'catch the Golden Slime' },
      { id: 'toad', key: 'toad_statue', name: 'Mossback Statue', price: 150, points: 8, solid: { w: 18, h: 8 }, needs: 'relic_toad', needsText: 'a secret of the pond' },
      { id: 'antlers', key: 'moon_antlers', name: 'Moonlight Antlers', price: 250, points: 9, solid: { w: 12, h: 6 }, needs: 'relic_moon', needsText: 'a secret of the woods' },
      { id: 'prism', key: 'prism_lamp', name: 'Prism Lamp', price: 350, points: 10, solid: { w: 10, h: 6 }, needs: 'relic_prism', needsText: 'a secret of the Core' },
    ],
  },
];

export const DECOR = Object.fromEntries(CATEGORIES.flatMap((c) => c.items).map((d) => [d.id, d])) as Record<string, DecorDef | undefined>;

export function decorUnlocked(m: Memory, d: DecorDef): boolean {
  return !d.needs || Object.keys(m.flags).some((k) => k.startsWith(d.needs!) && m.flags[k]);
}

// ---------------------------------------------------------------- what is placed

export interface PlacedDecor {
  id: string;
  tx: number;
  ty: number;
}

export const MAX_DECOR = 150;

function read<T>(m: Memory, flag: string): T[] {
  try {
    const list = JSON.parse(String(m.get(flag) ?? '[]'));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export const placedDecor = (m: Memory) => read<PlacedDecor>(m, 'decor').filter((p) => DECOR[p.id]);
export const saveDecor = (m: Memory, list: PlacedDecor[]) => m.set('decor', JSON.stringify(list));

/** wild trees, bushes and rocks taken away (as "x,y" of the map object) */
export const clearedNature = (m: Memory) => read<string>(m, 'decorCleared');
export const saveCleared = (m: Memory, list: string[]) => m.set('decorCleared', JSON.stringify(list));

// ---------------------------------------------------------------- cosiness

/** points for cosiness 1, 2, 3, 4 and 5 */
const COSY = [6, 18, 35, 60, 90];
export const MAX_COSY = COSY.length;

/**
 * Different things count most: the first of a kind also gives 2 extra points,
 * and after 6 of the same kind, more of them do not add anything.
 */
export function cosyPoints(m: Memory): number {
  const count: Record<string, number> = {};
  let points = 0;
  for (const p of placedDecor(m)) {
    count[p.id] = (count[p.id] ?? 0) + 1;
    if (count[p.id] === 1) points += 2;
    if (count[p.id] <= 6) points += DECOR[p.id]!.points;
  }
  return Math.floor(points);
}

export function cosyLevel(m: Memory): number {
  const p = cosyPoints(m);
  return COSY.filter((need) => p >= need).length;
}

export function cosyText(m: Memory): string {
  const level = cosyLevel(m);
  const next = COSY[level];
  return `Cosiness ${'★'.repeat(level)}${'☆'.repeat(MAX_COSY - level)}  ${cosyPoints(m)}${next ? ` / ${next}` : ''}`;
}
