import type { SpellId } from '../magic/spells';
import type { MemoryData } from '../story/memory';

/**
 * Saving and loading. The save always lives in the browser (localStorage).
 * Guests use the main slot; each Google account gets its own slot, and its
 * saves are also copied online (see online/account.ts).
 */

const GUEST_KEY = 'rebirth-chronicles-save';
let SAVE_KEY = GUEST_KEY;
let onWrite: ((data: SaveData | null) => void) | null = null;

/** Use the guest slot (null) or the slot of a signed-in account. */
export function useSaveSlot(uid: string | null): void {
  SAVE_KEY = uid ? `${GUEST_KEY}:${uid}` : GUEST_KEY;
}

/** Called after every save (used to send it online). */
export function onSaveWritten(fn: ((data: SaveData | null) => void) | null): void {
  onWrite = fn;
}

/** The guest save, whatever slot is in use (to move it to a new account). */
export function readGuestSave(): SaveData | null {
  return parse(localStorage.getItem(GUEST_KEY));
}

/** Store a save that came from elsewhere (online) in the current slot. */
export function putSave(data: SaveData | null): void {
  try {
    if (data) localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    else localStorage.removeItem(SAVE_KEY);
  } catch {
    // storage blocked
  }
}

export function isValidSave(data: unknown): data is SaveData {
  const d = data as SaveData | null;
  return !!d && d.version === SAVE_VERSION && !!d.player && !!d.memory;
}

function parse(raw: string | null): SaveData | null {
  try {
    if (!raw) return null;
    const data = JSON.parse(raw);
    return isValidSave(data) ? data : null;
  } catch {
    return null;
  }
}
const SAVE_VERSION = 1;

export interface PlayerSave {
  level: number;
  xp: number;
  hp: number;
  mana: number;
  known: SpellId[];
  selected: SpellId | null;
  x: number;
  y: number;
  /** map the player is on (older saves do not have it: Willowbrook) */
  map?: string;
}

export interface SaveData {
  version: number;
  savedAt: number;
  player: PlayerSave;
  memory: MemoryData;
}

export function writeSave(player: PlayerSave, memory: MemoryData): boolean {
  const data: SaveData = { version: SAVE_VERSION, savedAt: Date.now(), player, memory };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    onWrite?.(data);
    return true;
  } catch {
    return false; // storage full or blocked (private window)
  }
}

/** Returns the save, or null when there is none or it cannot be read. */
export function readSave(): SaveData | null {
  try {
    return parse(localStorage.getItem(SAVE_KEY));
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
    onWrite?.(null);
  } catch {
    // nothing to do
  }
}
