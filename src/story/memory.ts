/**
 * Everything the world remembers about what the player did.
 * Conversations read and write this, so villagers can react to past choices.
 * It is plain data, so it can be saved to disk later (step 6).
 */

type FlagValue = boolean | number | string;

/** How the player plays. The Trial of Destiny reads this to pick a guild. */
export interface Counters {
  slimesKilled: number;
  fainted: number;
  /** enemies defeated, by weapon: 'sword', a spell id, or 'technique' */
  kills: Record<string, number>;
  /** spells cast, by spell id */
  casts: Record<string, number>;
  techniqueUses: number;
  arenaWins: number;
  /** enemies defeated in the Wildlands (chapter 4) */
  wildKills: number;
}

function freshCounters(): Counters {
  return { slimesKilled: 0, fainted: 0, kills: {}, casts: {}, techniqueUses: 0, arenaWins: 0, wildKills: 0 };
}

export interface MemoryData {
  flags: Record<string, FlagValue>;
  affinity: Record<string, number>;
  counters: Partial<Counters>;
  /** materials and gold (older saves do not have it) */
  items?: Record<string, number>;
}

export class Memory {
  /** story facts, e.g. "toldMotherTruth" */
  flags: Record<string, FlagValue> = {};
  /** how much each villager likes you (0 = neutral) */
  affinity: Record<string, number> = {};
  /** things the player did in the world */
  counters: Counters = freshCounters();
  /** materials and gold, by item id */
  items: Record<string, number> = {};

  has(flag: string): boolean {
    return Boolean(this.flags[flag]);
  }

  get(flag: string): FlagValue | undefined {
    return this.flags[flag];
  }

  /** read a flag as a number (0 if not set) */
  num(flag: string): number {
    const v = this.flags[flag];
    return typeof v === 'number' ? v : 0;
  }

  set(flag: string, value: FlagValue = true): void {
    this.flags[flag] = value;
  }

  // ------------------------------------------------------------ items

  itemCount(id: string): number {
    return this.items[id] ?? 0;
  }

  addItem(id: string, n = 1): void {
    this.items[id] = this.itemCount(id) + n;
  }

  /** true when every item of the cost is there */
  canPay(cost: Partial<Record<string, number>>): boolean {
    return Object.entries(cost).every(([id, n]) => this.itemCount(id) >= (n ?? 0));
  }

  /** take the cost out of the inventory; false (and nothing taken) when it is too much */
  pay(cost: Partial<Record<string, number>>): boolean {
    if (!this.canPay(cost)) return false;
    for (const [id, n] of Object.entries(cost)) this.items[id] = this.itemCount(id) - (n ?? 0);
    return true;
  }

  /** count one more of something (kills, casts...) */
  bump(group: 'kills' | 'casts', key: string, amount = 1): void {
    this.counters[group][key] = (this.counters[group][key] ?? 0) + amount;
  }

  count(group: 'kills' | 'casts', key: string): number {
    return this.counters[group][key] ?? 0;
  }

  likes(npc: string): number {
    return this.affinity[npc] ?? 0;
  }

  /** make a villager like you more (or less, with a negative amount) */
  like(npc: string, amount: number): void {
    this.affinity[npc] = this.likes(npc) + amount;
  }

  /** forget everything (new game) */
  reset(): void {
    this.flags = {};
    this.affinity = {};
    this.counters = freshCounters();
    this.items = {};
  }

  toJSON(): MemoryData {
    return { flags: this.flags, affinity: this.affinity, counters: this.counters, items: this.items };
  }

  load(data: MemoryData): void {
    this.flags = { ...data.flags };
    this.affinity = { ...data.affinity };
    this.items = { ...(data.items ?? {}) };
    // older saves do not have every counter
    const fresh = freshCounters();
    this.counters = {
      ...fresh,
      ...data.counters,
      kills: { ...(data.counters?.kills ?? {}) },
      casts: { ...(data.counters?.casts ?? {}) },
    };
  }
}

/** The one memory of the current game. */
export const memory = new Memory();
