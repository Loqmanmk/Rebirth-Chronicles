import type { Enemy } from '../entities/Enemy';
import { TargetPractice } from '../minigames/TargetPractice';
import { ACADEMY_TARGET_SPOTS, DUEL_SPOT } from '../world/academyMap';
import { ENDING2_CARDS } from './chapter2';
import { memory } from './memory';
import type { StoryHooks, WorldApi } from './world';

/**
 * Chapter 2 events: Brann's trial, the duel with Cassius, the tremor,
 * the Undercroft (gate, golem) and the ending.
 */

const TRIAL_TIME = 45000;

let trial: TargetPractice | null = null;
let duelist: Enemy | null = null;

function onTrialEnd(w: WorldApi, won: boolean): void {
  if (!won) {
    w.toast('Time is up. Talk to Instructor Brann to try again.');
    return;
  }
  const first = !memory.has('trialPassed');
  memory.set('trialPassed');
  w.giveXp(first ? 30 : 8);
  w.toast(
    first
      ? 'Trial passed! Brann grunts: "Not bad."\nReport to Headmistress Ilsabet.'
      : 'All eight targets again. Brann pretends not to be impressed.',
  );
  w.save();
}

/** Both go to the training yard, then Cassius attacks. */
function startDuel(w: WorldApi): void {
  if (duelist) return;
  w.fade(() => {
    w.setNpcHidden('cassius', true);
    w.player.setPosition(DUEL_SPOT.x, DUEL_SPOT.y - 56);
    (w.player.body as Phaser.Physics.Arcade.Body).reset(DUEL_SPOT.x, DUEL_SPOT.y - 56);
    duelist = w.addEnemy('duelist', DUEL_SPOT.x, DUEL_SPOT.y);
    w.toast('Duel!\nThe first one to fall loses.');
  });
}

function endDuel(): void {
  if (!duelist) return;
  const d = duelist;
  duelist = null;
  // let him fade out first
  d.scene.time.delayedCall(600, () => d.remove());
}

function tremor(w: WorldApi): void {
  w.scene.cameras.main.shake(1400, 0.006);
  w.toast('The ground shakes! Dust falls from the great hall...\nGo to Headmistress Ilsabet.');
  w.save();
}

function endChapter(w: WorldApi): void {
  w.cutscene(ENDING2_CARDS, () => {
    w.player.growTo(10);
    w.save();
    w.toast('Chapter 2 complete!\nYou are sixteen now. The Trial of Destiny awaits.');
  });
}

export const chapter2Hooks: StoryHooks = {
  create(w) {
    trial = null;
    duelist = null;

    if (w.mapId === 'academy') {
      trial = new TargetPractice(w.scene, w.enemies, ACADEMY_TARGET_SPOTS, (won) => onTrialEnd(w, won), TRIAL_TIME);
      if (!memory.has('academyArrived')) {
        memory.set('academyArrived');
        w.save();
      }
    }

    if (w.mapId === 'undercroft' && !memory.has('undercroftEntered')) {
      memory.set('undercroftEntered');
      w.save();
      w.scene.time.delayedCall(1800, () =>
        w.toast('The air is cold and still.\nSomething is moving in the dark...'),
      );
    }
  },

  update() {
    trial?.update();
  },

  onEvent(w, name) {
    switch (name) {
      case 'trial':
        trial?.start();
        break;
      case 'duel':
        startDuel(w);
        break;
      case 'tremor':
        tremor(w);
        break;
      case 'refresh':
        w.refresh();
        break;
      case 'gate-open': {
        w.refresh();
        const gate = { x: 40 * 16 + 8, y: 16 * 16 };
        w.burst(gate.x, gate.y, 0xc890ff, 20);
        w.scene.cameras.main.shake(400, 0.004);
        break;
      }
      case 'chapter2-end':
        endChapter(w);
        break;
    }
  },

  onEnemyKilled(w, enemy) {
    if (enemy.kind === 'dummy') trial?.targetDown();

    if (enemy.kind === 'duelist') {
      endDuel();
      memory.set('duelWon');
      w.giveXp(40, enemy.x, enemy.y);
      w.toast('Cassius drops to one knee.\n"...I yield."');
      w.save();
      // he stands up again in the training yard and wants to talk
      w.scene.time.delayedCall(1500, () => {
        w.setNpcHidden('cassius', false);
        w.talkTo('cassius');
      });
    }

    if (enemy.kind === 'golem') {
      memory.set('golemDefeated');
      w.scene.cameras.main.shake(600, 0.01);
      w.burst(enemy.x, enemy.y, 0x9fe8ff, 40);
      w.toast('The Crystal Golem shatters!\nSomething glows where it stood.');
      w.refresh();
      w.save();
    }
  },

  onFainted(w) {
    if (!duelist) return;
    // losing the duel
    endDuel();
    memory.set('duelLosses', memory.num('duelLosses') + 1);
    w.setNpcHidden('cassius', false);
    return 'You wake up in the infirmary.\nCassius won the duel... this time.';
  },
};
