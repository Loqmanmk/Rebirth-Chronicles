import type { Memory } from '../story/memory';
import type { Stats } from '../systems/progression';

/**
 * The seven guilds of Aetheria.
 * You join one at level 10, after the Trial of Destiny.
 * Each guild gives a passive bonus (always on) and a technique (press G).
 */

export type GuildId = 'arcane' | 'vanguard' | 'shadow' | 'spirit' | 'crimson' | 'celestial' | 'abyssal';

export interface Technique {
  name: string;
  text: string;
  /** mana cost */
  cost: number;
  /** ms between two uses */
  cooldown: number;
}

export interface GuildDef {
  id: GuildId;
  name: string;
  /** where their envoy stands in Lunaris City, and their texture key */
  envoy: string;
  envoyName: string;
  focus: string;
  /** banner colours */
  color: number;
  dark: number;
  motto: string;
  pitch: string;
  bonus: string;
  /** stronger bonus from rank 3 (Adept) */
  bonus3: string;
  technique: Technique;
}

export const GUILDS: GuildDef[] = [
  {
    id: 'arcane',
    name: 'The Arcane Order',
    envoy: 'envoy_arcane',
    envoyName: 'Magister Vell',
    focus: 'Magic, knowledge',
    color: 0x7a5ad0,
    dark: 0x4a3480,
    motto: 'Knowledge above all.',
    pitch: 'We study every element, even the forbidden ones. Power comes to those who understand it.',
    bonus: '+1 spell damage, +6 max mana',
    bonus3: 'Adept: +1 more spell damage',
    technique: { name: 'Mana Burst', text: 'Magic explodes around you.', cost: 6, cooldown: 6000 },
  },
  {
    id: 'vanguard',
    name: 'The Iron Vanguard',
    envoy: 'envoy_vanguard',
    envoyName: 'Commander Hask',
    focus: 'Strength, defence',
    color: 0x8a8f9c,
    dark: 0x4a4f5c,
    motto: 'We hold the line.',
    pitch: 'Kingdoms stand because someone stands in front of them. We are that someone.',
    bonus: '+2 hearts',
    bonus3: 'Adept: +1 more heart',
    technique: { name: 'Iron Skin', text: 'Nothing can hurt you for a few seconds.', cost: 0, cooldown: 14000 },
  },
  {
    id: 'shadow',
    name: 'The Shadow Blades',
    envoy: 'envoy_shadow',
    envoyName: 'Nix',
    focus: 'Stealth, speed',
    color: 0x3a3a52,
    dark: 0x1a1a28,
    motto: 'Unseen. Unheard. Undone.',
    pitch: 'Some secrets keep the kingdom safe. We keep the secrets. And we are never where you expect.',
    bonus: '20% faster',
    bonus3: 'Adept: +1 sword damage',
    technique: { name: 'Shadow Step', text: 'Dash forward, untouchable, and cut what you pass.', cost: 0, cooldown: 3500 },
  },
  {
    id: 'spirit',
    name: 'The Spirit Keepers',
    envoy: 'envoy_spirit',
    envoyName: 'Mira of the Grove',
    focus: 'Nature, healing',
    color: 0x4fa860,
    dark: 0x2f6a3a,
    motto: 'Every life is a thread.',
    pitch: 'We tend the balance between the living and the land. A healer saves more lives than any sword.',
    bonus: '+1 heart, mana comes back 50% faster',
    bonus3: 'Adept: +1 more heart',
    technique: { name: 'Renewal', text: 'Heal one heart every second for a while.', cost: 5, cooldown: 18000 },
  },
  {
    id: 'crimson',
    name: 'The Crimson Forge',
    envoy: 'envoy_crimson',
    envoyName: 'Master Dorrin',
    focus: 'Crafting, fire',
    color: 0xc84a2a,
    dark: 0x7a2a18,
    motto: 'Strike while it burns.',
    pitch: 'Blades, armour, machines that walk. We make the things that heroes carry. And we know how to use them.',
    bonus: '+1 sword damage',
    bonus3: 'Adept: +1 more sword damage',
    technique: { name: 'Flame Blade', text: 'Your sword burns: +2 damage for 8 seconds.', cost: 4, cooldown: 16000 },
  },
  {
    id: 'celestial',
    name: 'The Celestial Choir',
    envoy: 'envoy_celestial',
    envoyName: 'Sister Aurelia',
    focus: 'Faith, light',
    color: 0xe8c84a,
    dark: 0xa08020,
    motto: 'Let there be light.',
    pitch: 'Darkness is waking in the old places of the world. Someone must carry the light into them.',
    bonus: '+1 spell damage, +1 heart',
    bonus3: 'Adept: +6 max mana',
    technique: { name: 'Bless', text: 'Holy light hurts enemies around you and heals you.', cost: 5, cooldown: 10000 },
  },
  {
    id: 'abyssal',
    name: 'The Abyssal Covenant',
    envoy: 'envoy_abyssal',
    envoyName: 'The Veiled One',
    focus: 'Dark magic, forbidden power',
    color: 0x8a2a7a,
    dark: 0x4a1040,
    motto: 'Power has a price. We pay it.',
    pitch: 'Death, curses, the void between worlds... You have touched it already, have you not? We can tell.',
    bonus: '+2 spell damage, +1 sword damage, but -1 heart',
    bonus3: 'Adept: +1 more spell damage',
    technique: { name: 'Soul Drain', text: 'Steal life from every enemy around you.', cost: 6, cooldown: 9000 },
  },
];

export const GUILD_BY_ID = Object.fromEntries(GUILDS.map((g) => [g.id, g])) as Record<GuildId, GuildDef>;

export function isGuildId(id: unknown): id is GuildId {
  return typeof id === 'string' && id in GUILD_BY_ID;
}

// ---------------------------------------------------------------- ranks

export const RANKS = [
  { name: 'Initiate', xp: 0 },
  { name: 'Member', xp: 60 },
  { name: 'Adept', xp: 150 },
  { name: 'Officer', xp: 270 },
  { name: 'Champion', xp: 420 },
];

/** 1 (Initiate) to 5 (Champion) */
export function rankForXp(xp: number): number {
  let rank = 1;
  RANKS.forEach((r, i) => {
    if (xp >= r.xp) rank = i + 1;
  });
  return rank;
}

export function rankName(rank: number): string {
  return RANKS[Math.max(0, Math.min(RANKS.length, rank) - 1)].name;
}

/** guild XP needed for the next rank (null at the top) */
export function nextRankXp(rank: number): number | null {
  return RANKS[rank]?.xp ?? null;
}

/** The guild the player belongs to, read from the memory. */
export function playerGuild(m: Memory): { id: GuildId; xp: number; rank: number } | null {
  const id = m.get('guild');
  if (!isGuildId(id)) return null;
  const xp = m.num('guildXp');
  return { id, xp, rank: rankForXp(xp) };
}

// ------------------------------------------------------------ bonuses

/** Add the guild's passive bonus to the player's stats. */
export function applyGuildBonus(stats: Stats, guild: GuildId | null, rank: number): Stats {
  if (!guild) return stats;
  const s = { ...stats };
  const adept = rank >= 3;
  switch (guild) {
    case 'arcane':
      s.magic += adept ? 2 : 1;
      s.maxMana += 6;
      break;
    case 'vanguard':
      s.maxHp += adept ? 3 : 2;
      break;
    case 'shadow':
      s.speed *= 1.2;
      if (adept) s.strength += 1;
      break;
    case 'spirit':
      s.maxHp += adept ? 2 : 1;
      s.regen *= 1.5;
      break;
    case 'crimson':
      s.strength += adept ? 2 : 1;
      break;
    case 'celestial':
      s.magic += 1;
      s.maxHp += 1;
      if (adept) s.maxMana += 6;
      break;
    case 'abyssal':
      s.magic += adept ? 3 : 2;
      s.strength += 1;
      s.maxHp -= 1;
      break;
  }
  return s;
}
