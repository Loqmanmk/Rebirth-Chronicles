import { canBeReborn, lifeNumber } from '../systems/rebirth';
import type { Conversation } from './dialogue';

/** Conversations of chapter 5: the echo stones, the Door and Subject 01. */

const ECHOES = [
  {
    before: 'The stone hums. A voice from your first life fills your head...',
    voice: '"I built the first prototype alone, at night. I tested it on myself. Do not tell the board." It is Noah. Your team lead. Your friend.',
  },
  {
    before: 'The stone shows you a phone screen. Your old phone.',
    voice: '"It is beautiful here. There are dragons. Elves. Magic that actually works. Come and see." Noah sent you this every week, for a year. You never answered.',
  },
  {
    before: 'The last stone is cold. The voice is very small.',
    voice: '"The board is shutting the project down. If they close the door, I am locked in here forever. Please. Help me." The night you died, you were reading this.',
  },
];

function echo(i: number): Conversation {
  const e = ECHOES[i - 1];
  return {
    npc: `echo${i}`,
    name: 'Echo Stone',
    start: (m) => (m.has(`echo${i}`) ? 'heard' : 'listen'),
    nodes: {
      listen: { text: e.before, next: 'voice' },
      voice: {
        text: e.voice,
        run: (m, api) => {
          m.set(`echo${i}`);
          api.xp(40);
          api.event('echo');
        },
      },
      heard: { text: 'The stone glows softly. It has nothing more to say.' },
    },
  };
}

const door: Conversation = {
  npc: 'door',
  name: 'The Door',
  start: (m) => (m.has('endingChosen') ? (m.has('doorOpen') ? 'after' : 'sealed') : 'shut'),
  nodes: {
    shut: { text: 'A door made of night. Above it, seven letters glow: REBIRTH.' },
    sealed: {
      text: 'The Door between the worlds is sealed forever. But seven letters still glow on the stone: REBIRTH.',
      choices: [
        { text: 'Lay your hand on it.', next: 'rebirth', when: canBeReborn },
        { text: 'Walk away.', when: canBeReborn },
      ],
    },
    after: {
      text: 'The Door is quiet now. For a moment you smell rain. Seven letters glow above it: REBIRTH.',
      choices: [
        { text: 'Lay your hand on it.', next: 'rebirth', when: canBeReborn },
        { text: 'Walk away.', when: canBeReborn },
      ],
    },
    rebirth: {
      text: 'It is warm. A voice you know says: "You could be born again. The same village, the same morning. You would keep one power, and lose the rest."',
      choices: [
        { text: 'Show me what I could keep.', run: (_m, api) => api.event('rebirth') },
        { text: 'Not today. I like this life.' },
      ],
    },
  },
};

const noah: Conversation = {
  npc: 'noah',
  name: 'Noah (Subject 01)',
  start: (m) => (m.has('endingChosen') ? 'after' : 'kneel'),
  nodes: {
    kneel: {
      text: '(He is on his knees. Without the mask, he looks young. Tired.) ...You hit harder than you used to type.',
      next: 'kneel2',
    },
    kneel2: {
      text: 'Ten years in this world. Alone, for most of them. I just wanted to go home. The seals were the only way to force the Door open.',
      next: 'kneel3',
    },
    kneel3: {
      text: 'If I break them, Aetheria falls apart. I know. I stopped caring a long time ago. So. What now, Subject 02?',
      choices: [
        { text: 'Then I end this. Here.', next: 'guardian' },
        {
          text: 'There is another way. Lyra?',
          next: 'mercy',
          when: (m) => m.has('lyraJoined') && m.has('echoesDone'),
        },
        { text: 'Open the Door. We all go home.', next: 'return' },
        { text: 'We have done this before, Noah.', next: 'again', when: (m) => lifeNumber(m) > 1 && !m.has('noahAgain') },
      ],
    },
    again: {
      text: '(He looks up, slowly.) ...I thought I was dreaming it. You, that door, this floor. Over and over. Did we ever get it right?',
      run: (m) => m.set('noahAgain'),
      next: 'again2',
    },
    again2: {
      text: 'Then do not tell me how it ended. Just choose, Subject 02. Maybe that is what the lives are for.',
      next: 'kneel3',
    },
    guardian: {
      text: '(He closes his eyes.) Yeah. That is fair. ...Take care of this world. It deserves someone who stays.',
      run: (_m, api) => api.event('ending:guardian'),
    },
    mercy: {
      text: 'Lyra steps forward. "The Door does not need the seals. It needs someone on this side to hold it open. Just for a moment."',
      run: (_m, api) => api.event('ending:mercy'),
    },
    return: {
      text: '(He stares at you. Then he laughs, for real.) You always did hate leaving a job half done.',
      run: (_m, api) => api.event('ending:return'),
    },
    after: { text: 'Only an echo of him is left here now.' },
  },
};

export const ABYSS_CONVERSATIONS: Record<string, Conversation> = {
  echo1: echo(1),
  echo2: echo(2),
  echo3: echo(3),
  door,
  noah,
};
