import Phaser from 'phaser';
import { disc, makeCharacter, makeCharacterAnims, rect, type Ctx } from './textures';

/** Art for chapter 5: the Abyss Realm, its monsters, the Hollow One and the Door. */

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
  scene.anims.create({ key, frames: names.map((frame) => ({ key: texture, frame })), frameRate: rate, repeat: -1 });
}

function makeAbyssObjects(scene: Phaser.Scene): void {
  // the Door: where everything began
  frames(scene, 'void_door', 72, 92, ['shut', 'open'], (c, ox, i) => {
    rect(c, ox + 2, 10, 68, 82, '#1a1028');
    rect(c, ox + 0, 6, 72, 6, '#3a2a50');
    rect(c, ox + 0, 6, 8, 86, '#3a2a50');
    rect(c, ox + 64, 6, 8, 86, '#3a2a50');
    disc(c, ox + 36, 12, 30, 10, '#3a2a50');
    // inside: dark, or white light
    rect(c, ox + 12, 18, 48, 74, i ? '#f4f0ff' : '#07050c');
    if (i) {
      rect(c, ox + 20, 24, 32, 68, '#ffffff');
    } else {
      for (let k = 0; k < 12; k++) rect(c, ox + 14 + ((k * 13) % 44), 22 + ((k * 23) % 66), 1, 1, '#8a7aa0');
    }
    // the word nobody in Aetheria can read
    for (let k = 0; k < 7; k++) rect(c, ox + 16 + k * 6, 4, 4, 2, '#a040e0');
  });

  // echo stones: they remember Subject 01
  frames(scene, 'echo_stone', 18, 28, ['dim', 'lit'], (c, ox, i) => {
    disc(c, ox + 9, 26, 8, 2, 'rgba(0,0,0,0.4)');
    for (let y = 2; y < 26; y++) {
      const half = Math.min(7, 2 + Math.floor(y / 3));
      rect(c, ox + 9 - half, y, half * 2, 1, '#3a2a50');
    }
    const glow = i ? '#e8d8ff' : '#a040e0';
    rect(c, ox + 8, 8, 2, 12, glow);
    rect(c, ox + 5, 12, 8, 2, glow);
  });

  // the veil that bars the bridge to the Door
  frames(scene, 'veil', 34, 30, ['a', 'b'], (c, ox, i) => {
    for (let k = 0; k < 10; k++) {
      const x = 2 + ((k * 7 + i * 3) % 30);
      disc(c, ox + x, 6 + ((k * 11 + i * 4) % 20), 5, 6, k % 2 ? 'rgba(90,30,140,0.85)' : 'rgba(40,10,70,0.9)');
    }
    rect(c, ox + 15, 4, 4, 22, '#e040ff');
  });
  anim(scene, 'veil-pulse', 'veil', ['a', 'b'], 3);

  // purple crystals
  const tex = scene.textures.createCanvas('void_crystal', 16, 22)!;
  const ctx = tex.getContext();
  disc(ctx, 8, 20, 7, 2, 'rgba(0,0,0,0.4)');
  for (const [x, h, w] of [[3, 14, 3], [7, 20, 4], [11, 12, 3]] as const) {
    rect(ctx, x, 21 - h, w, h, '#7a3aa0');
    rect(ctx, x, 21 - h, 1, h, '#c890ff');
    rect(ctx, x, 21 - h, w, 1, '#e8d8ff');
  }
  tex.refresh();

  // the portal back to the Crossroads
  frames(scene, 'void_portal', 32, 24, ['a', 'b'], (c, ox, i) => {
    disc(c, ox + 16, 12, 15, 11, '#3a2a50');
    disc(c, ox + 16, 12, 12 - i, 9 - i, '#7a3aa0');
    disc(c, ox + 16, 12, 7 + i, 5 + i, '#c890ff');
    disc(c, ox + 16, 12, 3, 2, '#ffffff');
  });
  anim(scene, 'portal-spin', 'void_portal', ['a', 'b'], 4);
}

function makeAbyssMonsters(scene: Phaser.Scene): void {
  // shade: a ghost of someone who never woke up
  frames(scene, 'shade', 16, 20, ['a', 'b'], (c, ox, i) => {
    disc(c, ox + 8, 8, 6, 6, 'rgba(180,160,220,0.85)');
    rect(c, ox + 2, 8, 12, 8, 'rgba(180,160,220,0.85)');
    for (let k = 0; k < 4; k++) rect(c, ox + 2 + k * 3 + i, 16, 2, 3 - (k % 2), 'rgba(180,160,220,0.7)');
    rect(c, ox + 5, 7, 2, 3, '#1a1028');
    rect(c, ox + 9, 7, 2, 3, '#1a1028');
    rect(c, ox + 6, 12, 4, 1, '#1a1028');
  });
  anim(scene, 'shade-float', 'shade', ['a', 'b'], 4);

  // void eye: floats and stares, then shoots
  frames(scene, 'voideye', 18, 18, ['a', 'b'], (c, ox, i) => {
    disc(c, ox + 9, 9, 8, 8, '#2a1a3a');
    disc(c, ox + 9, 9, 6.5, 6.5, '#e8d8ff');
    disc(c, ox + 9 + (i ? 1 : -1), 9, 3.5, 3.5, '#a040e0');
    disc(c, ox + 9 + (i ? 1 : -1), 9, 1.5, 1.5, '#07050c');
    for (const [x, y] of [[1, 2], [15, 3], [2, 15], [16, 14]]) rect(c, ox + x, y, 1, 2, '#7a3aa0');
  });
  anim(scene, 'voideye-look', 'voideye', ['a', 'b'], 2);

  // void knight: empty armour full of darkness
  const tex = scene.textures.createCanvas('voidknight', 20, 26)!;
  const ctx = tex.getContext();
  disc(ctx, 10, 24, 8, 2, 'rgba(0,0,0,0.4)');
  rect(ctx, 5, 18, 4, 6, '#2a2038');
  rect(ctx, 11, 18, 4, 6, '#2a2038');
  rect(ctx, 3, 8, 14, 11, '#4a3a60');
  rect(ctx, 3, 8, 14, 2, '#6a5a80');
  rect(ctx, 5, 1, 10, 8, '#4a3a60');
  rect(ctx, 7, 4, 6, 2, '#e040ff');
  rect(ctx, 17, 4, 2, 16, '#8a7aa0'); // sword
  rect(ctx, 15, 10, 6, 2, '#6a5a80');
  tex.refresh();

  // the Hollow One: Subject 01 without the mask (final boss)
  frames(scene, 'hollow', 34, 46, ['a', 'b'], (c, ox, i) => {
    disc(c, ox + 17, 44, 13, 2.5, 'rgba(0,0,0,0.4)');
    // long dark coat
    for (let y = 16; y < 44; y++) {
      const half = 6 + Math.floor((y - 16) / 3);
      rect(c, ox + 17 - half, y, half * 2, 1, y % 5 === 0 ? '#1a1028' : '#241838');
    }
    // arms spread, with void in the hands
    rect(c, ox + 2, 18 + i, 8, 3, '#241838');
    rect(c, ox + 24, 18 - i, 8, 3, '#241838');
    disc(c, ox + 2, 19 + i, 3, 3, '#a040e0');
    disc(c, ox + 32, 19 - i, 3, 3, '#a040e0');
    // white, cracked face and white hair
    disc(c, ox + 17, 9, 7, 8, '#f4f4f8');
    rect(c, ox + 10, 2, 14, 4, '#f4f4f8');
    rect(c, ox + 14, 8, 2, 2, '#07050c');
    rect(c, ox + 19, 8, 2, 2, '#07050c');
    rect(c, ox + 16, 11, 1, 5, '#a040e0'); // crack
    rect(c, ox + 17, 13, 1, 3, '#a040e0');
  });
  anim(scene, 'hollow-float', 'hollow', ['a', 'b'], 3);
}

export function createChapter5Textures(scene: Phaser.Scene): void {
  makeAbyssObjects(scene);
  makeAbyssMonsters(scene);
  // Lyra walks with you in the Abyss
  makeCharacterAnims(scene, 'npc_lyra');
  // Subject 01, beaten and unmasked
  makeCharacter(scene, 'npc_noah', {
    hair: '#f4f4f8', skin: '#e8e4f0', tunic: '#241838', tunicDark: '#1a1028', pants: '#1a1028',
  }, true);
}
