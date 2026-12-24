import type { SpellId } from '../magic/spells';
import { memory } from '../story/memory';
import { ageForLevel } from '../systems/progression';
import { writeSave } from '../systems/save';
import { buildMap } from '../world/maps';
import type { MapId } from '../world/types';

/**
 * TEST MENU (development only): start at any point of the story,
 * with the level, spells, guild and items a player would have there.
 * It writes a normal save, so "Continue" works afterwards too.
 */

/** Story flags in the order the player earns them. Each preset takes everything up to its milestone. */
const MILESTONES: string[][] = [
  // 0: chapter 1, King Slime ready
  ['motherMet', 'elderSawMagic', 'trainingDone', 'fatherMet', 'kingSpawned'],
  // 1: chapter 1 done
  ['kingSlimeDefeated', 'chapter1Done'],
  // 2: chapter 2, ready for the Undercroft
  ['academyArrived', 'metHeadmistress', 'trialPassed', 'enrolled', 'metLyra', 'duelWon', 'cassiusTalked', 'tremorFelt', 'undercroftKey'],
  // 3: chapter 2 done
  ['undercroftEntered', 'runeKey', 'gateOpen', 'golemDefeated', 'coreRead', 'lyraAfterGolem', 'chapter2Done'],
  // 4: chapter 3, in a guild
  ['cityArrived', 'trialStarted', 'strengthDone', 'mindDone', 'heartDone'],
  // 5: chapter 3 done
  ['chapter3Done'],
  // 6: chapter 4, Eldra done
  ['wildlandsOpen', 'metRhea', 'lyraWild', 'metSylwen', 'totem1', 'totem2', 'totem3', 'totemsDone', 'blightwoodDefeated', 'fragment1', 'sylvanBlessing', 'lyraTruth'],
  // 7: chapter 4 done
  ['metVarra', 'beacon1', 'beacon2', 'beacon3', 'beaconsDone', 'ashwyrmDefeated', 'fragment2', 'drakeheart', 'strangerMet'],
  // 8: story complete
  ['lyraAsked', 'lyraJoined', 'abyssEntered', 'echo1', 'echo2', 'echo3', 'echoesDone', 'hollowDefeated', 'endingChosen', 'gameComplete'],
  // 9: master years, homestead built, apprentices recruited
  ['metHobb', 'home1', 'home2', 'home3', 'appr_pip', 'appr_toma', 'appr_ysolde'],
];

export interface Preset {
  name: string;
  /** milestones reached (-1 = a brand new game) */
  upTo: number;
  level: number;
  spells: SpellId[];
  map: MapId;
  entry: string;
  guild?: string;
  extra?: () => void;
}

const ALL: SpellId[] = ['fire', 'water', 'wind', 'earth', 'spirit'];

export const PRESETS: Preset[] = [
  { name: 'Ch. 1 — Willowbrook, age 5 (no intro)', upTo: -1, level: 1, spells: [], map: 'village', entry: 'home' },
  { name: 'Ch. 1 — King Slime fight', upTo: 0, level: 5, spells: ['fire', 'water', 'wind'], map: 'village', entry: 'home' },
  { name: 'Ch. 2 — arrive at the Academy', upTo: 1, level: 6, spells: ['fire', 'water', 'wind'], map: 'academy', entry: 'west' },
  { name: 'Ch. 2 — the Undercroft', upTo: 2, level: 8, spells: ALL, map: 'undercroft', entry: 'top' },
  { name: 'Ch. 3 — Lunaris City', upTo: 3, level: 10, spells: ALL, map: 'lunaris', entry: 'west' },
  {
    name: 'Ch. 3 — just invited by a guild',
    upTo: 4,
    level: 11,
    spells: ALL,
    map: 'lunaris',
    entry: 'hall',
    extra: () => memory.set('destinyGuild', 'arcane'),
  },
  { name: 'Ch. 4 — the Crossroads', upTo: 5, level: 12, spells: ALL, map: 'crossroads', entry: 'north', guild: 'vanguard', extra: () => memory.set('wildlandsOpen') },
  { name: 'Ch. 4 — Drake Peaks', upTo: 6, level: 15, spells: ALL, map: 'drake', entry: 'west', guild: 'vanguard' },
  { name: 'Ch. 5 — the Abyss (with Lyra)', upTo: 7, level: 21, spells: ALL, map: 'crossroads', entry: 'abyss', guild: 'vanguard', extra: () => {
    memory.set('lyraAsked');
    memory.set('lyraJoined');
  } },
  { name: 'After the story — the Door (rebirth)', upTo: 8, level: 24, spells: ALL, map: 'abyss', entry: 'door', guild: 'vanguard', extra: () => {
    memory.set('ending', 'mercy');
    memory.set('doorOpen');
    memory.set('pet_fox');
    memory.set('petActive', 'fox');
    memory.set('petXp_fox', 45);
    memory.addItem('gold', 500);
  } },
  { name: 'Master Years — empty homestead', upTo: 8, level: 22, spells: ALL, map: 'homestead', entry: 'east', guild: 'celestial', extra: () => {
    for (const [id, n] of Object.entries({ gold: 900, stone: 20, bark: 12, ember: 12, pelt: 12, crystal: 12, essence: 8, gel: 10 })) memory.addItem(id, n);
  } },
  { name: 'Master Years — Sky Haven ready', upTo: 9, level: 25, spells: ALL, map: 'lunaris', entry: 'dock', guild: 'celestial', extra: () => {
    for (const id of ['pip', 'toma', 'ysolde']) memory.set(`apprLvl_${id}`, 2);
    for (const [id, n] of Object.entries({ gold: 600, essence: 12, crystal: 10, stone: 8 })) memory.addItem(id, n);
  } },
];

/** Prepare the memory and a save for this preset. The title screen then continues the save. */
export function applyPreset(p: Preset): void {
  memory.reset();
  for (let i = 0; i <= p.upTo; i++) for (const flag of MILESTONES[i] ?? []) memory.set(flag);
  if (p.upTo >= 0) memory.set('slimeQuest', 'done');
  if (p.upTo >= 4) memory.set('destinyGuild', p.guild ?? 'arcane');
  if (p.guild) {
    memory.set('guild', p.guild);
    memory.set('guildXp', 60);
  }
  p.extra?.();

  const spot = buildMap(p.map).entries[p.entry];
  writeSave(
    {
      level: p.level,
      xp: 0,
      hp: 999,
      mana: 999,
      known: p.spells,
      selected: p.spells[0] ?? null,
      x: spot.x,
      y: spot.y,
      map: p.map,
    },
    memory.toJSON(),
  );
  console.info(`[test menu] ${p.name}: level ${p.level}, age ${ageForLevel(p.level)}`);
}
