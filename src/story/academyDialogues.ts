import type { Conversation } from './dialogue';
import { heroName } from '../art/playerLook';
import { lifeNumber } from '../systems/rebirth';

/** Conversations of chapter 2: the people of the Academy, and things in the Undercroft. */

const headmistress: Conversation = {
  npc: 'headmistress',
  name: 'Headmistress Ilsabet',
  start: (m) => {
    if (m.has('chapter2Done')) return 'after';
    if (!m.has('metHeadmistress')) return 'welcome';
    if (!m.has('trialPassed')) return 'goTrial';
    if (!m.has('enrolled')) return 'enroll';
    if (m.has('coreRead')) return 'report';
    if (m.has('golemDefeated')) return 'lookCloser';
    if (m.has('undercroftKey')) return 'waiting';
    if (m.has('tremorFelt')) return 'tremor';
    return 'busy';
  },
  nodes: {
    welcome: {
      text: (m) => `So you are ${heroName(m)}, the child from Willowbrook. Elder Maren wrote that five shrines answered you at five years old.`,
      next: 'welcome2',
    },
    welcome2: {
      text: 'I am Ilsabet, Headmistress of this Academy. Letters do not impress me. Magic does.',
      next: 'welcome3',
    },
    welcome3: {
      text: 'Instructor Brann is waiting in the training yard, south-west of the courtyard. Show him what you can do.',
      run: (m) => m.set('metHeadmistress'),
    },
    goTrial: {
      text: 'The training yard is south-west of the courtyard. Brann does not like to wait.',
    },
    enroll: {
      text: 'Brann tells me you broke every target. He sounded almost annoyed. Then it is decided.',
      next: 'enroll2',
    },
    enroll2: {
      text: 'Welcome to the Lunaris Academy. Your study partner is Lyra Fen. You will find her by the library, to the east.',
      run: (m, api) => {
        m.set('enrolled');
        api.xp(20);
      },
    },
    busy: {
      text: (m) =>
        m.has('metLyra')
          ? 'Classes, exams, and young nobles who think they own the place. Welcome to the Academy.'
          : 'Lyra Fen is waiting for you by the library, to the east.',
    },
    tremor: {
      text: 'You felt it too. That came from the Undercroft, the ruins beneath us. They have been sealed for three hundred years.',
      next: 'tremor2',
    },
    tremor2: {
      text: 'Something down there is awake. The guard captain is away, and I cannot leave the wards that protect the students.',
      choices: [
        { text: 'I will go down there.', next: 'accept' },
        { text: 'Why ask me?', next: 'why' },
      ],
    },
    why: {
      text: 'Because the seal began to crack on the day you arrived. I do not believe in coincidences.',
      next: 'accept',
    },
    accept: {
      text: 'Take this key. The stairs are in the old ruins, north-east of the courtyard. Be careful, child.',
      run: (m) => m.set('undercroftKey'),
    },
    waiting: {
      text: 'The stairs are in the ruins north-east of the courtyard. And come back alive. That is an order.',
    },
    lookCloser: {
      text: 'The golem has fallen? Then what was it guarding? Go back and look closely.',
    },
    report: {
      text: 'You are back. And you have seen something. It is written on your face. What was in the crystal?',
      choices: [
        { text: '"Project Rebirth. Subject 02."', next: 'truth' },
        { text: 'Nothing I could read.', next: 'lie' },
      ],
    },
    truth: {
      text: '(She goes pale.) Those words are in no alphabet of Aetheria. And yet you read them aloud.',
      next: 'truth2',
    },
    truth2: {
      text: 'Then you are part of something much older than this Academy. We will speak of it again. When you are ready.',
      run: (m) => m.set('toldIlsabetTruth'),
      next: 'ending',
    },
    lie: {
      text: '(She studies you for a long moment.) ...Very well. Keep your secrets. For now.',
      next: 'ending',
    },
    ending: {
      text: 'You have earned your place here. Go and rest. The years ahead will be busy.',
      run: (m, api) => {
        m.set('chapter2Done');
        api.heal();
        api.event('chapter2-end');
      },
    },
    after: {
      text: (m) =>
        m.has('guild')
          ? 'So the guilds have you now. Do not forget where you learned your first real spell.'
          : 'The Trial of Destiny is held in Lunaris City. Follow the road east from the courtyard.',
    },
  },
};

const BRANN_TIPS = [
  'Bats come at you in a zig-zag. Swing when they are close, not before.',
  'Wisps throw fire from far away. Get close fast, they hate the sword.',
  'Stone guards are slow. Hit them, step back, hit them again.',
  'If the ground under a big enemy starts to glow red: run.',
  'Earth spikes hit everything around you. Good when you are surrounded.',
];

const instructor: Conversation = {
  npc: 'instructor',
  name: 'Instructor Brann',
  start: (m) => {
    if (!m.has('metHeadmistress')) return 'early';
    if (!m.has('trialPassed')) return 'trial';
    return 'hub';
  },
  nodes: {
    early: {
      text: 'New face? Go and see the Headmistress first, kid. She likes to scare the new ones herself.',
    },
    trial: {
      text: 'So you are the village prodigy. I have seen a dozen of those. Most of them cried.',
      next: 'trial2',
    },
    trial2: {
      text: 'Eight targets in this yard. Forty-five seconds. Spells, sword, I do not care how. Ready?',
      choices: [
        { text: 'Ready.', run: (_m, api) => api.event('trial') },
        { text: 'Give me a moment.' },
      ],
    },
    hub: {
      text: (m) =>
        m.has('golemDefeated')
          ? 'They say you broke a crystal golem. Do not let it go to your head, prodigy.'
          : 'Back again, prodigy? What do you want?',
      choices: [
        { text: 'Run the targets again.', run: (_m, api) => api.event('trial') },
        { text: 'Any advice?', next: 'tip' },
        { text: 'Nothing. Goodbye.' },
      ],
    },
    tip: {
      text: (m) => {
        const i = m.num('brannTip');
        return BRANN_TIPS[i % BRANN_TIPS.length];
      },
      run: (m) => m.set('brannTip', m.num('brannTip') + 1),
    },
  },
};

const nurse: Conversation = {
  npc: 'nurse',
  name: 'Sister Oona',
  start: (m) => (m.has('metOona') ? 'later' : 'first'),
  nodes: {
    first: {
      text: 'I am Sister Oona. Scraped knees, burns, curses: I fix them all. Come and see me whenever you are hurt.',
      run: (m) => m.set('metOona'),
      choices: [
        { text: 'Could you heal me now?', next: 'heal' },
        { text: 'Thank you.' },
      ],
    },
    later: {
      text: 'Back already? Show me where it hurts.',
      choices: [
        { text: 'Heal me, please.', next: 'heal' },
        { text: 'Just saying hello.' },
      ],
    },
    heal: {
      text: 'Hold still... There. Try to stay in one piece this time.',
      run: (_m, api) => api.heal(),
    },
  },
};

const lyra: Conversation = {
  npc: 'lyra',
  name: 'Lyra',
  start: (m) => {
    if (m.has('wildlandsOpen')) {
      if (m.has('strangerMet') && !m.has('lyraJoined') && !m.has('hollowDefeated')) return 'abyssAsk';
      if (!m.has('lyraWild')) return 'wild';
      if (m.has('sylvanBlessing') && !m.has('lyraTruth')) return 'truth';
      return 'wildLater';
    }
    if (!m.has('enrolled')) return 'stranger';
    if (!m.has('metLyra')) return 'first';
    if (m.has('golemDefeated') && !m.has('lyraAfterGolem')) return 'afterGolem';
    if (m.has('undercroftKey') && !m.has('golemDefeated') && !m.has('lyraCharm')) return 'charm';
    return 'later';
  },
  nodes: {
    // ------------------------------------------------ chapter 4: the Wildlands
    wild: {
      text: 'You made it! The Academy sent me to study the tremors. The wardens are... a lot. Rhea made me peel potatoes.',
      run: (m) => m.set('lyraWild'),
      next: 'wild2',
    },
    wild2: {
      text: 'Be careful in the woods. And when you come back... can we talk? There is something I have wanted to tell you for years.',
    },
    truth: {
      text: '(She sits by the fire and pats the log beside her.) Back then, at the Academy, you said "my old world". I never forgot it.',
      next: 'truth2',
    },
    truth2: {
      text: 'I am like you. The crystal in the Undercroft said Subject 02. I think I am Subject 03. I woke up here at four years old, screaming in a language nobody knew.',
      next: 'truth3',
    },
    truth3: {
      text: 'In my first life I was a nurse. Night shifts. I died in a fire, in a building full of servers. The sign on the door said REBIRTH.',
      choices: [
        {
          text: 'We are not alone anymore.',
          next: 'friend',
          run: (m) => {
            m.set('lyraTruth');
            m.like('lyra', 2);
          },
        },
        {
          text: '(Take her hand.) Whatever happens, I am with you.',
          next: 'close',
          run: (m) => {
            m.set('lyraTruth');
            m.set('lyraLove');
            m.like('lyra', 3);
          },
        },
        {
          text: 'Then who is Subject 01?',
          next: 'who',
          run: (m) => m.set('lyraTruth'),
        },
      ],
    },
    friend: {
      text: '(She laughs, and wipes her eyes.) No. We are not. Thank you. Now go, before I start crying into the potatoes.',
    },
    close: {
      text: '(She holds your hand for a long moment, and does not let go.) ...Then come back. From every mountain. Promise.',
    },
    who: {
      text: 'I do not know. But I dream of a man with a white face, standing in front of a door. And in the dream, he is smiling.',
    },
    abyssAsk: {
      text: (m) =>
        m.has('lyraAsked')
          ? 'Changed your mind? The offer stands. I am not letting you walk into the Abyss alone.'
          : 'You are going into the Abyss. I am coming with you. He said "bring Subject 03", and he is right: I remember things you do not.',
      choices: [
        {
          text: 'Together, then.',
          next: 'abyssYes',
          run: (m) => {
            m.set('lyraAsked');
            m.set('lyraJoined');
            m.like('lyra', 1);
          },
        },
        { text: 'No. Stay here, where it is safe.', next: 'abyssNo', run: (m) => m.set('lyraAsked') },
      ],
    },
    abyssYes: {
      text: 'Good. I heal, you hit things. Like old times... well, new times. Let us go.',
    },
    abyssNo: {
      text: '(She glares at you.) ...Fine. But if you are not back by morning, I am coming in after you.',
    },
    wildLater: {
      text: (m) => {
        if (m.has('strangerMet')) return 'The Abyss... If you go in there, I am going with you. Do not even try to argue.';
        if (m.has('lyraLove')) return '(She smiles at you over the fire.) You came back. Good. Keep doing that.';
        if (m.has('lyraTruth')) return 'Two of us from the old world, by one campfire. What are the odds?';
        return 'Go on. The woods are west. I will be right here, peeling potatoes.';
      },
    },
    stranger: {
      text: '...Sorry, I am reading. Are you a new student? You should see the Headmistress first.',
    },
    first: {
      text: (m) => `Oh! You must be ${heroName(m)}, the new student. I am Lyra. Lyra Fen. The Headmistress said we would study together.`,
      next: 'first2',
    },
    first2: {
      text: 'Sorry, I am a bit distracted. I spilled ink on three pages of notes. I wish there was an undo button...',
      choices: [
        { text: '"An undo button?"', next: 'undo' },
        { text: 'That happens to me too.', next: 'kind' },
        { text: 'Hello, Lyra. I have missed you.', next: 'missed', when: (m) => lifeNumber(m) > 1 },
      ],
    },
    missed: {
      text: '(The ink drips on a fourth page.) We... have never met. So why did I just want to say "me too"? ...Strange. Let us be friends, quickly.',
      run: (m) => {
        m.set('lyraSlip');
        m.set('metLyra');
        m.like('lyra', 2);
      },
      next: 'warn',
    },
    undo: {
      text: '(She freezes for half a second.) I mean... a spell. An undo spell. That would be useful, right? Ha.',
      run: (m) => {
        m.set('lyraSlip');
        m.set('metLyra');
      },
      next: 'warn',
    },
    kind: {
      text: 'Right? Anyway. Welcome to the Academy!',
      run: (m) => {
        m.set('metLyra');
        m.like('lyra', 1);
      },
      next: 'warn',
    },
    warn: {
      text: 'Oh, and watch out for Cassius Vale. Blond, loud, his family trained mages for six generations. He hates anyone who gets more attention than him. And you are getting a lot.',
    },
    charm: {
      text: 'You are going into the Undercroft? Alone? ...Take this. A healing charm my mother made.',
      run: (m, api) => {
        m.set('lyraCharm');
        api.heal();
      },
      next: 'charm2',
    },
    charm2: {
      text: 'And they say the Undercroft gate is sealed with runes. If there is a key, it will be hidden somewhere nearby.',
    },
    afterGolem: {
      text: (m) =>
        m.has('lyraSlip')
          ? 'You came back! ...You look like you saw a ghost. What did you find down there?'
          : 'You came back! Everyone is talking about the golem. What was down there?',
      run: (m) => m.set('lyraAfterGolem'),
      choices: [
        { text: 'Words from my old world.', next: 'secret', when: (m) => m.has('coreRead') },
        { text: 'Just old stones.', next: 'stones' },
      ],
    },
    secret: {
      text: (m) =>
        m.has('lyraSlip')
          ? '(She grabs your sleeve.) "Old world"... You too? No. Not here. Not now. Find me when the term starts. Promise me.'
          : '(Her eyes go wide.) ...Your old world? We need to talk. Not here. Later. Promise me.',
      run: (m) => m.set('lyraSecret'),
    },
    stones: {
      text: 'Okay... You would tell me if something was wrong, right?',
    },
    later: {
      text: (m) =>
        m.has('lyraSecret')
          ? '(She smiles, but her eyes are serious.) Later. When nobody is listening.'
          : 'Want to study? ...Me neither.',
    },
  },
};

const cassius: Conversation = {
  npc: 'cassius',
  name: 'Cassius',
  start: (m) => {
    if (m.has('duelWon') && !m.has('cassiusTalked')) return 'yield';
    if (m.has('duelWon')) return 'rival';
    if (!m.has('enrolled')) return 'snob';
    return m.num('duelLosses') > 0 ? 'rematch' : 'challenge';
  },
  nodes: {
    snob: {
      text: 'Out of the way, villager. This courtyard is for students.',
    },
    challenge: {
      text: (m) => `So you are ${heroName(m)}, the village prodigy everyone whispers about. Five shrines at five years old? Please.`,
      next: 'challenge2',
    },
    challenge2: {
      text: 'I am Cassius Vale. My family has trained mages for six generations. Let us see who the real prodigy is.',
      choices: [
        { text: 'A duel? Fine.', next: 'accept' },
        { text: 'I do not want to fight you.', next: 'refuse' },
        { text: 'You lose this one, Cassius.', next: 'fate', when: (m) => lifeNumber(m) > 1 },
      ],
    },
    fate: {
      text: '...You say that like you are reading it from a book. (For a second he looks worried.) Training yard. NOW.',
      run: (_m, api) => api.event('duel'),
    },
    rematch: {
      text: 'Back for another beating? Fine. I never get tired of winning.',
      choices: [
        { text: 'This time I win.', next: 'accept' },
        { text: 'Not now.', next: 'refuse' },
      ],
    },
    accept: {
      text: 'Ha! To the training yard, then. Try not to cry.',
      run: (_m, api) => api.event('duel'),
    },
    refuse: {
      text: 'Coward. I will be right here when you find your courage.',
    },
    yield: {
      text: '(He is out of breath.) ...Lucky. That was luck.',
      choices: [
        {
          text: 'You fought well.',
          next: 'gracious',
          run: (m) => {
            m.set('cassiusRespect');
            m.like('cassius', 2);
          },
        },
        { text: 'Lucky? I barely tried.', next: 'mock', run: (m) => m.like('cassius', -2) },
      ],
    },
    gracious: {
      text: '...You mean that? Hmph. Next time I will not hold back.',
      next: 'tremor',
    },
    mock: {
      text: 'Enjoy it while it lasts, villager.',
      next: 'tremor',
    },
    tremor: {
      text: '(Suddenly the ground shakes under your feet.)',
      run: (m, api) => {
        m.set('cassiusTalked');
        m.set('tremorFelt');
        api.event('tremor');
      },
    },
    rival: {
      text: (m) => {
        if (m.has('golemDefeated')) {
          return m.has('cassiusRespect')
            ? 'You went into the Undercroft alone? ...Idiot. Brave idiot. Next time, take me with you.'
            : 'So you broke a golem. Do not expect me to clap.';
        }
        return m.has('cassiusRespect')
          ? 'Hey, prodigy. Spar with me some time. I am getting better.'
          : 'What? Go away.';
      },
    },
  },
};

// ----------------------------------------------------- things in the Undercroft

const chest: Conversation = {
  npc: 'chest',
  name: 'Old Chest',
  start: (m) => (m.has('runeKey') ? 'empty' : 'closed'),
  nodes: {
    closed: {
      text: 'An old chest, grey with dust. Inside lies a heavy key, carved with glowing runes.',
      next: 'take',
    },
    take: {
      text: 'You take the Rune Key.',
      run: (m, api) => {
        m.set('runeKey');
        api.xp(10);
        api.event('refresh');
      },
    },
    empty: {
      text: 'The chest is empty.',
    },
  },
};

const gate: Conversation = {
  npc: 'gate',
  name: 'Sealed Gate',
  start: (m) => (m.has('runeKey') ? 'unlock' : 'locked'),
  nodes: {
    locked: {
      text: 'A gate of black iron, sealed by a glowing rune. There must be a key somewhere in these ruins.',
    },
    unlock: {
      text: 'The Rune Key grows warm in your hand. The seal answers it...',
      next: 'open',
    },
    open: {
      text: 'With a long groan, the gate opens.',
      run: (m, api) => {
        m.set('gateOpen');
        api.event('gate-open');
      },
    },
  },
};

const core: Conversation = {
  npc: 'core',
  name: 'Crystal Core',
  start: (m) => (m.has('coreRead') ? 'again' : 'first'),
  nodes: {
    first: {
      text: 'A crystal the size of a fist, still warm. Tiny letters glow inside it.',
      next: 'first2',
    },
    first2: {
      text: 'Not the runes of Aetheria. Letters from your first life. Letters you have not seen in twelve years.',
      next: 'first3',
    },
    first3: {
      text: 'PROJECT REBIRTH  —  SUBJECT 02  —  STATUS: AWAKE',
      next: 'first4',
    },
    first4: {
      text: '...Subject 02? Then who is Subject 01?',
      run: (m, api) => {
        m.set('coreRead');
        api.xp(20);
      },
    },
    again: {
      text: 'PROJECT REBIRTH  —  SUBJECT 02  —  STATUS: AWAKE.  The letters still glow.',
    },
  },
};

export const ACADEMY_CONVERSATIONS: Record<string, Conversation> = {
  headmistress,
  instructor,
  nurse,
  lyra,
  cassius,
  chest,
  gate,
  core,
};
