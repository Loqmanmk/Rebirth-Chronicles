import type { EnemyKind } from '../entities/Enemy';
import type { Mood } from '../audio/sound';
import type { SpellId } from '../magic/spells';

/** Every place the player can be. */
export type MapId =
  | 'village' | 'academy' | 'undercroft' | 'lunaris' | 'destiny'
  | 'crossroads' | 'eldra' | 'drake' | 'abyss'
  | 'homestead' | 'skyhaven' | 'fair';

export interface Point {
  x: number;
  y: number;
}

/**
 * Some things only exist after (or before) something happened in the story.
 * `showIf`: only there when this memory flag is set.
 * `hideIf`: gone once this memory flag is set.
 */
export interface Conditional {
  showIf?: string;
  hideIf?: string;
}

export interface MapObject extends Conditional {
  /** texture key */
  key: string;
  /** pixel position of the bottom-centre of the object */
  x: number;
  y: number;
  /** collision box (pixels, relative to x / y = bottom-centre). Omit = walk-through. */
  solid?: { w: number; h: number; offsetY?: number };
  frame?: string;
  /** animation to play (e.g. a torch flame) */
  anim?: string;
  tint?: number;
}

/** Someone (or something) you can press E on. The id is its conversation id. */
export interface NpcSpawn extends Conditional {
  id: string;
  key: string;
  x: number;
  y: number;
  /** objects such as chests do not turn to face you */
  static?: boolean;
  frame?: string;
  /** shows another frame once a memory flag is set (an opened chest, a lit beacon...) */
  frameIf?: { flag: string; frame: string };
  /** collision box, default is a person's feet */
  solid?: { w: number; h: number };
}

export interface EnemySpawn extends Conditional {
  kind: EnemyKind;
  x: number;
  y: number;
}

/** Walk into this rectangle to travel to another map. */
export interface Exit {
  x: number;
  y: number;
  w: number;
  h: number;
  to: MapId;
  /** entry point name in the other map */
  entry: string;
  /** the way is closed until this memory flag is set */
  lockedUnless?: string;
  lockedText?: string;
  /** the player must be at least this level */
  minLevel?: number;
}

export interface WorldMap {
  id: MapId;
  name: string;
  region: string;
  /** size in tiles */
  width: number;
  height: number;
  ground: number[][];
  objects: MapObject[];
  npcs: NpcSpawn[];
  enemies: EnemySpawn[];
  /** pedestals where the player learns a spell */
  shrines: { spell: SpellId; x: number; y: number }[];
  /** named places where the player can arrive */
  entries: Record<string, Point>;
  exits: Exit[];
  /** where you wake up after fainting here */
  faint: { map: MapId; entry: string; text: string };
  /** dark place: the player only sees around them */
  dark?: boolean;
  music: Mood;
}
