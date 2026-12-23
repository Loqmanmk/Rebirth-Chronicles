import { WAYSTONES } from '../world/waystones';
import type { Conversation } from './dialogue';
import { heroName } from '../art/playerLook';

/** the festival year: the Winter Festival of December 2026 goes on until January 2027 */
function festivalYear(): number {
  const d = new Date();
  return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
}

/** Waystone conversations: wake the stone, then travel. */

function waystone(map: string, name: string): Conversation {
  return {
    npc: `waystone_${map}`,
    name: `Waystone of ${name}`,
    start: (m) => (m.has(`way_${map}`) ? 'travel' : 'wake'),
    nodes: {
      wake: {
        text: 'An old standing stone, carved with a single rune. When you touch it, the rune flickers awake...',
        run: (m, api) => {
          m.set(`way_${map}`);
          api.event('waystone-woken');
        },
        next: 'travel',
      },
      travel: {
        text: 'The waystone hums softly. It can carry you to any other waystone you have woken.',
        choices: [
          { text: 'Travel...', run: (_m, api) => api.event('travel-menu') },
          { text: 'Not now.' },
        ],
      },
    },
  };
}

const mirror: Conversation = {
  npc: 'mirror',
  name: 'Mirror',
  start: () => 'look',
  nodes: {
    look: {
      text: 'A tall mirror in a carved wooden frame. Your reflection looks back at you.',
      choices: [
        { text: 'Change my look.', run: (_m, api) => api.event('wardrobe') },
        { text: 'Not now.' },
      ],
    },
  },
};

/** The Winter Festival tree: once a year, a present with your name on it. */
const festivalTree: Conversation = {
  npc: 'festival_tree',
  name: 'Winter Festival Tree',
  start: (m) => (m.has('festivalGift' + festivalYear()) ? 'after' : 'gift'),
  nodes: {
    gift: {
      text: 'A great pine, covered in little lights that never go out. Under it, a present wrapped in red paper...',
      next: 'tag',
    },
    tag: {
      text: (m) => `The tag says: "For ${heroName(m)}. Happy Winter Festival! From everyone in Willowbrook."`,
      run: (m) => {
        m.set('festivalGift' + festivalYear());
        m.addItem('gold', 150);
      },
      next: 'got',
    },
    got: { text: 'You open it: 150 gold, and a warm feeling that lasts all winter.' },
    after: {
      text: 'The lights twinkle in the cold air. Somewhere, someone is singing an old Aetherian winter song.',
    },
  },
};

export const UX_CONVERSATIONS: Record<string, Conversation> = {
  festival_tree: festivalTree,
  ...Object.fromEntries(WAYSTONES.map((w) => [`waystone_${w.map}`, waystone(w.map, w.name)])),
  mirror,
};
