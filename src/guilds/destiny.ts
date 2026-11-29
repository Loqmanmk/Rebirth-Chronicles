import type { Memory } from '../story/memory';
import { GUILDS, type GuildId } from './guilds';

/**
 * The Trial of Destiny: which guild calls you first?
 *
 * Three things count:
 *  1. how you have played all game (sword or spells, which elements, healing...)
 *  2. the choices you made in the story (kind or cruel, curious or careful)
 *  3. your answers to the Oracle (worth the most)
 */

type Scores = Record<GuildId, number>;

const cap = (n: number, max: number) => Math.min(n, max);

function empty(): Scores {
  return Object.fromEntries(GUILDS.map((g) => [g.id, 0])) as Scores;
}

/** 1. play style, from the counters the game keeps */
function styleScores(m: Memory): Scores {
  const s = empty();
  const kill = (k: string) => m.count('kills', k);
  const cast = (k: string) => m.count('casts', k);
  const spellKills = kill('fire') + kill('water') + kill('wind') + kill('earth');
  const attackCasts = cast('fire') + cast('water') + cast('wind') + cast('earth');

  s.arcane += cap(spellKills * 0.4 + attackCasts * 0.1, 8);
  s.vanguard += cap(kill('sword') * 0.25, 8);
  s.shadow += cap(cast('wind') * 0.3 + kill('wind') * 0.4, 6);
  s.spirit += cap(cast('spirit') * 1.2 + cast('water') * 0.15, 8);
  s.crimson += cap(kill('fire') * 0.4 + kill('earth') * 0.3, 7);
  s.celestial += cap(cast('spirit') * 0.4, 3);
  s.abyssal += cap(m.counters.fainted * 0.6, 4);

  // how you fought in the Trial of Strength counts double
  const trialSword = kill('sword') - m.num('trialSwordBase');
  const trialSpell = spellKills - m.num('trialSpellBase');
  if (trialSword > trialSpell) {
    s.vanguard += 3;
    s.crimson += 1;
  } else if (trialSpell > trialSword) {
    s.arcane += 3;
    s.celestial += 1;
  }
  return s;
}

/** 2. who you were in the story */
function storyScores(m: Memory): Scores {
  const s = empty();
  if (m.has('elderReward')) s.arcane += 2; // woke all five shrines
  if (m.has('meditationDone')) s.spirit += 1;
  if (m.likes('mother') >= 2) s.celestial += 1;
  if (m.likes('villager') > 0) s.celestial += 1; // kind to Tobin
  if (m.has('tobinRude')) s.abyssal += 1;
  if (m.has('cassiusRespect')) s.celestial += 2;
  else if (m.likes('cassius') < 0) s.abyssal += 2;
  if (m.has('lyraSlip')) s.shadow += 1; // you noticed what others missed
  if (m.has('lyraSecret')) s.abyssal += 1;
  if (m.has('toldIlsabetTruth')) s.arcane += 1;
  else if (m.has('coreRead')) s.shadow += 2; // kept the secret
  if (m.get('slimeQuest') === 'done') s.vanguard += 1;
  return s;
}

/** 3. the Oracle's questions: each answer adds to 'vote_<guild>' */
function voteScores(m: Memory): Scores {
  const s = empty();
  for (const g of GUILDS) s[g.id] = m.num(`vote_${g.id}`);
  return s;
}

export function destinyScores(m: Memory): Scores {
  const total = empty();
  for (const part of [styleScores(m), storyScores(m), voteScores(m)]) {
    for (const g of GUILDS) total[g.id] += part[g.id];
  }
  return total;
}

/** The guild whose flame burns brightest. Ties go to the Oracle's answers. */
export function destinyGuild(m: Memory): GuildId {
  const scores = destinyScores(m);
  const votes = voteScores(m);
  let best: GuildId = GUILDS[0].id;
  for (const g of GUILDS) {
    const a = scores[g.id];
    const b = scores[best];
    if (a > b || (a === b && votes[g.id] > votes[best])) best = g.id;
  }
  return best;
}

/** Answer to one of the Oracle's questions: give points to guilds. */
export function vote(m: Memory, points: Partial<Record<GuildId, number>>): void {
  for (const [id, n] of Object.entries(points)) m.set(`vote_${id}`, m.num(`vote_${id}`) + (n ?? 0));
}
