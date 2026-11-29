import type { EnemyKind } from '../entities/Enemy';
import { playerGuild } from '../guilds/guilds';
import { activeMission } from '../guilds/missions';
import type { MapId } from '../world/types';
import { ELDRA_LEVEL, DRAKE_LEVEL } from './chapter4';
import type { Facts } from './dialogue';
import { APPRENTICE_IDS, apprenticeLevel, lessonReady, MAX_APPRENTICE_LEVEL, SKY_LEVEL } from './master';
import type { Memory } from './memory';

/**
 * Where the current objective is, for the arrow and the world map.
 * It follows the same steps as the objective texts of each chapter.
 */

export type Target =
  | { kind: 'npc'; id: string; map: MapId }
  | { kind: 'enemy'; enemy: EnemyKind; map: MapId }
  | { kind: 'shrine'; map: MapId }
  | { kind: 'map'; map: MapId };

const npc = (id: string, map: MapId): Target => ({ kind: 'npc', id, map });
const enemy = (e: EnemyKind, map: MapId): Target => ({ kind: 'enemy', enemy: e, map });
const place = (map: MapId): Target => ({ kind: 'map', map });

/** first id of a numbered series that is not done yet (totem1..3, beacon1..3...) */
const nextOf = (m: Memory, prefix: string) => `${prefix}${[1, 2, 3].find((i) => !m.has(`${prefix}${i}`)) ?? 1}`;

function chapter1(m: Memory, f: Facts): Target | null {
  if (m.has('chapter1Done')) return null;
  if (!m.has('motherMet')) return npc('mother', 'village');
  if (f.spells.length === 0) return { kind: 'shrine', map: 'village' };
  if (!m.has('elderSawMagic')) return npc('elder', 'village');
  if (!m.has('trainingDone')) return npc('elder', 'village');
  const quest = m.get('slimeQuest');
  if (quest !== 'done') {
    if (quest !== 'active') return npc('father', 'village');
    const killed = m.counters.slimesKilled - m.num('slimeQuestBase');
    return killed >= 3 ? npc('father', 'village') : enemy('slime', 'village');
  }
  if (f.spells.length < 3) return { kind: 'shrine', map: 'village' };
  if (!m.has('kingSpawned')) return npc('father', 'village');
  if (!m.has('kingSlimeDefeated')) return enemy('king', 'village');
  return npc('mother', 'village');
}

function chapter2(m: Memory): Target | null {
  if (m.has('chapter2Done')) return null;
  if (!m.has('academyArrived')) return place('academy');
  if (!m.has('metHeadmistress')) return npc('headmistress', 'academy');
  if (!m.has('trialPassed')) return npc('instructor', 'academy');
  if (!m.has('enrolled')) return npc('headmistress', 'academy');
  if (!m.has('metLyra')) return npc('lyra', 'academy');
  if (!m.has('duelWon')) return npc('cassius', 'academy');
  if (!m.has('tremorFelt')) return npc('cassius', 'academy');
  if (!m.has('undercroftKey')) return npc('headmistress', 'academy');
  if (!m.has('undercroftEntered')) return place('undercroft');
  if (!m.has('gateOpen')) return m.has('runeKey') ? npc('gate', 'undercroft') : npc('chest', 'undercroft');
  if (!m.has('golemDefeated')) return enemy('golem', 'undercroft');
  if (!m.has('coreRead')) return npc('core', 'undercroft');
  return npc('headmistress', 'academy');
}

function chapter3(m: Memory): Target | null {
  if (!m.has('cityArrived')) return place('lunaris');
  if (!m.has('trialStarted') || !m.has('strengthDone')) return npc('oracle', 'destiny');
  const invited = m.get('destinyGuild');
  if (typeof invited !== 'string') return npc('oracle', 'destiny');
  if (!playerGuild(m)) return npc(`envoy_${invited}`, 'lunaris');
  const a = activeMission(m);
  if (a) {
    if (a.done) return npc('board', 'lunaris');
    if (a.mission.id === 'cull') return enemy('slime', 'village');
    if (a.mission.id === 'arena') return npc('oracle', 'destiny');
    if (a.mission.id === 'patrol') return place('crossroads');
    return null;
  }
  if (!m.has('chapter3Done')) return npc('board', 'lunaris');
  return null;
}

function chapter4(m: Memory, f: Facts): Target | null {
  if (!m.has('wildlandsOpen')) return npc('guard', 'lunaris');
  if (!m.has('metRhea')) return npc('rhea', 'crossroads');
  if (!m.has('metSylwen')) return f.level < ELDRA_LEVEL ? null : npc('sylwen', 'eldra');
  if (!m.has('totemsDone')) return npc(nextOf(m, 'totem'), 'eldra');
  if (!m.has('blightwoodDefeated')) return enemy('blightwood', 'eldra');
  if (!m.has('fragment1')) return npc('heart_tree', 'eldra');
  if (!m.has('sylvanBlessing')) return npc('sylwen', 'eldra');
  if (!m.has('lyraTruth')) return npc('lyra', 'crossroads');
  if (!m.has('metVarra')) return f.level < DRAKE_LEVEL ? null : npc('varra', 'drake');
  if (!m.has('beaconsDone')) return npc(nextOf(m, 'beacon'), 'drake');
  if (!m.has('ashwyrmDefeated')) return enemy('ashwyrm', 'drake');
  if (!m.has('fragment2')) return npc('sacred_flame', 'drake');
  if (!m.has('drakeheart')) return npc('varra', 'drake');
  if (!m.has('strangerMet')) return npc('stranger', 'crossroads');
  return null;
}

function chapter5(m: Memory): Target | null {
  if (!m.has('lyraAsked')) return npc('lyra', 'crossroads');
  if (!m.has('abyssEntered')) return place('abyss');
  if (!m.has('echoesDone')) return npc(nextOf(m, 'echo'), 'abyss');
  if (!m.has('hollowDefeated')) return enemy('hollow', 'abyss');
  if (!m.has('endingChosen')) return npc('noah', 'abyss');
  return null;
}

const RECRUIT_AT: Record<string, MapId> = { pip: 'village', toma: 'academy', ysolde: 'lunaris' };

function master(m: Memory, f: Facts): Target | null {
  if (!m.has('home1') || !m.has('home2') || !m.has('home3')) return npc('hobb', 'homestead');
  const missing = APPRENTICE_IDS.find((id) => !m.has(`appr_${id}`));
  if (missing) return npc(missing, RECRUIT_AT[missing]);
  const levels = APPRENTICE_IDS.reduce((sum, id) => sum + apprenticeLevel(m, id), 0);
  const ready = APPRENTICE_IDS.find((id) => lessonReady(m, id));
  if (levels < 6) return ready ? npc(ready, 'homestead') : null;
  if (!m.has('skyVisited')) return f.level < SKY_LEVEL ? null : npc('aldric', 'lunaris');
  if (!m.has('stormwyrmDefeated')) return enemy('stormwyrm', 'skyhaven');
  if (!['skysteel_blade', 'skysteel_armor', 'star_charm'].some((id) => m.has(`crafted_${id}`))) return npc('bench', 'homestead');
  const pupil = APPRENTICE_IDS.find((id) => apprenticeLevel(m, id) < MAX_APPRENTICE_LEVEL && lessonReady(m, id));
  return pupil ? npc(pupil, 'homestead') : null;
}

/** The target of the objective shown at the top-right, or null when there is nothing to point at. */
export function currentTarget(m: Memory, f: Facts): Target | null {
  if (!m.has('chapter1Done')) return chapter1(m, f);
  if (!m.has('chapter2Done')) return chapter2(m);
  if (!m.has('chapter3Done')) return chapter3(m);
  if (!m.has('strangerMet')) return chapter4(m, f);
  if (!m.has('gameComplete')) return chapter5(m);
  return master(m, f);
}
