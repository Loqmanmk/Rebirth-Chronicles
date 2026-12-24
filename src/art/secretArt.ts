import Phaser from 'phaser';
import { disc, rect } from './textures';

type Ctx = CanvasRenderingContext2D;

/** Hidden bosses, their trophies, and the glitter above buried treasure. */
export function createSecretTextures(scene: Phaser.Scene): void {
  const make = (key: string, w: number, h: number, frames: number, draw: (c: Ctx, ox: number, i: number) => void) => {
    const t = scene.textures.createCanvas(key, w * frames, h)!;
    for (let i = 0; i < frames; i++) {
      draw(t.getContext(), i * w, i);
      if (frames > 1) t.add('ab'[i], 0, i * w, 0, w, h);
    }
    t.refresh();
    if (frames > 1) scene.anims.create({ key: key + '-move', frames: ['a', 'b'].map((frame) => ({ key, frame })), frameRate: 3, repeat: -1 });
  };

  // Old Mossback: a toad as big as a cart, with a garden on its back
  make('mossback', 44, 34, 2, (c, ox, i) => {
    disc(c, ox + 22, 32, 20, 2, 'rgba(0,0,0,0.3)');
    disc(c, ox + 22, 21 + i, 19, 11 - i, '#4a6a3a');
    disc(c, ox + 22, 24 + i, 13, 7, '#b8c088');
    disc(c, ox + 14, 11 + i, 10, 5, '#5f9a4a');
    disc(c, ox + 28, 10 + i, 9, 5, '#6fae52');
    for (const [x, y] of [[10, 8], [22, 6], [32, 8]]) rect(c, ox + x, y + i, 2, 2, '#ff9ac0');
    for (const x of [9, 31]) {
      disc(c, ox + x + 2, 15 + i, 4, 4, '#e8d060');
      rect(c, ox + x + 1, 14 + i, 3, 2, '#1a1420');
    }
    rect(c, ox + 10, 23 + i, 24, 1, '#2a3a20');
    rect(c, ox + 2, 27, 8, 5, '#3a5a2e');
    rect(c, ox + 34, 27, 8, 5, '#3a5a2e');
  });
  // Moonhorn: a white stag with moonlight in its antlers
  make('moonhorn', 40, 42, 2, (c, ox, i) => {
    disc(c, ox + 18, 40, 14, 2, 'rgba(0,0,0,0.3)');
    disc(c, ox + 17, 24, 11, 6, '#e0e6f4');
    rect(c, ox + 24, 14, 5, 10, '#e0e6f4');
    disc(c, ox + 29, 14, 5, 3.5, '#f0f4ff');
    rect(c, ox + 30, 13, 1, 1, '#4060c0');
    rect(c, ox + 33, 15, 1, 1, '#1a1420');
    for (const [x, y, w, h] of [[24, 2, 1, 10], [21, 3, 3, 1], [19, 1, 2, 2], [24, 6, -4, 1], [30, 2, 1, 10], [31, 4, 4, 1], [35, 1, 1, 3], [31, 8, 3, 1]]) rect(c, ox + Math.min(x, x + w), y, Math.abs(w), h, '#9fd0ff');
    for (const [x, off] of [[9, i], [13, -i], [21, -i], [25, i]]) rect(c, ox + x + off, 28, 2, 12, '#c4cce0');
    rect(c, ox + 5, 19, 3, 3, '#ffffff');
  });

  // the Golden Slime
  make('goldslime', 16, 12, 2, (c, ox, i) => {
    disc(c, ox + 8, 7 + i, 7.5 + i, 6 - i, '#8a5a10');
    disc(c, ox + 8, 7 + i, 6.5 + i, 5 - i, '#f0b830');
    disc(c, ox + 7, 6 + i, 4 + i, 3 - i, '#ffe070');
    rect(c, ox + 5, 4 + i, 2, 1, '#fffbe0');
    rect(c, ox + 5, 7 + i, 2, 2, '#4a2a08');
    rect(c, ox + 10, 7 + i, 2, 2, '#4a2a08');
  });

  make('glitter', 14, 14, 1, (c) => {
    for (const [x, y, s] of [[4, 9, 3], [10, 5, 2], [8, 11, 1]]) {
      rect(c, x - s, y, s * 2 + 1, 1, '#ffe680');
      rect(c, x, y - s, 1, s * 2 + 1, '#ffe680');
      rect(c, x, y, 1, 1, '#ffffff');
    }
  });

  // trophies for the Homestead
  make('toad_statue', 24, 24, 1, (c) => {
    disc(c, 12, 22, 11, 2, 'rgba(0,0,0,0.3)');
    rect(c, 3, 17, 18, 5, '#8a8698');
    disc(c, 12, 12, 8, 6, '#5a7a4a');
    disc(c, 12, 14, 5, 3, '#a8b880');
    for (const x of [7, 15]) {
      disc(c, x + 1, 7, 2.5, 2.5, '#e8d060');
      rect(c, x + 1, 7, 1, 1, '#1a1420');
    }
    rect(c, 9, 2, 7, 2, '#e8c84a');
    for (const x of [9, 12, 15]) rect(c, x, 0, 1, 2, '#e8c84a');
  });
  make('moon_antlers', 24, 28, 1, (c) => {
    disc(c, 12, 26, 9, 2, 'rgba(0,0,0,0.3)');
    rect(c, 7, 21, 10, 5, '#8a8698');
    for (const [x, y, w, h] of [[11, 14, 2, 8], [7, 8, 1, 7], [7, 14, 5, 1], [3, 8, 4, 1], [3, 3, 1, 5], [7, 2, 1, 6], [16, 8, 1, 7], [12, 14, 5, 1], [17, 8, 4, 1], [20, 3, 1, 5], [16, 2, 1, 6]]) rect(c, x, y, w, h, '#9fd0ff');
    disc(c, 12, 5, 2.5, 2.5, '#f4f8ff');
  });
  make('prism_lamp', 16, 28, 1, (c) => {
    disc(c, 8, 26, 7, 2, 'rgba(0,0,0,0.3)');
    rect(c, 4, 20, 8, 6, '#6a7a9a');
    const colors = ['#ff7a30', '#ffd860', '#7be09a', '#4aa8ff', '#c890ff'];
    for (let y = 0; y < 16; y++) {
      const half = y < 8 ? y / 2 + 0.5 : (16 - y) / 2 + 0.5;
      rect(c, 8 - half, 2 + y, half * 2, 1, colors[Math.floor(y / 3.4)]);
    }
  });
  make('gold_slime_statue', 20, 22, 1, (c) => {
    disc(c, 10, 20, 9, 2, 'rgba(0,0,0,0.3)');
    rect(c, 3, 16, 14, 4, '#8a5a3a');
    disc(c, 10, 11, 7, 5.5, '#e8b030');
    disc(c, 8, 9, 3, 2, '#fff0a0');
    rect(c, 7, 11, 1, 2, '#5a3a10');
    rect(c, 12, 11, 1, 2, '#5a3a10');
  });
}
