import type { EnemyKind } from '../entities/Enemy';
import type { Memory } from '../story/memory';

/**
 * Materials, gold, loot and equipment.
 * Enemies drop materials and gold all game long. In the Master years you craft
 * equipment from them at your workbench.
 */

export type ItemId = 'gold' | 'diamond' | 'gel' | 'pelt' | 'ember' | 'bark' | 'stone' | 'crystal' | 'essence' | 'skysteel' | 'flower' | 'cake' | 'book';

export const ITEMS: Record<ItemId, { name: string; plural: string; color: number }> = {
  gold: { name: 'Gold', plural: 'Gold', color: 0xffd860 },
  // rare: from missions, bosses and playing every day; for the market in the lobby
  diamond: { name: 'Diamond', plural: 'Diamonds', color: 0x8ff0ff },
  gel: { name: 'Slime Gel', plural: 'Slime Gel', color: 0x4fc878 },
  pelt: { name: 'Wolf Pelt', plural: 'Wolf Pelts', color: 0x8d8898 },
  ember: { name: 'Ember', plural: 'Embers', color: 0xff7a30 },
  bark: { name: 'Elder Bark', plural: 'Elder Bark', color: 0x8a5a3a },
  stone: { name: 'Runestone', plural: 'Runestones', color: 0x9a9bab },
  crystal: { name: 'Crystal', plural: 'Crystals', color: 0x7fd8ff },
  essence: { name: 'Void Essence', plural: 'Void Essence', color: 0xa040e0 },
  skysteel: { name: 'Skysteel', plural: 'Skysteel', color: 0xc0e8ff },
  // presents for friends (key T): flowers grow in the grass, Tobin sells the others
  flower: { name: 'Wildflower', plural: 'Wildflowers', color: 0xe070d0 },
  cake: { name: 'Honey Cake', plural: 'Honey Cakes', color: 0xf0b050 },
  book: { name: 'Storybook', plural: 'Storybooks', color: 0x6a9ae0 },
};

/** Order in the inventory panel. */
export const ITEM_ORDER: ItemId[] = ['gold', 'diamond', 'gel', 'pelt', 'ember', 'bark', 'stone', 'crystal', 'essence', 'skysteel', 'flower', 'cake', 'book'];

export type Cost = Partial<Record<ItemId, number>>;

// ----------------------------------------------------------------- loot

interface Drop {
  item: ItemId;
  count: number;
  /** 0..1, default 1 */
  chance?: number;
}

const LOOT: Partial<Record<EnemyKind, Drop[]>> = {
  slime: [{ item: 'gel', count: 1 }, { item: 'gold', count: 2 }],
  king: [{ item: 'gel', count: 5 }, { item: 'gold', count: 30 }],
  bat: [{ item: 'gold', count: 3 }],
  wisp: [{ item: 'ember', count: 1, chance: 0.7 }, { item: 'gold', count: 3 }],
  sentinel: [{ item: 'stone', count: 1 }, { item: 'gold', count: 5 }],
  golem: [{ item: 'crystal', count: 3 }, { item: 'stone', count: 3 }, { item: 'gold', count: 40 }],
  wolf: [{ item: 'pelt', count: 1, chance: 0.8 }, { item: 'gold', count: 4 }],
  thornling: [{ item: 'bark', count: 1 }, { item: 'gold', count: 4 }],
  salamander: [{ item: 'ember', count: 1 }, { item: 'gold', count: 5 }],
  rockback: [{ item: 'stone', count: 2 }, { item: 'gold', count: 6 }],
  blightwood: [{ item: 'bark', count: 5 }, { item: 'crystal', count: 2 }, { item: 'gold', count: 60 }],
  ashwyrm: [{ item: 'ember', count: 6 }, { item: 'crystal', count: 3 }, { item: 'gold', count: 80 }],
  shade: [{ item: 'essence', count: 1, chance: 0.6 }, { item: 'gold', count: 6 }],
  voideye: [{ item: 'essence', count: 1 }, { item: 'crystal', count: 1, chance: 0.3 }, { item: 'gold', count: 6 }],
  voidknight: [{ item: 'essence', count: 2 }, { item: 'stone', count: 1 }, { item: 'gold', count: 8 }],
  hollow: [{ item: 'essence', count: 8 }, { item: 'crystal', count: 4 }, { item: 'gold', count: 150 }],
  griffin: [{ item: 'pelt', count: 1 }, { item: 'skysteel', count: 1, chance: 0.35 }, { item: 'gold', count: 10 }],
  stormwisp: [{ item: 'ember', count: 1 }, { item: 'skysteel', count: 1, chance: 0.4 }, { item: 'gold', count: 10 }],
  skyguard: [{ item: 'stone', count: 2 }, { item: 'skysteel', count: 1, chance: 0.6 }, { item: 'gold', count: 12 }],
  mossback: [{ item: 'gel', count: 8 }, { item: 'crystal', count: 2 }, { item: 'gold', count: 120 }],
  moonhorn: [{ item: 'bark', count: 6 }, { item: 'crystal', count: 3 }, { item: 'gold', count: 180 }],
  prism: [{ item: 'crystal', count: 8 }, { item: 'essence', count: 6 }, { item: 'skysteel', count: 3 }, { item: 'gold', count: 400 }],
  goldslime: [{ item: 'gold', count: 80 }],
  stormwyrm: [{ item: 'skysteel', count: 8 }, { item: 'crystal', count: 4 }, { item: 'gold', count: 250 }],
};

/** Roll what an enemy drops. */
export function rollLoot(kind: EnemyKind): { item: ItemId; count: number }[] {
  const drops = LOOT[kind] ?? [];
  return drops.filter((d) => Math.random() < (d.chance ?? 1)).map((d) => ({ item: d.item, count: d.count }));
}

// ------------------------------------------------------------ equipment

export type Slot = 'weapon' | 'armor' | 'charm';

export interface Gear {
  id: string;
  name: string;
  slot: Slot;
  /** higher tier replaces lower tier in the same slot */
  tier: number;
  bonus: { hp?: number; strength?: number; magic?: number; mana?: number };
  cost: Cost;
  text: string;
}

export const GEAR: Gear[] = [
  // weapons
  { id: 'ember_blade', name: 'Ember Blade', slot: 'weapon', tier: 1, bonus: { strength: 1 }, cost: { ember: 4, stone: 3, gold: 30 }, text: '+1 sword damage' },
  { id: 'dragonfang', name: 'Dragonfang', slot: 'weapon', tier: 2, bonus: { strength: 2 }, cost: { ember: 6, crystal: 2, stone: 4, gold: 80 }, text: '+2 sword damage' },
  { id: 'voidedge', name: 'Voidedge', slot: 'weapon', tier: 3, bonus: { strength: 3 }, cost: { essence: 6, crystal: 3, gold: 150 }, text: '+3 sword damage' },
  { id: 'skysteel_blade', name: 'Skysteel Blade', slot: 'weapon', tier: 4, bonus: { strength: 5 }, cost: { skysteel: 6, crystal: 3, gold: 300 }, text: '+5 sword damage' },
  // armour
  { id: 'wolfhide', name: 'Wolfhide Coat', slot: 'armor', tier: 1, bonus: { hp: 1 }, cost: { pelt: 5, gold: 25 }, text: '+1 heart' },
  { id: 'stoneplate', name: 'Stoneplate', slot: 'armor', tier: 2, bonus: { hp: 2 }, cost: { stone: 6, pelt: 3, gold: 70 }, text: '+2 hearts' },
  { id: 'abyssal_mail', name: 'Abyssal Mail', slot: 'armor', tier: 3, bonus: { hp: 3 }, cost: { essence: 6, stone: 4, gold: 140 }, text: '+3 hearts' },
  { id: 'skysteel_armor', name: 'Skysteel Armour', slot: 'armor', tier: 4, bonus: { hp: 5 }, cost: { skysteel: 6, pelt: 4, gold: 300 }, text: '+5 hearts' },
  // charms
  { id: 'gel_charm', name: 'Gel Charm', slot: 'charm', tier: 1, bonus: { mana: 8 }, cost: { gel: 6, gold: 15 }, text: '+8 max mana' },
  { id: 'heartwood_charm', name: 'Heartwood Charm', slot: 'charm', tier: 2, bonus: { magic: 1, mana: 6 }, cost: { bark: 5, crystal: 1, gold: 60 }, text: '+1 spell damage, +6 mana' },
  { id: 'void_charm', name: 'Void Charm', slot: 'charm', tier: 3, bonus: { magic: 2, mana: 10 }, cost: { essence: 5, crystal: 3, gold: 130 }, text: '+2 spell damage, +10 mana' },
  { id: 'star_charm', name: 'Star Charm', slot: 'charm', tier: 4, bonus: { magic: 4, mana: 16 }, cost: { skysteel: 5, crystal: 4, gold: 300 }, text: '+4 spell damage, +16 mana' },
];

export const GEAR_BY_ID = Object.fromEntries(GEAR.map((g) => [g.id, g])) as Record<string, Gear>;

/** The gear worn in each slot (the best one crafted). */
export function equipped(m: Memory): Partial<Record<Slot, Gear>> {
  const out: Partial<Record<Slot, Gear>> = {};
  for (const slot of ['weapon', 'armor', 'charm'] as Slot[]) {
    const id = m.get(`gear_${slot}`);
    if (typeof id === 'string' && GEAR_BY_ID[id]) out[slot] = GEAR_BY_ID[id];
  }
  return out;
}

export function gearBonus(m: Memory): { hp: number; strength: number; magic: number; mana: number } {
  const total = { hp: 0, strength: 0, magic: 0, mana: 0 };
  for (const g of Object.values(equipped(m))) {
    if (!g) continue;
    total.hp += g.bonus.hp ?? 0;
    total.strength += g.bonus.strength ?? 0;
    total.magic += g.bonus.magic ?? 0;
    total.mana += g.bonus.mana ?? 0;
  }
  return total;
}

export function costText(cost: Cost): string {
  return ITEM_ORDER.filter((id) => cost[id])
    .map((id) => `${cost[id]} ${cost[id] === 1 ? ITEMS[id].name : ITEMS[id].plural}`)
    .join(', ');
}
