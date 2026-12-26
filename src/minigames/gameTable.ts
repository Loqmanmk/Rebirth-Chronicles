import { coop } from '../online/coop';
import type { Memory } from '../story/memory';

/**
 * The mini-games two friends can play, who invited whom, the score of today and the prizes.
 * (This outlives a change of map; the games themselves are in FriendGames.ts.)
 */

export type GameId = 'football' | 'race' | 'fishing';

export interface GameInfo {
  id: GameId;
  name: string;
  short: string;
  /** shown during the countdown */
  how: string;
  /** when you practise alone */
  solo: string;
}

export const GAMES: GameInfo[] = [
  { id: 'football', name: 'Slime football', short: 'first to 3 goals', how: 'Attack: kick the slime!  First to 3 goals.', solo: 'Attack: kick the slime!  Score as often as you can.' },
  { id: 'race', name: 'The great race', short: '2 laps', how: '2 laps!  Arrows: faster.  Mud and grass: slower.', solo: '2 laps!  Arrows: faster.  Mud and grass: slower.' },
  { id: 'fishing', name: 'Fishing contest', short: '90 seconds', how: 'Look at the pond and press E.  The most centimetres win!', solo: 'Look at the pond and press E.  Every centimetre counts!' },
];
export const cleanGame = (v: unknown): GameInfo | undefined => GAMES.find((g) => g.id === v);

export const table = {
  /** we invited the friend to this and wait for the answer */
  asked: null as GameId | null,
  /** the friend invites us */
  invite: null as GameId | null,
  /** agreed: starts as soon as everybody is at the Fairground */
  next: null as { id: GameId; solo: boolean; since: number } | null,
  /** games won since you play together */
  mine: 0,
  theirs: 0,
};

coop.on('change', () => {
  if (coop.connected) return;
  table.asked = table.invite = null;
  if (table.next && !table.next.solo) table.next = null;
  table.mine = table.theirs = 0;
});

// ---------------------------------------------------------------- prizes

export type Result = 'win' | 'draw' | 'lose';
/** the good prizes are for the first games of a day: it stays a game, not a job */
export const GOOD_GAMES = 3;
const GOOD = { win: { gold: 60, diamonds: 2 }, draw: { gold: 50, diamonds: 1 }, lose: { gold: 40, diamonds: 1 } };
const SMALL = { gold: 15, diamonds: 0 };

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
export const goodGamesLeft = (m: Memory) => (m.get('mgDate') === today() ? Math.max(0, GOOD_GAMES - m.num('mgToday')) : GOOD_GAMES);

/** Gives the prize of a game with a friend. */
export function givePrize(m: Memory, result: Result): { gold: number; diamonds: number } {
  const prize = goodGamesLeft(m) > 0 ? GOOD[result] : SMALL;
  m.set('mgToday', (m.get('mgDate') === today() ? m.num('mgToday') : 0) + 1);
  m.set('mgDate', today());
  m.set('mgPlayed', m.num('mgPlayed') + 1);
  if (result === 'win') m.set('mgWon', m.num('mgWon') + 1);
  m.addItem('gold', prize.gold);
  if (prize.diamonds) m.addItem('diamond', prize.diamonds);
  return prize;
}
