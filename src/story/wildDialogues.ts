import { DRAKE_LEVEL, ELDRA_LEVEL, beaconsLit, totemsPurified } from './chapter4';
import type { Conversation } from './dialogue';

/** Conversations of chapter 4: the Wildlands, Eldra Woods, Drake Peaks and the Pale Stranger. */

// --------------------------------------------------------------- the Crossroads

const rhea: Conversation = {
  npc: 'rhea',
  name: 'Captain Rhea',
  start: (m) => {
    if (!m.has('metRhea')) return 'first';
    if (m.has('strangerMet')) return 'afterStranger';
    if (m.has('drakeheart')) return 'stranger';
    return 'hub';
  },
  nodes: {
    first: {
      text: 'Captain Rhea, road wardens. So the guilds finally sent us someone. Good. Sit down, we do not have much time.',
      next: 'first2',
    },
    first2: {
      text: 'The tremors come from the seals. Two of them hold this land together: the Heart Tree of Eldra Woods, and the Sacred Flame of Drake Peaks.',
      next: 'first3',
    },
    first3: {
      text: 'Both are failing. And my scouts keep seeing a man in a white mask, wherever the ground shakes.',
      next: 'first4',
    },
    first4: {
      text: `Start with Eldra Woods, to the west. The elves do not like humans, so be polite. And be at least level ${ELDRA_LEVEL}, or the wolves will eat you.`,
      run: (m) => m.set('metRhea'),
    },
    hub: {
      text: (m) => {
        if (!m.has('sylvanBlessing')) return 'Eldra Woods is to the west. The elves will not wait forever.';
        return `The Heart Tree is safe, they say. Now Drake Peaks, to the east. You will want to be level ${DRAKE_LEVEL} for that climb.`;
      },
      choices: [
        { text: 'Rest by the fire.', next: 'rest' },
        { text: 'Any news of the masked man?', next: 'mask' },
        { text: 'Goodbye.' },
      ],
    },
    rest: {
      text: 'Sit. Eat something. The fire does not ask questions.',
      run: (_m, api) => api.heal(),
    },
    mask: {
      text: 'He is never seen twice in the same place. But my scouts say he whispers to the seals, like he is talking to old friends.',
    },
    stranger: {
      text: 'Both seals burn again. But... he is here. The man in the mask. By the fire, behind me. He asked for you by name.',
    },
    afterStranger: {
      text: 'The Abyss. Nobody comes back from there. ...You are going anyway, are you not?',
      choices: [
        { text: 'Rest by the fire.', next: 'rest' },
        { text: 'Goodbye.' },
      ],
    },
  },
};

const mist: Conversation = {
  npc: 'mist',
  name: 'Warning Sign',
  start: (m) => (m.has('strangerMet') ? 'after' : 'before'),
  nodes: {
    before: {
      text: 'DANGER. THE ABYSS. DO NOT ENTER. (Behind the sign, a wall of black mist whispers your name.)',
    },
    after: {
      text: 'The mist pulses like a heartbeat. Somewhere inside, the Pale Stranger is waiting.',
    },
  },
};

const stranger: Conversation = {
  npc: 'stranger',
  name: 'The Pale Stranger',
  start: () => 'meet',
  nodes: {
    meet: {
      text: 'Subject 02. Look at you. A hero, with a guild and friends. You remember a little now, do you not?',
      next: 'meet2',
    },
    meet2: {
      text: 'We built the door together, you and I. Three in the morning, cold coffee, a thousand lines a night. I was the first one through.',
      choices: [
        { text: 'You sent that message. You killed me.', next: 'killed' },
        { text: 'Why are you breaking the seals?', next: 'seals' },
        { text: 'Take off the mask.', next: 'mask' },
      ],
    },
    killed: {
      text: 'Killed you? I SAVED you. You were going to shut the door. Someone had to bring you through before it closed.',
      next: 'seals',
    },
    mask: {
      text: '(He laughs.) Not yet. You would not like what this world did to my face. Mine was not a gentle rebirth.',
      next: 'seals',
    },
    seals: {
      text: 'The seals were never meant to protect Aetheria. They are locks. And this world is a beautiful cage. I want out.',
      next: 'leave',
    },
    leave: {
      text: 'Stop me if you want. You know where to find me. The Abyss is the back door. Bring Subject 03, too. She remembers more than she says.',
      run: (m, api) => {
        m.set('strangerMet');
        api.event('chapter4-end');
      },
    },
  },
};

// --------------------------------------------------------------- Eldra Woods

const sylwen: Conversation = {
  npc: 'sylwen',
  name: 'Elder Sylwen',
  start: (m) => {
    if (!m.has('metSylwen')) return 'first';
    if (m.has('sylvanBlessing')) return 'after';
    if (m.has('fragment1')) return 'reward';
    if (m.has('blightwoodDefeated')) return 'touch';
    if (m.has('totemsDone')) return 'grove';
    return 'totems';
  },
  nodes: {
    first: {
      text: 'A human. The trees whispered that you were coming. They whisper less every day.',
      next: 'first2',
    },
    first2: {
      text: 'Our Heart Tree is dying. Blight crawls from three totems that a masked man planted in our woods.',
      next: 'first3',
    },
    first3: {
      text: 'Purify the totems, and the thorns that close the grove will wither. Then, if you are brave or foolish, face what sleeps at the Heart Tree.',
      run: (m) => m.set('metSylwen'),
    },
    totems: {
      text: (m) => `${totemsPurified(m)} of the three totems are clean. Tael knows where the others stand.`,
    },
    grove: {
      text: 'The thorns are gone. The grove is open, west of here. Something enormous is moving in the roots.',
    },
    touch: {
      text: 'The blight is gone! But the Heart Tree is still waiting for you. Go and touch it. It wants to show you something.',
    },
    reward: {
      text: 'You saw something in the light. I can see it in your eyes... a life before this one. The trees knew.',
      next: 'reward2',
    },
    reward2: {
      text: 'The elves do not forget a friend. Take the Sylvan Blessing. Our forest will beat inside your heart.',
      run: (m, api) => {
        m.set('sylvanBlessing');
        api.xp(60);
        api.event('sylvan-blessing');
      },
    },
    after: {
      text: 'The forest remembers you, friend of the elves. Walk softly.',
    },
  },
};

const tael: Conversation = {
  npc: 'tael',
  name: 'Tael the Ranger',
  start: () => 'hint',
  nodes: {
    hint: {
      text: (m) =>
        m.has('totemsDone')
          ? 'The Blightwood lives in the grove now. It slams the ground, so watch for the red circle, and it spits blight in a fan. Keep moving.'
          : `Totems: one north of here, one south, and one west, near the thorns. ${totemsPurified(m)} are clean. Thornlings guard them. They shoot from afar: close in fast.`,
    },
  },
};

function totem(i: number): Conversation {
  return {
    npc: `totem${i}`,
    name: 'Blighted Totem',
    start: (m) => (m.has(`totem${i}`) ? 'clean' : 'blight'),
    nodes: {
      blight: {
        text: 'A wooden totem, pulsing with purple blight. Thorny roots crawl out of the ground around it.',
        choices: [
          { text: 'Purify it.', next: 'purify' },
          { text: 'Leave it for now.' },
        ],
      },
      purify: {
        text: 'You lay your hand on the wood. The blight hisses... and fades. The totem glows a soft green.',
        run: (m, api) => {
          m.set(`totem${i}`);
          api.xp(25);
          api.event('totem');
        },
      },
      clean: { text: 'The totem glows a soft green.' },
    },
  };
}

const heartTree: Conversation = {
  npc: 'heart_tree',
  name: 'The Heart Tree',
  start: (m) => (m.has('fragment1') ? 'after' : m.has('blightwoodDefeated') ? 'touch' : 'blighted'),
  nodes: {
    blighted: {
      text: 'The Heart Tree, black with blight. Something huge is moving in its roots.',
    },
    touch: {
      text: 'The Heart Tree is free. Its bark is warm, like skin. You put your hand on it...',
      run: (_m, api) => api.event('fragment1'),
    },
    after: { text: 'The Heart Tree hums softly.' },
  },
};

// --------------------------------------------------------------- Drake Peaks

const varra: Conversation = {
  npc: 'varra',
  name: 'Chieftain Varra',
  start: (m) => {
    if (!m.has('metVarra')) return 'first';
    if (m.has('drakeheart')) return 'after';
    if (m.has('fragment2')) return 'reward';
    if (m.has('ashwyrmDefeated')) return 'flame';
    if (m.has('beaconsDone')) return 'summit';
    return 'beacons';
  },
  nodes: {
    first: {
      text: 'Hah! A soft-skinned human climbing our mountain? The wind will blow you off before the wyrms eat you.',
      next: 'first2',
    },
    first2: {
      text: 'Hear me. The Sacred Flame on the summit has gone cold. A young dragon, the Ashwyrm, went mad and guards its ashes.',
      next: 'first3',
    },
    first3: {
      text: 'No outsider climbs unless they light the three beacons on the mountain path. Light them, and the summit gate will open for you.',
      run: (m) => m.set('metVarra'),
    },
    beacons: {
      text: (m) => `${beaconsLit(m)} of the three beacons burn. The path climbs north from here, then east, then up.`,
    },
    summit: {
      text: 'The gate is open. Cross the lava bridge. And if the wyrm takes to the air, do not stand under it.',
    },
    flame: {
      text: 'The Ashwyrm is dead?! Then go, rekindle the Flame! It is waiting for you.',
    },
    reward: {
      text: 'The Flame burns again. I saw it from here, taller than a tower. You have the heart of a dragon, little human.',
      next: 'reward2',
    },
    reward2: {
      text: 'Then take one. Drakeheart: our oldest gift. Your blade will strike like dragonfire.',
      run: (m, api) => {
        m.set('drakeheart');
        api.xp(60);
        api.event('drakeheart');
      },
    },
    after: {
      text: 'The mountain remembers you, Flamebearer. Come back and drink with us when the world stops ending.',
    },
  },
};

const korr: Conversation = {
  npc: 'korr',
  name: 'Korr',
  start: () => 'hint',
  nodes: {
    hint: {
      text: (m) =>
        m.has('beaconsDone')
          ? 'The Ashwyrm breathes fire in a fan of three. Get under its nose or to its side. And when the ground glows: run.'
          : 'Salamanders spit fire, so close in fast. Rockbacks are slow, but they hit like a landslide. Hit them, step back, hit them again.',
    },
  },
};

function beacon(i: number): Conversation {
  return {
    npc: `beacon${i}`,
    name: 'Dragonborn Beacon',
    start: (m) => (m.has(`beacon${i}`) ? 'lit' : 'unlit'),
    nodes: {
      unlit: {
        text: 'A cold beacon of black stone and dragon bone, full of old ash.',
        choices: [
          { text: 'Light it.', next: 'light' },
          { text: 'Not yet.' },
        ],
      },
      light: {
        text: 'You strike a spark. The ash catches, and the beacon roars to life!',
        run: (m, api) => {
          m.set(`beacon${i}`);
          api.xp(25);
          api.event('beacon');
        },
      },
      lit: { text: 'The beacon burns tall and bright.' },
    },
  };
}

const sacredFlame: Conversation = {
  npc: 'sacred_flame',
  name: 'The Sacred Flame',
  start: (m) => (m.has('fragment2') ? 'after' : m.has('ashwyrmDefeated') ? 'kindle' : 'cold'),
  nodes: {
    cold: { text: 'The Sacred Flame is cold. The Ashwyrm circles above it.' },
    kindle: {
      text: 'Only a few embers are left, deep in the ashes. You lean close and breathe on them...',
      run: (_m, api) => api.event('fragment2'),
    },
    after: { text: 'The Sacred Flame burns taller than a tower.' },
  },
};

export const WILD_CONVERSATIONS: Record<string, Conversation> = {
  rhea,
  mist,
  stranger,
  sylwen,
  tael,
  totem1: totem(1),
  totem2: totem(2),
  totem3: totem(3),
  heart_tree: heartTree,
  varra,
  korr,
  beacon1: beacon(1),
  beacon2: beacon(2),
  beacon3: beacon(3),
  sacred_flame: sacredFlame,
};
