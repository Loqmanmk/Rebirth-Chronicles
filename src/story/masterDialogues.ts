import { costText } from '../items/items';
import type { Conversation } from './dialogue';
import {
  APPRENTICES,
  MAX_APPRENTICE_LEVEL,
  SKY_LEVEL,
  apprenticeLevel,
  lessonReady,
  nextHomeStage,
  type ApprenticeId,
} from './master';

/** Conversations of the Master years: Hobb, your home, your apprentices, Captain Aldric. */

const hobb: Conversation = {
  npc: 'hobb',
  name: 'Hobb the Builder',
  start: (m) => {
    if (!m.has('metHobb')) return 'intro';
    return nextHomeStage(m) ? 'offer' : 'done';
  },
  nodes: {
    intro: {
      text: 'Well, well! The hero of Aetheria, in my muddy field. Your mother says you need a home. A real one, with a roof.',
      run: (m) => m.set('metHobb'),
      next: 'intro2',
    },
    intro2: {
      text: 'I build in three steps: a cottage, a workshop, a training yard. You bring the gold and the materials, I bring the hammer.',
      next: 'offer',
    },
    offer: {
      text: (m) => {
        const s = nextHomeStage(m)!;
        return `Next: ${s.text}. I need ${costText(s.cost)}.`;
      },
      choices: [
        {
          text: 'Build it!',
          when: (m) => m.canPay(nextHomeStage(m)!.cost),
          run: (m, api) => {
            const s = nextHomeStage(m)!;
            if (m.pay(s.cost)) {
              m.set(s.flag);
              api.event('built');
            }
          },
        },
        { text: 'I do not have all of that yet.', next: 'notEnough', when: (m) => !m.canPay(nextHomeStage(m)!.cost) },
        { text: 'Later.' },
      ],
    },
    notEnough: {
      text: 'Monsters drop materials, and gold. Press I to look in your bag. I will be right here, leaning on my hammer.',
    },
    done: {
      text: 'Your homestead is finished. Best house west of Willowbrook. Only house west of Willowbrook, too, but still.',
    },
  },
};

const homedoor: Conversation = {
  npc: 'homedoor',
  name: 'Your Cottage',
  start: () => 'door',
  nodes: {
    door: {
      text: 'Your cottage. The bed is soft, and the fire is already lit.',
      choices: [
        { text: 'Sleep a while (heal and save).', run: (_m, api) => api.event('rest') },
        { text: 'Not now.' },
      ],
    },
  },
};

const bench: Conversation = {
  npc: 'bench',
  name: 'Workbench',
  start: () => 'open',
  nodes: {
    open: {
      text: 'Your workbench. Hammers, tongs, and a box of things that used to be monsters.',
      run: (_m, api) => api.event('workbench'),
    },
  },
};

// --------------------------------------------------------------- apprentices

const LINES: Record<ApprenticeId, { notYet: string; ask: string; chat: string[]; graduate: string }> = {
  pip: {
    notYet: 'You are THE hero! Will you teach me? ...Wait, you do not even have a training yard? Build one, and I will come!',
    ask: 'Mama says I am too small for adventures. But you were small once too, right? Please, teach me!',
    chat: [
      'I beat a slime today! Well. It was a small slime. And it was asleep.',
      'Your mother gave me cookies. She says you were scarier than me at my age.',
      'When I grow up, I want a sword AND magic. Like you!',
    ],
    graduate: 'I did it, Master! The Iron Vanguard wants me! ...I will still visit. Every week. With slime gel.',
  },
  toma: {
    notYet: 'Y-you are the one who broke the golem... I would love to learn from you. But where would we even train?',
    ask: 'Everyone at the Academy says I am too nervous for real magic. I freeze in exams. Could you... teach me? Away from them?',
    chat: [
      'I cast a fireball without closing my eyes today. A small one. But my eyes were open!',
      'Instructor Brann asked about you. He pretended not to care. He cares.',
      'I found crystals by the old ruins. I thought you might need them.',
    ],
    graduate: 'Master, the Academy offered me a teaching post. Me! I will teach the nervous ones. The way you taught me.',
  },
  ysolde: {
    notYet: 'The famous hero. Tch. If you ever get a proper place to train, maybe I will let you teach me something.',
    ask: 'I learned my magic on the streets, from stolen books. The guilds laughed at me. You did not. ...Teach me properly?',
    chat: [
      'I stopped stealing. Mostly. Okay, completely. You are a bad influence.',
      'The Abyssal Covenant keeps sending me letters. I keep using them to light the fire.',
      'I brought you void essence. Do not ask where I found it.',
    ],
    graduate: 'Seven guilds want me now. I am going to make them all wait. Thank you, Master. Really.',
  },
};

function apprentice(id: ApprenticeId): Conversation {
  const a = APPRENTICES[id];
  const lines = LINES[id];
  return {
    npc: id,
    name: a.name,
    start: (m) => {
      if (!m.has(`appr_${id}`)) return m.has('home3') ? 'ask' : 'notYet';
      return apprenticeLevel(m, id) >= MAX_APPRENTICE_LEVEL ? 'graduated' : 'home';
    },
    nodes: {
      notYet: { text: lines.notYet },
      ask: {
        text: lines.ask,
        choices: [
          {
            text: 'Come and train at my homestead.',
            next: 'joined',
            run: (m, api) => {
              m.set(`appr_${id}`);
              m.set(`apprLvl_${id}`, 1);
              api.event('recruited');
            },
          },
          { text: 'Not now.' },
        ],
      },
      joined: { text: 'Really?! I will pack my things! See you at your homestead, Master!' },
      home: {
        text: (m) => {
          const lvl = apprenticeLevel(m, id);
          return lessonReady(m, id)
            ? `Level ${lvl} / ${MAX_APPRENTICE_LEVEL}. I am ready for a lesson, Master!`
            : `Level ${lvl} / ${MAX_APPRENTICE_LEVEL}. I am still practising the last lesson. Go on a journey, and come back to me.`;
        },
        choices: [
          { text: 'Lesson time. Watch closely.', when: (m) => lessonReady(m, id), run: (_m, api) => api.event(`lesson:${id}`) },
          { text: 'How are you doing?', next: 'chat' },
          { text: 'Goodbye.' },
        ],
      },
      chat: {
        text: (m) => lines.chat[m.num('homeVisits') % lines.chat.length],
      },
      graduated: { text: lines.graduate },
    },
  };
}

// --------------------------------------------------------------- the skyship

const aldric: Conversation = {
  npc: 'aldric',
  name: 'Captain Aldric',
  start: (m) => (m.has('metAldric') ? 'offer' : 'intro'),
  nodes: {
    intro: {
      text: 'Captain Aldric, of the skyship Wanderer. I sail where the maps end: Sky Haven, the old city above the clouds.',
      run: (m) => m.set('metAldric'),
      next: 'offer',
    },
    offer: {
      text: (_m, f) =>
        f.level >= SKY_LEVEL
          ? 'The wind is good today. Shall we sail to Sky Haven?'
          : `Griffins, storm wisps, and worse. I do not take anyone below level ${SKY_LEVEL}. You are level ${f.level}.`,
      choices: [
        { text: 'Sail to Sky Haven.', when: (_m, f) => f.level >= SKY_LEVEL, run: (_m, api) => api.event('sail') },
        { text: 'Not today.' },
      ],
    },
  },
};

const aldricSky: Conversation = {
  npc: 'aldric_sky',
  name: 'Captain Aldric',
  start: () => 'back',
  nodes: {
    back: {
      text: (m) =>
        m.has('stormwyrmDefeated')
          ? 'The sky has never been this clear. Ready to go home, Master?'
          : 'The storm over the north temple is getting worse. Ready to go back down?',
      choices: [
        { text: 'Sail back to Lunaris.', run: (_m, api) => api.event('sail-home') },
        { text: 'Not yet.' },
      ],
    },
  },
};

export const MASTER_CONVERSATIONS: Record<string, Conversation> = {
  hobb,
  homedoor,
  bench,
  pip: apprentice('pip'),
  toma: apprentice('toma'),
  ysolde: apprentice('ysolde'),
  aldric,
  aldric_sky: aldricSky,
};
