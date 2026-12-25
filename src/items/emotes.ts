import type { Memory } from '../story/memory';

/**
 * Emotes: funny moves with no other use than making people smile (L in the world).
 * The first ones are free, the others are found in the daily chest (systems/chest.ts).
 * How they move in 3D: three/dances.ts. What you own is a flag 'emo_...' (kept from one life to the next).
 */

export type EmoteId = 'wave' | 'cheer' | 'sit' | 'chicken' | 'robot' | 'tornado' | 'disco' | 'bounce' | 'zombie' | 'guitar';

export interface Emote {
  id: EmoteId;
  name: string;
  /** what the hero says while doing it */
  line: string;
  free?: boolean;
}

export const EMOTES: Emote[] = [
  { id: 'wave', name: 'Hello!', line: 'Hello, you!', free: true },
  { id: 'cheer', name: 'Hooray!', line: 'Hooray!', free: true },
  { id: 'sit', name: 'Little break', line: 'Five more minutes...', free: true },
  { id: 'chicken', name: 'Chicken dance', line: 'Bok bok bok!', free: true },
  { id: 'robot', name: 'Robot', line: 'Beep. Boop. I am a hero.', },
  { id: 'tornado', name: 'Tornado', line: 'Wheeeee!' },
  { id: 'disco', name: 'Disco star', line: 'Feel the music!' },
  { id: 'bounce', name: 'Slime bounce', line: 'Boing! Boing!' },
  { id: 'zombie', name: 'Sleepy zombie', line: 'Need... breakfast...' },
  { id: 'guitar', name: 'Air guitar', line: 'Rock and roll!' },
];

/** how long one lasts (ms), when you do not move */
export const EMOTE_TIME = 5000;

/** what villagers say when you dance next to them */
export const REACTIONS = ['Ha ha!', 'Bravo!', 'Nice moves!', 'Teach me that!', 'Oh my!', '♪ ♫ ♪', 'Again! Again!', 'You are so silly!'];

export function ownsEmote(m: Memory, id: EmoteId): boolean {
  return EMOTES.some((e) => e.id === id && e.free) || m.has('emo_' + id);
}

export const emotesOwned = (m: Memory) => EMOTES.filter((e) => ownsEmote(m, e.id));
export const emotesToFind = (m: Memory) => EMOTES.filter((e) => !ownsEmote(m, e.id));

/** An emote, whatever was given (a friend's message, an older version). */
export function cleanEmote(raw: unknown): EmoteId | null {
  return EMOTES.find((e) => e.id === raw)?.id ?? null;
}
