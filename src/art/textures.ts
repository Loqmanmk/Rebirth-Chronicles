import Phaser from 'phaser';
import { SPELLS } from '../magic/spells';

/**
 * All art is drawn in code for now (placeholder pixel art).
 * Later we can replace any texture key with a real image file
 * without touching the rest of the game.
 */

export const TILE = 16;

export const Tile = {
  GRASS: 0,
  GRASS_TUFT: 1,
  GRASS_FLOWER: 2,
  PATH: 3,
  WATER: 4,
  SOIL: 5,
  COBBLE: 6,
  STONE_FLOOR: 7,
  WALL: 8,
  SAND: 9,
  FOREST: 10,
  FOREST_FERN: 11,
  ROCK: 12,
  ASH: 13,
  LAVA: 14,
  DIRT: 15,
  VOID: 16,
  ABYSS: 17,
  ABYSS_CRACK: 18,
  SKY: 19,
  CLOUD: 20,
} as const;

/** tiles nobody can walk on */
export const SOLID_TILES = [Tile.WATER, Tile.WALL, Tile.LAVA, Tile.VOID, Tile.SKY];

const TILE_COUNT = 21;

export type Ctx = CanvasRenderingContext2D;

/** Small seeded random generator so the art looks the same every run. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Pixel-perfect filled ellipse (no anti-aliasing). */
export function disc(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, color: string): void {
  ctx.fillStyle = color;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) ctx.fillRect(x, y, 1, 1);
    }
  }
}

export function speckle(ctx: Ctx, rng: () => number, ox: number, colors: string[], count: number): void {
  for (let i = 0; i < count; i++) {
    const x = ox + Math.floor(rng() * TILE);
    const y = Math.floor(rng() * TILE);
    rect(ctx, x, y, 1, 1, colors[Math.floor(rng() * colors.length)]);
  }
}

// ---------------------------------------------------------------- tiles

function makeTiles(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('tiles', TILE * TILE_COUNT, TILE)!;
  const ctx = tex.getContext();
  const rng = makeRng(7);

  const grass = (index: number) => {
    const ox = index * TILE;
    rect(ctx, ox, 0, TILE, TILE, '#5fa84a');
    speckle(ctx, rng, ox, ['#6dba55', '#549c41'], 16);
    return ox;
  };

  grass(Tile.GRASS);

  let ox = grass(Tile.GRASS_TUFT);
  for (const [x, y] of [[3, 4], [10, 9], [6, 12]]) {
    rect(ctx, ox + x, y, 1, 3, '#3f8336');
    rect(ctx, ox + x + 2, y, 1, 3, '#3f8336');
    rect(ctx, ox + x + 1, y + 1, 1, 2, '#4a9340');
  }

  ox = grass(Tile.GRASS_FLOWER);
  const petals = ['#ffffff', '#ffd94a', '#ff9ac1'];
  [[4, 4], [11, 7], [6, 12]].forEach(([x, y], i) => {
    rect(ctx, ox + x - 1, y, 3, 1, petals[i]);
    rect(ctx, ox + x, y - 1, 1, 3, petals[i]);
    rect(ctx, ox + x, y, 1, 1, '#e8a020');
  });

  ox = Tile.PATH * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#c9a66b');
  speckle(ctx, rng, ox, ['#b8935a', '#d8b97f', '#bb9860'], 22);

  ox = Tile.WATER * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#3f8fd0');
  rect(ctx, ox + 2, 3, 5, 1, '#6fb4e8');
  rect(ctx, ox + 9, 8, 5, 1, '#6fb4e8');
  rect(ctx, ox + 3, 12, 4, 1, '#6fb4e8');
  rect(ctx, ox + 10, 2, 3, 1, '#3379b5');
  rect(ctx, ox + 1, 8, 4, 1, '#3379b5');
  rect(ctx, ox + 9, 13, 4, 1, '#3379b5');

  ox = Tile.SOIL * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#8a5a3a');
  for (let y = 2; y < TILE; y += 4) rect(ctx, ox, y, TILE, 1, '#734729');
  for (const [x, y] of [[3, 4], [11, 4], [7, 8], [3, 12], [11, 12]]) {
    rect(ctx, ox + x, y, 1, 2, '#58a840');
    rect(ctx, ox + x - 1, y, 3, 1, '#6cc050');
  }

  // academy paving stones
  ox = Tile.COBBLE * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#a8a4a0');
  for (const [x, y, w, h] of [[0, 0, 8, 5], [8, 0, 8, 5], [0, 6, 5, 4], [6, 6, 10, 4], [0, 11, 9, 5], [10, 11, 6, 5]]) {
    rect(ctx, ox + x, y, w - 1, h - 1, '#bcb8b2');
    rect(ctx, ox + x, y, w - 1, 1, '#cdc9c3');
  }

  // dungeon floor
  ox = Tile.STONE_FLOOR * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#4a4658');
  rect(ctx, ox, 0, TILE, 1, '#3c3948');
  rect(ctx, ox, 0, 1, TILE, '#3c3948');
  rect(ctx, ox + 8, 8, 8, 1, '#3c3948');
  rect(ctx, ox + 8, 8, 1, 8, '#3c3948');
  speckle(ctx, rng, ox, ['#55516a', '#423f52'], 14);

  // dungeon wall (solid)
  ox = Tile.WALL * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#2a2734');
  for (let y = 0; y < TILE; y += 4) {
    const shift = (y / 4) % 2 === 0 ? 0 : 4;
    rect(ctx, ox, y, TILE, 1, '#1d1b25');
    for (let x = shift; x < TILE; x += 8) rect(ctx, ox + x, y, 1, 4, '#1d1b25');
    rect(ctx, ox + shift + 2, y + 1, 3, 1, '#35323f');
  }

  // forest floor (Eldra Woods)
  ox = Tile.FOREST * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#2f6a3a');
  speckle(ctx, rng, ox, ['#3a7a44', '#285c32', '#356f3e'], 22);
  ox = Tile.FOREST_FERN * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#2f6a3a');
  speckle(ctx, rng, ox, ['#3a7a44', '#285c32'], 14);
  for (const [x, y] of [[4, 5], [11, 10]]) {
    rect(ctx, ox + x, y, 1, 4, '#4f9a5a');
    rect(ctx, ox + x - 2, y + 1, 2, 1, '#4f9a5a');
    rect(ctx, ox + x + 1, y + 2, 2, 1, '#4f9a5a');
    rect(ctx, ox + x - 2, y + 3, 2, 1, '#4f9a5a');
  }

  // mountain rock and ash (Drake Peaks)
  ox = Tile.ROCK * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#6d6070');
  speckle(ctx, rng, ox, ['#7a6c7c', '#5d5262', '#685a6a'], 24);
  rect(ctx, ox + 3, 6, 5, 1, '#4f4554');
  rect(ctx, ox + 9, 12, 4, 1, '#4f4554');
  ox = Tile.ASH * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#4a4048');
  speckle(ctx, rng, ox, ['#3c343a', '#585058', '#7a3a2a'], 20);

  // lava (solid, like water)
  ox = Tile.LAVA * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#c8401a');
  rect(ctx, ox + 2, 3, 6, 2, '#ff9a30');
  rect(ctx, ox + 9, 9, 5, 2, '#ff9a30');
  rect(ctx, ox + 4, 12, 3, 1, '#ffd860');
  rect(ctx, ox + 11, 2, 3, 1, '#8a2a10');

  // dirt road (Wildlands)
  ox = Tile.DIRT * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#8a6a48');
  speckle(ctx, rng, ox, ['#7a5c3e', '#9a7a56', '#6e5236'], 24);

  // the void of the Abyss (solid): darkness with a few far stars
  ox = Tile.VOID * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#07050c');
  speckle(ctx, rng, ox, ['#1a1030', '#120a22'], 10);
  rect(ctx, ox + 4, 5, 1, 1, '#8a7aa0');
  rect(ctx, ox + 11, 12, 1, 1, '#5a4a70');

  // Abyss stone floor, and a cracked variant glowing purple
  ox = Tile.ABYSS * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#2a2038');
  speckle(ctx, rng, ox, ['#342848', '#221a2e', '#2e2440'], 18);
  rect(ctx, ox, 0, TILE, 1, '#1e1628');
  ox = Tile.ABYSS_CRACK * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#2a2038');
  speckle(ctx, rng, ox, ['#342848', '#221a2e'], 12);
  for (const [x, y] of [[3, 2], [4, 3], [5, 4], [5, 5], [6, 6], [8, 7], [9, 8], [11, 9], [12, 11]]) {
    rect(ctx, ox + x, y, 1, 1, '#a040e0');
  }

  // open sky (solid): blue with a wisp of cloud
  ox = Tile.SKY * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#7ab8f0');
  speckle(ctx, rng, ox, ['#86c2f4', '#70aee8'], 10);
  rect(ctx, ox + 3, 6, 6, 1, '#c8e4fc');
  rect(ctx, ox + 5, 5, 3, 1, '#c8e4fc');

  // walkable cloud bridges and island edges
  ox = Tile.CLOUD * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#eef6ff');
  speckle(ctx, rng, ox, ['#ffffff', '#dce8f8', '#e4eefc'], 22);

  // training-yard sand
  ox = Tile.SAND * TILE;
  rect(ctx, ox, 0, TILE, TILE, '#dcc48e');
  speckle(ctx, rng, ox, ['#cfb67e', '#e8d4a2', '#c8ad74'], 24);

  tex.refresh();
}

// -------------------------------------------------------------- objects

function makeTree(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('tree', 32, 40)!;
  const ctx = tex.getContext();
  disc(ctx, 16, 37, 9, 2.5, 'rgba(0,0,0,0.22)');
  rect(ctx, 13, 26, 6, 12, '#6b4423');
  rect(ctx, 17, 26, 2, 12, '#523218');
  disc(ctx, 16, 15, 14, 13, '#2c6a31');
  disc(ctx, 14, 13, 11, 10, '#3a873e');
  disc(ctx, 11, 10, 6, 5, '#52a651');
  rect(ctx, 20, 18, 2, 1, '#52a651');
  rect(ctx, 8, 19, 2, 1, '#245a29');
  tex.refresh();
}

function makeBush(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('bush', 16, 12)!;
  const ctx = tex.getContext();
  disc(ctx, 8, 7, 7.5, 5, '#2f7435');
  disc(ctx, 7, 6, 5, 3.5, '#439645');
  rect(ctx, 4, 4, 1, 1, '#e0484a');
  rect(ctx, 10, 6, 1, 1, '#e0484a');
  tex.refresh();
}

function makeRock(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('rock', 16, 12)!;
  const ctx = tex.getContext();
  disc(ctx, 8, 7, 7, 4.5, '#77788a');
  disc(ctx, 7, 6, 5, 3, '#9a9bab');
  rect(ctx, 5, 4, 2, 1, '#bfc0cc');
  tex.refresh();
}

export function makeHouse(scene: Phaser.Scene, key: string, roof: string, roofDark: string): void {
  const tex = scene.textures.createCanvas(key, 64, 64)!;
  const ctx = tex.getContext();

  // walls
  rect(ctx, 4, 28, 56, 34, '#e8d8b0');
  rect(ctx, 4, 58, 56, 4, '#9a8f7c'); // stone base
  for (const x of [4, 22, 39, 57]) rect(ctx, x, 28, 3, 30, '#7a5230'); // timber
  rect(ctx, 4, 28, 56, 2, '#7a5230');

  // chimney
  rect(ctx, 44, 2, 7, 12, '#8c8c98');
  rect(ctx, 43, 1, 9, 2, '#6d6d7a');

  // roof
  for (let y = 5; y < 31; y++) {
    const inset = Math.max(0, Math.floor((17 - (y - 5)) / 1.4));
    const dark = (y - 5) % 5 === 4;
    rect(ctx, inset, y, 64 - inset * 2, 1, dark ? roofDark : roof);
  }
  rect(ctx, 0, 30, 64, 2, roofDark);

  // door
  rect(ctx, 26, 42, 12, 20, '#4a2f18');
  rect(ctx, 27, 43, 10, 19, '#6b4423');
  rect(ctx, 35, 52, 1, 2, '#f0c040');

  // windows
  for (const x of [8, 44]) {
    rect(ctx, x, 38, 12, 12, '#4a2f18');
    rect(ctx, x + 1, 39, 10, 10, '#9fd3f0');
    rect(ctx, x + 5, 39, 2, 10, '#4a2f18');
    rect(ctx, x + 1, 43, 10, 2, '#4a2f18');
    rect(ctx, x + 2, 40, 2, 2, '#d6f0ff');
  }
  tex.refresh();
}

function makeWell(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('well', 28, 34)!;
  const ctx = tex.getContext();
  disc(ctx, 14, 30, 13, 3.5, 'rgba(0,0,0,0.22)');
  // posts + roof
  rect(ctx, 3, 6, 2, 18, '#6b4423');
  rect(ctx, 23, 6, 2, 18, '#6b4423');
  // stone ring
  disc(ctx, 14, 23, 12, 7, '#77788a');
  rect(ctx, 2, 23, 24, 5, '#77788a');
  disc(ctx, 14, 28, 12, 4, '#63647a');
  disc(ctx, 14, 22, 10, 5, '#9a9bab');
  disc(ctx, 14, 22, 8, 3.5, '#2d6fa8');
  rect(ctx, 11, 21, 4, 1, '#6fb4e8');
  // roof
  for (let y = 0; y < 7; y++) rect(ctx, 7 - y, y, 14 + y * 2, 1, y % 3 === 2 ? '#7c2f2f' : '#a84040');
  tex.refresh();
}

function makeFences(scene: Phaser.Scene): void {
  let tex = scene.textures.createCanvas('fence_h', 16, 16)!;
  let ctx = tex.getContext();
  rect(ctx, 0, 6, 16, 2, '#a87a48');
  rect(ctx, 0, 11, 16, 2, '#a87a48');
  rect(ctx, 0, 7, 16, 1, '#86602f');
  rect(ctx, 0, 12, 16, 1, '#86602f');
  rect(ctx, 6, 3, 3, 13, '#8a6234');
  rect(ctx, 6, 3, 3, 1, '#c09058');
  tex.refresh();

  tex = scene.textures.createCanvas('fence_v', 16, 16)!;
  ctx = tex.getContext();
  rect(ctx, 7, 0, 2, 16, '#a87a48');
  rect(ctx, 8, 0, 1, 16, '#86602f');
  rect(ctx, 6, 3, 4, 13, '#8a6234');
  rect(ctx, 6, 3, 4, 1, '#c09058');
  tex.refresh();
}

function makeSign(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('sign', 16, 18)!;
  const ctx = tex.getContext();
  rect(ctx, 7, 8, 2, 10, '#6b4423');
  rect(ctx, 1, 2, 14, 8, '#6b4423');
  rect(ctx, 2, 3, 12, 6, '#c9a66b');
  rect(ctx, 4, 5, 8, 1, '#6b4423');
  rect(ctx, 4, 7, 5, 1, '#6b4423');
  tex.refresh();
}

// ----------------------------------------------------------- characters

export interface CharacterPalette {
  hair: string;
  skin: string;
  tunic: string;
  tunicDark: string;
  pants: string;
}

const OUTLINE = '#2a1c14';
const EYE = '#2b2b3a';
const BOOTS = '#3a2a1e';
const BELT = '#4a3020';

/** Lighter (amount > 0) or darker (amount < 0) version of a #rrggbb colour. */
export function shade(color: string, amount: number): string {
  const n = parseInt(color.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(amount > 0 ? v + (255 - v) * amount : v * (1 + amount))));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

/** Front and back views are symmetric: write the left 8 pixels, the right side is mirrored. */
const mirror = (half: string) => half + half.split('').reverse().join('');

/*
 * Character sprites, 16 pixels wide (16 tall for children, 18 for teens and adults).
 * Letters: o outline · h hair · H hair highlight · s skin · S skin shadow · e eye
 *          t tunic · T tunic highlight · d tunic fold · n hand · b belt
 *          p pants · P pants shadow · k boots · . transparent
 */
const HEAD_DOWN = [
  '........', '.....ooo', '....ohHH', '...ohHhh', '...ohhhh', '...ohsss', '...osess', '....oSss',
].map(mirror);
const HEAD_UP = [
  '........', '.....ooo', '....ohhh', '...ohHhh', '...ohhHh', '...ohhhh', '...ohhhh', '....ohhh',
].map(mirror);
const HEAD_SIDE = [
  '................',
  '.....oooooo.....',
  '....ohHHhhho....',
  '...ohHhhhhhho...',
  '...ohhhhhhhho...',
  '...ohhhhsssso...',
  '...ohhhsssesso..',
  '....ohhSsssso...',
];

/** body rows; the 2nd and 5th rows are repeated for taller characters */
const BODY_FRONT = ['....oTtt', '...ottdt', '...ntttt', '...nbbbb', '....oppp', '....opPo'].map(mirror);
const BODY_SIDE = [
  '.....oTttto.....',
  '....otttttto....',
  '....ottdtnto....',
  '....obbbbbbo....',
  '.....oppppo.....',
  '.....oppPpo.....',
];

const LEGS = {
  front: {
    '0': ['....okko', '.....oo.'].map(mirror),
    A: ['....okko.oo.....', '.....oo.........'],
    B: ['.....oo.okko....', '.........oo.....'],
  },
  side: {
    '0': ['.....okkkko.....', '......oooo......'],
    A: ['....okko.okko...', '....oo....oo....'],
    B: ['......okkko.....', '......ooo.......'],
  },
};

export const CHARACTER_FRAMES = [
  'down0', 'downA', 'downB',
  'up0', 'upA', 'upB',
  'side0', 'sideA', 'sideB',
] as const;

/** Hair styles the player can choose (0 is the default short hair). */
export const HAIR_STYLES = ['Short', 'Long', 'Ponytail', 'Spiky'] as const;

/** Draw a hair style over the base sprite, then outline the new hair. */
function styleHair(rows: string[], dir: 'down' | 'up' | 'side', style: number, adult: boolean): string[] {
  if (!style) return rows;
  const g = rows.map((r) => r.split(''));
  /** put hair here, but only over empty space or outline (unless `any`) */
  const put = (x: number, y: number, c = 'h', any = false) => {
    if (!g[y] || x < 0 || x > 15) return;
    if (any || g[y][x] === '.' || g[y][x] === 'o') g[y][x] = c;
  };
  const bottom = adult ? 11 : 10;

  if (style === 1) {
    // long: down to the shoulders, or down the back
    if (dir === 'down') {
      for (let y = 5; y <= bottom; y++) {
        put(3, y);
        put(12, y);
      }
    } else if (dir === 'up') {
      for (let y = 7; y <= bottom; y++) for (let x = 4; x <= 11; x++) put(x, y, 'h', true);
    } else {
      for (let y = 5; y <= bottom; y++) {
        put(3, y);
        put(4, y);
      }
    }
  }
  if (style === 2) {
    // ponytail: a knot on top, a tail behind
    if (dir === 'side') {
      for (const [x, y] of [[2, 3], [1, 4], [2, 4], [1, 5], [2, 5], [1, 6], [2, 7]]) put(x, y);
    } else if (dir === 'up') {
      for (let y = 7; y <= bottom - 1; y++) {
        put(7, y, 'h', true);
        put(8, y, 'h', true);
      }
    } else {
      put(7, 0, 'h');
      put(8, 0, 'H');
    }
  }
  if (style === 3) {
    // spiky
    for (const x of dir === 'side' ? [5, 7, 9, 11] : [4, 6, 9, 11]) {
      put(x, 0);
      put(x, 1, 'h', true);
    }
  }

  // outline the new hair
  const outline: [number, number][] = [];
  g.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c !== '.') return;
      const near = [g[y - 1]?.[x], g[y + 1]?.[x], row[x - 1], row[x + 1]];
      if (near.some((n) => n === 'h' || n === 'H')) outline.push([x, y]);
    }),
  );
  for (const [x, y] of outline) g[y][x] = 'o';
  return g.map((r) => r.join(''));
}

function characterRows(dir: 'down' | 'up' | 'side', step: '0' | 'A' | 'B', adult: boolean): string[] {
  const head = dir === 'down' ? HEAD_DOWN : dir === 'up' ? HEAD_UP : HEAD_SIDE;
  const b = dir === 'side' ? BODY_SIDE : BODY_FRONT;
  // taller characters: the same sprite with a longer body
  const body = adult ? [b[0], b[1], b[1], b[2], b[3], b[4], b[4], b[5]] : b;
  const legs = LEGS[dir === 'side' ? 'side' : 'front'][step];
  return [...head, ...body, ...legs];
}

/** Every character texture and how it was made (the 3D view builds a 3D body from it). */
export const CHARACTER_STYLES: Record<string, { palette: CharacterPalette; adult: boolean; hairStyle: number }> = {};

export function makeCharacter(
  scene: Phaser.Scene,
  key: string,
  palette: CharacterPalette,
  adult = false,
  hairStyle = 0,
): void {
  CHARACTER_STYLES[key] = { palette: { ...palette }, adult, hairStyle };
  const colors: Record<string, string> = {
    o: OUTLINE,
    h: palette.hair,
    H: shade(palette.hair, 0.3),
    s: palette.skin,
    S: shade(palette.skin, -0.15),
    n: palette.skin,
    e: EYE,
    t: palette.tunic,
    T: shade(palette.tunic, 0.2),
    d: palette.tunicDark,
    b: BELT,
    p: palette.pants,
    P: shade(palette.pants, -0.3),
    k: BOOTS,
  };
  const height = adult ? 18 : 16;
  const tex = scene.textures.createCanvas(key, 16 * CHARACTER_FRAMES.length, height)!;
  const ctx = tex.getContext();

  CHARACTER_FRAMES.forEach((frame, i) => {
    const dir = frame.slice(0, -1) as 'down' | 'up' | 'side';
    const step = frame.slice(-1) as '0' | 'A' | 'B';
    const rows = styleHair(characterRows(dir, step, adult), dir, hairStyle, adult);
    if (rows.length !== height) console.warn(`Sprite ${key} ${frame} has ${rows.length} rows`);
    rows.forEach((row, y) => {
      if (row.length !== 16) console.warn(`Sprite row has wrong length: "${row}"`);
      for (let x = 0; x < row.length; x++) {
        const color = colors[row[x]];
        if (color) rect(ctx, i * 16 + x, y, 1, 1, color);
      }
    });
    tex.add(frame, 0, i * 16, 0, 16, height);
  });
  tex.refresh();
}

/** Creates idle + walk animations for a character texture. */
export function makeCharacterAnims(scene: Phaser.Scene, key: string): void {
  for (const dir of ['down', 'up', 'side']) {
    scene.anims.create({
      key: `${key}-idle-${dir}`,
      frames: [{ key, frame: `${dir}0` }],
      frameRate: 1,
    });
    scene.anims.create({
      key: `${key}-walk-${dir}`,
      frames: [`${dir}A`, `${dir}0`, `${dir}B`, `${dir}0`].map((frame) => ({ key, frame })),
      frameRate: 8,
      repeat: -1,
    });
  }
}

// --------------------------------------------------------------- combat

function makeSlime(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('slime', 32, 12)!;
  const ctx = tex.getContext();
  const draw = (ox: number, squish: number) => {
    const cy = 7 + squish;
    const ry = 5 - squish;
    const rx = 6.5 + squish;
    disc(ctx, ox + 8, cy, rx + 1, ry + 1, '#1f5a3a');
    disc(ctx, ox + 8, cy, rx, ry, '#4fc878');
    disc(ctx, ox + 7, cy - 1, rx - 2.5, ry - 2, '#7be09a');
    rect(ctx, ox + 5, cy - 3, 2, 1, '#d8ffe4');
    rect(ctx, ox + 5, cy, 2, 2, '#16302a');
    rect(ctx, ox + 10, cy, 2, 2, '#16302a');
  };
  draw(0, 0);
  draw(16, 1);
  tex.add('a', 0, 0, 0, 16, 12);
  tex.add('b', 0, 16, 0, 16, 12);
  tex.refresh();

  scene.anims.create({
    key: 'slime-idle',
    frames: [{ key: 'slime', frame: 'a' }, { key: 'slime', frame: 'b' }],
    frameRate: 4,
    repeat: -1,
  });
}

/** Sword swing arc, pointing right. Rotated in game for other directions. */
function makeSlash(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('slash', 16, 20)!;
  const ctx = tex.getContext();
  disc(ctx, 5, 10, 10, 10, '#ffffff');
  ctx.globalCompositeOperation = 'destination-out';
  disc(ctx, 1, 10, 10, 10, '#000000');
  ctx.globalCompositeOperation = 'source-over';
  tex.refresh();
}

function makeSpark(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('spark', 2, 2)!;
  rect(tex.getContext(), 0, 0, 2, 2, '#ffffff');
  tex.refresh();
}

function makeHearts(scene: Phaser.Scene): void {
  const rows = [
    '.oo.oo.',
    'owrorro',
    'orrrrro',
    'orrrrro',
    '.orrro.',
    '..oro..',
    '...o...',
  ];
  const tex = scene.textures.createCanvas('heart', 14, 7)!;
  const ctx = tex.getContext();
  const palettes: Record<string, string>[] = [
    { o: '#2a1c14', r: '#e0404a', w: '#ffb0b4' },
    { o: '#2a1c14', r: '#4a3540', w: '#4a3540' },
  ];
  palettes.forEach((colors, i) => {
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const color = colors[row[x]];
        if (color) rect(ctx, i * 7 + x, y, 1, 1, color);
      }
    });
  });
  tex.add('full', 0, 0, 0, 7, 7);
  tex.add('empty', 0, 7, 0, 7, 7);
  tex.refresh();
}

// ---------------------------------------------------------------- magic

const ELEMENT_ICONS: Record<string, string[]> = {
  fire: [
    '....x....',
    '...xx....',
    '...xxx...',
    '..xxlx.x.',
    '.xxllxxx.',
    '.xllllxx.',
    '.xllllx..',
    '..xllx...',
    '...xx....',
  ],
  water: [
    '....x....',
    '....x....',
    '...xxx...',
    '...xxx...',
    '..xxxxx..',
    '.xxlxxxx.',
    '.xlxxxxx.',
    '.xxxxxxx.',
    '..xxxxx..',
  ],
  wind: [
    '.........',
    '...xxx...',
    '......x..',
    'xxxxxx...',
    '.........',
    'llllllll.',
    '........l',
    '..xxxxxx.',
    '.........',
  ],
  earth: [
    '.........',
    '....x....',
    '...xlx...',
    '...xxx...',
    '..xxxxx..',
    '..xxxlx..',
    '.xxxxxxx.',
    '.xxxxxxx.',
    'xxxxxxxxx',
  ],
  spirit: [
    '....x....',
    '....x....',
    '...xlx...',
    '..xlllx..',
    'xxlllllxx',
    '..xlllx..',
    '...xlx...',
    '....x....',
    '....x....',
  ],
};

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

/** One 9x9 icon per element, in the texture 'elements' (frame = spell id). */
function makeElementIcons(scene: Phaser.Scene): void {
  const ids = SPELLS.map((s) => s.id);
  const tex = scene.textures.createCanvas('elements', 9 * ids.length, 9)!;
  const ctx = tex.getContext();
  SPELLS.forEach((spell, i) => {
    const colors: Record<string, string> = { x: hex(spell.color), l: hex(spell.light) };
    ELEMENT_ICONS[spell.id].forEach((row, y) => {
      if (row.length !== 9) console.warn(`Icon row has wrong length: "${row}"`);
      for (let x = 0; x < row.length; x++) {
        const color = colors[row[x]];
        if (color) rect(ctx, i * 9 + x, y, 1, 1, color);
      }
    });
    tex.add(spell.id, 0, i * 9, 0, 9, 9);
  });
  tex.refresh();
}

function makeMagicObjects(scene: Phaser.Scene): void {
  // projectile (white, tinted in game)
  let tex = scene.textures.createCanvas('orb', 8, 8)!;
  let ctx = tex.getContext();
  disc(ctx, 4, 4, 4, 4, '#c8c8c8');
  disc(ctx, 4, 4, 2.5, 2.5, '#ffffff');
  tex.refresh();

  // earth spike
  tex = scene.textures.createCanvas('spike', 8, 12)!;
  ctx = tex.getContext();
  for (let y = 0; y < 12; y++) {
    const half = Math.floor(y / 3);
    rect(ctx, 4 - half - 1, y, half * 2 + 2, 1, '#8a6a40');
    rect(ctx, 4 - half - 1, y, 1 + Math.floor(half / 2), 1, '#c8a878');
  }
  tex.refresh();

  // stone pedestal that holds an element to learn
  tex = scene.textures.createCanvas('pedestal', 14, 10)!;
  ctx = tex.getContext();
  disc(ctx, 7, 7, 7, 3, '#5d5e70');
  rect(ctx, 3, 3, 8, 5, '#77788a');
  disc(ctx, 7, 3, 5, 2, '#9a9bab');
  rect(ctx, 5, 2, 3, 1, '#bfc0cc');
  tex.refresh();
}

function makeTarget(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('target', 16, 18)!;
  const ctx = tex.getContext();
  rect(ctx, 7, 10, 2, 8, '#6b4423');
  disc(ctx, 8, 7, 7, 7, '#d8b860');
  disc(ctx, 8, 7, 5.5, 5.5, '#c8403a');
  disc(ctx, 8, 7, 3.5, 3.5, '#f4ecd8');
  disc(ctx, 8, 7, 1.5, 1.5, '#c8403a');
  tex.refresh();
}

// ------------------------------------------------------------------ all

export function createAllTextures(scene: Phaser.Scene): void {
  makeTiles(scene);
  makeTree(scene);
  makeBush(scene);
  makeRock(scene);
  makeHouse(scene, 'house_red', '#b84a3c', '#8c3229');
  makeHouse(scene, 'house_blue', '#4a6fb8', '#34508c');
  makeHouse(scene, 'house_green', '#4f9a5a', '#39733f');
  makeWell(scene);
  makeFences(scene);
  makeSign(scene);
  makeSlime(scene);
  makeSlash(scene);
  makeSpark(scene);
  makeHearts(scene);
  makeElementIcons(scene);
  makeMagicObjects(scene);
  makeTarget(scene);

  const skin = '#f2c9a0';
  makeCharacter(scene, 'player', {
    hair: '#6b4226', skin, tunic: '#3f7fbf', tunicDark: '#2f5f93', pants: '#5a4632',
  });
  makeCharacter(scene, 'npc_mother', {
    hair: '#a0522d', skin, tunic: '#b84a62', tunicDark: '#8c3349', pants: '#8c3349',
  }, true);
  makeCharacter(scene, 'npc_father', {
    hair: '#3b2a1a', skin: '#e0b088', tunic: '#4a7a3a', tunicDark: '#365a2a', pants: '#4a3a2a',
  }, true);
  makeCharacter(scene, 'npc_elder', {
    hair: '#cfcfd6', skin, tunic: '#6a4a8a', tunicDark: '#4d3566', pants: '#4d3566',
  }, true);
  makeCharacter(scene, 'npc_villager', {
    hair: '#e0b040', skin, tunic: '#c9853a', tunicDark: '#9c6428', pants: '#5a4632',
  }, true);

  // the hero at later life stages (taller sprite)
  makeCharacter(scene, 'player_teen', {
    hair: '#6b4226', skin, tunic: '#3f7fbf', tunicDark: '#2f5f93', pants: '#5a4632',
  }, true);
  makeCharacter(scene, 'player_adult', {
    hair: '#6b4226', skin, tunic: '#2f5f93', tunicDark: '#234a73', pants: '#3a3340',
  }, true);
  makeCharacter(scene, 'player_master', {
    hair: '#8a8a94', skin, tunic: '#e8e0d0', tunicDark: '#c9a64a', pants: '#3a3340',
  }, true);

  for (const key of ['player', 'player_teen', 'player_adult', 'player_master']) {
    makeCharacterAnims(scene, key);
  }
}
