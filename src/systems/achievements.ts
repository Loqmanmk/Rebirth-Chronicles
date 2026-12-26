import { EMOTES, emotesOwned } from '../items/emotes';
import { MAX_WEAPON_LEVEL, WEAPONS, weaponLevel } from '../items/weapons';
import type { Memory } from '../story/memory';
import { dishesCooked, RECIPES } from './cooking';
import { FISH, fishSpecies } from './fishing';
import { cosyLevel, MAX_COSY, placedDecor } from './decor';
import { LEGENDS, relicsFound, treasuresFound, TREASURES } from './secrets';
import { endingsSeen, lifeNumber } from './rebirth';
import { bestPetLevel, MAX_PET_LEVEL, ownedPets, PET_IDS } from '../story/pets';
import { countFriends, MAX_HEARTS, missionsHelped, SIDE_MISSIONS } from '../story/friends';

/**
 * Achievements, daily quests and the daily login reward.
 *
 * - Achievements: goals for the whole adventure. Each one gives gold once.
 * - Daily quests: 3 small goals that change every real day.
 * - Login reward: a gift each day you play; more for days in a row.
 *
 * Everything is kept in the memory flags, so it is part of the save.
 */

export interface Facts {
  level: number;
  spells: number;
  day: number;
}

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  /** progress toward the goal */
  value: (m: Memory, f: Facts) => number;
  goal: number;
  gold: number;
  /** hidden until unlocked (story secrets) */
  secret?: boolean;
}

const flag = (name: string) => (m: Memory) => (m.has(name) ? 1 : 0);
const sum = (r: Record<string, number> | undefined) => Object.values(r ?? {}).reduce((a, b) => a + b, 0);
const countFlags = (m: Memory, prefix: string) => Object.keys(m.flags).filter((k) => k.startsWith(prefix) && m.flags[k]).length;

/** in this life and the ones before */
const allKills = (m: Memory) => sum(m.counters.kills) + m.num('pastKills');

export const ACHIEVEMENTS: Achievement[] = [
  // the story
  { id: 'reborn', name: 'A Second Life', desc: 'Wake up in Willowbrook and meet your mother', value: flag('motherMet'), goal: 1, gold: 25 },
  { id: 'king', name: 'Slime Monarch', desc: 'Defeat the King Slime', value: flag('kingSlimeDefeated'), goal: 1, gold: 60 },
  { id: 'student', name: 'New Student', desc: 'Enrol at the Academy', value: flag('enrolled'), goal: 1, gold: 40 },
  { id: 'golem', name: 'Crystal Breaker', desc: 'Defeat the Crystal Golem', value: flag('golemDefeated'), goal: 1, gold: 80 },
  { id: 'guild', name: 'Chosen', desc: 'Join one of the seven guilds', value: flag('guild'), goal: 1, gold: 60 },
  { id: 'blight', name: 'Woodcutter', desc: 'Defeat the Blightwood', value: flag('blightwoodDefeated'), goal: 1, gold: 100 },
  { id: 'dragon', name: 'Dragonslayer', desc: 'Defeat the Ashwyrm', value: flag('ashwyrmDefeated'), goal: 1, gold: 120 },
  { id: 'hollow', name: 'Light in the Abyss', desc: 'Defeat the Hollow One', value: flag('hollowDefeated'), goal: 1, gold: 150, secret: true },
  { id: 'end', name: 'The End... ?', desc: 'Finish the story', value: flag('gameComplete'), goal: 1, gold: 200, secret: true },
  { id: 'sky', name: 'Master of the Skies', desc: 'Defeat the Stormwyrm', value: flag('stormwyrmDefeated'), goal: 1, gold: 250, secret: true },
  { id: 'again', name: 'Good Morning, Again', desc: 'Be born again', value: (m) => lifeNumber(m) - 1, goal: 1, gold: 150, secret: true },
  { id: 'endings', name: 'Every Road', desc: 'See all three endings, over several lives', value: endingsSeen, goal: 3, gold: 400, secret: true },
  { id: 'coop', name: 'Better Together', desc: 'Play with a friend (O)', value: (m) => (m.has('coopPlayed') ? 1 : 0), goal: 1, gold: 100 },
  { id: 'games', name: 'Good Sport', desc: 'Play 5 mini-games with a friend', value: (m) => m.num('mgPlayed'), goal: 5, gold: 100 },
  { id: 'champion', name: 'Fairground Champion', desc: 'Win 10 mini-games with a friend', value: (m) => m.num('mgWon'), goal: 10, gold: 200 },
  // fighting
  { id: 'kills10', name: 'Brave', desc: 'Defeat 10 monsters', value: allKills, goal: 10, gold: 20 },
  { id: 'kills100', name: 'Veteran', desc: 'Defeat 100 monsters', value: allKills, goal: 100, gold: 80 },
  { id: 'kills500', name: 'Legend', desc: 'Defeat 500 monsters', value: allKills, goal: 500, gold: 250 },
  { id: 'slimes', name: 'Slime Hunter', desc: 'Defeat 25 slimes', value: (m) => m.counters.slimesKilled + m.num('pastSlimes'), goal: 25, gold: 40 },
  { id: 'blade', name: 'Blade Dancer', desc: 'Defeat 100 monsters with your weapon', value: (m) => (m.counters.kills.sword ?? 0) + m.num('pastSword'), goal: 100, gold: 100 },
  { id: 'mage', name: 'Apprentice Mage', desc: 'Cast 50 spells', value: (m) => sum(m.counters.casts) + m.num('pastCasts'), goal: 50, gold: 50 },
  { id: 'elements', name: 'Five Elements', desc: 'Learn all five spells', value: (_m, f) => f.spells, goal: 5, gold: 80 },
  { id: 'faint', name: 'Back on Your Feet', desc: 'Faint once... and get up again', value: (m) => m.counters.fainted, goal: 1, gold: 15 },
  // growing up
  { id: 'teen', name: 'Growing Up', desc: 'Reach level 10', value: (_m, f) => f.level, goal: 10, gold: 50 },
  { id: 'adult', name: 'All Grown Up', desc: 'Reach level 20', value: (_m, f) => f.level, goal: 20, gold: 100 },
  { id: 'max', name: 'Peak of Power', desc: 'Reach level 30', value: (_m, f) => f.level, goal: 30, gold: 300 },
  // exploring
  { id: 'travel', name: 'World Traveller', desc: 'Visit all 11 places of Aetheria', value: (m) => countFlags(m, 'visited_') - (m.has('visited_fair') ? 1 : 0), goal: 11, gold: 150 },
  { id: 'stones', name: 'Stone Whisperer', desc: 'Wake 7 waystones', value: (m) => countFlags(m, 'way_'), goal: 7, gold: 80 },
  { id: 'week', name: 'One Week in Aetheria', desc: 'Live through 7 days', value: (_m, f) => f.day - 1, goal: 7, gold: 70 },
  { id: 'storm', name: 'Storm Chaser', desc: 'Be outside during a storm', value: flag('saw_storm'), goal: 1, gold: 30 },
  { id: 'snow', name: 'First Snow', desc: 'See the snow fall', value: flag('saw_snow'), goal: 1, gold: 30 },
  { id: 'midnight', name: 'Night Walker', desc: 'Be outside at midnight', value: flag('saw_midnight'), goal: 1, gold: 30 },
  // life
  { id: 'rich', name: 'Rich', desc: 'Have 1000 gold', value: (m) => m.itemCount('gold'), goal: 1000, gold: 100 },
  { id: 'craft', name: 'Craftsman', desc: 'Craft 5 pieces of gear', value: (m) => countFlags(m, 'crafted_'), goal: 5, gold: 100 },
  { id: 'home', name: 'Dream Home', desc: 'Finish your Homestead', value: flag('home3'), goal: 1, gold: 150, secret: true },
  { id: 'teacher', name: 'Teacher', desc: 'Take 3 apprentices', value: (m) => countFlags(m, 'appr_'), goal: 3, gold: 150, secret: true },
  { id: 'festive', name: 'Festive Spirit', desc: 'Open a festival present', value: (m) => countFlags(m, 'festivalGift'), goal: 1, gold: 30 },
  { id: 'friends', name: 'Loved by Many', desc: 'Reach 3 hearts with 5 people', value: (m) => countFriends(m, 3), goal: 5, gold: 120 },
  { id: 'best', name: 'Best Friends', desc: 'Reach 5 hearts with someone', value: (m) => countFriends(m, MAX_HEARTS), goal: 1, gold: 120 },
  { id: 'helper', name: 'A Helping Hand', desc: 'Finish every side mission', value: missionsHelped, goal: SIDE_MISSIONS.length, gold: 250 },
  { id: 'pet', name: 'Never Alone', desc: 'Befriend a pet', value: (m) => ownedPets(m).length, goal: 1, gold: 40 },
  { id: 'pets', name: 'Animal Friend', desc: 'Befriend every pet', value: (m) => ownedPets(m).length, goal: PET_IDS.length, gold: 200 },
  { id: 'petmax', name: 'Fully Grown', desc: 'Raise a pet to level 5', value: bestPetLevel, goal: MAX_PET_LEVEL, gold: 150 },
  { id: 'fish', name: 'First Catch', desc: 'Catch a fish', value: fishSpecies, goal: 1, gold: 30 },
  { id: 'fishbook', name: 'Master Angler', desc: 'Catch every kind of fish', value: fishSpecies, goal: FISH.length, gold: 300 },
  { id: 'chef', name: 'Little Chef', desc: 'Cook every recipe', value: dishesCooked, goal: RECIPES.length, gold: 150 },
  { id: 'decor', name: 'Interior Designer', desc: 'Place 10 decorations at your Homestead', value: (m) => placedDecor(m).length, goal: 10, gold: 60 },
  { id: 'cosy', name: 'Home Sweet Home', desc: 'Make your Homestead as cosy as can be', value: cosyLevel, goal: MAX_COSY, gold: 250 },
  { id: 'goldslime', name: 'Gold Rush', desc: 'Catch the Golden Slime', value: (m) => m.num('goldSlimes'), goal: 1, gold: 60 },
  { id: 'dig', name: 'Treasure Hunter', desc: 'Find 3 buried treasures', value: treasuresFound, goal: 3, gold: 80 },
  { id: 'digall', name: 'X Marks the Spot', desc: 'Find every buried treasure', value: treasuresFound, goal: TREASURES.length, gold: 300 },
  { id: 'legends', name: 'Legend of Legends', desc: 'Defeat the three hidden legends', value: relicsFound, goal: LEGENDS.length, gold: 400, secret: true },
  { id: 'fashion', name: 'Fashion Star', desc: 'Own 5 things from the clothes market', value: (m) => countFlags(m, 'own_'), goal: 5, gold: 100 },
  { id: 'hats', name: 'Hat Collector', desc: 'Own 5 hats for your pets', value: (m) => countFlags(m, 'hat_'), goal: 5, gold: 120 },
  { id: 'arms', name: 'Weapon Master', desc: 'Own 5 weapons from the weapon market', value: (m) => countFlags(m, 'wpn_'), goal: 5, gold: 150 },
  { id: 'smith', name: 'Living Legend', desc: 'Bring a weapon to level 5', value: (m) => Math.max(...WEAPONS.map((w) => weaponLevel(m, w.id))), goal: MAX_WEAPON_LEVEL, gold: 200 },
  { id: 'dances', name: 'Dance Star', desc: 'Find every dance in the daily chests', value: (m) => emotesOwned(m).length, goal: EMOTES.length, gold: 200 },
  { id: 'chests', name: 'What Is Inside?', desc: 'Open 7 daily chests', value: (m) => m.num('chests'), goal: 7, gold: 100 },
  { id: 'photo', name: 'Say Cheese', desc: 'Take a picture in photo mode (V)', value: (m) => m.num('photos'), goal: 1, gold: 20 },
  { id: 'daily', name: 'Daily Hero', desc: 'Complete 10 daily quests', value: (m) => m.num('dailyDone'), goal: 10, gold: 120 },
  { id: 'loyal', name: 'Loyal Friend', desc: 'Play 7 days in a row', value: (m) => m.num('loginStreak'), goal: 7, gold: 150 },
];

export function unlocked(m: Memory, id: string): boolean {
  return m.has('ach_' + id);
}

// ---------------------------------------------------------------- daily quests

type DailyKind = 'kills' | 'sword' | 'casts' | 'talks' | 'travels';

interface DailyQuest {
  kind: DailyKind;
  goal: number;
  /** the counter's value when the quest started */
  base: number;
  done: boolean;
}

interface DailyState {
  date: string;
  quests: DailyQuest[];
  bonus: boolean;
}

const DAILY_TEXT: Record<DailyKind, (n: number) => string> = {
  kills: (n) => `Defeat ${n} monsters`,
  sword: (n) => `Defeat ${n} monsters with your weapon`,
  casts: (n) => `Cast ${n} spells`,
  talks: (n) => `Talk with ${n} people or things`,
  travels: (n) => `Travel to ${n} different places`,
};

export const DAILY_GOLD = 40;
export const DAILY_XP = 25;
export const DAILY_BONUS = 80;
/** for all three quests of the day */
export const DAILY_DIAMONDS = 2;

function counter(m: Memory, kind: DailyKind): number {
  switch (kind) {
    case 'kills':
      return sum(m.counters.kills);
    case 'sword':
      return m.counters.kills.sword ?? 0;
    case 'casts':
      return sum(m.counters.casts);
    case 'talks':
      return m.num('talks');
    case 'travels':
      return m.num('travels');
  }
}

export function today(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function seeded(text: string): () => number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h = Math.imul(h ^ (h >>> 13), 3266489917);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Today's 3 quests (new ones are made the first time you play each day). */
export function dailyState(m: Memory, f: Facts): DailyState {
  const date = today();
  const raw = m.get('daily');
  if (typeof raw === 'string') {
    try {
      const s = JSON.parse(raw) as DailyState;
      if (s.date === date) return s;
    } catch {
      // a broken save: make new quests
    }
  }
  const rng = seeded(date);
  const kinds: DailyKind[] = ['kills', 'sword', 'talks', 'travels'];
  if (f.spells > 0) kinds.push('casts', 'casts');
  const picked: DailyKind[] = [];
  while (picked.length < 3) {
    const k = kinds[Math.floor(rng() * kinds.length)];
    if (!picked.includes(k) && !(k === 'sword' && picked.includes('kills')) && !(k === 'kills' && picked.includes('sword'))) picked.push(k);
  }
  const goals: Record<DailyKind, number> = { kills: 10, sword: 6, casts: 8, talks: 4, travels: 2 };
  const state: DailyState = {
    date,
    quests: picked.map((kind) => ({ kind, goal: goals[kind] + Math.floor(rng() * 3), base: counter(m, kind), done: false })),
    bonus: false,
  };
  m.set('daily', JSON.stringify(state));
  return state;
}

export interface DailyView {
  text: string;
  progress: number;
  goal: number;
  done: boolean;
}

export function dailyView(m: Memory, f: Facts): DailyView[] {
  return dailyState(m, f).quests.map((q) => ({
    text: DAILY_TEXT[q.kind](q.goal),
    progress: Math.min(q.goal, counter(m, q.kind) - q.base),
    goal: q.goal,
    done: q.done,
  }));
}

// ---------------------------------------------------------------- checking

/** Diamonds that come with an achievement: the hard ones give more. */
export function diamondsFor(gold: number): number {
  return gold >= 300 ? 5 : gold >= 200 ? 3 : gold >= 100 ? 2 : gold >= 50 ? 1 : 0;
}

const plusDiamonds = (n: number) => (n ? `, +${n} diamond${n === 1 ? '' : 's'}` : '');

export interface Reward {
  /** message for the player */
  text: string;
  gold: number;
  diamonds?: number;
  xp: number;
}

/**
 * Looks for new achievements and finished daily quests. Gives nothing itself:
 * the world adds the gold and XP and shows the messages.
 */
export function checkProgress(m: Memory, f: Facts): Reward[] {
  const out: Reward[] = [];
  for (const a of ACHIEVEMENTS) {
    if (unlocked(m, a.id)) continue;
    if (a.value(m, f) >= a.goal) {
      m.set('ach_' + a.id);
      const diamonds = diamondsFor(a.gold);
      out.push({ text: `Achievement unlocked: ${a.name}!\n+${a.gold} gold${plusDiamonds(diamonds)}`, gold: a.gold, diamonds, xp: 0 });
    }
  }
  const state = dailyState(m, f);
  let changed = false;
  for (const q of state.quests) {
    if (q.done || counter(m, q.kind) - q.base < q.goal) continue;
    q.done = true;
    changed = true;
    m.set('dailyDone', m.num('dailyDone') + 1);
    out.push({ text: `Daily quest done: ${DAILY_TEXT[q.kind](q.goal)}\n+${DAILY_GOLD} gold, +${DAILY_XP} XP`, gold: DAILY_GOLD, xp: DAILY_XP });
  }
  if (!state.bonus && state.quests.every((q) => q.done)) {
    state.bonus = true;
    changed = true;
    out.push({ text: `All of today's quests are done!\nBonus: +${DAILY_BONUS} gold${plusDiamonds(DAILY_DIAMONDS)}`, gold: DAILY_BONUS, diamonds: DAILY_DIAMONDS, xp: 0 });
  }
  if (changed) m.set('daily', JSON.stringify(state));
  return out;
}

// ---------------------------------------------------------------- daily login reward

const LOGIN_GOLD = [30, 50, 80, 100, 130, 160, 300];

/** The gift for the first time you play today, or null if already given. */
export function claimLogin(m: Memory): Reward | null {
  const date = today();
  const last = m.get('loginDate');
  if (last === date) return null;
  const yesterday = today(new Date(Date.now() - 86400000));
  const streak = last === yesterday ? m.num('loginStreak') + 1 : 1;
  m.set('loginDate', date);
  m.set('loginStreak', streak);
  const gold = LOGIN_GOLD[Math.min(streak, LOGIN_GOLD.length) - 1];
  // one diamond a day, five every seventh day in a row
  const diamonds = streak % 7 === 0 ? 5 : 1;
  const days = streak === 1 ? 'Welcome back!' : `${streak} days in a row!`;
  return { text: `Daily reward: +${gold} gold${plusDiamonds(diamonds)}\n${days}${streak >= 7 ? ' (the best gift)' : ''}`, gold, diamonds, xp: 0 };
}

export function loginStreak(m: Memory): number {
  return m.num('loginStreak');
}
