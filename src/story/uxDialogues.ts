import { WAYSTONES } from '../world/waystones';
import type { Conversation } from './dialogue';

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

export const UX_CONVERSATIONS: Record<string, Conversation> = {
  ...Object.fromEntries(WAYSTONES.map((w) => [`waystone_${w.map}`, waystone(w.map, w.name)])),
  mirror,
};
