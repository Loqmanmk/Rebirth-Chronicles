import type { MapId, NpcSpawn, Point } from './types';

/**
 * Waystones: touch one to wake it, then travel instantly between all the stones you woke.
 * Each map with a stone gets the stone (a static NPC) and an arrival point called 'waystone'.
 */

export interface Waystone {
  map: MapId;
  name: string;
  /** tile of the stone */
  tx: number;
  ty: number;
}

export const WAYSTONES: Waystone[] = [
  { map: 'village', name: 'Willowbrook', tx: 28, ty: 20 },
  { map: 'homestead', name: 'Your Homestead', tx: 28, ty: 12 },
  { map: 'academy', name: 'Lunaris Academy', tx: 24, ty: 26 },
  { map: 'lunaris', name: 'Lunaris City', tx: 33, ty: 25 },
  { map: 'crossroads', name: 'The Crossroads', tx: 29, ty: 18 },
  { map: 'eldra', name: 'Eldra Woods', tx: 41, ty: 26 },
  { map: 'drake', name: 'Drake Peaks', tx: 5, ty: 38 },
];

const T = 16;

/** The stone and its arrival point for a map (or nothing if the map has no stone). */
export function waystoneFor(map: MapId): { npc: NpcSpawn; entry: Point } | null {
  const w = WAYSTONES.find((s) => s.map === map);
  if (!w) return null;
  return {
    npc: {
      id: `waystone_${map}`,
      key: 'waystone',
      frame: 'dormant',
      frameIf: { flag: `way_${map}`, frame: 'active' },
      x: w.tx * T + T / 2,
      y: (w.ty + 1) * T,
      static: true,
      solid: { w: 12, h: 6 },
    },
    entry: { x: w.tx * T + T / 2, y: (w.ty + 2) * T + 4 },
  };
}
