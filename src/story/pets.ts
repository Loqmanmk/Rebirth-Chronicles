import { ITEMS, type ItemId } from '../items/items';
import { clockNow } from '../systems/clock';
import type { Conversation, DialogueNode } from './dialogue';
import type { Memory } from './memory';

/**
 * Pets: four animals you can befriend with a treat. One follows you at a time (key P: pet menu).
 * They grow with every monster beaten at your side, and when you look after them.
 *
 * Memory: pet_<id> = yours, petActive = who follows, petName_<id>, petXp_<id>.
 */

export type PetId = 'fox' | 'slime' | 'owl' | 'drake';

export interface PetDef {
  id: PetId;
  species: string;
  names: string[];
  /** the treat it wants: to be befriended, and later once a day */
  treat: ItemId;
  count: number;
  talent: string;
  /** seen for the first time */
  meet: string;
  joins: string;
  color: number;
}

export const PETS: Record<PetId, PetDef> = {
  fox: {
    id: 'fox', species: 'Fox Pup', names: ['Cinder', 'Maple', 'Rusty', 'Biscotti'], treat: 'cake', count: 1, color: 0xe88040,
    talent: 'Pounces on monsters and digs up extra gold.',
    meet: 'A small fox watches you from the grass, ears up. It sniffs the air, hopefully. It smells like something that has heard of honey cake.',
    joins: 'The fox pup eats the whole cake in two bites, sneezes, and sits down on your foot. That seems to be settled, then.',
  },
  slime: {
    id: 'slime', species: 'Baby Slime', names: ['Jelly', 'Bloop', 'Pudding', 'Dewdrop'], treat: 'gel', count: 3, color: 0x7fd8c0,
    talent: 'Slows monsters down and heals you now and then.',
    meet: 'A tiny slime with a leaf on its head hides behind a blade of grass. The King Slime is gone, and it does not know where to go. It wobbles.',
    joins: 'It absorbs the gel with a happy "bloop", grows a little rounder, and bounces around you three times. You have been chosen.',
  },
  owl: {
    id: 'owl', species: 'Library Owl', names: ['Quill', 'Hoot', 'Professor', 'Moth'], treat: 'book', count: 1, color: 0xb0a0e0,
    talent: 'Throws magic from the air and fetches wildflowers.',
    meet: 'A young owl sits by the library, looking at you over imaginary glasses. It has clearly read everything in there. Twice.',
    joins: 'The owl turns the first page with its beak, nods slowly, and lands on your shoulder. It would like to hear the rest on the way.',
  },
  drake: {
    id: 'drake', species: 'Baby Drake', names: ['Spark', 'Ember', 'Toast', 'Cobalt'], treat: 'ember', count: 5, color: 0x5a9ae0,
    talent: 'Breathes fire on several monsters at once.',
    meet: 'A blue hatchling shivers in the ash. The mountain woke it, but nobody is here to keep it warm. It hiccups a very small flame.',
    joins: 'It swallows the embers one by one and begins to glow. Then it climbs into your arms, much heavier than it looks, and falls asleep.',
  },
};

export const PET_IDS = Object.keys(PETS) as PetId[];

// ---------------------------------------------------------------- state

const isPet = (v: unknown): v is PetId => typeof v === 'string' && v in PETS;

export const ownsPet = (m: Memory, id: PetId) => m.has('pet_' + id);
export const ownedPets = (m: Memory) => PET_IDS.filter((id) => ownsPet(m, id));

export function activePet(m: Memory): PetId | null {
  const id = m.get('petActive');
  return isPet(id) && ownsPet(m, id) ? id : null;
}

export function petName(m: Memory, id: PetId): string {
  const n = m.get('petName_' + id);
  return typeof n === 'string' && n ? n : PETS[id].names[0];
}

export const MAX_PET_LEVEL = 5;
/** experience needed for levels 2, 3, 4 and 5 */
const LEVELS = [12, 40, 90, 180];

export function petLevel(m: Memory, id: PetId): number {
  const xp = m.num('petXp_' + id);
  return 1 + LEVELS.filter((need) => xp >= need).length;
}

export function bestPetLevel(m: Memory): number {
  return Math.max(0, ...ownedPets(m).map((id) => petLevel(m, id)));
}

/** Adds experience; true when the pet reached a new level. */
export function petGain(m: Memory, id: PetId, xp: number): boolean {
  const before = petLevel(m, id);
  m.set('petXp_' + id, m.num('petXp_' + id) + xp);
  return petLevel(m, id) > before;
}

function growth(m: Memory, id: PetId): string {
  const level = petLevel(m, id);
  if (level >= MAX_PET_LEVEL) return `Level ${level} (fully grown)`;
  return `Level ${level}  (${m.num('petXp_' + id)} / ${LEVELS[level - 1]} to the next)`;
}

const treatText = (p: PetDef, n: number) => `${n} ${n === 1 ? ITEMS[p.treat].name : ITEMS[p.treat].plural}`;

// ---------------------------------------------------------------- meeting a pet (E)

function meeting(p: PetDef): Conversation {
  return {
    npc: 'pet_' + p.id,
    name: p.species,
    start: () => 'meet',
    nodes: {
      meet: {
        text: p.meet,
        choices: [
          {
            text: `Offer ${treatText(p, p.count)}.`,
            when: (m) => m.canPay({ [p.treat]: p.count }),
            run: (m, api) => {
              m.pay({ [p.treat]: p.count });
              m.set('pet_' + p.id);
              m.set('petActive', p.id);
              api.event('pet-changed');
            },
            next: 'joins',
          },
          { text: 'What would it like?', when: (m) => !m.canPay({ [p.treat]: p.count }), next: 'hint' },
          { text: 'Leave it alone.' },
        ],
      },
      hint: {
        text: `It keeps looking at your bag. ${treatText(p, p.count)} would probably make a friend for life.${
          p.treat === 'cake' || p.treat === 'book' ? ' (Tobin the Peddler sells them: talk to him, then press T.)' : ''
        }`,
      },
      joins: { text: p.joins, next: 'talent' },
      talent: { speaker: 'New pet!', text: `${p.talent}\nPress P to look after your pet, or to change its name.` },
    },
  };
}

export const PET_CONVERSATIONS: Record<string, Conversation> = Object.fromEntries(
  PET_IDS.map((id) => ['pet_' + id, meeting(PETS[id])]),
);

// ---------------------------------------------------------------- the pet menu (P)

const STROKE: Record<PetId, string> = {
  fox: 'rolls over, and pretends that this was your idea.',
  slime: 'wobbles so hard that the leaf falls off. It puts it back on.',
  owl: 'closes its eyes, and allows it. This time.',
  drake: 'purrs like a kettle. Your sleeve is a little burnt.',
};

/** Built fresh every time, from what the game remembers right now. Null when you have no pet yet. */
export function petMenu(m: Memory): Conversation | null {
  const owned = ownedPets(m);
  if (owned.length === 0) return null;
  const id = activePet(m);
  const day = clockNow(m, 'village').day;
  const nodes: Record<string, DialogueNode> = {};

  // --- who comes along
  nodes.choose = {
    speaker: 'Your pets',
    text: 'Who comes with you?',
    choices: [
      ...owned
        .filter((x) => x !== id)
        .map((x) => ({
          text: `${petName(m, x)} the ${PETS[x].species}  (level ${petLevel(m, x)})`,
          run: (mem: Memory, api: { event(n: string): void }) => {
            mem.set('petActive', x);
            api.event('pet-changed');
          },
        })),
      ...(id
        ? [{
            text: `${petName(m, id)} may rest for now.`,
            run: (mem: Memory, api: { event(n: string): void }) => {
              mem.set('petActive', '');
              api.event('pet-changed');
            },
          }]
        : []),
      { text: 'Never mind.' },
    ],
  };
  if (!id) return { npc: 'pet', name: 'Your pets', start: () => 'choose', nodes };

  const p = PETS[id];
  const name = petName(m, id);
  const stroked = m.num('petDay_' + id) === day;
  const fed = m.num('petFed_' + id) === day;
  /** looking after the pet makes it grow */
  const care = (key: string, text: string, xp: number, flag: string, cost = false) => {
    const node: DialogueNode = {
      text,
      run: (mem, api) => {
        if (cost && !mem.pay({ [p.treat]: 1 })) return;
        mem.set(flag, day);
        if (xp && petGain(mem, id, xp)) node.next = 'grown';
        api.event('pet-happy');
      },
    };
    nodes[key] = node;
  };
  care('stroke', `${name} ${STROKE[id]}`, stroked ? 0 : 3, 'petDay_' + id);
  care('treat', `${name} loves it. You have never seen anyone so happy about ${ITEMS[p.treat].plural.toLowerCase()}.`, 8, 'petFed_' + id, true);
  nodes.grown = { speaker: 'Level up!', text: (mem) => `${name} has grown stronger!\n${growth(mem, id)}` };
  nodes.name = {
    speaker: 'A new name',
    text: 'What will you call it?',
    choices: [
      ...p.names
        .filter((n) => n !== name)
        .map((n) => ({ text: n, next: 'named', run: (mem: Memory) => mem.set('petName_' + id, n) })),
      { text: `Keep ${name}.` },
    ],
  };
  nodes.named = { speaker: 'A new name', text: (mem) => `${petName(mem, id)}! It suits this little ${p.species.toLowerCase()} perfectly.` };
  nodes.hub = {
    text: `${growth(m, id)}\n${p.talent}`,
    choices: [
      { text: 'Good job! (stroke)', next: 'stroke' },
      ...(!fed && m.itemCount(p.treat) > 0 ? [{ text: `Here, a treat!  (1 ${ITEMS[p.treat].name})`, next: 'treat' }] : []),
      { text: 'Change companion...', next: 'choose' },
      { text: 'Choose a new name...', next: 'name' },
      { text: 'Goodbye.' },
    ],
  };
  return { npc: 'pet', name: `${name} the ${p.species}`, start: () => 'hub', nodes };
}
