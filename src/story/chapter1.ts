import type { Facts } from './dialogue';
import type { Memory } from './memory';

/** Chapter 1: the Child years in Willowbrook Village. */

export const CHAPTER1_TITLE = 'Chapter 1 — A Second Childhood';

/** What the player should do next. The first unfinished step wins. */
export function chapter1Objective(m: Memory, f: Facts): string {
  if (m.has('chapter1Done')) return 'Chapter 1 complete. Chapter 2 is coming.';
  if (!m.has('motherMet')) return 'Talk to your mother (press E next to her).';
  if (f.spells.length === 0) return 'Touch the glowing shrine next to your home.';
  if (!m.has('elderSawMagic')) return 'Tell Elder Maren, by the well, what happened.';
  if (!m.has('trainingDone')) return "Pass Elder Maren's target practice.";

  const quest = m.get('slimeQuest');
  if (quest !== 'done') {
    if (quest !== 'active') return 'Talk to your father in the garden.';
    const killed = m.counters.slimesKilled - m.num('slimeQuestBase');
    return killed >= 3
      ? 'Tell your father the slimes are beaten.'
      : `Defeat slimes south of the road (${killed} / 3).`;
  }

  if (f.spells.length < 3) return `Wake more element shrines (${f.spells.length} / 3).`;
  if (!m.has('kingSpawned')) return 'Your father looks worried. Talk to him.';
  if (!m.has('kingSlimeDefeated')) return 'Defeat the King Slime in the south-west meadow.';
  return 'Go home and talk to your mother.';
}

export const INTRO_CARDS = [
  'You were thirty-four. A software engineer.\nMost of your life happened on a screen.',
  'You told yourself there would be time later.\nFor friends. For family. For living.',
  'There was not.\n\nOne rainy night, crossing the street with your eyes on your phone, it simply... ended.',
  'Darkness.\n\nThen a voice, warm as candlelight:',
  '"You wasted the first one.\nFew are offered a second."',
  '"Go. Live.\nBut remember: every choice you make there will echo beyond your new world."',
  'You were born again in Willowbrook, a quiet village of the Lunaris Kingdom,\nwith every memory of your old life intact.',
  'Five years have passed.\n\nToday, something is calling you outside...',
];

export const ENDING_CARDS = [
  'Seasons turned.\n\nThe child who should not have been able to use magic kept surprising Willowbrook.',
  'Seven years passed like pages.',
  'On your twelfth birthday a letter arrived, sealed in blue wax:\n\nThe Lunaris Academy of Magic.',
  'End of Chapter 1\nA Second Childhood',
  'Chapter 2: The Academy\n\n(coming next)',
];
