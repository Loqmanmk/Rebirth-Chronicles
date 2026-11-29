import { GUILD_BY_ID, isGuildId, playerGuild, rankName } from '../guilds/guilds';
import { activeMission } from '../guilds/missions';
import type { Memory } from './memory';

/** Chapter 3: the Trial of Destiny and the seven guilds (age 16+). */

export const CHAPTER3_TITLE = 'Chapter 3 — The Trial of Destiny';

/** What the player should do next. The first unfinished step wins. */
export function chapter3Objective(m: Memory): string {
  if (!m.has('cityArrived')) return 'Follow the road east from the Academy to Lunaris City.';
  if (!m.has('trialStarted')) return 'Enter the Hall of Destiny (north of the Guild Quarter) and speak with the Oracle.';
  if (!m.has('strengthDone')) return 'Trial of Strength: defeat every wave. Talk to the Oracle to begin.';
  const invited = m.get('destinyGuild');
  if (!isGuildId(invited)) return 'Speak with the Oracle again: the Trials of Mind and Heart.';

  const mine = playerGuild(m);
  if (!mine) return `${GUILD_BY_ID[invited].name} invited you! Talk to their envoy, or choose another guild.`;

  const a = activeMission(m);
  if (a) {
    return a.done
      ? `Mission done: ${a.mission.title}. Report to the mission board.`
      : `Mission: ${a.mission.title} (${a.progress} / ${a.mission.target}).`;
  }
  if (!m.has('chapter3Done')) return 'Take a mission from the board in front of the Hall of Destiny.';
  return `${rankName(mine.rank)} of ${GUILD_BY_ID[mine.id].name.replace(/^The /, 'the ')}. Take missions to rise in rank. The Wildlands gate is still closed...`;
}

export function destinyCards(guildName: string, motto: string): string[] {
  return [
    'The seven braziers flare at once.\nViolet, steel, shadow, green, crimson, gold, deep purple:\nthe whole hall burns with colour.',
    'One by one, the flames bow down.\n\nOnly one is still standing.',
    `${guildName}\n\n"${motto}"`,
    'The Oracle smiles.\n"Destiny is a door, not a chain.\nYou may still walk through another one."',
  ];
}
