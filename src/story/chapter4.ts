import { friendMana } from './friends';
import { mealBonus } from '../systems/cooking';
import { relicBonus } from '../systems/secrets';
import { soulBonus } from '../systems/rebirth';
import { gearBonus } from '../items/items';
import type { Facts } from './dialogue';
import type { Memory } from './memory';

/** Chapter 4: the adult years. The Wildlands, the two seals, and memories of the first life. */

export const CHAPTER4_TITLE = 'Chapter 4 — Echoes of the First Life';

export const ELDRA_LEVEL = 12;
export const DRAKE_LEVEL = 15;

const count = (m: Memory, prefix: string) => [1, 2, 3].filter((i) => m.has(`${prefix}${i}`)).length;

export function totemsPurified(m: Memory): number {
  return count(m, 'totem');
}

export function beaconsLit(m: Memory): number {
  return count(m, 'beacon');
}

/** Permanent rewards (chapter 4 blessings + crafted equipment), added to the player's stats. */
/** (story, equipment, best friends, relics, past lives and the current meal together) */
export function blessings(m: Memory): { hp: number; strength: number; magic: number; mana: number; speed: number; regen: number } {
  const gear = gearBonus(m);
  const meal = mealBonus(m);
  const relic = relicBonus(m);
  const soul = soulBonus(m);
  return {
    hp: (m.has('sylvanBlessing') ? 1 : 0) + gear.hp + meal.hp + relic.hp + soul.hp,
    strength: (m.has('drakeheart') ? 1 : 0) + gear.strength + meal.strength + relic.strength + soul.strength,
    magic: gear.magic + meal.magic + relic.magic + soul.magic,
    mana: gear.mana + friendMana(m) + meal.mana + relic.mana + soul.mana,
    speed: soul.speed,
    regen: soul.regen,
  };
}

/** What the player should do next. The first unfinished step wins. */
export function chapter4Objective(m: Memory, f: Facts): string {
  if (!m.has('wildlandsOpen')) return 'Ask the guard at the south gate of the Guild Quarter about the Wildlands.';
  if (!m.has('metRhea')) return "Go south to the Crossroads and find the road wardens' camp.";
  if (!m.has('metSylwen')) {
    return f.level < ELDRA_LEVEL
      ? `Grow stronger: Eldra Woods (west of the Crossroads) needs level ${ELDRA_LEVEL}.`
      : 'Go west to Eldra Woods and find the elf village.';
  }
  if (!m.has('totemsDone')) return `Purify the blighted totems in Eldra Woods (${totemsPurified(m)} / 3).`;
  if (!m.has('blightwoodDefeated')) return 'The thorns are gone. Enter the Heart Tree grove (west) and face the blight.';
  if (!m.has('fragment1')) return 'Touch the Heart Tree.';
  if (!m.has('sylvanBlessing')) return 'Return to Elder Sylwen in the elf village.';
  if (!m.has('lyraTruth')) return 'Lyra wants to talk to you at the Crossroads camp.';
  if (!m.has('metVarra')) {
    return f.level < DRAKE_LEVEL
      ? `Grow stronger: Drake Peaks (east of the Crossroads) needs level ${DRAKE_LEVEL}.`
      : 'Go east to Drake Peaks and find the dragonborn camp.';
  }
  if (!m.has('beaconsDone')) return `Light the three beacons on the mountain path (${beaconsLit(m)} / 3).`;
  if (!m.has('ashwyrmDefeated')) return 'The stone gate is open. Cross the lava bridge and face the Ashwyrm.';
  if (!m.has('fragment2')) return 'Rekindle the Sacred Flame on the summit.';
  if (!m.has('drakeheart')) return 'Return to Chieftain Varra at the dragonborn camp.';
  if (!m.has('strangerMet')) return 'Someone is waiting for you at the Crossroads camp.';
  return 'Chapter 4 complete. The mist of the Abyss is waiting...';
}

export const FRAGMENT1_CARDS = [
  'The Heart Tree glows. Its light pours into you,\nand the world falls away...',
  'You are thirty-three. It is three in the morning.\nThe office is empty, except for you and the hum of the servers.',
  'On your screen, a name you have typed a thousand times:\n\nREBIRTH',
  'Your manager stands behind you, coffee in hand.\n"We are not building a game," she says.\n"We are building a door."',
  'The memory fades.\nYou are standing in Eldra Woods, and your hands are shaking.',
];

export const FRAGMENT2_CARDS = [
  'The Sacred Flame roars back to life.\nYou fall into its light...',
  'A rainy night. Your last night.\nYour phone buzzes: a message from an unknown number.',
  '"Subject 01 woke up early.\nShut the door. Please."',
  'You were reading it when the headlights came.',
  'It was not an accident.',
];

export const ENDING4_CARDS = [
  'The Pale Stranger walks into the black mist,\nand the mist closes behind him like water.',
  'Both seals burn again. For now.\nBut you know where he is going, and why.',
  'Lyra stands beside you at the edge of the mist.\n"Whatever is in there," she says, "we face it together."',
  'End of Chapter 4\nEchoes of the First Life',
  'Next: The Abyss Realm',
];
