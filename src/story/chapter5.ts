import { GUILD_BY_ID, playerGuild } from '../guilds/guilds';
import type { Memory } from './memory';
import { heroName } from '../art/playerLook';

/** Chapter 5: the Abyss, Subject 01, and the end of the story. */

export const CHAPTER5_TITLE = 'Chapter 5 — The Abyss';

export type Ending = 'guardian' | 'mercy' | 'return';

export function echoesHeard(m: Memory): number {
  return [1, 2, 3].filter((i) => m.has(`echo${i}`)).length;
}

export function chapter5Objective(m: Memory): string {
  if (!m.has('lyraAsked')) return 'Talk to Lyra at the Crossroads camp before you go.';
  if (!m.has('abyssEntered')) return 'Walk into the black mist, south of the Crossroads.';
  if (!m.has('echoesDone')) return `Listen to the echo stones of the Abyss (${echoesHeard(m)} / 3).`;
  if (!m.has('hollowDefeated')) return 'The veil is gone. Cross the north bridge to the Door.';
  if (!m.has('endingChosen')) return 'Subject 01 kneels before the Door. Talk to him.';
  return 'The story is complete. Thank you for playing! The Master years are coming.';
}

const FIRST: Record<Ending, string[]> = {
  guardian: [
    'You raise your hand, and the Abyss answers.\nSubject 01 closes his eyes. He does not fight.',
    'When the light fades, there is only you, the silence, and a Door that will never open again.',
    'The seals hold. The tremors stop.\nAetheria will never know how close it came to falling.',
  ],
  mercy: [
    'Lyra lays her hands on the Door. "Go," she whispers. "I can hold it. Long enough for one."',
    'Noah stands. He looks at you for a long time.\n"Thank you," he says. "I am sorry. For all of it."',
    'He walks into the white light, and does not look back.\nThe Door closes softly, like a book at the end of a long night.',
  ],
  return: [
    'You open the Door, and the smell of rain pours through.\nNoah runs into the light, laughing like a child.',
    'You step after him. White. Then a hospital ceiling.\nA machine beeps. A nurse drops a cup of coffee.',
    'Two years. You were asleep for two years.\n...And every night after that, you dream of Aetheria.',
    'Then one morning you open your eyes to birdsong, and your mother\'s voice calling you for breakfast.\nThe Door gave you a choice. You chose this world.',
  ],
};

/** The epilogue: what happened to everyone, depending on your choices. */
export function endingCards(m: Memory, ending: Ending): string[] {
  const cards = [...FIRST[ending]];

  const guild = playerGuild(m);
  if (guild) {
    const g = GUILD_BY_ID[guild.id];
    cards.push(`${g.name} named you their Champion.\nYoung initiates still tell the story of your Trial of Destiny.`);
  }

  cards.push(
    m.likes('mother') >= 2
      ? 'Every spring you go home to Willowbrook.\nYour mother still fixes your collar.'
      : 'You visit Willowbrook more often now.\nYour parents are getting older, and so are you.',
  );

  cards.push(
    m.has('cassiusRespect')
      ? 'Cassius Vale became your fiercest rival, and then your closest friend.'
      : 'Cassius Vale never forgave you for that duel.\nHe still challenges you, every single year.',
  );

  if (m.has('lyraLove')) {
    cards.push('And Lyra stays by your side.\nTwo travellers from another world, building a home in this one.');
  } else if (m.has('lyraJoined')) {
    cards.push('Lyra went back to the Academy to teach.\nShe writes to you every week, and you always write back.');
  } else {
    cards.push('Lyra never asked what happened in the Abyss.\nBut she looks at you differently now, like someone who knows.');
  }

  const life = Math.max(1, m.num('life'));
  cards.push(life > 1 ? `THE END\n\nThe life of ${heroName(m)}\n(your ${life + 1}${life + 1 === 3 ? 'rd' : 'th'} life, if you count the first world)` : `THE END\n\nThe second life of ${heroName(m)}`);
  cards.push('This life is not over.\nThe Master years are coming: a home of your own, apprentices, and the sky islands of Sky Haven.');
  cards.push('And if one day you miss being five years old...\nthe Door in the Abyss remembers your name.');
  return cards;
}
