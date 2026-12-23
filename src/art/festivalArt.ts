import Phaser from 'phaser';
import { disc, rect } from './textures';

/** Festival decorations: the Winter Festival tree and the Harvest Night pumpkins. */
export function createFestivalTextures(scene: Phaser.Scene): void {
  // a big pine covered in lights, with a star and presents
  const t = scene.textures.createCanvas('festival_tree', 40, 56)!;
  const c = t.getContext();
  disc(c, 20, 53, 16, 3, 'rgba(0,0,0,0.3)');
  rect(c, 17, 44, 6, 9, '#5a3a26');
  const layers: [number, number, number][] = [
    [44, 18, 12],
    [34, 15, 11],
    [25, 12, 10],
    [16, 8, 9],
  ];
  for (const [y, half, h] of layers) {
    for (let i = 0; i < h; i++) {
      const w = Math.round(half * (i / h));
      rect(c, 20 - w, y - h + i, w * 2, 1, i % 3 ? '#2f7a4a' : '#3a8a52');
    }
  }
  const lights = ['#ff5a5a', '#ffd34a', '#7fd8ff', '#ff8af0', '#ffffff'];
  for (let i = 0; i < 26; i++) {
    const y = 10 + ((i * 7) % 34);
    const spread = Math.max(2, Math.round((y - 6) * 0.4));
    rect(c, 20 - spread + ((i * 5) % (spread * 2 + 1)), y, 2, 2, lights[i % lights.length]);
  }
  // the star
  rect(c, 19, 1, 2, 8, '#ffe680');
  rect(c, 16, 4, 8, 2, '#ffe680');
  rect(c, 19, 4, 2, 2, '#ffffff');
  // presents
  rect(c, 6, 46, 8, 7, '#c84a3a');
  rect(c, 9, 46, 2, 7, '#ffd34a');
  rect(c, 27, 47, 8, 6, '#3f6fbf');
  rect(c, 30, 47, 2, 6, '#e8e0d0');
  t.refresh();

  // a carved pumpkin lantern
  const p = scene.textures.createCanvas('pumpkin', 14, 12)!;
  const k = p.getContext();
  disc(k, 7, 11, 6, 1, 'rgba(0,0,0,0.3)');
  disc(k, 7, 7, 6, 4, '#e8802a');
  rect(k, 4, 4, 1, 6, '#c8601a');
  rect(k, 9, 4, 1, 6, '#c8601a');
  rect(k, 6, 1, 2, 3, '#4f7a2a');
  rect(k, 4, 6, 2, 1, '#ffe060');
  rect(k, 8, 6, 2, 1, '#ffe060');
  rect(k, 5, 8, 4, 1, '#ffe060');
  p.refresh();
}
