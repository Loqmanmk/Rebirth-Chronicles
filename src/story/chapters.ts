import { chapter1Hooks } from './chapter1Hooks';
import { CHAPTER1_TITLE, chapter1Objective } from './chapter1';
import { chapter2Hooks } from './chapter2Hooks';
import { CHAPTER2_TITLE, chapter2Objective } from './chapter2';
import type { Facts } from './dialogue';
import type { Memory } from './memory';
import type { StoryHooks } from './world';

/** Story code of every chapter. All of them are active on every map; each one checks the map itself. */
export const STORY_HOOKS: StoryHooks[] = [chapter1Hooks, chapter2Hooks];

/** The chapter the player is in, and what to do next (shown at the top-right). */
export function currentChapter(m: Memory, f: Facts): { title: string; objective: string } {
  if (!m.has('chapter1Done')) return { title: CHAPTER1_TITLE, objective: chapter1Objective(m, f) };
  return { title: CHAPTER2_TITLE, objective: chapter2Objective(m, f) };
}
