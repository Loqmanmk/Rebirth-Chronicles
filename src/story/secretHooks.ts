import Phaser from 'phaser';
import { sound } from '../audio/sound';
import type { Enemy } from '../entities/Enemy';
import { SOLID_TILES, TILE } from '../art/textures';
import { SPELLS } from '../magic/spells';
import { clockNow } from '../systems/clock';
import { goldenSlimeMap, hasRelic, LEGENDS, type Legend } from '../systems/secrets';
import { blessings } from './chapter4';
import { memory } from './memory';
import type { StoryHooks, WorldApi } from './world';

/** The hidden bosses and the Golden Slime: what wakes them, and what they leave behind. */

const TREE_RANGE = 110;
const CORE_RANGE = 90;
/** ms to cast all five elements */
const SONG_TIME = 25000;

let boss: Enemy | null = null;
let waking = false;
/** how long you have been standing at the Heart Tree */
let waited = 0;
/** last count of each spell cast, and when each was sung to the Core */
let casts: Record<string, number> = {};
let song: Record<string, number> = {};
let goldDay = 0;

/** a free place to stand, near a point */
function landing(w: WorldApi, x: number, y: number): { x: number; y: number } {
  const free = (px: number, py: number) => {
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const t = w.map.ground[Math.floor(py / TILE) + dy]?.[Math.floor(px / TILE) + dx];
      if (t === undefined || (SOLID_TILES as readonly number[]).includes(t)) return false;
    }
    return !w.map.objects.some((o) => o.solid && Math.hypot(o.x - px, o.y - py) < 26);
  };
  for (const r of [60, 76, 92, 48, 110]) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const p = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
      if (free(p.x, p.y)) return p;
    }
  }
  return { x: x + 40, y };
}

function wake(w: WorldApi, id: Legend['id'], x: number, y: number, omen: string, arrival: string): void {
  const legend = LEGENDS.find((l) => l.id === id)!;
  waking = true;
  w.toast(omen);
  w.scene.cameras.main.shake(900, 0.004);
  sound.sfx('slam');
  w.scene.time.delayedCall(1900, () => {
    waking = false;
    if (w.player.dead) return;
    boss = w.addEnemy(legend.kind, x, y);
    w.burst(x, y, 0xffffff, 40);
    w.scene.cameras.main.flash(300, 220, 230, 255);
    sound.sfx('roar');
    w.toast(`${legend.name}\n${arrival}`);
  });
}

const quiet = (id: Legend['id']) => !waking && !boss && !hasRelic(memory, id);
const near = (w: WorldApi, p: { x: number; y: number } | null, range: number) =>
  p !== null && Phaser.Math.Distance.Between(w.player.x, w.player.y, p.x, p.y) < range;

export const secretHooks: StoryHooks = {
  create(w) {
    boss = null;
    waking = false;
    waited = 0;
    song = {};
    casts = { ...memory.counters.casts };

    // the Golden Slime: another place every day, until you catch it
    goldDay = clockNow(memory, w.mapId).day;
    if (memory.num('goldSlimeDay') !== goldDay && goldenSlimeMap(memory, goldDay) === w.mapId) {
      const spots = w.enemies.filter((e) => e.kind !== 'dummy' && !e.isBoss);
      const at = spots.length ? spots[goldDay % spots.length] : w.player;
      const p = landing(w, at.x, at.y);
      w.addEnemy('goldslime', p.x, p.y);
    }
  },

  update(w, delta) {
    if (boss && !boss.active) boss = null;
    const p = w.player;
    if (p.busy || p.dead) return;

    // Moonhorn: wait a moment before the healed Heart Tree, at night
    if (w.mapId === 'eldra' && quiet('moon') && memory.has('blightwoodDefeated')) {
      const { hour } = clockNow(memory, 'eldra');
      const tree = w.npcAt('heart_tree');
      waited = (hour >= 22 || hour < 4) && near(w, tree, TREE_RANGE) ? waited + delta : 0;
      if (waited > 3000 && tree) {
        waited = 0;
        const at = landing(w, tree.x, tree.y + 60);
        wake(w, 'moon', at.x, at.y, 'The leaves turn silver. Hooves, very slow, very close...', 'The forest remembers every hunter. Show it you are not one.');
      }
    }

    // the Prism Colossus: all five elements, cast quickly near the Crystal Core
    if (w.mapId === 'undercroft' && memory.has('golemDefeated')) {
      const core = w.npcAt('core');
      const now = w.scene.time.now;
      for (const { id, name } of SPELLS) {
        const n = memory.count('casts', id);
        if (n === (casts[id] ?? 0)) continue;
        casts[id] = n;
        if (!quiet('prism') || !near(w, core, CORE_RANGE)) continue;
        song[id] = now;
        for (const s of Object.keys(song)) if (now - song[s] > SONG_TIME) delete song[s];
        const sung = Object.keys(song).length;
        if (sung >= SPELLS.length && core) {
          song = {};
          const at = landing(w, core.x, core.y);
          wake(w, 'prism', at.x, at.y, 'The Core answers with all five voices at once...', 'Every colour of magic, and all of them are angry.');
        } else w.toast(`The Core hums after your ${name}...  ${'◆'.repeat(sung)}${'◇'.repeat(SPELLS.length - sung)}`);
      }
    }
  },

  /** fishing in the pond at midnight */
  onFish(w, liquid) {
    if (w.mapId !== 'village' || liquid !== 'water' || !quiet('toad') || !memory.has('chapter2Done')) return false;
    const { hour } = clockNow(memory, 'village');
    if (hour < 23 && hour >= 2) return false;
    const at = landing(w, w.player.x, w.player.y);
    wake(w, 'toad', at.x, at.y, 'The line goes tight. The whole pond goes quiet...', '"WHO. IS. FISHING. IN. MY. HOUSE?"');
    return true;
  },

  onEnemyKilled(w, enemy) {
    if (enemy.kind === 'goldslime') {
      memory.set('goldSlimeDay', clockNow(memory, w.mapId).day);
      memory.set('goldSlimes', memory.num('goldSlimes') + 1);
      w.burst(enemy.x, enemy.y, 0xffd860, 40);
      sound.sfx('quest');
      w.toast('You caught the Golden Slime! It was full of gold.\nThere will be another one tomorrow, somewhere.');
      return;
    }
    const legend = LEGENDS.find((l) => l.kind === enemy.kind);
    if (!legend) return;
    boss = null;
    memory.set('relic_' + legend.id);
    w.player.setBonus(blessings(memory));
    w.player.heal(99);
    w.burst(enemy.x, enemy.y, 0xffe680, 50);
    w.scene.time.delayedCall(1200, () => {
      sound.sfx('levelup');
      w.toast(`You defeated ${legend.name}, a legend of Aetheria!\nRelic: ${legend.relic} (${legend.text}, for good)`);
      w.save();
    });
  },

  onFainted() {
    // a legend goes back to sleep when you fall: find it again
    if (boss?.active) boss.remove();
    boss = null;
    waking = false;
  },
};
