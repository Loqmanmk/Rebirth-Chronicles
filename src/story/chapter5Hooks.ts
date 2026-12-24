import { sound } from '../audio/sound';
import { Companion } from '../entities/Companion';
import { echoesHeard, endingCards, type Ending } from './chapter5';
import { memory } from './memory';
import type { StoryHooks, WorldApi } from './world';

/** Chapter 5 events: Lyra at your side, the echo stones, the Hollow One and the endings. */

let lyra: Companion | null = null;

function onEcho(w: WorldApi): void {
  const n = echoesHeard(memory);
  w.burst(w.player.x, w.player.y - 10, 0xe8d8ff, 20);
  if (n >= 3 && !memory.has('echoesDone')) {
    memory.set('echoesDone');
    w.scene.cameras.main.shake(600, 0.005);
    w.toast('The third voice falls silent.\nTo the north, the veil over the bridge fades away.');
    w.refresh();
  } else {
    w.toast(`Echo heard (${n} / 3).`);
  }
  w.save();
}

function playEnding(w: WorldApi, ending: Ending): void {
  memory.set('ending', ending);
  memory.set('endingChosen');
  if (ending !== 'guardian') memory.set('doorOpen');
  w.refresh();
  w.save();
  sound.music('ending');
  w.cutscene(endingCards(memory, ending), () => {
    memory.set('gameComplete');
    w.save();
    // the epilogue continues at home
    w.goTo('village', 'home');
  });
}

export const chapter5Hooks: StoryHooks = {
  create(w) {
    lyra = null;
    if (w.mapId !== 'abyss') return;
    if (!memory.has('abyssEntered')) {
      memory.set('abyssEntered');
      w.save();
      w.scene.time.delayedCall(1500, () =>
        w.toast(
          memory.has('lyraJoined')
            ? 'Lyra takes your hand. "Stay close. I will keep you standing."'
            : 'The void is silent. You are alone.',
        ),
      );
    }
    if (memory.has('lyraJoined') && !memory.has('endingChosen')) lyra = new Companion(w);
  },

  update() {
    lyra?.tick();
  },

  onEvent(w, name) {
    if (name === 'echo') onEcho(w);
    if (name === 'rebirth') {
      // behind the Door: choose what your soul keeps (scenes/RebirthScene.ts)
      w.save();
      w.player.busy = true;
      const cam = w.scene.cameras.main;
      cam.fadeOut(900, 255, 255, 255);
      cam.once('camerafadeoutcomplete', () => {
        w.scene.scene.stop('UI');
        w.scene.scene.start('Rebirth', { level: w.player.level });
      });
    }
    if (name.startsWith('ending:')) playEnding(w, name.slice(7) as Ending);
  },

  onEnemyKilled(w, enemy) {
    if (enemy.kind !== 'hollow') return;
    memory.set('hollowDefeated');
    w.scene.cameras.main.shake(900, 0.012);
    w.burst(enemy.x, enemy.y, 0xa040e0, 50);
    w.toast('The Hollow One falls to his knees.\nThe darkness pours out of him like smoke.');
    w.refresh();
    w.save();
  },
};
