import { DIAMONDS } from '../items/diamonds';
import type { Enemy, EnemyKind } from '../entities/Enemy';
import { destinyGuild } from '../guilds/destiny';
import { GUILD_BY_ID, isGuildId, playerGuild, rankForXp, rankName } from '../guilds/guilds';
import { MISSION_BY_ID } from '../guilds/missions';
import { ARENA_CENTER } from '../world/destinyMap';
import { destinyCards } from './chapter3';
import { memory } from './memory';
import type { StoryHooks, WorldApi } from './world';

/**
 * Chapter 3 events: the Trial of Strength (waves of enemies), the reading of the flames,
 * joining a guild, guild missions and ranks, and the Proving Grounds.
 */

type Wave = EnemyKind[];

const TRIAL_WAVES: Wave[] = [
  ['slime', 'slime', 'slime', 'bat', 'bat'],
  ['wisp', 'wisp', 'sentinel', 'bat'],
  ['king', 'sentinel', 'bat', 'bat'],
];

/** the Proving Grounds pick two of these */
const ARENA_POOL: Wave[] = [
  ['bat', 'bat', 'bat', 'wisp', 'wisp'],
  ['sentinel', 'sentinel', 'wisp', 'wisp'],
  ['wisp', 'wisp', 'wisp', 'bat', 'bat', 'bat'],
  ['king', 'wisp', 'wisp'],
  ['sentinel', 'bat', 'bat', 'bat', 'wisp'],
];

let mode: 'trial' | 'arena' | null = null;
let waves: Wave[] = [];
let index = -1;
let current: Enemy[] = [];
let nextAt = 0;

function startWaves(w: WorldApi, list: Wave[], kind: 'trial' | 'arena'): void {
  if (mode || w.mapId !== 'destiny') return;
  mode = kind;
  waves = list;
  index = -1;
  current = [];
  nextAt = w.scene.time.now + 1500;
  if (kind === 'trial') {
    // remember how many kills you had, to see how you fight in the trial
    const spells = ['fire', 'water', 'wind', 'earth'].reduce((n, k) => n + memory.count('kills', k), 0);
    memory.set('trialSwordBase', memory.count('kills', 'sword'));
    memory.set('trialSpellBase', spells);
  }
  w.toast(kind === 'trial' ? 'The Trial of Strength!\nDefeat every wave.' : 'The Proving Grounds!\nDefeat both waves.');
}

function spawnWave(w: WorldApi): void {
  index++;
  const wave = waves[index];
  current = wave.map((kind, i) => {
    const a = (i / wave.length) * Math.PI * 2 + 0.4;
    return w.addEnemy(kind, ARENA_CENTER.x + Math.cos(a) * 80, ARENA_CENTER.y + Math.sin(a) * 56);
  });
  w.toast(`Wave ${index + 1} / ${waves.length}`);
}

function finishWaves(w: WorldApi): void {
  const kind = mode;
  mode = null;
  current = [];
  if (kind === 'trial') {
    memory.set('strengthDone');
    w.giveXp(40);
    w.toast('The braziers roar!\nSpeak with the Oracle again.');
  } else {
    memory.counters.arenaWins++;
    w.giveXp(30);
    w.toast('You won the Proving Grounds!');
  }
  w.save();
}

function clearWaves(): void {
  for (const e of current) if (e.active && e.alive) e.remove();
  mode = null;
  current = [];
}

/** The flames choose a guild. */
function readTheFlames(w: WorldApi): void {
  const id = destinyGuild(memory);
  memory.set('destinyGuild', id);
  w.save();
  const g = GUILD_BY_ID[id];
  w.cutscene(destinyCards(g.name, g.motto), () => {
    w.giveXp(50);
    w.toast(`${g.name} invites you to join!\nTheir envoy waits in the Guild Quarter.`);
    w.save();
  });
}

function join(w: WorldApi, id: string): void {
  if (!isGuildId(id)) return;
  const before = playerGuild(memory);
  if (before?.id === id) return;
  memory.set('guild', id);
  memory.set('guildXp', 0);
  if (before) {
    memory.set('guildChanges', memory.num('guildChanges') + 1);
    memory.set('mission', false);
  }
  w.player.setGuild(id, 1);
  const g = GUILD_BY_ID[id];
  w.burst(w.player.x, w.player.y, g.color, 30);
  w.toast(`You joined ${g.name}!\nPress G to use ${g.technique.name}.`);
  w.save();
}

function missionDone(w: WorldApi, id: string): void {
  const mission = MISSION_BY_ID[id];
  const mine = playerGuild(memory);
  if (!mission || !mine) return;
  const xp = mine.xp + mission.guildXp;
  memory.set('guildXp', xp);
  w.giveXp(mission.xp);
  memory.addItem('diamond', DIAMONDS.guildMission);
  const rank = rankForXp(xp);
  const g = GUILD_BY_ID[mine.id];
  if (rank > mine.rank) {
    w.player.setGuild(mine.id, rank);
    w.burst(w.player.x, w.player.y, g.color, 30);
    w.toast(`Rank up! You are now ${rankName(rank)} of ${g.name.replace(/^The /, 'the ')}.`);
  } else {
    w.toast(`Mission complete!\n+${mission.guildXp} guild XP, +${DIAMONDS.guildMission} diamond`);
  }
  if (!memory.has('chapter3Done')) {
    memory.set('chapter3Done');
    w.scene.time.delayedCall(3500, () =>
      w.toast('Chapter 3 complete!\nYou have a guild, and a place in the world.'),
    );
  }
  w.save();
}

export const chapter3Hooks: StoryHooks = {
  create(w) {
    mode = null;
    current = [];
    index = -1;
    if (w.mapId === 'lunaris' && !memory.has('cityArrived')) {
      memory.set('cityArrived');
      w.save();
    }
  },

  update(w) {
    if (!mode) return;
    const now = w.scene.time.now;
    if (current.length === 0) {
      if (now >= nextAt) spawnWave(w);
      return;
    }
    if (current.some((e) => e.active && e.alive)) return;
    if (index + 1 < waves.length) {
      current = [];
      nextAt = now + 1500;
    } else {
      finishWaves(w);
    }
  },

  onEvent(w, name) {
    if (name === 'trial-strength') startWaves(w, TRIAL_WAVES, 'trial');
    if (name === 'arena') {
      const pool = [...ARENA_POOL].sort(() => Math.random() - 0.5);
      startWaves(w, pool.slice(0, 2), 'arena');
    }
    if (name === 'destiny-result') readTheFlames(w);
    if (name.startsWith('join:')) join(w, name.slice(5));
    if (name.startsWith('mission-done:')) missionDone(w, name.slice(13));
  },

  onFainted() {
    if (!mode) return;
    const kind = mode;
    clearWaves();
    return kind === 'trial'
      ? 'You wake up on the steps of the Hall of Destiny.\nThe trial will wait. Speak with the Oracle to try again.'
      : 'You wake up on the steps of the Hall of Destiny.\nThe Proving Grounds were too much... this time.';
  },
};
