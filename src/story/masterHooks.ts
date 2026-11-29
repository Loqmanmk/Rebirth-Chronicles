import { sound } from '../audio/sound';
import { ITEMS, type ItemId } from '../items/items';
import { TargetPractice } from '../minigames/TargetPractice';
import { YARD_TARGETS } from '../world/homesteadMap';
import {
  APPRENTICES,
  MAX_APPRENTICE_LEVEL,
  apprenticeLevel,
  recruited,
  type ApprenticeId,
} from './master';
import { memory } from './memory';
import type { StoryHooks, WorldApi } from './world';

/** Master years events: building, apprentices (lessons and gifts), the skyship, the Stormwyrm. */

const HOME_MAPS = ['village', 'homestead'];
const LESSON_TIME = 32000;

let lesson: TargetPractice | null = null;
let pupil: ApprenticeId | null = null;

/** Coming home after a journey: the apprentices bring gifts. */
function homecoming(w: WorldApi): void {
  if (!memory.has('awayFromHome')) return;
  memory.set('awayFromHome', false);
  memory.set('homeVisits', memory.num('homeVisits') + 1);

  const totals: Partial<Record<ItemId, number>> = {};
  for (const id of recruited(memory)) {
    const lvl = apprenticeLevel(memory, id);
    const twice = lvl >= MAX_APPRENTICE_LEVEL ? 2 : 1;
    const a = APPRENTICES[id];
    totals.gold = (totals.gold ?? 0) + 8 * lvl * twice;
    totals[a.gift] = (totals[a.gift] ?? 0) + lvl * twice;
    totals[a.gift2] = (totals[a.gift2] ?? 0) + Math.ceil(lvl / 2) * twice;
  }
  const entries = Object.entries(totals) as [ItemId, number][];
  if (entries.length === 0) return;
  for (const [id, n] of entries) memory.addItem(id, n);
  const list = entries.map(([id, n]) => `+${n} ${n === 1 ? ITEMS[id].name : ITEMS[id].plural}`).join(', ');
  w.scene.time.delayedCall(1200, () => {
    sound.sfx('quest');
    w.toast(`Welcome home! Your apprentices brought gifts:\n${list}`);
  });
  w.save();
}

function startLesson(w: WorldApi, id: ApprenticeId): void {
  if (lesson?.active || w.mapId !== 'homestead') return;
  pupil = id;
  memory.set(`lesson_${id}`, memory.num('homeVisits'));
  lesson = new TargetPractice(w.scene, w.enemies, YARD_TARGETS, (won) => endLesson(w, won), LESSON_TIME);
  lesson.start();
  w.toast(`Lesson time! Show ${APPRENTICES[id].name} how it is done:\nbreak every target.`);
}

function endLesson(w: WorldApi, won: boolean): void {
  const id = pupil;
  pupil = null;
  if (!id) return;
  const a = APPRENTICES[id];
  if (!won) {
    w.toast(`${a.name} watches the last targets standing.\n"...Maybe next time, Master?"`);
    w.save();
    return;
  }
  const lvl = Math.min(MAX_APPRENTICE_LEVEL, apprenticeLevel(memory, id) + 1);
  memory.set(`apprLvl_${id}`, lvl);
  w.giveXp(40 * lvl);
  sound.sfx('quest');
  w.toast(
    lvl >= MAX_APPRENTICE_LEVEL
      ? `${a.name} has learned everything you can teach.\n${a.name} graduates! (Their gifts are doubled now.)`
      : `${a.name} is now level ${lvl} / ${MAX_APPRENTICE_LEVEL}!`,
  );
  w.save();
}

export const masterHooks: StoryHooks = {
  create(w) {
    lesson = null;
    pupil = null;
    if (!memory.has('gameComplete')) return;
    if (!HOME_MAPS.includes(w.mapId)) memory.set('awayFromHome');
    if (w.mapId === 'homestead') homecoming(w);
    if (w.mapId === 'skyhaven' && !memory.has('skyVisited')) {
      memory.set('skyVisited');
      w.save();
      w.scene.time.delayedCall(1500, () => w.toast('Sky Haven. Wind, ruins, and a storm\nthat never leaves the highest temple.'));
    }
  },

  update() {
    lesson?.update();
  },

  onEvent(w, name) {
    if (name === 'built') {
      sound.sfx('build');
      w.scene.cameras.main.shake(400, 0.004);
      w.burst(w.player.x, w.player.y - 20, 0xffd860, 30);
      w.refresh();
      w.toast('Hobb and his crew get to work...\nDone! Your homestead grows.');
      w.save();
    }
    if (name === 'rest') {
      w.player.heal(99);
      w.player.mana = w.player.maxMana;
      w.save();
      w.toast('You sleep in your own bed.\nFully rested. (Game saved.)');
    }
    if (name === 'workbench') w.scene.game.events.emit('open-workbench');
    if (name === 'recruited') {
      sound.sfx('quest');
      w.toast('A new apprentice!\nThey will wait for you in the training yard of your homestead.');
      w.save();
    }
    if (name.startsWith('lesson:')) startLesson(w, name.slice(7) as ApprenticeId);
    if (name === 'sail') w.goTo('skyhaven', 'dock');
    if (name === 'sail-home') w.goTo('lunaris', 'dock');
  },

  onEnemyKilled(w, enemy) {
    if (enemy.kind === 'dummy') lesson?.targetDown();
    if (enemy.kind === 'stormwyrm') {
      memory.set('stormwyrmDefeated');
      w.scene.cameras.main.shake(800, 0.01);
      w.burst(enemy.x, enemy.y, 0x9fe8ff, 50);
      w.toast('The Stormwyrm falls, and the sky clears for the first time in a thousand years.\nSkysteel rains on the temple floor.');
      w.save();
    }
  },
};
