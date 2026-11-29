import type { Facts } from './dialogue';
import type { Memory } from './memory';

/** Chapter 2: the Teen years at the Lunaris Academy. */

export const CHAPTER2_TITLE = 'Chapter 2 — The Academy';

/** What the player should do next. The first unfinished step wins. */
export function chapter2Objective(m: Memory, _f: Facts): string {
  if (m.has('chapter2Done')) return 'Chapter 2 complete. The Trial of Destiny is coming.';
  if (!m.has('academyArrived')) return 'Follow the road east to the Lunaris Academy.';
  if (!m.has('metHeadmistress')) return 'Speak with Headmistress Ilsabet, in front of the great hall.';
  if (!m.has('trialPassed')) return "Pass Instructor Brann's trial in the training yard (south-west).";
  if (!m.has('enrolled')) return 'Report back to Headmistress Ilsabet.';
  if (!m.has('metLyra')) return 'Meet your study partner at the library (east).';
  if (!m.has('duelWon')) {
    return m.num('duelLosses') > 0
      ? 'Cassius won the last duel. Talk to him for a rematch.'
      : 'Cassius Vale is waiting for you in the courtyard.';
  }
  if (!m.has('tremorFelt')) return 'Cassius has something to say. Talk to him in the training yard.';
  if (!m.has('undercroftKey')) return 'The ground shook! Go to Headmistress Ilsabet.';
  if (!m.has('undercroftEntered')) return 'Enter the Undercroft: the stairs in the north-east ruins.';
  if (!m.has('gateOpen')) {
    return m.has('runeKey')
      ? 'Open the sealed gate with the Rune Key.'
      : 'Explore the Undercroft. The sealed gate needs a key.';
  }
  if (!m.has('golemDefeated')) return 'Defeat whatever is waiting beyond the gate.';
  if (!m.has('coreRead')) return 'Examine the glowing crystal the golem left behind.';
  return 'Return to Headmistress Ilsabet.';
}

export const ENDING2_CARDS = [
  'The Undercroft was sealed again, with a new lock.\nOnly the Headmistress holds its key.',
  'Seasons turned at the Academy.\n\nLessons. Exams. Late nights in the library with Lyra.\nA rival who never stopped challenging you.',
  'Four years passed.\n\nYou are sixteen now, one of the strongest students the Academy has ever seen.',
  'But the words in the crystal never left your mind:\n\nPROJECT REBIRTH.  SUBJECT 02.',
  'End of Chapter 2\nThe Academy',
  'Next: The Trial of Destiny\n\nSeven guilds are watching.',
];
