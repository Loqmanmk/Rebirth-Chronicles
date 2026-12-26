import type { Memory } from '../story/memory';
import type { PetId } from '../story/pets';
import type { Price } from './weapons';

/**
 * Little hats for the pets, sold in the market. A hat you own fits all your pets,
 * and each pet remembers its own one.
 *
 * Memory: hat_<id> = yours, petHat_<pet> = what this pet wears.
 * 3D: three/hats.ts, 2D: art/hatArt.ts
 */

export type HatId = 'party' | 'flowers' | 'straw' | 'bow' | 'chef' | 'snow' | 'wizard' | 'pirate' | 'propeller' | 'crown';

export interface Hat {
  id: HatId;
  name: string;
  price: Price;
  /** what your hero says when you buy it */
  line: string;
}

export const HATS: Hat[] = [
  { id: 'party', name: 'Party hat', price: { gold: 80 }, line: 'Every day is a birthday now!' },
  { id: 'flowers', name: 'Flower crown', price: { gold: 100 }, line: 'It smells like spring!' },
  { id: 'straw', name: 'Straw hat', price: { gold: 120 }, line: 'Ready for the harvest!' },
  { id: 'bow', name: 'Big red bow', price: { gold: 150 }, line: 'So elegant!' },
  { id: 'chef', name: "Chef's hat", price: { gold: 200 }, line: 'Who ate all the soup?' },
  { id: 'snow', name: 'Woolly hat', price: { diamond: 3 }, line: 'Warm ears, happy heart!' },
  { id: 'wizard', name: 'Wizard hat', price: { diamond: 4 }, line: 'It knows one spell: nap.' },
  { id: 'pirate', name: 'Pirate hat', price: { diamond: 5 }, line: 'Arrr! Where is the treasure?' },
  { id: 'propeller', name: 'Propeller cap', price: { diamond: 6 }, line: 'Please do not fly away!' },
  { id: 'crown', name: 'Royal crown', price: { diamond: 10 }, line: 'Your Fluffy Majesty!' },
];

/** From a save or from a friend: a real hat, or none. */
export const cleanHat = (v: unknown): HatId | null => HATS.find((h) => h.id === v)?.id ?? null;

export const ownsHat = (m: Memory, id: HatId) => m.has('hat_' + id);

export function wornHat(m: Memory, pet: PetId): HatId | null {
  const id = cleanHat(m.get('petHat_' + pet));
  return id && ownsHat(m, id) ? id : null;
}

export function wearHat(m: Memory, pet: PetId, hat: HatId | null): void {
  m.set('petHat_' + pet, hat ?? '');
}
