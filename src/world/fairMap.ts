import { TILE, Tile } from '../art/textures';
import { memory } from '../story/memory';
import { MapKit } from './mapKit';
import type { MapId, WorldMap } from './types';

/**
 * The Fairground: where friends play the mini-games (minigames/FriendGames.ts).
 * A football pitch, a race track all around it, and a pond.
 * It is not on the world map: you come here from the co-op menu (O), and the way out
 * leads back to the place you came from (memory flag 'fairBack').
 */

const W = 50;
const H = 46;

/** the football pitch, in pixels, and half the width of the goals */
export const PITCH = { left: 14 * TILE, right: 36 * TILE, top: 12 * TILE, bottom: 24 * TILE, goal: 30 };
export const PITCH_CENTER = { x: (PITCH.left + PITCH.right) / 2, y: (PITCH.top + PITCH.bottom) / 2 };

/** the race goes round in this order; the last one is the finish line. hx, hy: half sizes */
export const CHECKPOINTS = [
  { x: 656, y: 464, hx: 44, hy: 44 },
  { x: 656, y: 288, hx: 44, hy: 16 },
  { x: 656, y: 112, hx: 44, hy: 44 },
  { x: 400, y: 112, hx: 16, hy: 44 },
  { x: 144, y: 112, hx: 44, hy: 44 },
  { x: 144, y: 288, hx: 44, hy: 16 },
  { x: 144, y: 464, hx: 44, hy: 44 },
  { x: 400, y: 464, hx: 16, hy: 44 },
];
/** arrows that make you faster (angle: where they point) */
export const PADS = [
  { x: 520, y: 478, angle: 0 },
  { x: 670, y: 350, angle: -90 },
  { x: 560, y: 98, angle: 180 },
  { x: 230, y: 126, angle: 180 },
  { x: 130, y: 210, angle: 90 },
  { x: 158, y: 400, angle: 90 },
];
/** mud that makes you slower */
export const PUDDLES = [
  { x: 590, y: 450 },
  { x: 640, y: 215 },
  { x: 320, y: 98 },
  { x: 156, y: 330 },
  { x: 260, y: 478 },
];
export const START = [
  { x: 384, y: 444 },
  { x: 384, y: 472 },
];
/** two places on the shore of the pond, looking at the water (south) */
export const SHORE = [
  { x: 23 * TILE, y: 35 * TILE },
  { x: 27 * TILE, y: 35 * TILE },
];

export function buildFair(): WorldMap {
  const k = new MapKit(W, H, 7070, 'grass');

  // the track: a ring, 4 tiles wide
  k.fill(7, 5, 42, 30, Tile.DIRT);
  for (let y = 9; y <= 26; y++) for (let x = 11; x <= 38; x++) k.ground[y][x] = (x * 7 + y * 3) % 11 === 0 ? Tile.GRASS_FLOWER : Tile.GRASS;
  k.fill(14, 12, 35, 23, Tile.GRASS);
  k.reserve(5, 4, 44, 31);

  // the square, and the road you came by
  k.fill(0, 32, 41, 34, Tile.PATH);
  k.reserve(0, 30, 45, 35);

  // the pond
  for (let y = 36; y < 44; y++)
    for (let x = 10; x < 40; x++) if (((x + 0.5 - 25) / 9) ** 2 + ((y + 0.5 - 39.5) / 3.6) ** 2 <= 1) k.ground[y][x] = Tile.WATER;
  k.reserve(14, 35, 36, 44);

  // hay on the track
  for (const [tx, ty] of [[36, 27], [40, 25], [41, 15], [39, 10], [31, 7], [19, 6], [9, 10], [8, 16], [10, 22], [13, 28], [20, 28]])
    k.add({ key: 'hay', ...k.at(tx, ty), solid: { w: 15, h: 8 } });

  // goals (the picture starts at the bottom post)
  const goalY = PITCH_CENTER.y + PITCH.goal + 2;
  k.add({ key: 'goal_left', x: PITCH.left - 8, y: goalY });
  k.add({ key: 'goal_right', x: PITCH.right + 8, y: goalY });

  // flags, lamps, tents
  for (const [tx, ty] of [[24, 26], [24, 31], [12, 10], [37, 10], [12, 25], [37, 25]]) k.add({ key: 'fairflag', ...k.at(tx, ty), solid: { w: 4, h: 3 } });
  for (const [tx, ty] of [[14, 31], [35, 31], [17, 10], [32, 10], [17, 25], [32, 25]]) k.add({ key: 'lamp', ...k.at(tx, ty), solid: { w: 4, h: 3 } });
  k.add({ key: 'tent_crimson', x: 9 * TILE, y: 38 * TILE, solid: { w: 40, h: 16 } });
  k.add({ key: 'tent_celestial', x: 41 * TILE, y: 38 * TILE, solid: { w: 40, h: 16 } });
  k.reserve(6, 34, 12, 39);
  k.reserve(38, 34, 44, 39);

  k.scatterNature(0.04);

  const back = memory.get('fairBack');
  return {
    id: 'fair',
    name: 'The Fairground',
    region: 'Games for friends',
    width: W,
    height: H,
    ground: k.ground,
    objects: k.objects,
    npcs: [],
    enemies: [],
    shrines: [],
    entries: { square: { x: 25 * TILE, y: 33 * TILE + 8 } },
    exits: [{ x: 0, y: 31 * TILE, w: 6, h: 5 * TILE, to: typeof back === 'string' ? (back as MapId) : 'village', entry: 'waystone' }],
    music: 'village',
    faint: { map: 'fair', entry: 'square', text: 'You take a short nap in the grass.' },
  };
}
