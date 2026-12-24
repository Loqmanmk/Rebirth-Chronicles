import { chapter1Hooks } from './chapter1Hooks';
import { CHAPTER1_TITLE, chapter1Objective } from './chapter1';
import { chapter2Hooks } from './chapter2Hooks';
import { CHAPTER2_TITLE, chapter2Objective } from './chapter2';
import { chapter3Hooks } from './chapter3Hooks';
import { CHAPTER3_TITLE, chapter3Objective } from './chapter3';
import { chapter4Hooks } from './chapter4Hooks';
import { CHAPTER4_TITLE, chapter4Objective } from './chapter4';
import { chapter5Hooks } from './chapter5Hooks';
import { CHAPTER5_TITLE, chapter5Objective } from './chapter5';
import { masterHooks } from './masterHooks';
import { friendHooks } from './friendHooks';
import { petHooks } from './petHooks';
import { secretHooks } from './secretHooks';
import { MASTER_TITLE, masterObjective } from './master';
import type { Facts } from './dialogue';
import type { Memory } from './memory';
import type { StoryHooks } from './world';

/** Story code of every chapter. All of them are active on every map; each one checks the map itself. */
export const STORY_HOOKS: StoryHooks[] = [
  chapter1Hooks,
  chapter2Hooks,
  chapter3Hooks,
  chapter4Hooks,
  chapter5Hooks,
  masterHooks,
  friendHooks,
  petHooks,
  secretHooks,
];

/** The chapter the player is in, and what to do next (shown at the top-right). */
export function currentChapter(m: Memory, f: Facts): { title: string; objective: string } {
  if (!m.has('chapter1Done')) return { title: CHAPTER1_TITLE, objective: chapter1Objective(m, f) };
  if (!m.has('chapter2Done')) return { title: CHAPTER2_TITLE, objective: chapter2Objective(m, f) };
  if (!m.has('chapter3Done')) return { title: CHAPTER3_TITLE, objective: chapter3Objective(m) };
  if (!m.has('strangerMet')) return { title: CHAPTER4_TITLE, objective: chapter4Objective(m, f) };
  if (!m.has('gameComplete')) return { title: CHAPTER5_TITLE, objective: chapter5Objective(m) };
  return { title: MASTER_TITLE, objective: masterObjective(m, f) };
}
