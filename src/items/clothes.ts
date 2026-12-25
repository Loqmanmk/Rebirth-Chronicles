import type { Memory } from '../story/memory';
import type { HeroId } from '../three/animeHero';

/**
 * The clothes of the anime heroes. Each hero comes with an outfit, and heroes with the same
 * body can wear each other's: the face and the hair never change, only the clothes.
 * Every outfit exists in several colours.
 */

/** (boy3, girl3... are only clothes: nobody comes with them, they are bought) */
export type OutfitId = Exclude<HeroId, 'classic'> | 'boy3' | 'girl3';

/** A colour: how the painted clothes are changed when they are drawn. */
export interface Dye {
  name: string;
  /** the colour shown on its button */
  swatch: string;
  /** turns the colours around the wheel (degrees); golden trims stay golden */
  hue?: number;
  /** 0 grey ... 1 as painted */
  sat?: number;
  /** below 1: lighter, above 1: darker */
  gamma?: number;
  tint?: string;
}

export interface Outfit {
  id: OutfitId;
  name: string;
  body: 'girl' | 'boy';
  /** diamonds, when it is not a hero's own outfit (see items/market.ts) */
  price?: number;
  dyes: Dye[];
}

export const CLOTHES_SETS: Outfit[] = [
  {
    id: 'girl',
    name: 'Sky adventurer',
    body: 'girl',
    dyes: [
      { name: 'Sky blue', swatch: '#5a9ae0' },
      { name: 'Rose garden', swatch: '#e07098', hue: 125, tint: '#ffb4cc' },
      { name: 'Emerald', swatch: '#3fae6a', hue: -70, tint: '#b0e6be' },
      { name: 'Royal violet', swatch: '#8a62d8', hue: 55, tint: '#c8b8ff' },
      { name: 'Honey', swatch: '#e0a848', hue: 175, tint: '#ffd890' },
      { name: 'Midnight', swatch: '#3a3c66', gamma: 1.3, tint: '#5a5a86' },
    ],
  },
  {
    id: 'girl2',
    name: 'Moonflower dress',
    body: 'girl',
    dyes: [
      { name: 'Moonlight', swatch: '#4a4590' },
      { name: 'Cherry red', swatch: '#b03a4a', hue: 95 },
      { name: 'Forest', swatch: '#3a7a4e', hue: -110 },
      { name: 'Ocean', swatch: '#2f7aa8', hue: -50 },
      { name: 'Sakura pink', swatch: '#f0a0c4', hue: 65, gamma: 0.6 },
      { name: 'Starless black', swatch: '#2c2a34', sat: 0.12, gamma: 1.15 },
    ],
  },
  {
    id: 'boy',
    name: 'Night coat',
    body: 'boy',
    dyes: [
      { name: 'Midnight', swatch: '#2a2a40' },
      { name: 'Royal blue', swatch: '#3f62d0', gamma: 0.62, tint: '#5f86ff' },
      { name: 'Forest', swatch: '#3a7a4e', gamma: 0.62, tint: '#5fc27a' },
      { name: 'Crimson', swatch: '#b8323a', gamma: 0.62, tint: '#ff5a5a' },
      { name: 'Old gold', swatch: '#c89a3c', gamma: 0.6, tint: '#ffc860' },
      { name: 'Snow', swatch: '#eef0f6', gamma: 0.36, sat: 0.7 },
    ],
  },
  {
    id: 'boy2',
    name: 'Dragon silk',
    body: 'boy',
    dyes: [
      { name: 'Dragon red', swatch: '#c8322e' },
      { name: 'Jade', swatch: '#2fa070', hue: 145 },
      { name: 'Azure', swatch: '#3a72d8', hue: 215 },
      { name: 'Violet', swatch: '#8a4ad0', hue: 280 },
      { name: 'Sunrise', swatch: '#f0923a', hue: 32, gamma: 0.7 },
      { name: 'Shadow', swatch: '#5a5660', sat: 0.08 },
    ],
  },
  {
    id: 'girl3',
    name: 'Snow bear',
    body: 'girl',
    price: 20,
    dyes: [
      { name: 'Ice bear', swatch: '#bfeaf4', sat: 1.5, gamma: 1.9, tint: '#d4ecff' },
      { name: 'Honey bear', swatch: '#f0c070', hue: 180, sat: 1.6, gamma: 1.8, tint: '#ffd9a0' },
      { name: 'Strawberry', swatch: '#f4a8c0', hue: 160, sat: 1.6, gamma: 1.8, tint: '#ffc8da' },
      { name: 'Mint', swatch: '#a8e8c0', hue: -45, sat: 1.6, gamma: 1.8, tint: '#c4f4d2' },
      { name: 'Lavender', swatch: '#c4b0f4', hue: 65, sat: 1.6, gamma: 1.8, tint: '#d4c4ff' },
      { name: 'Midnight bear', swatch: '#4a4668', sat: 1.2, gamma: 2, tint: '#6a6496' },
    ],
  },
  {
    id: 'boy3',
    name: 'Royal captain',
    body: 'boy',
    price: 20,
    dyes: [
      { name: 'Royal red', swatch: '#8a2430' },
      { name: 'Ocean blue', swatch: '#2a58a8', hue: 220 },
      { name: 'Emerald', swatch: '#2a8a54', hue: 130 },
      { name: 'Amethyst', swatch: '#7a3ab0', hue: 285 },
      { name: 'Silver wolf', swatch: '#a8acb8', sat: 0.15, gamma: 0.55, tint: '#a8bce8' },
      { name: 'Snow prince', swatch: '#eef0f6', hue: 215, gamma: 0.42, tint: '#dce8ff' },
    ],
  },
];

export interface Worn {
  set: OutfitId;
  dye: number;
}

const bodyOf = (hero: OutfitId) => CLOTHES_SETS.find((s) => s.id === hero)!.body;

/** The outfits this hero can wear (their own first). */
export function outfitsFor(hero: OutfitId): Outfit[] {
  const body = bodyOf(hero);
  return CLOTHES_SETS.filter((s) => s.body === body).sort((a, b) => Number(b.id === hero) - Number(a.id === hero));
}

/** Clothes that fit, whatever was given ('girl2:3', an old save, a friend's message). */
export function cleanWorn(hero: HeroId, raw: unknown): Worn | null {
  if (hero === 'classic') return null;
  const [id, dye] = typeof raw === 'string' ? raw.split(':') : [];
  const set = outfitsFor(hero).find((s) => s.id === id);
  const n = Number(dye);
  return set && Number.isInteger(n) && n >= 0 && n < set.dyes.length ? { set: set.id, dye: n } : { set: hero, dye: 0 };
}

export function wornBy(m: Memory, hero: HeroId): Worn | null {
  return cleanWorn(hero, m.get('wear_' + hero));
}

export function outfitOf(worn: Worn): Outfit {
  return CLOTHES_SETS.find((s) => s.id === worn.set)!;
}

export function putOn(m: Memory, hero: HeroId, worn: Worn): void {
  m.set('wear_' + hero, `${worn.set}:${worn.dye}`);
}
