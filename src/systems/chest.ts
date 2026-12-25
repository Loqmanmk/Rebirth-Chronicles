import { emotesToFind, type EmoteId } from '../items/emotes';
import { marketFor, shopState, type ShopItem } from '../items/market';
import type { Memory } from '../story/memory';
import type { HeroId } from '../three/animeHero';
import { today } from './achievements';

/**
 * The daily surprise chest in the lobby: one each real day, always free, never sold.
 * It holds gold, diamonds, a new emote, or a colour for clothes you have.
 */

export interface Prize {
  title: string;
  text: string;
  gold: number;
  diamonds: number;
  emote?: EmoteId;
  /** a colour from the market */
  colour?: ShopItem;
}

/** every 7th chest holds something new for sure, and so does the very first one */
const BIG_EVERY = 7;

const JOKES = [
  'And an old sock. Better not to ask.',
  'A slime was sleeping on it!',
  'It smells a little of cheese.',
  'With love, from Tobin.',
  'There was a note: "Do not open". Oops.',
  'A moth flew out and said hello.',
];

export function chestReady(m: Memory): boolean {
  return m.get('chestDate') !== today();
}

/** chests until the next big one (1: the next) */
export function chestsToBig(m: Memory): number {
  const opened = m.num('chests');
  return opened === 0 ? 1 : BIG_EVERY - (opened % BIG_EVERY);
}

/** Opens today's chest and gives what is inside. Null: already opened today. */
export function openChest(m: Memory, hero: HeroId, random: () => number = Math.random): Prize | null {
  if (!chestReady(m)) return null;
  const big = chestsToBig(m) === 1;
  m.set('chestDate', today());
  m.set('chests', m.num('chests') + 1);
  const pick = <T>(list: T[]): T | undefined => list[Math.floor(random() * list.length)];
  const emote = pick(emotesToFind(m));
  // only a colour that can be worn now
  const colour = pick(marketFor(hero).filter((i) => !i.whole && !['owned', 'needs'].includes(shopState(m, i, 1))));

  const roll = big ? 0 : random();
  let prize: Prize;
  if (emote && roll < 0.2) {
    m.set('emo_' + emote.id);
    prize = { title: `New dance: ${emote.name}!`, text: 'Press L in the game to show it to everyone.', gold: 30, diamonds: 0, emote: emote.id };
  } else if (colour && roll < 0.32) {
    m.set(colour.id);
    prize = { title: `New colour: ${colour.name}!`, text: 'It is waiting in your wardrobe.', gold: 30, diamonds: 0, colour };
  } else if (big || (roll >= 0.32 && roll < 0.38)) {
    prize = { title: 'JACKPOT!', text: 'Five diamonds! Is it your birthday?', gold: 50, diamonds: 5 };
  } else {
    const shiny = roll < 0.6;
    prize = {
      title: shiny ? 'Ooh, shiny!' : 'A bag of gold!',
      text: pick(JOKES)!,
      gold: shiny ? 40 : 60 + 10 * Math.floor(random() * 10),
      diamonds: shiny ? 2 : 0,
    };
  }
  m.addItem('gold', prize.gold);
  if (prize.diamonds) m.addItem('diamond', prize.diamonds);
  return prize;
}
