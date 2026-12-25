import type { Memory } from '../story/memory';

/**
 * The weapons you can hold. Each one fights in its own way; none is simply the best.
 * You own 'sword' from the start; the others come from the market in the lobby.
 * Owned: flag 'wpn_<id>'. In your hand: flag 'weapon'. Both are kept from one life to the next.
 * Levels: flag 'wlv_<id>', bought in the market too, and kept as well.
 * (What you forge at the workbench makes every weapon stronger: see GEAR in items.ts.)
 */

export type Price = Partial<Record<'gold' | 'diamond', number>>;

export type WeaponId = 'sword' | 'daggers' | 'spear' | 'staff' | 'axe' | 'carp' | 'hammer' | 'scythe';

/** how the hero moves: sweep = side to side, twin = one hand then the other, stab = forward, smash = from above, spin = all around */
export type SwingStyle = 'sweep' | 'twin' | 'stab' | 'smash' | 'spin';

export interface Weapon {
  id: WeaponId;
  name: string;
  text: string;
  style: SwingStyle;
  /** your strength is multiplied by this */
  power: number;
  /** damage added by each level after the first */
  growth: number;
  /** ms you stand still while swinging */
  time: number;
  /** ms between two swings */
  cooldown: number;
  /** the area it hits, in 2D pixels: how far in front, and how wide (spin: a square around you) */
  reach: number;
  width: number;
  /** push and stun of the monster (nothing: the normal ones) */
  knockback?: number;
  stun?: number;
  /** mana that comes back with every hit */
  mana?: number;
  /** colour of the swing */
  color: number;
  price?: Price;
}

export const WEAPONS: Weapon[] = [
  { id: 'sword', name: "Hero's sword", text: 'Your faithful friend. Good at everything.', style: 'sweep', power: 1, growth: 1, time: 180, cooldown: 340, reach: 18, width: 26, color: 0xffffff },
  { id: 'daggers', name: 'Twin daggers', text: 'Very fast, but you must come close.', style: 'twin', power: 0.65, growth: 0.5, time: 110, cooldown: 220, reach: 15, width: 22, knockback: 50, stun: 120, color: 0x9ff0e0, price: { gold: 150 } },
  { id: 'spear', name: 'Red spear', text: 'Hits from far away, in a straight line.', style: 'stab', power: 1, growth: 1, time: 190, cooldown: 420, reach: 36, width: 14, color: 0xff9a8a, price: { gold: 200 } },
  { id: 'staff', name: 'Moon staff', text: 'Every hit gives you back 2 mana.', style: 'sweep', power: 0.8, growth: 1, time: 180, cooldown: 360, reach: 22, width: 24, mana: 2, color: 0xc8a0ff, price: { gold: 300 } },
  { id: 'axe', name: 'Battle axe', text: 'Slow and strong. Hits a whole group.', style: 'sweep', power: 1.6, growth: 1.5, time: 260, cooldown: 550, reach: 22, width: 38, color: 0xffc080, price: { gold: 400 } },
  { id: 'carp', name: 'Mighty carp', text: 'It is a fish. Monsters fly far away!', style: 'sweep', power: 0.9, growth: 1, time: 200, cooldown: 380, reach: 22, width: 30, knockback: 380, stun: 300, color: 0xffb060, price: { diamond: 8 } },
  { id: 'hammer', name: 'Star hammer', text: 'Slow and huge. Monsters see stars!', style: 'smash', power: 2.3, growth: 2, time: 330, cooldown: 800, reach: 26, width: 30, knockback: 200, stun: 650, color: 0xffe680, price: { diamond: 10 } },
  { id: 'scythe', name: 'Night scythe', text: 'Spin! Hits everything around you.', style: 'spin', power: 1.1, growth: 1, time: 320, cooldown: 620, reach: 62, width: 62, color: 0xa0a0ff, price: { diamond: 15 } },
];

const BY_ID = Object.fromEntries(WEAPONS.map((w) => [w.id, w])) as Record<string, Weapon | undefined>;

/** A real weapon, whatever was given (an old save, a friend's message). */
export function cleanWeapon(raw: unknown): Weapon {
  return (typeof raw === 'string' && Object.prototype.hasOwnProperty.call(BY_ID, raw) && BY_ID[raw]) || WEAPONS[0];
}

export function ownsWeapon(m: Memory, id: WeaponId): boolean {
  return id === 'sword' || m.has('wpn_' + id);
}

/** The weapon in your hand. */
export function heldWeapon(m: Memory): Weapon {
  const w = cleanWeapon(m.get('weapon'));
  return ownsWeapon(m, w.id) ? w : WEAPONS[0];
}

export function holdWeapon(m: Memory, id: WeaponId): void {
  m.set('weapon', id);
}

/** The next weapon you own (the same one when you have no other). */
export function nextWeapon(m: Memory): Weapon {
  const mine = WEAPONS.filter((w) => ownsWeapon(m, w.id));
  return mine[(mine.indexOf(heldWeapon(m)) + 1) % mine.length];
}

// ---------------------------------------------------------------- levels

/** What each level costs, and how old the hero must be (their level) to use it. */
export const WEAPON_LEVELS: { hero: number; price: Price }[] = [
  { hero: 1, price: {} },
  { hero: 3, price: { gold: 100 } },
  { hero: 7, price: { gold: 250 } },
  { hero: 12, price: { gold: 500, diamond: 3 } },
  { hero: 18, price: { gold: 900, diamond: 6 } },
];
export const MAX_WEAPON_LEVEL = WEAPON_LEVELS.length;

export function cleanWeaponLevel(raw: unknown): number {
  const n = Math.floor(Number(raw));
  return n >= 1 ? Math.min(n, MAX_WEAPON_LEVEL) : 1;
}

/** The level you paid for. */
export function weaponLevel(m: Memory, id: WeaponId): number {
  return cleanWeaponLevel(m.get('wlv_' + id));
}

/** The level that works now: after a rebirth, the higher ones sleep until the hero has grown up again. */
export function awakeLevel(m: Memory, id: WeaponId, heroLevel: number): number {
  return Math.min(weaponLevel(m, id), WEAPON_LEVELS.filter((l) => heroLevel >= l.hero).length);
}

export function weaponDamage(w: Weapon, strength: number, level: number): number {
  return Math.max(1, Math.round(strength * w.power)) + Math.round(w.growth * (level - 1));
}

/** ms between two swings: every level is a little faster */
export function weaponCooldown(w: Weapon, level: number): number {
  return w.cooldown * (1 - 0.04 * (level - 1));
}

/** 'level 5', or 'level 5 (2 until you grow up)' */
export function levelText(m: Memory, id: WeaponId, heroLevel: number): string {
  const level = weaponLevel(m, id);
  const awake = awakeLevel(m, id, heroLevel);
  return 'level ' + level + (awake < level ? ` (${awake} until you grow up)` : '');
}

/** 0..1, for the bars in the market */
export function weaponBars(w: Weapon): { Damage: number; Speed: number; Reach: number } {
  return { Damage: w.power / 2.3, Speed: Math.min(1, 220 / w.cooldown), Reach: Math.min(1, (w.style === 'spin' ? w.reach / 2 : w.reach) / 36) };
}
