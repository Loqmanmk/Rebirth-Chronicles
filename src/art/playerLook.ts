import Phaser from 'phaser';
import type { Memory } from '../story/memory';
import { HAIR_STYLES, makeCharacter, makeCharacterAnims, shade } from './textures';

/**
 * How the hero looks: chosen in the character creator, changed later at a mirror.
 * Saved in the memory (flag 'look'), so it is part of the save.
 */

export interface Look {
  hair: number;
  hairColor: number;
  skin: number;
  outfit: number;
  pants: number;
}

export const HAIR_COLORS = [
  { name: 'Chestnut', color: '#6b4226' },
  { name: 'Black', color: '#2a2a3a' },
  { name: 'Blonde', color: '#e0c060' },
  { name: 'Copper', color: '#c0502a' },
  { name: 'Silver', color: '#d8d8e4' },
  { name: 'Sky blue', color: '#4a7ad0' },
  { name: 'Rose', color: '#e070a0' },
  { name: 'Forest', color: '#4f9a5a' },
];
export const SKIN_TONES = [
  { name: 'Light', color: '#f2c9a0' },
  { name: 'Fair', color: '#e8b890' },
  { name: 'Tan', color: '#c8906a' },
  { name: 'Olive', color: '#a87a50' },
  { name: 'Brown', color: '#8a5a3a' },
  { name: 'Deep', color: '#5e3a26' },
];
export const OUTFITS = [
  { name: 'Willowbrook blue', color: '#3f7fbf' },
  { name: 'Ember red', color: '#b84a3c' },
  { name: 'Forest green', color: '#4f9a5a' },
  { name: 'Arcane violet', color: '#7a5ad0' },
  { name: 'Sun gold', color: '#c9a64a' },
  { name: 'Shadow black', color: '#3a3a48' },
  { name: 'Snow white', color: '#e8e0d0' },
  { name: 'Lagoon teal', color: '#3a9a9a' },
  // from the clothes market (see FREE_OUTFITS)
  { name: 'Cherry blossom', color: '#f090b8' },
  { name: 'Fresh mint', color: '#8fe0b8' },
  { name: 'Pumpkin orange', color: '#f0802a' },
  { name: 'Royal plum', color: '#6a1f5a' },
  { name: 'Electric blue', color: '#20c0ff' },
  { name: 'Dragon gold', color: '#ffc81e' },
];
/** the first ones are free, in the character creator too */
export const FREE_OUTFITS = 8;
export const TROUSERS = [
  { name: 'Brown', color: '#5a4632' },
  { name: 'Charcoal', color: '#3a3340' },
  { name: 'Stone grey', color: '#6d6878' },
  { name: 'Navy', color: '#2f3f73' },
];

export const DEFAULT_LOOK: Look = { hair: 0, hairColor: 0, skin: 0, outfit: 0, pants: 0 };
export const DEFAULT_NAME = 'Ren';
export const RANDOM_NAMES = ['Ren', 'Aria', 'Kai', 'Noa', 'Sora', 'Lior', 'Mika', 'Yara', 'Elio', 'Nour', 'Sami', 'Rin', 'Ilan', 'Zia'];

export const LOOK_OPTIONS = {
  hair: HAIR_STYLES.length,
  hairColor: HAIR_COLORS.length,
  skin: SKIN_TONES.length,
  outfit: OUTFITS.length,
  pants: TROUSERS.length,
};

/** A look that is safe to use, whatever was given (an old save, a message from a friend). */
export function cleanLook(raw: unknown): Look {
  const given = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<Look>;
  const pick = (k: keyof Look) => {
    const v = Number(given[k] ?? 0);
    return Number.isInteger(v) && v >= 0 && v < LOOK_OPTIONS[k] ? v : 0;
  };
  return { hair: pick('hair'), hairColor: pick('hairColor'), skin: pick('skin'), outfit: pick('outfit'), pants: pick('pants') };
}

export function lookFromMemory(m: Memory): Look {
  const raw = m.get('look');
  if (typeof raw !== 'string') return { ...DEFAULT_LOOK };
  try {
    return cleanLook(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_LOOK };
  }
}

export function saveLook(m: Memory, look: Look): void {
  m.set('look', JSON.stringify(look));
}

/** The hero's name ('Ren' if none was chosen, e.g. an older save). */
export function heroName(m: Memory): string {
  const n = m.get('heroName');
  return typeof n === 'string' && n.trim() ? n : DEFAULT_NAME;
}

/** Colours of the hero at each life stage (the outfit darkens a little with age, the hair greys at the end). */
export function palette(look: Look, stage: 'child' | 'teen' | 'adult' | 'master') {
  const hair = HAIR_COLORS[look.hairColor].color;
  const outfit = OUTFITS[look.outfit].color;
  return {
    hair: stage === 'master' ? shade(hair, 0.45) : hair,
    skin: SKIN_TONES[look.skin].color,
    tunic: stage === 'adult' || stage === 'master' ? shade(outfit, -0.12) : outfit,
    tunicDark: shade(outfit, -0.3),
    pants: TROUSERS[look.pants].color,
  };
}

/** Draw a character texture again under the same key (old texture and animations are removed). */
function redraw(scene: Phaser.Scene, key: string, look: Look, stage: 'child' | 'teen' | 'adult' | 'master'): void {
  for (const dir of ['down', 'up', 'side']) {
    scene.anims.remove(`${key}-idle-${dir}`);
    scene.anims.remove(`${key}-walk-${dir}`);
  }
  if (scene.textures.exists(key)) scene.textures.remove(key);
  makeCharacter(scene, key, palette(look, stage), stage !== 'child', look.hair);
  makeCharacterAnims(scene, key);
}

let builtLook = '';

/** Make sure the hero's textures (every age) match this look. Cheap when nothing changed. */
export function ensurePlayerLook(scene: Phaser.Scene, look: Look): void {
  const id = JSON.stringify(look);
  if (id === builtLook && scene.textures.exists('player')) return;
  builtLook = id;
  redraw(scene, 'player', look, 'child');
  redraw(scene, 'player_teen', look, 'teen');
  redraw(scene, 'player_adult', look, 'adult');
  redraw(scene, 'player_master', look, 'master');
}

let friendLook = '';

/** The same for the friend of a co-op game ('friend', 'friend_teen'...). */
export function ensureFriendLook(scene: Phaser.Scene, look: Look): void {
  const id = JSON.stringify(look);
  if (id === friendLook && scene.textures.exists('friend')) return;
  friendLook = id;
  redraw(scene, 'friend', look, 'child');
  redraw(scene, 'friend_teen', look, 'teen');
  redraw(scene, 'friend_adult', look, 'adult');
  redraw(scene, 'friend_master', look, 'master');
}

/** Textures for the creator's live preview (a child and a grown-up). */
export function buildPreview(scene: Phaser.Scene, look: Look): void {
  redraw(scene, 'preview_child', look, 'child');
  redraw(scene, 'preview_adult', look, 'adult');
}
