import Phaser from 'phaser';
import { disc, makeCharacter, makeCharacterAnims, makeHouse, rect, type Ctx } from './textures';

/**
 * Art for chapter 2: the Lunaris Academy and the Undercroft beneath it.
 * Placeholder pixel art drawn in code, like the rest of the game.
 */

/** Draw a sprite from text rows. Each letter is looked up in `colors`. */
function pixels(ctx: Ctx, ox: number, oy: number, rows: string[], colors: Record<string, string>): void {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = colors[row[x]];
      if (color) rect(ctx, ox + x, oy + y, 1, 1, color);
    }
  });
}

// ------------------------------------------------------------ academy

function makeAcademyHall(scene: Phaser.Scene): void {
  const W = 128;
  const H = 96;
  const tex = scene.textures.createCanvas('academy_hall', W, H)!;
  const ctx = tex.getContext();

  // stone walls
  rect(ctx, 6, 40, W - 12, 54, '#d8d2c4');
  for (let y = 44; y < 90; y += 6) {
    const shift = ((y - 44) / 6) % 2 === 0 ? 0 : 6;
    rect(ctx, 6, y, W - 12, 1, '#bfb8a8');
    for (let x = 6 + shift; x < W - 6; x += 12) rect(ctx, x, y, 1, 6, '#bfb8a8');
  }
  rect(ctx, 6, 88, W - 12, 6, '#8d8778'); // base

  // two towers
  for (const tx of [0, W - 22]) {
    rect(ctx, tx, 22, 22, 72, '#cfc8b8');
    rect(ctx, tx, 22, 22, 2, '#a59e8e');
    rect(ctx, tx + 8, 40, 6, 10, '#3a4870');
    rect(ctx, tx + 8, 60, 6, 10, '#3a4870');
    // pointed blue roof
    for (let y = 0; y < 22; y++) {
      const half = Math.floor(y / 2) + 1;
      rect(ctx, tx + 11 - half, y, half * 2, 1, y % 4 === 3 ? '#2f3f73' : '#4058a0');
    }
  }

  // main roof
  for (let y = 18; y < 42; y++) {
    const inset = Math.max(22, 22 + Math.floor((24 - (y - 18)) * 0.9));
    rect(ctx, inset, y, W - inset * 2, 1, (y - 18) % 5 === 4 ? '#2f3f73' : '#4058a0');
  }
  rect(ctx, 20, 40, W - 40, 2, '#2f3f73');

  // big round window with the academy star
  disc(ctx, W / 2, 30, 6, 6, '#2f3f73');
  disc(ctx, W / 2, 30, 4.5, 4.5, '#ffd860');
  rect(ctx, W / 2 - 1, 26, 2, 8, '#fff4d6');
  rect(ctx, W / 2 - 4, 29, 8, 2, '#fff4d6');

  // windows
  for (const x of [30, 46, 74, 90]) {
    rect(ctx, x, 52, 8, 14, '#4a3f30');
    rect(ctx, x + 1, 53, 6, 12, '#7fb0e0');
    disc(ctx, x + 4, 53, 3, 2, '#7fb0e0');
    rect(ctx, x + 1, 58, 6, 1, '#4a3f30');
  }

  // great door
  rect(ctx, W / 2 - 10, 64, 20, 30, '#4a2f18');
  disc(ctx, W / 2, 64, 10, 6, '#4a2f18');
  rect(ctx, W / 2 - 8, 64, 16, 30, '#7a4a28');
  disc(ctx, W / 2, 64, 8, 5, '#7a4a28');
  rect(ctx, W / 2, 62, 1, 32, '#4a2f18');
  rect(ctx, W / 2 - 3, 78, 2, 2, '#f0c040');
  rect(ctx, W / 2 + 2, 78, 2, 2, '#f0c040');

  // banners
  for (const x of [16, W - 20]) {
    rect(ctx, x, 46, 4, 18, '#4058a0');
    rect(ctx, x + 1, 52, 2, 2, '#ffd860');
  }
  tex.refresh();
}

function makeFountain(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('fountain', 40, 32)!;
  const ctx = tex.getContext();
  disc(ctx, 20, 24, 19, 7.5, '#8d8778');
  disc(ctx, 20, 23, 17, 6.5, '#bcb8b2');
  disc(ctx, 20, 23, 14, 5, '#3f8fd0');
  rect(ctx, 10, 21, 6, 1, '#6fb4e8');
  rect(ctx, 24, 25, 7, 1, '#6fb4e8');
  rect(ctx, 18, 8, 4, 15, '#bcb8b2');
  disc(ctx, 20, 8, 6, 3, '#a8a4a0');
  disc(ctx, 20, 7, 4, 2, '#3f8fd0');
  rect(ctx, 19, 0, 2, 7, '#9fd3f0');
  rect(ctx, 14, 4, 1, 4, '#9fd3f0');
  rect(ctx, 25, 4, 1, 4, '#9fd3f0');
  tex.refresh();
}

function makeLamp(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('lamp', 8, 26)!;
  const ctx = tex.getContext();
  rect(ctx, 3, 8, 2, 18, '#3a3a48');
  rect(ctx, 2, 24, 4, 2, '#3a3a48');
  rect(ctx, 1, 2, 6, 7, '#3a3a48');
  rect(ctx, 2, 3, 4, 5, '#ffd860');
  rect(ctx, 3, 4, 2, 2, '#fff4d6');
  rect(ctx, 2, 0, 4, 2, '#3a3a48');
  tex.refresh();
}

function makeFlowerBed(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('flowerbed', 32, 14)!;
  const ctx = tex.getContext();
  rect(ctx, 0, 4, 32, 10, '#6b4423');
  rect(ctx, 1, 5, 30, 8, '#8a5a3a');
  const colors = ['#e0484a', '#ffd94a', '#c890ff', '#ffffff', '#ff9ac1'];
  for (let i = 0; i < 9; i++) {
    const x = 3 + i * 3;
    const y = 4 + (i % 2) * 3;
    rect(ctx, x, y + 2, 1, 3, '#3f8336');
    rect(ctx, x - 1, y, 3, 2, colors[i % colors.length]);
  }
  tex.refresh();
}

function makeRuins(scene: Phaser.Scene): void {
  // stairs going down into the Undercroft
  let tex = scene.textures.createCanvas('stairs_down', 32, 24)!;
  let ctx = tex.getContext();
  rect(ctx, 0, 0, 32, 24, '#6d6878');
  rect(ctx, 2, 2, 28, 22, '#1a1820');
  for (let i = 0; i < 5; i++) {
    rect(ctx, 3 + i, 3 + i * 4, 26 - i * 2, 3, i % 2 ? '#3c3948' : '#4a4658');
  }
  rect(ctx, 0, 0, 32, 2, '#8d8898');
  tex.refresh();

  // stairs going up (inside the dungeon)
  tex = scene.textures.createCanvas('stairs_up', 32, 24)!;
  ctx = tex.getContext();
  rect(ctx, 0, 0, 32, 24, '#2a2734');
  for (let i = 0; i < 5; i++) {
    rect(ctx, 2 + i * 2, 20 - i * 4, 28 - i * 4, 4, i % 2 ? '#6d6878' : '#8d8898');
  }
  rect(ctx, 12, 0, 8, 4, '#fff4d6');
  tex.refresh();

  // broken pillar
  tex = scene.textures.createCanvas('pillar', 14, 30)!;
  ctx = tex.getContext();
  disc(ctx, 7, 28, 7, 2, 'rgba(0,0,0,0.25)');
  rect(ctx, 1, 24, 12, 5, '#8d8898');
  rect(ctx, 3, 4, 8, 21, '#a8a4b0');
  rect(ctx, 3, 4, 2, 21, '#c8c4d0');
  rect(ctx, 9, 4, 2, 21, '#8d8898');
  rect(ctx, 2, 2, 10, 3, '#8d8898');
  rect(ctx, 4, 0, 4, 2, '#a8a4b0');
  tex.refresh();
}

// ------------------------------------------------------------ dungeon

function makeDungeonProps(scene: Phaser.Scene): void {
  // iron gate, two tiles tall, sealed with a rune
  let tex = scene.textures.createCanvas('gate', 16, 36)!;
  let ctx = tex.getContext();
  rect(ctx, 0, 0, 16, 36, '#2a2734');
  for (let x = 1; x < 16; x += 4) rect(ctx, x, 2, 2, 34, '#6d6878');
  rect(ctx, 0, 6, 16, 2, '#6d6878');
  rect(ctx, 0, 26, 16, 2, '#6d6878');
  disc(ctx, 8, 17, 4, 4, '#2a2734');
  disc(ctx, 8, 17, 3, 3, '#c890ff');
  rect(ctx, 7, 14, 2, 6, '#fff4d6');
  tex.refresh();

  // chest: closed / open
  tex = scene.textures.createCanvas('chest', 32, 16)!;
  ctx = tex.getContext();
  for (const [ox, open] of [[0, false], [16, true]] as const) {
    rect(ctx, ox + 1, 6, 14, 10, '#7a4a28');
    rect(ctx, ox + 1, 6, 14, 1, '#9c6438');
    rect(ctx, ox + 1, 10, 14, 1, '#c9a64a');
    if (open) {
      rect(ctx, ox + 1, 1, 14, 5, '#4a2f18');
      rect(ctx, ox + 2, 6, 12, 3, '#1a1420');
    } else {
      rect(ctx, ox + 1, 3, 14, 4, '#9c6438');
      rect(ctx, ox + 1, 3, 14, 1, '#c08050');
      rect(ctx, ox + 7, 6, 2, 3, '#ffd860');
    }
  }
  tex.add('closed', 0, 0, 0, 16, 16);
  tex.add('open', 0, 16, 0, 16, 16);
  tex.refresh();

  // wall torch, two frames of flame
  tex = scene.textures.createCanvas('torch', 16, 16)!;
  ctx = tex.getContext();
  for (const [ox, tall] of [[0, 0], [8, 1]] as const) {
    rect(ctx, ox + 3, 9, 2, 7, '#6b4423');
    rect(ctx, ox + 2, 8, 4, 2, '#8a8a94');
    disc(ctx, ox + 4, 5 - tall, 2.5, 3.5 + tall, '#ff7a30');
    disc(ctx, ox + 4, 6 - tall, 1.5, 2, '#ffd860');
  }
  tex.add('a', 0, 0, 0, 8, 16);
  tex.add('b', 0, 8, 0, 8, 16);
  tex.refresh();
  scene.anims.create({
    key: 'torch-burn',
    frames: [{ key: 'torch', frame: 'a' }, { key: 'torch', frame: 'b' }],
    frameRate: 6,
    repeat: -1,
  });

  // the crystal core left by the golem
  tex = scene.textures.createCanvas('crystal_core', 14, 20)!;
  ctx = tex.getContext();
  disc(ctx, 7, 18, 6, 2, 'rgba(0,0,0,0.3)');
  pixels(ctx, 0, 0, [
    '......xx......',
    '.....xlxx.....',
    '....xllxxx....',
    '....xlxxxx....',
    '...xllxxxxx...',
    '...xlxxxxxx...',
    '..xllxxxxxxx..',
    '..xlxxxxxxxx..',
    '..xxxxxxxxdx..',
    '...xxxxxxdx...',
    '...xxxxxxdx...',
    '....xxxxdx....',
    '....xxxxdx....',
    '.....xxdx.....',
    '......dx......',
  ], { x: '#7fd8ff', l: '#e8faff', d: '#3a8ab8' });
  tex.refresh();
}

// ------------------------------------------------------------ enemies

function makeBat(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('bat', 32, 12)!;
  const ctx = tex.getContext();
  const colors = { o: '#1a1420', b: '#5a4070', w: '#7a5a96', e: '#ff5050' };
  pixels(ctx, 0, 0, [
    'o..............o',
    'wo....oooo....ow',
    'wwo..obbbbo..oww',
    'wwwoobebbebooww.',
    '.wwwbbbbbbbbww..',
    '..wwobbbbbbow...',
    '....oobbbboo....',
    '......oooo......',
  ], colors);
  pixels(ctx, 16, 2, [
    '......oooo......',
    '.....obbbbo.....',
    '....obebbebo....',
    '...obbbbbbbbo...',
    '..wwobbbbbbow...',
    '.wwwoobbbboowww.',
    'wwwo..oooo..owww',
    'wo............ow',
  ], colors);
  tex.add('a', 0, 0, 0, 16, 12);
  tex.add('b', 0, 16, 0, 16, 12);
  tex.refresh();
  scene.anims.create({
    key: 'bat-fly',
    frames: [{ key: 'bat', frame: 'a' }, { key: 'bat', frame: 'b' }],
    frameRate: 10,
    repeat: -1,
  });
}

function makeWisp(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('wisp', 28, 16)!;
  const ctx = tex.getContext();
  for (const [ox, lean] of [[0, 0], [14, 1]] as const) {
    disc(ctx, ox + 7, 10, 5.5, 5.5, '#ff7a30');
    disc(ctx, ox + 7 + lean, 6, 3.5, 4, '#ff7a30');
    rect(ctx, ox + 6 + lean * 2, 0, 2, 3, '#ff7a30');
    disc(ctx, ox + 7, 10, 3.5, 3.5, '#ffd860');
    rect(ctx, ox + 5, 9, 1, 2, '#3a1a10');
    rect(ctx, ox + 9, 9, 1, 2, '#3a1a10');
  }
  tex.add('a', 0, 0, 0, 14, 16);
  tex.add('b', 0, 14, 0, 14, 16);
  tex.refresh();
  scene.anims.create({
    key: 'wisp-float',
    frames: [{ key: 'wisp', frame: 'a' }, { key: 'wisp', frame: 'b' }],
    frameRate: 5,
    repeat: -1,
  });
}

function makeSentinel(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('sentinel', 16, 20)!;
  const ctx = tex.getContext();
  pixels(ctx, 0, 0, [
    '.....oooooo.....',
    '....osssssso....',
    '...osssssssso...',
    '...osseesseso...',
    '...ossssssdso...',
    '....oossssoo....',
    '..ooossssssooo..',
    '.osssssssssssdo.',
    'osssosssssssodso',
    'ossoosssssssoodo',
    'osso.ossssddo.do',
    'ooo..osssssdo.oo',
    '.....ossssddo...',
    '.....ossoosdo...',
    '....ossso.osdo..',
    '....osso..osso..',
    '...oddoo..ooddo.',
    '...oooo....oooo.',
  ], { o: '#1d1b25', s: '#8d8898', d: '#6d6878', e: '#7fd8ff' });
  tex.refresh();
}

function makeGolem(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('golem', 32, 32)!;
  const ctx = tex.getContext();
  pixels(ctx, 0, 0, [
    '..........oooooooooooo..........',
    '.........osssssssssssso.........',
    '........osssssssssssssso........',
    '........osseeesssseeesso........',
    '........ossseeesseeessso........',
    '........osssssssssssssdo........',
    '.........ossssscccssssdo........',
    '..oooooo..oosssssssoodo..oooooo.',
    '.osssssso..ossssssssoo..osssssdo',
    'osscccssso.osssssssso..ossscccdo',
    'osscccsssooosssccssssoossssccddo',
    'ossssssssssssscccsssssssssssdddo',
    'ossssssssssssccccccsssssssssdddo',
    '.osssssssssssscccsssssssssssddo.',
    '..ossssooosssssccsssssooossddo..',
    '..osssso.ossssssssssssso.osddo..',
    '..osssso.osssssssssssddo.osddo..',
    '..oscccso.ossssssssssddo.osccdo.',
    '..osccsso.ossssssssssddo.osccdo.',
    '..oosssoo.osssssssssdddo.oosddo.',
    '...ooooo..ossssoooossddo..ooooo.',
    '..........ossssooooosddo........',
    '.........osssso....ossddo.......',
    '.........osssso....ossddo.......',
    '........ossssso....osssddo......',
    '........osssso......ossddo......',
    '.......osscccso....osscccdo.....',
    '.......ossssssoo..oossssssdo....',
    '......oooooooooo..ooooooooooo...',
  ], { o: '#1d1b25', s: '#7a7890', d: '#5a586c', e: '#7fd8ff', c: '#9fe8ff' });
  tex.refresh();
}

/** Dark overlay with a soft hole of light around the player (dungeon). */
function makeDarkness(scene: Phaser.Scene): void {
  const W = 720;
  const H = 440;
  const tex = scene.textures.createCanvas('darkness', W, H)!;
  const ctx = tex.getContext();
  const g = ctx.createRadialGradient(W / 2, H / 2, 34, W / 2, H / 2, 120);
  g.addColorStop(0, 'rgba(8, 6, 14, 0)');
  g.addColorStop(1, 'rgba(8, 6, 14, 0.82)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  tex.refresh();
}

// ------------------------------------------------------------ all

export function createChapter2Textures(scene: Phaser.Scene): void {
  makeAcademyHall(scene);
  makeHouse(scene, 'dorm', '#7a5a96', '#5a4070');
  makeHouse(scene, 'library', '#3a7a7a', '#2a5a5a');
  makeFountain(scene);
  makeLamp(scene);
  makeFlowerBed(scene);
  makeRuins(scene);
  makeDungeonProps(scene);
  makeBat(scene);
  makeWisp(scene);
  makeSentinel(scene);
  makeGolem(scene);
  makeDarkness(scene);

  const skin = '#f2c9a0';
  makeCharacter(scene, 'npc_headmistress', {
    hair: '#e8e0d0', skin, tunic: '#2f3f73', tunicDark: '#1f2a52', pants: '#1f2a52',
  }, true);
  makeCharacter(scene, 'npc_instructor', {
    hair: '#8a3a2a', skin: '#d8a070', tunic: '#7a2a2a', tunicDark: '#5a1e1e', pants: '#3a3340',
  }, true);
  makeCharacter(scene, 'npc_nurse', {
    hair: '#3b2a1a', skin, tunic: '#e8e8f0', tunicDark: '#c0c0d0', pants: '#c0c0d0',
  }, true);
  makeCharacter(scene, 'npc_cassius', {
    hair: '#f0d070', skin, tunic: '#e8e0d0', tunicDark: '#c9a64a', pants: '#2f3f73',
  }, true);
  makeCharacter(scene, 'npc_lyra', {
    hair: '#b8e0c8', skin: '#f6dcc0', tunic: '#2f3f73', tunicDark: '#1f2a52', pants: '#3a3340',
  }, true);
  makeCharacterAnims(scene, 'npc_cassius');
}
