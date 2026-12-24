import { GEAR, type Cost, type ItemId } from '../items/items';
import type { Facts } from './dialogue';
import type { Memory } from './memory';

/** The Master years: after the story. Your home, your apprentices, Sky Haven. */

export const MASTER_TITLE = 'The Master Years';
export const SKY_LEVEL = 25;

export const HOME_STAGES: { flag: string; name: string; text: string; cost: Cost }[] = [
  { flag: 'home1', name: 'Cottage', text: 'a cottage, with a bed to rest in', cost: { gold: 100, stone: 4, bark: 4 } },
  { flag: 'home2', name: 'Workshop', text: 'a workshop, with a workbench for crafting', cost: { gold: 150, stone: 6, ember: 3 } },
  { flag: 'home3', name: 'Training yard', text: 'a training yard, for apprentices', cost: { gold: 200, pelt: 4, crystal: 4 } },
];

/** the next stage Hobb can build, or null when the homestead is finished */
export function nextHomeStage(m: Memory) {
  return HOME_STAGES.find((s) => !m.has(s.flag)) ?? null;
}

export type ApprenticeId = 'pip' | 'toma' | 'ysolde';

export const APPRENTICES: Record<ApprenticeId, { name: string; gift: ItemId; gift2: ItemId }> = {
  pip: { name: 'Pip', gift: 'gel', gift2: 'pelt' },
  toma: { name: 'Toma', gift: 'crystal', gift2: 'ember' },
  ysolde: { name: 'Ysolde', gift: 'essence', gift2: 'bark' },
};

export const APPRENTICE_IDS = Object.keys(APPRENTICES) as ApprenticeId[];
export const MAX_APPRENTICE_LEVEL = 5;

export const apprenticeLevel = (m: Memory, id: ApprenticeId) => m.num(`apprLvl_${id}`);
export const recruited = (m: Memory) => APPRENTICE_IDS.filter((id) => m.has(`appr_${id}`));
export const graduates = (m: Memory) =>
  APPRENTICE_IDS.filter((id) => apprenticeLevel(m, id) >= MAX_APPRENTICE_LEVEL);

/** one lesson per apprentice after each journey away from home */
export function lessonReady(m: Memory, id: ApprenticeId): boolean {
  return apprenticeLevel(m, id) < MAX_APPRENTICE_LEVEL && m.num(`lesson_${id}`) < m.num('homeVisits');
}

export function masterObjective(m: Memory, f: Facts): string {
  if (!m.has('home1')) return 'Walk west from Willowbrook to the empty field, and talk to Hobb the builder.';
  if (!m.has('home2')) return 'Ask Hobb to build a workshop (a workbench for crafting).';
  if (!m.has('home3')) return 'Ask Hobb to build a training yard, for apprentices.';
  const n = recruited(m).length;
  if (n < 3) {
    return `Find apprentices (${n} / 3): a kid in Willowbrook, a student at the Academy, a street mage in Lunaris.`;
  }
  const levels = APPRENTICE_IDS.reduce((sum, id) => sum + apprenticeLevel(m, id), 0);
  if (levels < 6) return 'Give your apprentices lessons in the training yard (one each, after every journey).';
  if (!m.has('skyVisited')) {
    return f.level < SKY_LEVEL
      ? `Reach level ${SKY_LEVEL}: Captain Aldric in Lunaris sails to Sky Haven.`
      : "Board Captain Aldric's skyship in Lunaris, east of the Guild Quarter.";
  }
  if (!m.has('stormwyrmDefeated')) return 'Defeat the Stormwyrm in the storm temple of Sky Haven (north).';
  const legendary = GEAR.filter((g) => g.tier === 4).some((g) => m.has(`crafted_${g.id}`));
  if (!legendary) return 'Craft a Skysteel treasure at your workbench.';
  const g = graduates(m).length;
  if (g < 3) return `Train your apprentices until they graduate (${g} / 3).`;
  return 'Master of Aetheria! Your legend is complete. The Door in the Abyss can give you a new life.';
}
