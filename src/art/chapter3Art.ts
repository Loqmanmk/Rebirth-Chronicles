import Phaser from 'phaser';
import { GUILDS, type GuildId } from '../guilds/guilds';
import { disc, makeCharacter, rect, type Ctx } from './textures';

/**
 * Art for chapter 3: Lunaris City, the Hall of Destiny and the seven guilds.
 * Placeholder pixel art drawn in code, like the rest of the game.
 */

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

function pixels(ctx: Ctx, ox: number, oy: number, rows: string[], colors: Record<string, string>): void {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = colors[row[x]];
      if (color) rect(ctx, ox + x, oy + y, 1, 1, color);
    }
  });
}

/** 9x9 emblem of each guild ('x' = guild colour, 'l' = light) */
const EMBLEMS: Record<GuildId, string[]> = {
  arcane: [
    '....x....',
    '...xlx...',
    'xxxxlxxxx',
    '.xxllllx.',
    '..xllll..',
    '.xxlxxlx.',
    '.xx...xx.',
    'xx.....xx',
    '.........',
  ],
  vanguard: [
    'xxxxxxxxx',
    'xllllllxx',
    'xllxlllxx',
    'xlxxxllxx',
    'xllxlllxx',
    '.xllllxx.',
    '.xxllxxx.',
    '..xxxxx..',
    '....x....',
  ],
  shadow: [
    '.......xx',
    '......xlx',
    '.....xlx.',
    '....xlx..',
    '...xlx...',
    'x.xlx....',
    '.xxx.....',
    '.xx......',
    'x..x.....',
  ],
  spirit: [
    '......xxx',
    '....xxllx',
    '...xllllx',
    '..xllxllx',
    '.xllxllx.',
    '.xlxllx..',
    '.xxxxx...',
    'xx.......',
    'x........',
  ],
  crimson: [
    '.xxxxxxx.',
    'xlllllllx',
    'xxxxxxxxx',
    '...xlx...',
    '...xlx...',
    '...xlx...',
    '...xlx...',
    '...xlx...',
    '...xxx...',
  ],
  celestial: [
    'x...x...x',
    '.x..x..x.',
    '..xlllx..',
    '..lllll..',
    'xxlllllxx',
    '..lllll..',
    '..xlllx..',
    '.x..x..x.',
    'x...x...x',
  ],
  abyssal: [
    '..xxxxx..',
    '.xxxxxxx.',
    'xxlxxxlxx',
    'xllxxxllx',
    'xxxxxxxxx',
    '.xxx.xxx.',
    '..xxxxx..',
    '..x.x.x..',
    '.........',
  ],
};

function makeEmblems(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('guild_icons', 9 * GUILDS.length, 9)!;
  const ctx = tex.getContext();
  GUILDS.forEach((g, i) => {
    pixels(ctx, i * 9, 0, EMBLEMS[g.id], { x: hex(g.color), l: '#fff4d6' });
    tex.add(g.id, 0, i * 9, 0, 9, 9);
  });
  tex.refresh();
}

/** A pavilion in the guild's colours, with its emblem on a banner. */
function makeTent(scene: Phaser.Scene, id: GuildId, color: number, dark: number): void {
  const tex = scene.textures.createCanvas(`tent_${id}`, 48, 44)!;
  const ctx = tex.getContext();
  const c = hex(color);
  const d = hex(dark);
  disc(ctx, 24, 41, 22, 3, 'rgba(0,0,0,0.22)');
  // cloth, striped
  for (let y = 10; y < 42; y++) {
    const half = Math.min(22, 6 + Math.floor((y - 10) * 0.8));
    for (let x = 24 - half; x < 24 + half; x++) {
      rect(ctx, x, y, 1, 1, Math.floor((x - 24 + 40) / 5) % 2 ? c : d);
    }
  }
  // dark doorway
  rect(ctx, 19, 28, 10, 14, '#1a1420');
  rect(ctx, 18, 27, 12, 1, d);
  // pole and pennant
  rect(ctx, 23, 0, 2, 12, '#6b4423');
  rect(ctx, 25, 1, 8, 5, c);
  // emblem
  pixels(ctx, 6, 18, EMBLEMS[id], { x: '#fff4d6', l: d });
  tex.refresh();
}

function makeDestinyHall(scene: Phaser.Scene): void {
  const W = 112;
  const H = 96;
  const tex = scene.textures.createCanvas('destiny_hall', W, H)!;
  const ctx = tex.getContext();
  // steps
  rect(ctx, 30, 88, 52, 8, '#bcb8b2');
  rect(ctx, 34, 84, 44, 4, '#cdc9c3');
  // body
  rect(ctx, 6, 38, W - 12, 50, '#ece6da');
  rect(ctx, 6, 38, W - 12, 3, '#d8d2c4');
  // columns
  for (const x of [12, 26, 78, 92]) {
    rect(ctx, x, 42, 8, 44, '#fffaf0');
    rect(ctx, x + 6, 42, 2, 44, '#d8d2c4');
    rect(ctx, x - 1, 40, 10, 3, '#d8d2c4');
  }
  // golden dome
  disc(ctx, W / 2, 30, 30, 22, '#c9a64a');
  disc(ctx, W / 2 - 6, 24, 18, 13, '#e8c84a');
  disc(ctx, W / 2 - 10, 18, 7, 5, '#fff0a8');
  rect(ctx, 6, 30, W - 12, 10, '#ece6da');
  rect(ctx, 4, 36, W - 8, 3, '#c9a64a');
  rect(ctx, W / 2 - 1, 0, 2, 8, '#c9a64a');
  disc(ctx, W / 2, 2, 2.5, 2.5, '#fff0a8');
  // seven coloured windows
  GUILDS.forEach((g, i) => {
    const x = 34 + i * 6;
    rect(ctx, x, 46, 4, 7, '#4a3f30');
    rect(ctx, x + 1, 47, 2, 5, hex(g.color));
  });
  // great door
  rect(ctx, W / 2 - 9, 60, 18, 26, '#7a5a20');
  disc(ctx, W / 2, 60, 9, 6, '#7a5a20');
  rect(ctx, W / 2 - 7, 60, 14, 26, '#c9a64a');
  disc(ctx, W / 2, 60, 7, 4, '#c9a64a');
  rect(ctx, W / 2, 56, 1, 30, '#7a5a20');
  tex.refresh();
}

function makeBoards(scene: Phaser.Scene): void {
  for (const [key, paper] of [['board', '#f4ecd8'], ['ranking', '#e8d8b0']] as const) {
    const tex = scene.textures.createCanvas(key, 26, 28)!;
    const ctx = tex.getContext();
    rect(ctx, 3, 14, 2, 14, '#6b4423');
    rect(ctx, 21, 14, 2, 14, '#6b4423');
    rect(ctx, 0, 0, 26, 18, '#6b4423');
    rect(ctx, 1, 1, 24, 16, '#8a5a3a');
    if (key === 'board') {
      rect(ctx, 3, 3, 8, 6, paper);
      rect(ctx, 13, 2, 9, 7, paper);
      rect(ctx, 4, 10, 9, 6, paper);
      rect(ctx, 15, 10, 7, 6, paper);
      for (const [x, y] of [[7, 3], [17, 2], [8, 10], [18, 10]]) rect(ctx, x, y, 1, 1, '#e0404a');
    } else {
      rect(ctx, 3, 2, 20, 14, paper);
      rect(ctx, 5, 4, 12, 1, '#c9a64a');
      for (let i = 0; i < 4; i++) rect(ctx, 5, 7 + i * 2, 14 - i * 2, 1, '#6b4423');
    }
    tex.refresh();
  }
}

function makeBrazier(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('brazier', 24, 22)!;
  const ctx = tex.getContext();
  for (const [ox, tall] of [[0, 0], [12, 1]] as const) {
    rect(ctx, ox + 5, 15, 2, 7, '#5d5e70');
    rect(ctx, ox + 2, 12, 8, 4, '#77788a');
    rect(ctx, ox + 1, 11, 10, 2, '#9a9bab');
    // white flame, tinted in game with the guild colour
    disc(ctx, ox + 6, 7 - tall, 3.5, 4.5 + tall, '#d8d8d8');
    disc(ctx, ox + 6, 8 - tall, 2, 2.5, '#ffffff');
  }
  tex.add('a', 0, 0, 0, 12, 22);
  tex.add('b', 0, 12, 0, 12, 22);
  tex.refresh();
  scene.anims.create({
    key: 'brazier-burn',
    frames: [{ key: 'brazier', frame: 'a' }, { key: 'brazier', frame: 'b' }],
    frameRate: 5,
    repeat: -1,
  });

  // the Oracle's altar
  const alt = scene.textures.createCanvas('altar', 32, 16)!;
  const a = alt.getContext();
  rect(a, 0, 6, 32, 10, '#bcb8b2');
  rect(a, 0, 6, 32, 2, '#ece6da');
  rect(a, 4, 9, 24, 1, '#c9a64a');
  rect(a, 2, 14, 28, 2, '#8d8778');
  alt.refresh();
}

/** One expanding ring used by guild techniques (white, tinted in game). */
function makeRing(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('ring', 64, 64)!;
  const ctx = tex.getContext();
  disc(ctx, 32, 32, 31, 31, 'rgba(255,255,255,0.9)');
  disc(ctx, 32, 32, 27, 27, 'rgba(255,255,255,0.25)');
  ctx.globalCompositeOperation = 'destination-out';
  disc(ctx, 32, 32, 20, 20, '#000');
  ctx.globalCompositeOperation = 'source-over';
  tex.refresh();
}

export function createChapter3Textures(scene: Phaser.Scene): void {
  makeEmblems(scene);
  for (const g of GUILDS) makeTent(scene, g.id, g.color, g.dark);
  makeDestinyHall(scene);
  makeBoards(scene);
  makeBrazier(scene);
  makeRing(scene);

  const skin = '#f2c9a0';
  const tan = '#d8a070';
  const envoy = (id: GuildId, hair: string, s: string, tunic: string, dark: string, pants: string) =>
    makeCharacter(scene, `envoy_${id}`, { hair, skin: s, tunic, tunicDark: dark, pants }, true);
  envoy('arcane', '#2a2a3a', skin, '#7a5ad0', '#4a3480', '#4a3480');
  envoy('vanguard', '#8a6a4a', tan, '#8a8f9c', '#5a5f6c', '#4a4f5c');
  envoy('shadow', '#1a1a28', '#c8b8a8', '#2a2a3a', '#1a1a28', '#1a1a28');
  envoy('spirit', '#7ac088', skin, '#4fa860', '#2f6a3a', '#5a4632');
  envoy('crimson', '#3a2418', tan, '#c84a2a', '#7a2a18', '#3a3340');
  envoy('celestial', '#f0e0a0', skin, '#f4ecd8', '#e8c84a', '#e8c84a');
  envoy('abyssal', '#4a1040', '#b8a8c0', '#4a1040', '#2a0828', '#2a0828');
  makeCharacter(scene, 'npc_oracle', {
    hair: '#fff4d6', skin: '#e8d8c8', tunic: '#fff4d6', tunicDark: '#c9a64a', pants: '#c9a64a',
  }, true);
  makeCharacter(scene, 'npc_guard', {
    hair: '#5a4632', skin: tan, tunic: '#4058a0', tunicDark: '#2f3f73', pants: '#3a3340',
  }, true);
}
