import Phaser from 'phaser';
import { disc, makeCharacter, rect, type Ctx } from './textures';

/**
 * Art for chapter 4: the Wildlands Crossroads, Eldra Woods and Drake Peaks,
 * their people, monsters and the two bosses. Placeholder pixel art drawn in code.
 */

/** Make a texture with named frames side by side. `draw` paints one frame at x offset `ox`. */
function frames(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  names: string[],
  draw: (ctx: Ctx, ox: number, i: number) => void,
): void {
  const tex = scene.textures.createCanvas(key, w * names.length, h)!;
  const ctx = tex.getContext();
  names.forEach((name, i) => {
    draw(ctx, i * w, i);
    tex.add(name, 0, i * w, 0, w, h);
  });
  tex.refresh();
}

function anim(scene: Phaser.Scene, key: string, texture: string, names: string[], rate: number): void {
  scene.anims.create({
    key,
    frames: names.map((frame) => ({ key: texture, frame })),
    frameRate: rate,
    repeat: -1,
  });
}

// ------------------------------------------------------------- nature

function makeForest(scene: Phaser.Scene): void {
  // dark pine for Eldra Woods
  let tex = scene.textures.createCanvas('pine', 28, 44)!;
  let ctx = tex.getContext();
  disc(ctx, 14, 41, 9, 2.5, 'rgba(0,0,0,0.25)');
  rect(ctx, 12, 32, 4, 10, '#4a2f18');
  for (let i = 0; i < 4; i++) {
    const y = 4 + i * 8;
    const half = 5 + i * 3;
    for (let r = 0; r < 10; r++) {
      const w = Math.floor((half * (r + 1)) / 10);
      rect(ctx, 14 - w, y + r, w * 2, 1, r < 3 ? '#2f7a48' : '#1f5a34');
    }
  }
  tex.refresh();

  // glowing mushrooms
  tex = scene.textures.createCanvas('mushroom', 14, 10)!;
  ctx = tex.getContext();
  for (const [x, h, c] of [[3, 6, '#7fd8ff'], [9, 8, '#c890ff']] as const) {
    rect(ctx, x, 10 - h + 2, 2, h - 2, '#e8e0d0');
    disc(ctx, x + 1, 10 - h + 1, 3.5, 2.2, c);
    rect(ctx, x, 10 - h, 1, 1, '#ffffff');
  }
  tex.refresh();

  // the Heart Tree: blighted / healed
  frames(scene, 'heart_tree', 72, 88, ['blighted', 'healed'], (c, ox, i) => {
    const leaf = i ? ['#2f7a48', '#4fa860', '#7be09a'] : ['#3a2a4a', '#5a3a6a', '#8a5aa0'];
    disc(c, ox + 36, 84, 26, 4, 'rgba(0,0,0,0.3)');
    rect(c, ox + 28, 50, 16, 36, '#5a3a20');
    rect(c, ox + 38, 50, 6, 36, '#432a16');
    rect(c, ox + 20, 80, 10, 6, '#5a3a20');
    rect(c, ox + 42, 80, 12, 6, '#5a3a20');
    disc(c, ox + 36, 30, 34, 28, leaf[0]);
    disc(c, ox + 30, 24, 24, 19, leaf[1]);
    disc(c, ox + 24, 18, 10, 8, leaf[2]);
    if (i) {
      for (const [x, y] of [[16, 30], [50, 20], [40, 42], [56, 36]]) rect(c, ox + x, y, 2, 2, '#fff4a0');
    } else {
      for (const [x, y] of [[18, 34], [48, 26], [36, 44]]) disc(c, ox + x, y, 2, 2, '#e040ff');
    }
  });

  // blighted totem / purified totem
  frames(scene, 'totem', 16, 28, ['blighted', 'pure'], (c, ox, i) => {
    const glow = i ? '#7be09a' : '#c040e0';
    disc(c, ox + 8, 26, 7, 2, 'rgba(0,0,0,0.3)');
    rect(c, ox + 3, 4, 10, 23, '#6b4423');
    rect(c, ox + 3, 4, 10, 2, '#8a5a3a');
    rect(c, ox + 5, 8, 2, 2, glow);
    rect(c, ox + 9, 8, 2, 2, glow);
    rect(c, ox + 6, 13, 4, 1, glow);
    rect(c, ox + 4, 18, 8, 1, '#432a16');
    rect(c, ox + 1, 0, 14, 4, i ? '#4fa860' : '#5a3a6a');
    if (!i) for (const [x, y] of [[0, 22], [13, 20], [2, 26]]) rect(c, ox + x, y, 3, 1, '#8a3aa0');
  });

  // wall of thorns (blocks the Heart Tree grove)
  const thorn = scene.textures.createCanvas('thorns', 20, 22)!;
  ctx = thorn.getContext();
  for (let i = 0; i < 9; i++) {
    const x = (i * 7) % 18;
    const y = 2 + ((i * 5) % 18);
    rect(ctx, x, y, 6, 2, '#4a2a3a');
    rect(ctx, x + 2, y - 2, 2, 6, '#3a2030');
    rect(ctx, x + 5, y - 1, 1, 1, '#c040e0');
  }
  thorn.refresh();

  // elf hut: round, with a leaf roof
  tex = scene.textures.createCanvas('elf_hut', 48, 48)!;
  ctx = tex.getContext();
  disc(ctx, 24, 45, 20, 3, 'rgba(0,0,0,0.25)');
  rect(ctx, 8, 22, 32, 24, '#a07a50');
  for (let x = 10; x < 40; x += 6) rect(ctx, x, 22, 1, 24, '#7a5a38');
  disc(ctx, 24, 18, 22, 14, '#2f7a48');
  disc(ctx, 20, 14, 14, 9, '#4fa860');
  rect(ctx, 20, 32, 8, 14, '#3a2418');
  disc(ctx, 24, 32, 4, 3, '#3a2418');
  rect(ctx, 31, 28, 4, 4, '#ffd860');
  tex.refresh();
}

function makeMountain(scene: Phaser.Scene): void {
  // boulder and crag
  let tex = scene.textures.createCanvas('boulder', 24, 18)!;
  let ctx = tex.getContext();
  disc(ctx, 12, 15, 11, 3, 'rgba(0,0,0,0.25)');
  disc(ctx, 12, 10, 11, 8, '#5d5262');
  disc(ctx, 10, 8, 7, 5, '#7a6c7c');
  rect(ctx, 7, 5, 3, 1, '#9a8c9c');
  tex.refresh();

  tex = scene.textures.createCanvas('crag', 26, 36)!;
  ctx = tex.getContext();
  disc(ctx, 13, 33, 12, 3, 'rgba(0,0,0,0.25)');
  for (let y = 2; y < 34; y++) {
    const half = Math.min(12, 3 + Math.floor(y / 2.6));
    rect(ctx, 13 - half, y, half * 2, 1, y % 7 === 0 ? '#4f4554' : '#5d5262');
    rect(ctx, 13 - half, y, Math.floor(half / 2), 1, '#7a6c7c');
  }
  tex.refresh();

  // dragonborn hide tent
  tex = scene.textures.createCanvas('hide_tent', 48, 40)!;
  ctx = tex.getContext();
  disc(ctx, 24, 37, 22, 3, 'rgba(0,0,0,0.25)');
  for (let y = 4; y < 38; y++) {
    const half = Math.min(22, 2 + Math.floor((y - 4) * 0.65));
    rect(ctx, 24 - half, y, half * 2, 1, y % 6 < 3 ? '#9a5a3a' : '#7a4428');
  }
  rect(ctx, 22, 0, 4, 6, '#e8e0d0'); // horn on top
  rect(ctx, 19, 24, 10, 14, '#2a1810');
  for (const x of [10, 36]) rect(ctx, x, 18, 3, 3, '#e8c84a');
  tex.refresh();

  // beacon: unlit / lit
  frames(scene, 'beacon', 16, 30, ['unlit', 'lit'], (c, ox, i) => {
    disc(c, ox + 8, 28, 7, 2, 'rgba(0,0,0,0.3)');
    rect(c, ox + 6, 14, 4, 15, '#5d5262');
    rect(c, ox + 2, 10, 12, 5, '#7a6c7c');
    rect(c, ox + 3, 9, 10, 2, '#e8e0d0'); // dragon bone rim
    if (i) {
      disc(c, ox + 8, 5, 5, 6, '#ff7a30');
      disc(c, ox + 8, 7, 3, 3, '#ffd860');
    } else {
      rect(c, ox + 4, 7, 8, 3, '#3c343a');
    }
  });

  // the Sacred Flame: cold / burning
  frames(scene, 'sacred_flame', 28, 40, ['cold', 'lit'], (c, ox, i) => {
    disc(c, ox + 14, 37, 12, 3, 'rgba(0,0,0,0.3)');
    rect(c, ox + 4, 26, 20, 12, '#5d5262');
    rect(c, ox + 2, 24, 24, 3, '#e8c84a');
    if (i) {
      disc(c, ox + 14, 14, 10, 13, '#ff5a20');
      disc(c, ox + 14, 17, 7, 9, '#ffa030');
      disc(c, ox + 14, 20, 4, 5, '#fff4a0');
    } else {
      rect(c, ox + 8, 20, 12, 4, '#3c343a');
      rect(c, ox + 12, 18, 3, 2, '#8a3a2a');
    }
  });

  // stone gate that closes the summit bridge
  tex = scene.textures.createCanvas('rockgate', 32, 32)!;
  ctx = tex.getContext();
  rect(ctx, 0, 4, 32, 28, '#4f4554');
  for (let y = 6; y < 32; y += 6) rect(ctx, 0, y, 32, 1, '#3c343a');
  rect(ctx, 0, 0, 6, 32, '#5d5262');
  rect(ctx, 26, 0, 6, 32, '#5d5262');
  disc(ctx, 16, 16, 5, 5, '#3c343a');
  disc(ctx, 16, 16, 3, 3, '#ff7a30');
  tex.refresh();
}

function makeCampAndMist(scene: Phaser.Scene): void {
  frames(scene, 'campfire', 16, 16, ['a', 'b'], (c, ox, i) => {
    rect(c, ox + 2, 12, 12, 3, '#6b4423');
    rect(c, ox + 4, 11, 8, 2, '#8a5a3a');
    disc(c, ox + 8, 8 - i, 4, 4 + i, '#ff7a30');
    disc(c, ox + 8, 9 - i, 2, 2.5, '#ffd860');
  });
  anim(scene, 'campfire-burn', 'campfire', ['a', 'b'], 6);

  // the black mist at the Abyss road
  frames(scene, 'mist_gate', 80, 40, ['a', 'b'], (c, ox, i) => {
    for (let k = 0; k < 14; k++) {
      const x = 6 + ((k * 23 + i * 9) % 68);
      const y = 8 + ((k * 13 + i * 5) % 26);
      disc(c, ox + x, y, 9, 7, k % 3 ? 'rgba(20,10,30,0.85)' : 'rgba(60,20,80,0.8)');
    }
    for (let k = 0; k < 5; k++) rect(c, ox + 10 + k * 14 + i * 3, 14 + (k % 2) * 10, 2, 2, '#c040e0');
  });
  anim(scene, 'mist-swirl', 'mist_gate', ['a', 'b'], 2);
}

// ------------------------------------------------------------ enemies

function makeMonsters(scene: Phaser.Scene): void {
  // grey wolf, two running frames
  frames(scene, 'wolf', 22, 16, ['a', 'b'], (c, ox, i) => {
    const leg = i ? 1 : -1;
    disc(c, ox + 10, 9, 8, 4, '#6d6878');
    disc(c, ox + 9, 8, 6, 2.5, '#8d8898');
    disc(c, ox + 17, 6, 4, 3.5, '#6d6878');
    rect(c, ox + 18, 1, 2, 3, '#6d6878'); // ear
    rect(c, ox + 20, 7, 2, 1, '#3a3440'); // nose
    rect(c, ox + 18, 5, 1, 1, '#ffd860'); // eye
    rect(c, ox + 1, 6, 4, 2, '#6d6878'); // tail
    rect(c, ox + 4 + leg, 12, 2, 4, '#4f4a5a');
    rect(c, ox + 8 - leg, 12, 2, 4, '#4f4a5a');
    rect(c, ox + 13 + leg, 12, 2, 4, '#4f4a5a');
    rect(c, ox + 16 - leg, 12, 2, 4, '#4f4a5a');
  });
  anim(scene, 'wolf-run', 'wolf', ['a', 'b'], 8);

  // thornling: a walking bramble that spits thorns
  frames(scene, 'thornling', 16, 18, ['a', 'b'], (c, ox, i) => {
    disc(c, ox + 8, 10, 6.5, 6, '#3a5a2a');
    disc(c, ox + 7, 9, 4.5, 4, '#5a8a3a');
    for (const [x, y] of [[1, 6], [14, 8], [4, 2], [12, 3], [2, 13], [14, 14]]) rect(c, ox + x, y, 2, 1, '#c8c8a0');
    rect(c, ox + 5, 9, 2, 2, '#ff5050');
    rect(c, ox + 9, 9, 2, 2, '#ff5050');
    rect(c, ox + 4 + i, 15, 2, 3, '#3a2418');
    rect(c, ox + 10 - i, 15, 2, 3, '#3a2418');
  });
  anim(scene, 'thornling-walk', 'thornling', ['a', 'b'], 4);

  // salamander: fire lizard
  frames(scene, 'salamander', 22, 12, ['a', 'b'], (c, ox, i) => {
    rect(c, ox + 1, 5 + i, 5, 2, '#c84a2a'); // tail
    disc(c, ox + 10, 6, 6, 3.5, '#e0602a');
    disc(c, ox + 17, 5, 3.5, 3, '#e0602a');
    rect(c, ox + 18, 3, 1, 1, '#1a1420');
    for (const x of [8, 11, 14]) rect(c, ox + x, 3, 2, 1, '#ffd860'); // glowing back
    rect(c, ox + 6 + i, 9, 2, 3, '#a03a1a');
    rect(c, ox + 13 - i, 9, 2, 3, '#a03a1a');
  });
  anim(scene, 'salamander-walk', 'salamander', ['a', 'b'], 6);

  // rockback: a boulder with legs
  const tex = scene.textures.createCanvas('rockback', 20, 20)!;
  const ctx = tex.getContext();
  disc(ctx, 10, 18, 9, 2, 'rgba(0,0,0,0.3)');
  rect(ctx, 3, 14, 4, 5, '#3c343a');
  rect(ctx, 13, 14, 4, 5, '#3c343a');
  disc(ctx, 10, 9, 9, 7.5, '#5d5262');
  disc(ctx, 8, 7, 6, 4.5, '#7a6c7c');
  rect(ctx, 6, 10, 2, 2, '#ff7a30');
  rect(ctx, 12, 10, 2, 2, '#ff7a30');
  tex.refresh();

  // Blightwood: a corrupted ancient tree (boss)
  frames(scene, 'blightwood', 36, 40, ['a', 'b'], (c, ox, i) => {
    disc(c, ox + 18, 38, 15, 3, 'rgba(0,0,0,0.3)');
    rect(c, ox + 12, 18, 12, 20, '#4a3040');
    rect(c, ox + 6 - i, 30, 7, 6, '#4a3040'); // root feet
    rect(c, ox + 23 + i, 30, 7, 6, '#4a3040');
    disc(c, ox + 18, 13, 16, 12, '#3a2a4a');
    disc(c, ox + 15, 10, 10, 7, '#5a3a6a');
    rect(c, ox + 1, 18 - i * 2, 8, 3, '#4a3040'); // arms
    rect(c, ox + 27, 16 + i * 2, 8, 3, '#4a3040');
    rect(c, ox + 14, 22, 3, 3, '#e040ff');
    rect(c, ox + 19, 22, 3, 3, '#e040ff');
    rect(c, ox + 15, 29, 6, 2, '#1a1020');
  });
  anim(scene, 'blightwood-sway', 'blightwood', ['a', 'b'], 2);

  // Ashwyrm: a young fire dragon (boss)
  frames(scene, 'ashwyrm', 44, 34, ['a', 'b'], (c, ox, i) => {
    disc(c, ox + 22, 32, 16, 2.5, 'rgba(0,0,0,0.3)');
    // wings
    const wy = i ? 2 : 6;
    for (let k = 0; k < 12; k++) {
      rect(c, ox + 2 + k, wy + k, 2, 14 - k, '#7a2a18');
      rect(c, ox + 40 - k, wy + k, 2, 14 - k, '#7a2a18');
    }
    disc(c, ox + 22, 20, 11, 8, '#a83a1a');
    disc(c, ox + 21, 18, 8, 5, '#c84a2a');
    for (const x of [16, 20, 24]) rect(c, ox + x, 12, 2, 2, '#ffd860');
    disc(c, ox + 22, 8, 6, 5, '#c84a2a'); // head
    rect(c, ox + 17, 2, 2, 4, '#e8e0d0'); // horns
    rect(c, ox + 25, 2, 2, 4, '#e8e0d0');
    rect(c, ox + 19, 7, 2, 2, '#ffd860');
    rect(c, ox + 23, 7, 2, 2, '#ffd860');
    rect(c, ox + 15, 26, 4, 5, '#7a2a18');
    rect(c, ox + 25, 26, 4, 5, '#7a2a18');
    rect(c, ox + 32, 22 + i, 8, 3, '#a83a1a'); // tail
  });
  anim(scene, 'ashwyrm-fly', 'ashwyrm', ['a', 'b'], 4);
}

// ------------------------------------------------------------ all

export function createChapter4Textures(scene: Phaser.Scene): void {
  makeForest(scene);
  makeMountain(scene);
  makeCampAndMist(scene);
  makeMonsters(scene);

  const person = (key: string, hair: string, skin: string, tunic: string, dark: string, pants: string) =>
    makeCharacter(scene, key, { hair, skin, tunic, tunicDark: dark, pants }, true);
  person('npc_rhea', '#a0522d', '#d8a070', '#5a6a3a', '#3a4a26', '#4a3a2a');
  person('npc_sylwen', '#e8f0e0', '#f0e0c8', '#2f7a48', '#1f5a34', '#1f5a34');
  person('npc_tael', '#c8d860', '#f0e0c8', '#4f9a5a', '#2f6a3a', '#5a4632');
  person('npc_varra', '#2a1810', '#b8583a', '#9a5a3a', '#7a4428', '#3a2418');
  person('npc_korr', '#1a1010', '#a84a2a', '#7a4428', '#5a2e18', '#3a2418');
  person('npc_stranger', '#f4f4f8', '#f4f4f8', '#1a1420', '#0a0810', '#0a0810');
}
