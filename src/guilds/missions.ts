import type { Memory } from '../story/memory';

/**
 * Guild missions, taken from the board in front of the Hall of Destiny.
 * One at a time. Each one can be done again (the guild always needs help).
 */

export interface Mission {
  id: string;
  title: string;
  /** one short line for the board */
  short: string;
  text: string;
  target: number;
  /** guild XP (raises your rank) and normal XP */
  guildXp: number;
  xp: number;
  /** the number that must go up by `target` */
  counter: (m: Memory) => number;
}

export const MISSIONS: Mission[] = [
  {
    id: 'cull',
    title: 'Slime Cull',
    short: 'defeat 8 slimes in Willowbrook',
    text: 'The meadows of Willowbrook are full of slimes again. Defeat 8 of them.',
    target: 8,
    guildXp: 40,
    xp: 40,
    counter: (m) => m.counters.slimesKilled,
  },
  {
    id: 'arena',
    title: 'Proving Grounds',
    short: 'win one round in the Hall of Destiny',
    text: 'Win a round of the Proving Grounds. Ask the Oracle in the Hall of Destiny.',
    target: 1,
    guildXp: 60,
    xp: 50,
    counter: (m) => m.counters.arenaWins,
  },
  {
    id: 'technique',
    title: 'Show Your Colours',
    short: 'use your technique 8 times',
    text: "Use your guild's technique 8 times. Let the city see what your guild can do.",
    target: 8,
    guildXp: 50,
    xp: 30,
    counter: (m) => m.counters.techniqueUses,
  },
  {
    id: 'patrol',
    title: 'Wildlands Patrol',
    short: 'defeat 12 enemies in the Wildlands',
    text: 'The road wardens need help. Defeat 12 enemies anywhere in the Wildlands.',
    target: 12,
    guildXp: 70,
    xp: 80,
    counter: (m) => m.counters.wildKills,
  },
];

export const MISSION_BY_ID = Object.fromEntries(MISSIONS.map((x) => [x.id, x])) as Record<string, Mission>;

/** The mission in progress, and how far along it is. */
export function activeMission(m: Memory): { mission: Mission; progress: number; done: boolean } | null {
  const id = m.get('mission');
  const mission = typeof id === 'string' ? MISSION_BY_ID[id] : undefined;
  if (!mission) return null;
  const progress = Math.min(mission.target, mission.counter(m) - m.num('missionBase'));
  return { mission, progress, done: progress >= mission.target };
}

export function startMission(m: Memory, id: string): void {
  const mission = MISSION_BY_ID[id];
  if (!mission) return;
  m.set('mission', id);
  m.set('missionBase', mission.counter(m));
}
