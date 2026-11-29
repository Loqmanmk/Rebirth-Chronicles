import { blessings, ENDING4_CARDS, FRAGMENT1_CARDS, FRAGMENT2_CARDS, beaconsLit, totemsPurified } from './chapter4';
import { memory } from './memory';
import type { StoryHooks, WorldApi } from './world';

/**
 * Chapter 4 events: totems and beacons, the two bosses, the memory fragments,
 * the rewards of the elves and the dragonborn, and the ending.
 */

const WILD_MAPS = ['crossroads', 'eldra', 'drake'];

function applyBlessings(w: WorldApi): void {
  w.player.setBonus(blessings(memory));
}

function onTotem(w: WorldApi): void {
  const n = totemsPurified(memory);
  w.burst(w.player.x, w.player.y - 10, 0x7be09a, 20);
  if (n >= 3 && !memory.has('totemsDone')) {
    memory.set('totemsDone');
    w.scene.cameras.main.shake(500, 0.004);
    w.toast('The last totem is clean.\nFar to the west, the wall of thorns withers away.');
    w.refresh();
  } else {
    w.toast(`Totem purified (${n} / 3).`);
  }
  w.save();
}

function onBeacon(w: WorldApi): void {
  const n = beaconsLit(memory);
  w.burst(w.player.x, w.player.y - 14, 0xff7a30, 20);
  if (n >= 3 && !memory.has('beaconsDone')) {
    memory.set('beaconsDone');
    w.scene.cameras.main.shake(600, 0.005);
    w.toast('All three beacons burn!\nWith a roar of stone, the summit gate opens.');
    w.refresh();
  } else {
    w.toast(`Beacon lit (${n} / 3).`);
  }
  w.save();
}

function fragment(w: WorldApi, cards: string[], flag: string, text: string): void {
  if (memory.has(flag)) return;
  memory.set(flag);
  w.save();
  w.cutscene(cards, () => {
    w.refresh();
    w.giveXp(80);
    w.toast(text);
    w.save();
  });
}

export const chapter4Hooks: StoryHooks = {
  create(w) {
    applyBlessings(w);
  },

  onEvent(w, name) {
    switch (name) {
      case 'wildlands-open':
      case 'refresh':
        w.refresh();
        break;
      case 'totem':
        onTotem(w);
        break;
      case 'beacon':
        onBeacon(w);
        break;
      case 'fragment1':
        fragment(w, FRAGMENT1_CARDS, 'fragment1', 'A memory of your first life has returned.\nReturn to Elder Sylwen.');
        break;
      case 'fragment2':
        fragment(w, FRAGMENT2_CARDS, 'fragment2', 'A second memory has returned.\nReturn to Chieftain Varra.');
        break;
      case 'sylvan-blessing':
        applyBlessings(w);
        w.burst(w.player.x, w.player.y, 0x7be09a, 30);
        w.toast('Sylvan Blessing: +1 heart, forever.');
        w.save();
        break;
      case 'drakeheart':
        applyBlessings(w);
        w.burst(w.player.x, w.player.y, 0xff7a30, 30);
        w.toast('Drakeheart: +1 sword damage, forever.');
        w.save();
        break;
      case 'chapter4-end':
        w.cutscene(ENDING4_CARDS, () => {
          w.refresh();
          w.giveXp(150);
          w.toast('Chapter 4 complete!\nThe Abyss Realm awaits.');
          w.save();
        });
        break;
    }
  },

  onEnemyKilled(w, enemy) {
    if (WILD_MAPS.includes(w.mapId)) memory.counters.wildKills++;
    if (enemy.kind === 'blightwood') {
      memory.set('blightwoodDefeated');
      w.scene.cameras.main.shake(700, 0.01);
      w.burst(enemy.x, enemy.y, 0xc040e0, 40);
      w.toast('The Blightwood crumbles to dust!\nThe Heart Tree is free. Touch it.');
      w.refresh();
      w.save();
    }
    if (enemy.kind === 'ashwyrm') {
      memory.set('ashwyrmDefeated');
      w.scene.cameras.main.shake(700, 0.01);
      w.burst(enemy.x, enemy.y, 0xff7a30, 40);
      w.toast('The Ashwyrm falls, and its madness with it.\nRekindle the Sacred Flame.');
      w.refresh();
      w.save();
    }
  },
};
