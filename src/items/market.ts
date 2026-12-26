import { FREE_OUTFITS, OUTFITS } from '../art/playerLook';
import type { Memory } from '../story/memory';
import { ACHIEVEMENTS, diamondsFor, unlocked } from '../systems/achievements';
import type { HeroId } from '../three/animeHero';
import { ownedPets } from '../story/pets';
import { DIAMONDS } from './diamonds';
import { HATS, type HatId } from './hats';
import { MAX_WEAPON_LEVEL, WEAPONS, WEAPON_LEVELS, ownsWeapon, weaponLevel, type Price, type WeaponId } from './weapons';
import { CLOTHES_SETS, outfitsFor, wornBy, type OutfitId, type Worn } from './clothes';

/**
 * The market of clothes, weapons and hats for pets (in the lobby): what is for sale, prices, and what you own.
 * What you own is a flag 'own_...' (kept from one life to the next).
 */

/**
 * Once: a present to start with, diamonds for the achievements earned before the market existed,
 * and the clothes already worn stay yours. Returns the diamonds given (0: already done).
 */
export function welcomeGift(m: Memory): number {
  if (m.has('gemGift')) return 0;
  m.set('gemGift');
  for (const { id } of CLOTHES_SETS) {
    if (!m.has('wear_' + id)) continue;
    const worn = wornBy(m, id as HeroId)!;
    if (worn.set !== id) m.set('own_' + worn.set);
    if (worn.dye >= FREE_DYES) m.set(`own_${worn.set}:${worn.dye}`);
  }
  const n = DIAMONDS.welcome + ACHIEVEMENTS.reduce((sum, a) => sum + (unlocked(m, a.id) ? diamondsFor(a.gold) : 0), 0);
  m.addItem('diamond', n);
  return n;
}

// ---------------------------------------------------------------- what is for sale

export interface ShopItem {
  /** the flag that says you own it */
  id: string;
  name: string;
  /** its colour, for the button (weapons have a picture) */
  swatch: string;
  weapon?: WeaponId;
  /** a hat for the pets */
  hat?: HatId;
  /** the next level of a weapon you own, and the hero level it needs */
  upgrade?: { to: number; hero: number };
  price: Price;
  /** a whole outfit, not only a colour */
  whole?: boolean;
  /** for an anime hero */
  worn?: Worn;
  /** for the classic hero: number in OUTFITS */
  outfit?: number;
  /** the outfit you need before its colours */
  needs?: OutfitId;
}

/** the first colours come with the outfit */
const FREE_DYES = 2;
const DYE_PRICES: Price[] = [{ gold: 120 }, { gold: 180 }, { diamond: 5 }, { diamond: 8 }];
const CLASSIC_PRICES: Price[] = [{ gold: 100 }, { gold: 150 }, { gold: 200 }, { diamond: 3 }, { diamond: 5 }, { diamond: 8 }];
/** another hero's outfit (the ones nobody comes with have their own price, see items/clothes.ts) */
const OUTFIT_PRICE = 15;

export function ownsSet(m: Memory, hero: OutfitId, set: OutfitId): boolean {
  return set === hero || m.has('own_' + set);
}

export function ownsDye(m: Memory, set: OutfitId, dye: number): boolean {
  return dye < FREE_DYES || m.has(`own_${set}:${dye}`);
}

export function ownsClassic(m: Memory, outfit: number): boolean {
  return outfit < FREE_OUTFITS || m.has('own_classic:' + outfit);
}

/** Everything the market has for this hero. */
export function marketFor(hero: HeroId): ShopItem[] {
  if (hero === 'classic') {
    return OUTFITS.slice(FREE_OUTFITS).map((o, i) => ({
      id: 'own_classic:' + (FREE_OUTFITS + i),
      name: o.name,
      swatch: o.color,
      price: CLASSIC_PRICES[i],
      outfit: FREE_OUTFITS + i,
    }));
  }
  return outfitsFor(hero).flatMap((set) => {
    const colours: ShopItem[] = set.dyes.slice(FREE_DYES).map((d, i) => ({
      id: `own_${set.id}:${FREE_DYES + i}`,
      name: d.name,
      swatch: d.swatch,
      price: DYE_PRICES[i],
      worn: { set: set.id, dye: FREE_DYES + i },
      needs: set.id === hero ? undefined : set.id,
    }));
    if (set.id === hero) return colours;
    return [{ id: 'own_' + set.id, name: set.name, swatch: set.dyes[0].swatch, price: { diamond: set.price ?? OUTFIT_PRICE }, whole: true, worn: { set: set.id, dye: 0 } }, ...colours];
  });
}

/** The weapon market: the same for every hero. What they do: items/weapons.ts */
export function weaponMarket(): ShopItem[] {
  return WEAPONS.flatMap((w) => (w.price ? [{ id: 'wpn_' + w.id, name: w.name, swatch: '#ffffff', price: w.price, weapon: w.id }] : []));
}

/** Little hats: one fits all your pets. */
export function hatMarket(): ShopItem[] {
  return HATS.map((h) => ({ id: 'hat_' + h.id, name: h.name, swatch: '#ffffff', price: h.price, hat: h.id }));
}

/** The next level of every weapon you own (at the last one: price {}, and shopState says 'owned'). */
export function upgradeMarket(m: Memory): ShopItem[] {
  return WEAPONS.filter((w) => ownsWeapon(m, w.id)).map((w) => {
    const to = Math.min(weaponLevel(m, w.id) + 1, MAX_WEAPON_LEVEL);
    const { hero, price } = WEAPON_LEVELS[to - 1];
    return { id: 'wlv_' + w.id, name: w.name, swatch: '#ffffff', price, weapon: w.id, upgrade: { to, hero } };
  });
}

/** Why it cannot be bought now, or 'ok'. */
export function shopState(m: Memory, item: ShopItem, heroLevel: number): 'owned' | 'needs' | 'poor' | 'ok' {
  if (item.upgrade) {
    if (weaponLevel(m, item.weapon!) >= item.upgrade.to) return 'owned';
    if (heroLevel < item.upgrade.hero) return 'needs';
    return m.canPay(item.price) ? 'ok' : 'poor';
  }
  if (item.hat && ownedPets(m).length === 0) return 'needs';
  if (m.has(item.id)) return 'owned';
  if (item.needs && !m.has('own_' + item.needs)) return 'needs';
  return m.canPay(item.price) ? 'ok' : 'poor';
}

export function buy(m: Memory, item: ShopItem, heroLevel: number): boolean {
  if (shopState(m, item, heroLevel) !== 'ok' || !m.pay(item.price)) return false;
  m.set(item.id, item.upgrade ? item.upgrade.to : true);
  return true;
}
