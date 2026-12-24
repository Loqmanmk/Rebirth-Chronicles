import { ITEMS, type Cost, type ItemId } from '../items/items';
import type { Memory } from '../story/memory';
import { clockMs, DAY_MS } from './clock';
import { RANK_NAMES, takeFish, usableFish, type Rank } from './fishing';

/**
 * Cooking pots: turn fish and ingredients into meals.
 * A meal heals you at once and makes you stronger for a while (half a game day, 10 real minutes).
 * Only one meal works at a time: a new one replaces the old one.
 */

export interface Bonus {
  hp: number;
  strength: number;
  magic: number;
  mana: number;
}

export interface Recipe {
  id: string;
  name: string;
  text: string;
  fish?: { rank: Rank; count: number };
  cost: Cost;
  bonus?: Partial<Bonus>;
  /** makes things for the bag instead of a meal */
  gives?: { item: ItemId; count: number };
}

export const RECIPES: Recipe[] = [
  { id: 'grilled', name: 'Grilled Fish', text: 'Heals you, +1 heart', fish: { rank: 0, count: 1 }, cost: {}, bonus: { hp: 1 } },
  { id: 'soup', name: 'Meadow Soup', text: 'Heals you, +12 max mana', fish: { rank: 0, count: 1 }, cost: { flower: 2 }, bonus: { mana: 12 } },
  { id: 'skewer', name: "Hunter's Skewer", text: 'Heals you, +2 sword damage', fish: { rank: 0, count: 2 }, cost: { gel: 2 }, bonus: { strength: 2 } },
  { id: 'chowder', name: 'Midnight Chowder', text: 'Heals you, +2 spell damage, +6 max mana', fish: { rank: 1, count: 1 }, cost: { flower: 1, gel: 1 }, bonus: { magic: 2, mana: 6 } },
  { id: 'feast', name: 'Royal Feast', text: 'Heals you, +2 hearts, +3 sword, +3 spells, +12 mana', fish: { rank: 2, count: 1 }, cost: { flower: 2, cake: 1 }, bonus: { hp: 2, strength: 3, magic: 3, mana: 12 } },
  { id: 'honeycake', name: 'Honey Cakes', text: '2 Honey Cakes for your bag (friends and foxes love them)', cost: { flower: 2, gold: 10 }, gives: { item: 'cake', count: 2 } },
];

const RECIPE_BY_ID = Object.fromEntries(RECIPES.map((r) => [r.id, r])) as Record<string, Recipe | undefined>;

export function canCook(m: Memory, r: Recipe): boolean {
  return m.canPay(r.cost) && (!r.fish || usableFish(m, r.fish.rank) >= r.fish.count);
}

export function recipeCost(r: Recipe): string {
  const parts = r.fish ? [`${r.fish.count} ${RANK_NAMES[r.fish.rank]} fish`] : [];
  for (const [id, n] of Object.entries(r.cost) as [ItemId, number][]) parts.push(`${n} ${n === 1 ? ITEMS[id].name : ITEMS[id].plural}`);
  return parts.join(', ');
}

const MEAL_MS = DAY_MS / 2;

/** Takes the ingredients, and starts the meal (or fills the bag). False when something is missing. */
export function cook(m: Memory, r: Recipe): boolean {
  if (!canCook(m, r)) return false;
  if (r.fish) takeFish(m, r.fish.rank, r.fish.count);
  m.pay(r.cost);
  m.set('cooked_' + r.id);
  if (r.gives) m.addItem(r.gives.item, r.gives.count);
  else {
    m.set('meal', r.id);
    m.set('mealUntil', clockMs(m) + MEAL_MS);
  }
  return true;
}

export const dishesCooked = (m: Memory) => RECIPES.filter((r) => m.has('cooked_' + r.id)).length;

/** the meal that works right now */
export function currentMeal(m: Memory): { recipe: Recipe; minutes: number } | null {
  const recipe = RECIPE_BY_ID[String(m.get('meal') ?? '')];
  const left = m.num('mealUntil') - clockMs(m);
  return recipe && left > 0 ? { recipe, minutes: Math.ceil(left / 60000) } : null;
}

export function mealBonus(m: Memory): Bonus {
  return { hp: 0, strength: 0, magic: 0, mana: 0, ...currentMeal(m)?.recipe.bonus };
}

/** true once, when a meal has just worn off */
export function mealEnded(m: Memory): boolean {
  if (!m.get('meal') || currentMeal(m)) return false;
  m.set('meal', '');
  return true;
}
