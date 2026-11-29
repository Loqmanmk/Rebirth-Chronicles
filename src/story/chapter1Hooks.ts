import { TargetPractice } from '../minigames/TargetPractice';
import { ENDING_CARDS } from './chapter1';
import { memory } from './memory';
import type { StoryHooks, WorldApi } from './world';

/** Chapter 1 events in Willowbrook: Elder Maren's lesson, the King Slime, the ending. */

/** where the straw targets of the Elder's lesson appear (around the plaza) */
const TARGET_SPOTS = [
  { x: 432, y: 318 },
  { x: 496, y: 312 },
  { x: 566, y: 314 },
  { x: 426, y: 366 },
  { x: 434, y: 408 },
  { x: 566, y: 406 },
];

/** where the King Slime waits (south-west meadow) */
const KING_SPOT = { x: 200, y: 496 };

let training: TargetPractice | null = null;
let kingSpawned = false;

function spawnKing(w: WorldApi): void {
  if (kingSpawned) return;
  kingSpawned = true;
  w.addEnemy('king', KING_SPOT.x, KING_SPOT.y);
}

function onTrainingEnd(w: WorldApi, won: boolean): void {
  if (!won) {
    w.toast('Time is up. Talk to Elder Maren to try again.');
    return;
  }
  const first = !memory.has('trainingDone');
  memory.set('trainingDone');
  w.giveXp(first ? 25 : 8);
  w.toast(first ? 'All targets broken! Elder Maren nods slowly.' : 'All targets broken again. Well aimed.');
  w.save();
}

/** Chapter 1 is over: years pass, the hero grows up. */
function endChapter(w: WorldApi): void {
  w.cutscene(ENDING_CARDS, () => {
    w.player.growTo(6);
    w.save();
    w.toast('Chapter 1 complete!\nYou are twelve now. The road east is open.');
  });
}

export const chapter1Hooks: StoryHooks = {
  create(w) {
    training = null;
    kingSpawned = false;
    if (w.mapId !== 'village') return;
    training = new TargetPractice(w.scene, w.enemies, TARGET_SPOTS, (won) => onTrainingEnd(w, won));
    if (memory.has('kingSpawned') && !memory.has('kingSlimeDefeated')) spawnKing(w);
  },

  update() {
    training?.update();
  },

  onEvent(w, name) {
    if (name === 'training') training?.start();
    if (name === 'king-spawn') spawnKing(w);
    if (name === 'chapter1-end') endChapter(w);
  },

  onEnemyKilled(w, enemy) {
    if (enemy.kind === 'dummy') training?.targetDown();
    if (enemy.kind === 'slime') memory.counters.slimesKilled++;
    if (enemy.kind === 'king') {
      memory.set('kingSlimeDefeated');
      w.scene.cameras.main.shake(300, 0.008);
      w.toast('The King Slime is defeated!\nGo home and tell your mother.');
      w.save();
    }
  },
};
