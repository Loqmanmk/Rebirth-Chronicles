import { ITEMS, ITEM_ORDER, type ItemId } from '../items/items';
import { DIAMONDS } from '../items/diamonds';
import { clockNow } from '../systems/clock';
import { fishValue, sellFish } from '../systems/fishing';
import type { MapId } from '../world/types';
import type { Choice, Conversation, DialogueNode } from './dialogue';
import type { Memory } from './memory';

/**
 * Friendships (key T next to someone you have met): chat, give one gift a day, help with a problem.
 *
 * Friendship points live in their own flags ('fr_<id>'). They are NOT the story's affinity,
 * so gifts can never change your guild or your ending.
 */

export interface Friend {
  id: string;
  name: string;
  loved: ItemId;
  liked: ItemId;
  disliked?: ItemId;
  /** what they say about their favourite gift */
  lovedLine: string;
  /** small talk */
  chat: string;
  /** told only to a good friend (4 hearts) */
  secret: string;
}

export const FRIENDS: Friend[] = [
  { id: 'mother', name: 'Mother', loved: 'flower', liked: 'cake', disliked: 'gel', lovedLine: 'Wildflowers! You used to bring me these before you could even walk properly.', chat: 'Did you eat? You look thin. Mothers are allowed to ask that forever.', secret: 'The night you were born, every candle in the house lit by itself. I never told your father. He would have worried.' },
  { id: 'father', name: 'Father', loved: 'bark', liked: 'cake', lovedLine: 'Elder Bark! Look at that grain. This will make the best chair in Willowbrook.', chat: 'The fence needs mending. The fence always needs mending. I think it does it on purpose.', secret: 'I wanted to be a swordsman once. Then I met your mother, and a garden seemed braver.' },
  { id: 'elder', name: 'Elder Maren', loved: 'book', liked: 'flower', lovedLine: 'A story I have not read! At my age, child, that is worth more than gold.', chat: 'My knees say it will rain. My knees are wrong half the time, but they are very sure of themselves.', secret: 'I failed my own magic trial. Three times. Everyone thinks I chose the quiet life. The quiet life chose me.' },
  { id: 'villager', name: 'Tobin the Peddler', loved: 'crystal', liked: 'gel', lovedLine: 'A crystal? For ME? Not to sell? ...I have something in my eye. Road dust.', chat: 'Business is slow. Nobody buys turnips when everyone grows turnips.', secret: 'I had a shop in Lunaris once, with a painted sign and everything. One day I will hang that sign again.' },
  { id: 'headmistress', name: 'Headmistress Ilsabet', loved: 'book', liked: 'crystal', lovedLine: 'A storybook. Do not tell the students, but I far prefer these to grimoires.', chat: 'Two students glued a third to the ceiling this morning. Impressive work. Detention, naturally.', secret: 'There is a drawer in my desk full of letters from old students. On bad days, I read them.' },
  { id: 'instructor', name: 'Instructor Brann', loved: 'ember', liked: 'pelt', lovedLine: 'A live ember! Perfect for the forge. You notice things. Good fighters do.', chat: 'Feet first, then sword. Everyone looks at the sword. Look at the feet.', secret: 'I still get nervous before every lesson. If you are not nervous, you do not care enough.' },
  { id: 'nurse', name: 'Sister Oona', loved: 'flower', liked: 'gel', lovedLine: 'Oh, how lovely! The infirmary smells of soap and regret. This will help.', chat: 'If you are here because you punched a training dummy again, the bandages are over there.', secret: 'I hum when I sew stitches. It is not to calm the patient. It is to calm me.' },
  { id: 'lyra', name: 'Lyra', loved: 'book', liked: 'flower', lovedLine: 'You remembered I like stories... I will read it slowly, so it lasts.', chat: 'Do you ever look at the moon and feel like it is the wrong size? ...No? Just me, then.', secret: 'I keep a list of small things I like about this world. You are on the first page.' },
  { id: 'cassius', name: 'Cassius', loved: 'cake', liked: 'crystal', disliked: 'gel', lovedLine: 'Honey cake? How childish. ...Give it here. And tell no one.', chat: 'I practised for four hours today. I mention it only so you know how far behind you are.', secret: 'My father has never once watched me fight. You have. I suppose that counts for something.' },
  { id: 'guard', name: 'City Guard', loved: 'cake', liked: 'ember', lovedLine: 'Still warm! You have no idea what a cold gate does to a person.', chat: 'I have counted the stones in this wall. Twice. The numbers were different. That bothers me.', secret: 'I wave at every cart that leaves. Somebody should, in case nobody else did.' },
  { id: 'rhea', name: 'Captain Rhea', loved: 'pelt', liked: 'cake', lovedLine: 'Good thick fur. That is one of my wardens sleeping warm tonight. Thank you.', chat: 'Quiet roads make me nervous. Loud roads make me busy. I prefer busy.', secret: 'I know the names of everyone we lost out here. I say them every night, so the road does not get to keep them.' },
  { id: 'sylwen', name: 'Elder Sylwen', loved: 'flower', liked: 'bark', disliked: 'ember', lovedLine: 'You picked it gently. The stem is not bruised. The forest noticed, and so did I.', chat: 'Two hundred winters, and I am still surprised by spring.', secret: 'I was born in the year the Heart Tree last bloomed. I have been waiting to see it again my whole life.' },
  { id: 'tael', name: 'Tael the Ranger', loved: 'bark', liked: 'flower', lovedLine: 'Elder Bark, fallen, not cut. I can carve a bow from this. Or a very small boat.', chat: 'Hush. Hear that? ...Exactly. Nothing. Best sound there is.', secret: 'I am afraid of deep water. A ranger who cannot swim. Laugh and I will put a frog in your boot.' },
  { id: 'varra', name: 'Chieftain Varra', loved: 'ember', liked: 'stone', lovedLine: 'An ember that has not died. Among my people, this means "your fire is my fire".', chat: 'The mountain grumbles. It is only digesting.', secret: 'I was the smallest hatchling of my clutch. They named me Varra, "maybe". I kept the name, so they would remember.' },
  { id: 'korr', name: 'Korr', loved: 'cake', liked: 'ember', lovedLine: 'What is this? It is soft. It is sweet. It tastes like the sun! Why did nobody tell me about cake?', chat: 'I lifted a boulder today. Then I put it back. It looked lonely in the new place.', secret: 'I write poems. Short ones. "Lava. Oh, lava." That is the whole poem. Do not tell Varra.' },
  { id: 'hobb', name: 'Hobb the Builder', loved: 'stone', liked: 'bark', lovedLine: 'Runestone! Solid, square, honest. If people were more like this I would have more friends.', chat: 'Measure twice, cut once, blame the wood.', secret: 'I hide a carved mouse in every house I build. Yours too. No, I will not tell you where.' },
  { id: 'aldric', name: 'Captain Aldric', loved: 'skysteel', liked: 'book', lovedLine: 'Skysteel! She will fly like a dream with a new keel plate. The ship, I mean. Mostly.', chat: 'Wind from the east. Good for sailing, bad for hats.', secret: 'I am scared of heights. Terrified. Why do you think I never look down?' },
];

export const FRIEND_BY_ID = Object.fromEntries(FRIENDS.map((f) => [f.id, f])) as Record<string, Friend | undefined>;

// ---------------------------------------------------------------- hearts

export const MAX_HEARTS = 5;
/** points needed for 1, 2, 3, 4 and 5 hearts */
const HEART_POINTS = [2, 5, 9, 14, 20];
/** the most mana best friends can give in all */
const MAX_FRIEND_MANA = 20;

export function hearts(m: Memory, id: string): number {
  const p = m.num('fr_' + id);
  return HEART_POINTS.filter((need) => p >= need).length;
}

export function heartText(n: number): string {
  return '♥'.repeat(n) + '♡'.repeat(MAX_HEARTS - n);
}

export function hasMet(m: Memory, id: string): boolean {
  return m.has('met_' + id);
}

export function countFriends(m: Memory, minHearts: number): number {
  return FRIENDS.filter((f) => hearts(m, f.id) >= minHearts).length;
}

/** Every best friend (5 hearts) gives +2 max mana, for good. */
export function friendMana(m: Memory): number {
  return Math.min(MAX_FRIEND_MANA, countFriends(m, MAX_HEARTS) * 2);
}

/** Adds points. Returns a line about the new heart (and gives its present), or ''. */
function befriend(m: Memory, id: string, points: number): string {
  const before = hearts(m, id);
  m.set('fr_' + id, m.num('fr_' + id) + points);
  const now = hearts(m, id);
  if (now === before) return '';
  const name = FRIEND_BY_ID[id]?.name ?? 'Your friend';
  let gold = 0;
  for (let h = before + 1; h <= now; h++) gold += h === 2 ? 40 : h === 4 ? 100 : 0;
  if (gold) m.addItem('gold', gold);
  const lines = [`${heartText(now)}  ${name} likes you more!`];
  if (gold) lines.push(`They press a small purse into your hand: +${gold} gold.`);
  if (before < 4 && now >= 4) lines.push('They trust you with their secrets now. Try chatting again.');
  if (now === MAX_HEARTS) lines.push('You are best friends: +2 max mana, for good.');
  return lines.join('\n');
}

// ---------------------------------------------------------------- side missions

export interface SideMission {
  id: string;
  title: string;
  giver: string;
  map: MapId;
  /** when the giver starts to talk about it */
  when: (m: Memory) => boolean;
  offer: string;
  thanks: string;
  /** what to do, for the HUD */
  todo: (m: Memory) => string;
  /** bring these things */
  bring?: { item: ItemId; count: number };
  /** find this lost thing in the world (sets sm_<id>_found) */
  find?: boolean;
  /** deliver something to these people (each sets sm_<id>_to_<person>) */
  deliver?: { to: string[]; what: string; line: Record<string, string> };
  /** only at night */
  night?: boolean;
  gold: number;
  xp: number;
}

const delivered = (m: Memory, s: SideMission) => (s.deliver?.to ?? []).filter((p) => m.has(`sm_${s.id}_to_${p}`)).length;
const have = (m: Memory, item: ItemId, n: number) => `${Math.min(n, m.itemCount(item))} / ${n}`;

export const SIDE_MISSIONS: SideMission[] = [
  {
    id: 'cat', title: 'The Runaway Biscuit', giver: 'villager', map: 'village', when: () => true, find: true, gold: 30, xp: 20,
    offer: 'It is Biscuit. My cat. A cart wheel squeaked and off she ran, south, towards the meadows. She is orange, round, and thinks she is a lion. Could you look for her?',
    thanks: 'BISCUIT! You terrible, wonderful animal! ...Thank you, kid. I mean it. You are all right.',
    todo: (m) => (m.has('sm_cat_found') ? 'Tell Tobin that Biscuit is safe.' : 'Find Biscuit the cat, south of the village.'),
  },
  {
    id: 'tea', title: "Maren's Winter Tea", giver: 'elder', map: 'village', when: () => true, bring: { item: 'flower', count: 5 }, gold: 30, xp: 20,
    offer: 'My tea jar is empty, and these legs do not bend towards flowers any more. Bring me five wildflowers? They grow in the grass, new ones every morning.',
    thanks: 'Mmm. Smell that. Sit down, child. The first cup is always for whoever did the walking.',
    todo: (m) => `Pick wildflowers for Elder Maren (${have(m, 'flower', 5)}).`,
  },
  {
    id: 'letters', title: 'Letters from Home', giver: 'mother', map: 'village', when: (m) => m.has('enrolled'), gold: 60, xp: 50,
    deliver: {
      to: ['headmistress', 'nurse', 'instructor'],
      what: 'a letter from my mother',
      line: {
        headmistress: '"Dear Headmistress, please make sure my child wears a scarf." ...I see. This is an official matter.',
        nurse: 'She sent a recipe for soup, and a list of everything you were ever allergic to. It is four pages long.',
        instructor: '"Do not break my child." Short. Clear. I like your mother.',
      },
    },
    offer: 'I wrote three letters to the people looking after you at the Academy: the Headmistress, Sister Oona and Instructor Brann. Would you take them for me? No reading them!',
    thanks: 'You gave them all? What did they say? ...No, do not tell me. Oh, tell me a little.',
    todo: (m) => {
      const s = MISSION_BY_ID.letters;
      const n = delivered(m, s);
      return n >= 3 ? 'Tell Mother the letters are delivered.' : `Deliver Mother's letters at the Academy (${n} / 3).`;
    },
  },
  {
    id: 'salve', title: 'A Very Green Salve', giver: 'nurse', map: 'academy', when: (m) => m.has('enrolled'), bring: { item: 'gel', count: 6 }, gold: 60, xp: 50,
    offer: 'I am out of burn salve, and fire class is tomorrow. I need six lumps of slime gel. Yes, that is what is in it. No, do not tell the students.',
    thanks: 'Wonderful. Squishy, but wonderful. You just saved at least nine eyebrows.',
    todo: (m) => `Bring slime gel to Sister Oona at the Academy (${have(m, 'gel', 6)}).`,
  },
  {
    id: 'watch', title: 'The Long Night Watch', giver: 'guard', map: 'lunaris', when: (m) => m.has('cityArrived'), bring: { item: 'cake', count: 1 }, night: true, gold: 90, xp: 90,
    offer: 'The night watch is the worst. Dark, cold, and nobody ever comes. If somebody brought me a honey cake one night, between eight and five... no, forget it. Silly idea.',
    thanks: 'You came! In the middle of the night! With CAKE! ...Sit. Look, you can see the whole sky from here. I never had anyone to show it to.',
    todo: () => 'Bring the City Guard in Lunaris a honey cake at night (20:00 to 05:00). Tobin sells them.',
  },
  {
    id: 'blankets', title: 'Warm Wardens', giver: 'rhea', map: 'crossroads', when: (m) => m.has('metRhea'), bring: { item: 'pelt', count: 5 }, gold: 110, xp: 120,
    offer: 'My wardens sleep on frozen ground, and headquarters sent us... pamphlets. If you hunt wolves out here anyway, five pelts would make real blankets.',
    thanks: 'Five! I will tell them it came from headquarters. No, I will not. I will tell them it came from you.',
    todo: (m) => `Bring wolf pelts to Captain Rhea (${have(m, 'pelt', 5)}).`,
  },
  {
    id: 'flute', title: 'The Silent Flute', giver: 'tael', map: 'eldra', when: (m) => m.has('metSylwen'), find: true, gold: 120, xp: 140,
    offer: 'I lost my flute. My grandmother carved it. I dropped it on patrol, somewhere along the path south of the crossing, running from something with too many thorns. Please do not tell Sylwen.',
    thanks: 'You found it... Listen. (Tael plays three quiet notes. Far away, in the trees, something answers.) ...It has not done that in years.',
    todo: (m) => (m.has('sm_flute_found') ? 'Give Tael his flute back.' : "Find Tael's flute, in the south of Eldra Woods."),
  },
  {
    id: 'stew', title: "Korr's Hot Stew", giver: 'korr', map: 'drake', when: (m) => m.has('metVarra'), bring: { item: 'ember', count: 4 }, gold: 140, xp: 160,
    offer: 'I cook for the whole camp tonight, and my stew is only... warm. Dragonborn stew must be HOT. Could you bring me four embers? Salamanders carry good ones.',
    thanks: 'It bubbles! It screams a little! It is perfect! Here, you eat first. You are very brave, small friend.',
    todo: (m) => `Bring embers to Korr for his stew (${have(m, 'ember', 4)}).`,
  },
];

const MISSION_BY_ID = Object.fromEntries(SIDE_MISSIONS.map((s) => [s.id, s])) as Record<string, SideMission>;

export const missionActive = (m: Memory, s: SideMission) => m.has(`sm_${s.id}_on`) && !m.has(`sm_${s.id}_done`);
const missionOpen = (m: Memory, s: SideMission) => !m.has(`sm_${s.id}_on`) && s.when(m);

export function missionsHelped(m: Memory): number {
  return SIDE_MISSIONS.filter((s) => m.has(`sm_${s.id}_done`)).length;
}

function isNight(m: Memory): boolean {
  const h = clockNow(m, 'village').hour;
  return h >= 20 || h < 5;
}

/** everything is ready: the giver can be told */
function missionReady(m: Memory, s: SideMission): boolean {
  if (s.bring && m.itemCount(s.bring.item) < s.bring.count) return false;
  if (s.find && !m.has(`sm_${s.id}_found`)) return false;
  if (s.deliver && delivered(m, s) < s.deliver.to.length) return false;
  if (s.night && !isNight(m)) return false;
  return true;
}

/** "!" = has a problem to tell you, "?" = is waiting for what you bring; null = nothing */
export function friendMark(m: Memory, id: string): '!' | '?' | null {
  if (!FRIEND_BY_ID[id] || !hasMet(m, id)) return null;
  for (const s of SIDE_MISSIONS) {
    if (!missionActive(m, s)) continue;
    if (s.giver === id && missionReady(m, s)) return '?';
    if (s.deliver?.to.includes(id) && !m.has(`sm_${s.id}_to_${id}`)) return '?';
  }
  return SIDE_MISSIONS.some((s) => s.giver === id && missionOpen(m, s)) ? '!' : null;
}

/** The side missions to show on the HUD, newest first. */
export function sideObjectives(m: Memory): string[] {
  return SIDE_MISSIONS.filter((s) => missionActive(m, s)).map((s) => s.todo(m)).reverse();
}

// ---------------------------------------------------------------- the conversation (key T)

const GIFTS = ITEM_ORDER.filter((i) => i !== 'gold' && i !== 'diamond');
const GIFTS_PER_PAGE = 3;
const SHOP: { item: ItemId; price: number }[] = [
  { item: 'cake', price: 20 },
  { item: 'book', price: 35 },
];

/** Built fresh every time you press T, from what the game remembers right now. */
export function friendConversation(id: string, m: Memory): Conversation | null {
  const f = FRIEND_BY_ID[id];
  if (!f) return null;
  const day = clockNow(m, 'village').day;
  const nodes: Record<string, DialogueNode> = {};
  const hub: Choice[] = [];
  /** the line about a new heart, shown after the reply when there is one */
  let news = '';
  nodes.news = { speaker: 'Friendship', text: () => news };
  /** a node that gives friendship points when it appears */
  const reply = (key: string, text: string, points: number, run?: DialogueNode['run']) => {
    const node: DialogueNode = {
      text,
      run: (mem, api, facts) => {
        run?.(mem, api, facts);
        news = points ? befriend(mem, id, points) : '';
        node.next = news ? 'news' : undefined;
        api.event('friend-changed');
      },
    };
    nodes[key] = node;
  };

  // --- deliveries for someone else
  for (const s of SIDE_MISSIONS) {
    if (!s.deliver?.to.includes(id) || !missionActive(m, s) || m.has(`sm_${s.id}_to_${id}`)) continue;
    hub.push({ text: `I have ${s.deliver.what} for you.`, next: 'deliver_' + s.id });
    reply('deliver_' + s.id, s.deliver.line[id], 2, (mem) => mem.set(`sm_${s.id}_to_${id}`));
  }

  // --- their own problem
  for (const s of SIDE_MISSIONS.filter((x) => x.giver === id)) {
    if (missionOpen(m, s)) {
      hub.push({ text: 'Is something wrong?', next: 'offer' });
      nodes.offer = {
        text: s.offer,
        choices: [
          { text: 'Leave it to me!', next: 'accepted', run: (mem, api) => { mem.set(`sm_${s.id}_on`); api.event('friend-changed'); } },
          { text: 'Not right now.' },
        ],
      };
      nodes.accepted = { speaker: 'New side mission', text: () => `${s.title}\n${s.todo(m)}` };
    } else if (missionActive(m, s)) {
      if (missionReady(m, s)) {
        hub.push({ text: s.bring ? `Here: ${s.bring.count} ${s.bring.count === 1 ? ITEMS[s.bring.item].name : ITEMS[s.bring.item].plural}.` : 'It is done!', next: 'thanks' });
        reply('thanks', s.thanks, 5, (mem, api) => {
          if (s.bring) mem.pay({ [s.bring.item]: s.bring.count });
          mem.set(`sm_${s.id}_done`);
          mem.addItem('gold', s.gold);
          mem.addItem('diamond', DIAMONDS.sideMission);
          api.xp(s.xp);
          api.event('side-mission-done:' + s.id);
        });
      } else {
        hub.push({ text: `About "${s.title}"...`, next: 'remind' });
        nodes.remind = { speaker: s.title, text: () => s.todo(m) };
      }
    }
  }

  // --- chat: counts once a day
  const chatted = m.num('chat_' + id) === day;
  hub.push({ text: 'How are you?', next: 'chat' });
  reply('chat', hearts(m, id) >= 4 ? f.secret : f.chat, chatted ? 0 : 1, (mem) => mem.set('chat_' + id, day));

  // --- one gift a day
  const owned = GIFTS.filter((i) => m.itemCount(i) > 0);
  const gifted = m.num('gift_' + id) === day;
  if (!gifted && owned.length > 0) hub.push({ text: 'I brought you something.', next: 'gifts0' });
  const pages = Math.ceil(owned.length / GIFTS_PER_PAGE);
  for (let p = 0; p < pages; p++) {
    const choices: Choice[] = owned
      .slice(p * GIFTS_PER_PAGE, (p + 1) * GIFTS_PER_PAGE)
      .map((i) => ({ text: `${ITEMS[i].name}  (you have ${m.itemCount(i)})`, next: 'give_' + i }));
    if (pages > 1) choices.push({ text: 'Something else...', next: 'gifts' + ((p + 1) % pages) });
    choices.push({ text: 'Never mind.' });
    nodes['gifts' + p] = { speaker: 'A gift for ' + f.name, text: 'What do you give? (one gift each day)', choices };
  }
  for (const i of owned) {
    const [line, points] =
      i === f.loved ? [f.lovedLine, 4]
      : i === f.liked ? ['For me? That is very kind. I like this, thank you.', 2]
      : i === f.disliked ? ['Oh. It is... a gift. From you. How... thoughtful.', 0]
      : ['Thank you. You did not have to bring me anything.', 1];
    reply('give_' + i, line as string, points as number, (mem) => {
      mem.pay({ [i]: 1 });
      mem.set('gift_' + id, day);
      if (i === f.loved) mem.set('knows_' + id); // the Friends page remembers the favourite
    });
  }

  // --- Tobin sells presents
  if (id === 'villager') {
    hub.push({ text: 'What are you selling?', next: 'shop' });
    const fish = fishValue(m);
    nodes.soldFish = { text: 'Fresh fish! I will tell everyone I caught them myself.', run: (mem) => sellFish(mem), next: 'shop' };
    nodes.shop = {
      text: (mem) => `Presents! Everyone loves presents. You have ${mem.itemCount('gold')} gold.`,
      choices: [
        ...SHOP.map(({ item, price }) => ({
          text: `${ITEMS[item].name}  -  ${price} gold`,
          next: 'sold_' + item,
          when: (mem: Memory) => mem.itemCount('gold') >= price,
        })),
        ...(fish.count > 0
          ? [{ text: `Sell my everyday fish  (${fish.count} fish, +${fish.gold} gold)`, next: 'soldFish', when: (mem: Memory) => fishValue(mem).count > 0 }]
          : []),
        { text: 'Just looking.' },
      ],
    };
    for (const { item, price } of SHOP) {
      nodes['sold_' + item] = {
        text: `One ${ITEMS[item].name}! A fine choice. Anything else?`,
        run: (mem) => {
          if (mem.pay({ gold: price })) mem.addItem(item);
        },
        next: 'shop',
      };
    }
  }

  hub.push({ text: 'Goodbye.' });
  const n = hearts(m, id);
  nodes.hub = {
    text: `${heartText(n)}${gifted ? '   (gift given today)' : ''}`,
    choices: hub,
  };
  return { npc: id, name: f.name, start: () => 'hub', nodes };
}

// ---------------------------------------------------------------- lost things in the world

const found = (id: string, name: string, text: string): Conversation => ({
  npc: 'lost_' + id,
  name,
  start: () => 'found',
  nodes: {
    found: {
      text,
      run: (m, api) => {
        m.set(`sm_${id}_found`);
        api.event('friend-changed');
      },
    },
  },
});

export const FRIEND_CONVERSATIONS: Record<string, Conversation> = {
  lost_cat: found('cat', 'Biscuit', 'A round orange cat glares at a very confused slime. "Mrrrow?" She sees you, decides the battle is won, and trots off proudly towards the village square.'),
  lost_flute: found('flute', 'A wooden flute', 'A small flute lies in the grass, carved with leaves and birds. It is cold, but when you pick it up, it hums very softly.'),
  biscuit: {
    npc: 'biscuit',
    name: 'Biscuit',
    start: () => 'purr',
    nodes: { purr: { text: 'Biscuit rolls over and purrs like a tiny thunderstorm. You feel a little better.', run: (_m, api) => api.heal() } },
  },
};
