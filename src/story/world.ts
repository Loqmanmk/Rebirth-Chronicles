import type Phaser from 'phaser';
import type { Enemy, EnemyKind } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import type { HitOptions } from '../magic/SpellCaster';
import type { MapId, Point, WorldMap } from '../world/types';

/**
 * What a chapter's story code can do in the world.
 * The world scene gives this to every chapter, so chapters never touch the scene directly.
 */
export interface WorldApi {
  readonly scene: Phaser.Scene;
  readonly mapId: MapId;
  readonly map: WorldMap;
  readonly player: Player;
  readonly enemies: Enemy[];
  addEnemy(kind: EnemyKind, x: number, y: number): Enemy;
  /** damage an enemy, like a sword or a spell would */
  hit(enemy: Enemy, damage: number, fromX: number, fromY: number, opts?: HitOptions): void;
  /** give XP, with a small floating "+N XP" (at the player when no position is given) */
  giveXp(amount: number, x?: number, y?: number): void;
  toast(text: string): void;
  save(): void;
  /** show / hide people and things after a memory flag changed */
  refresh(): void;
  /** where a visible villager stands */
  npcAt(id: string): Point | null;
  setNpcHidden(id: string, hidden: boolean): void;
  /** start a conversation from code */
  talkTo(id: string): void;
  /** text story on a black screen, then `after` runs */
  cutscene(cards: string[], after?: () => void): void;
  /** fade out, do something (e.g. move the player), fade in */
  fade(during: () => void): void;
  goTo(map: MapId, entry: string): void;
  burst(x: number, y: number, color: number, count: number): void;
}

/** Story code of one chapter. Every hook is optional. */
export interface StoryHooks {
  /** a map was just built */
  create?(w: WorldApi): void;
  update?(w: WorldApi, delta: number): void;
  /** a conversation asked for something (runs after the conversation closes) */
  onEvent?(w: WorldApi, name: string): void;
  onEnemyKilled?(w: WorldApi, enemy: Enemy): void;
  /** the player casts a fishing line. Return true when something else happens instead. */
  onFish?(w: WorldApi, liquid: string): boolean;
  /** the player fainted. Return a text to replace the usual wake-up message. */
  onFainted?(w: WorldApi): string | void;
}
