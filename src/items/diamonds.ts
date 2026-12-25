import type { EnemyKind } from '../entities/Enemy';
import type { Memory } from '../story/memory';

/**
 * Where diamonds come from (achievements and daily gifts: systems/achievements.ts).
 * Diamonds are only earned by playing: they are never sold for real money.
 */

export const DIAMONDS = { sideMission: 2, guildMission: 1, treasure: 1, goldenSlime: 1, helpWithBoss: 1, welcome: 5 };

/** The first victory over each boss, in each life. */
const BOSSES: Partial<Record<EnemyKind, number>> = {
  king: 3,
  golem: 4,
  blightwood: 4,
  ashwyrm: 5,
  hollow: 8,
  stormwyrm: 8,
  mossback: 5,
  moonhorn: 6,
  prism: 8,
};

/** Diamonds for beating this monster now. mine = false: we helped a friend with their own boss. */
export function winDiamonds(m: Memory, kind: EnemyKind, mine: boolean): number {
  if (kind === 'goldslime') return mine ? DIAMONDS.goldenSlime : 0;
  const n = BOSSES[kind];
  const flag = (mine ? 'gem_' : 'gemHelp_') + kind;
  if (!n || m.has(flag)) return 0;
  m.set(flag);
  return mine ? n : DIAMONDS.helpWithBoss;
}
