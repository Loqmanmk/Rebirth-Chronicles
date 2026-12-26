import { heroName } from '../art/playerLook';
import { GUILD_BY_ID, playerGuild } from '../guilds/guilds';
import type { Memory } from '../story/memory';
import { activePet, ownedPets, petLevel, type PetId } from '../story/pets';

/**
 * Rebirth (new game+): after the story, the Door in the Abyss lets you be born again.
 * The world forgets you and starts over; your soul keeps one power per life.
 *
 * Memory: life = which life this is (nothing = the first one), soul_<id> = powers kept,
 * lives = your past lives (JSON), past* = what you did in them, for the achievements.
 */

export type PowerId = 'blade' | 'mind' | 'heart' | 'wind' | 'elements' | 'fortune' | 'bond' | 'none';

export interface Power {
  id: PowerId;
  name: string;
  text: string;
}

export const POWERS: Power[] = [
  { id: 'blade', name: 'The Blade', text: 'Your hands remember the sword: +2 sword damage' },
  { id: 'mind', name: 'The Mind', text: 'Magic never left you: +2 spell damage, +20 max mana' },
  { id: 'heart', name: 'The Heart', text: 'You have survived worse: +3 hearts' },
  { id: 'wind', name: 'The Wind', text: 'Walk and run 15% faster, mana comes back 50% faster' },
  { id: 'elements', name: 'The Five Elements', text: 'Be born knowing all five spells' },
  { id: 'fortune', name: 'Good Fortune', text: 'Start with 300 gold, monsters drop twice as much gold' },
  { id: 'bond', name: 'An Old Friend', text: 'Your pet finds you again, with its name and its level' },
  { id: 'none', name: 'Nothing', text: 'No new power. Some souls like to start with empty hands.' },
];

export interface PastLife {
  name: string;
  level: number;
  guild: string;
  ending: string;
  power: PowerId;
}

export const lifeNumber = (m: Memory) => Math.max(1, m.num('life'));
export const hasPower = (m: Memory, id: PowerId) => m.has('soul_' + id);
export const canBeReborn = (m: Memory) => m.has('gameComplete');

export function pastLives(m: Memory): PastLife[] {
  try {
    const list = JSON.parse(String(m.get('lives') ?? '[]'));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

const ENDINGS = ['guardian', 'mercy', 'return'] as const;
export const ENDING_NAMES: Record<string, string> = {
  guardian: 'sealed the Door',
  mercy: 'sent Noah home',
  return: 'opened the Door',
};
/** different endings seen, in all lives */
export const endingsSeen = (m: Memory) => ENDINGS.filter((e) => m.has('sawEnding_' + e) || (m.has('gameComplete') && m.get('ending') === e)).length;

/** why a power cannot be chosen, or null when it can */
export function powerBlocked(m: Memory, id: PowerId): string | null {
  if (id !== 'none' && hasPower(m, id)) return 'already part of your soul';
  if (id === 'bond' && ownedPets(m).length === 0) return 'you have no pet';
  return null;
}

/** what your soul adds to your stats */
export function soulBonus(m: Memory): { hp: number; strength: number; magic: number; mana: number; speed: number; regen: number } {
  return {
    hp: hasPower(m, 'heart') ? 3 : 0,
    strength: hasPower(m, 'blade') ? 2 : 0,
    magic: hasPower(m, 'mind') ? 2 : 0,
    mana: hasPower(m, 'mind') ? 20 : 0,
    speed: hasPower(m, 'wind') ? 0.15 : 0,
    regen: hasPower(m, 'wind') ? 0.5 : 0,
  };
}

/** Each life the monsters are tougher, and worth more. */
export function worldScale(m: Memory): { hp: number; damage: number; reward: number } {
  const extra = Math.min(5, lifeNumber(m) - 1);
  return { hp: 1 + extra * 0.3, damage: Math.floor(extra / 2), reward: 1 + extra * 0.25 };
}

/** gold from monsters */
export const goldScale = (m: Memory) => worldScale(m).reward * (hasPower(m, 'fortune') ? 2 : 1);

/** the pet that comes along, when the soul has An Old Friend */
export function bondedPet(m: Memory): PetId | null {
  return activePet(m) ?? [...ownedPets(m)].sort((a, b) => petLevel(m, b) - petLevel(m, a))[0] ?? null;
}

// ---------------------------------------------------------------- being born again

/** what a soul never forgets: achievements, the fish book, recipes, favourite gifts, your garden... */
const KEEP = new Set([
  'life', 'lives', 'heroName', 'look', 'hero', 'photos', 'goldSlimes', 'dailyDone', 'loginDate', 'loginStreak', 'decor', 'decorCleared',
  'pastKills', 'pastSword', 'pastCasts', 'pastSlimes', 'gemGift', 'weapon', 'chestDate', 'chests', 'mgDate', 'mgToday', 'mgPlayed', 'mgWon',
]);
const KEEP_PREFIX = ['ach_', 'caught_', 'fishBest_', 'cooked_', 'knows_', 'soul_', 'festivalGift', 'sawEnding_', 'wear_', 'own_', 'wpn_', 'wlv_', 'emo_', 'gemHelp_', 'mgBest_', 'hat_', 'petHat_'];

const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

/** Ends this life and prepares the next one, in memory only (the next save writes it). */
export function beBornAgain(m: Memory, power: PowerId, level: number): void {
  const guild = playerGuild(m);
  const life: PastLife = {
    name: heroName(m),
    level,
    guild: guild ? GUILD_BY_ID[guild.id].name : '',
    ending: String(m.get('ending') ?? ''),
    power,
  };
  m.set('lives', JSON.stringify([...pastLives(m), life]));
  m.set('life', lifeNumber(m) + 1);
  if (life.ending) m.set('sawEnding_' + life.ending);
  if (power !== 'none') m.set('soul_' + power);
  m.set('pastKills', m.num('pastKills') + sum(m.counters.kills));
  m.set('pastSword', m.num('pastSword') + (m.counters.kills.sword ?? 0));
  m.set('pastCasts', m.num('pastCasts') + sum(m.counters.casts));
  m.set('pastSlimes', m.num('pastSlimes') + m.counters.slimesKilled);

  const kept: Memory['flags'] = {};
  for (const [k, v] of Object.entries(m.flags)) if (KEEP.has(k) || KEEP_PREFIX.some((p) => k.startsWith(p))) kept[k] = v;
  const daily = dailyForNextLife(m);
  if (daily) kept.daily = daily;
  const pet = hasPower(m, 'bond') ? bondedPet(m) : null;
  if (pet) {
    kept['pet_' + pet] = true;
    kept.petActive = pet;
    for (const k of ['petName_' + pet, 'petXp_' + pet]) if (m.flags[k] !== undefined) kept[k] = m.flags[k];
  }

  // diamonds, clothes, weapons and hats belong to the soul; gold stays behind
  const diamonds = m.itemCount('diamond');
  m.reset();
  m.flags = kept;
  if (diamonds) m.addItem('diamond', diamonds);
  if (hasPower(m, 'fortune')) m.addItem('gold', 300);
}

/** Today's quests go on: the counters start again at 0, so their starting points move too. */
function dailyForNextLife(m: Memory): string | null {
  try {
    const state = JSON.parse(String(m.get('daily') ?? 'null'));
    if (!state) return null;
    const now: Record<string, number> = {
      kills: sum(m.counters.kills),
      sword: m.counters.kills.sword ?? 0,
      casts: sum(m.counters.casts),
      talks: m.num('talks'),
      travels: m.num('travels'),
    };
    for (const q of state.quests) q.base -= now[q.kind] ?? 0;
    return JSON.stringify(state);
  } catch {
    return null;
  }
}

/** the story of how you came back, instead of the usual introduction */
export function rebirthCards(m: Memory): string[] {
  const lives = pastLives(m);
  const last = lives[lives.length - 1];
  const power = POWERS.find((p) => p.id === last?.power);
  const nth = lifeNumber(m) === 2 ? 'a second time' : 'once more';
  return [
    `You lay your hand on the Door, and it opens ${nth}.\nNo rain this time. Only birdsong.`,
    `${last?.name ?? 'The hero'} grows light as a feather.\nThe years fall away: the battles, the gold, the grey in your hair.`,
    'The voice again, warm as candlelight. It sounds amused.\n"Most people ask for a second life.\nYou ask for another morning in Willowbrook."',
    last && last.power !== 'none' && power
      ? `"Very well. One thing you may carry with you."\n\n${power.name}`
      : '"And you want to carry nothing at all?"\nA long silence.\n"...I like you."',
    '"The world will not remember you.\nBut the dark will. It will be stronger this time."',
    'You open your eyes.\nYou are five years old, and someone is calling you outside...',
  ];
}
