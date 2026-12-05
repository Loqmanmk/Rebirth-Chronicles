import Phaser from 'phaser';
import { disc, rect } from './textures';

/** Art for comfort features: waystones, the objective arrow and marker, touch buttons. */

export function createUxTextures(scene: Phaser.Scene): void {
  // a standing mirror
  const mi = scene.textures.createCanvas('mirror', 18, 30)!;
  const c = mi.getContext();
  disc(c, 9, 28, 8, 2, 'rgba(0,0,0,0.3)');
  rect(c, 7, 22, 4, 6, '#6b4423');
  rect(c, 3, 27, 12, 2, '#6b4423');
  disc(c, 9, 11, 8, 11, '#8a5a3a');
  disc(c, 9, 11, 6, 9, '#9fd3f0');
  rect(c, 5, 5, 2, 8, '#e8f6ff');
  rect(c, 8, 4, 1, 4, '#e8f6ff');
  rect(c, 8, 0, 2, 2, '#c9a64a');
  mi.refresh();

  // waystone: dormant / active (glowing blue rune)
  const ws = scene.textures.createCanvas('waystone', 32, 30)!;
  const w = ws.getContext();
  for (const [ox, on] of [[0, false], [16, true]] as const) {
    disc(w, ox + 8, 28, 7, 2, 'rgba(0,0,0,0.3)');
    rect(w, ox + 3, 6, 10, 22, '#7a7890');
    rect(w, ox + 3, 6, 3, 22, '#9a98b0');
    rect(w, ox + 11, 6, 2, 22, '#5a586c');
    rect(w, ox + 4, 3, 8, 3, '#7a7890');
    rect(w, ox + 6, 1, 4, 2, '#7a7890');
    const rune = on ? '#7fd8ff' : '#3a3848';
    rect(w, ox + 7, 9, 2, 12, rune);
    rect(w, ox + 5, 13, 6, 2, rune);
    rect(w, ox + 5, 18, 2, 2, rune);
    rect(w, ox + 9, 18, 2, 2, rune);
    if (on) disc(w, ox + 8, 14, 6, 8, 'rgba(127,216,255,0.18)');
  }
  ws.add('dormant', 0, 0, 0, 16, 30);
  ws.add('active', 0, 16, 0, 16, 30);
  ws.refresh();

  // objective arrow, pointing right (rotated in game)
  const ar = scene.textures.createCanvas('obj_arrow', 12, 12)!;
  const a = ar.getContext();
  for (let i = 0; i < 6; i++) {
    rect(a, 1 + i, 1 + i, 2, 10 - i * 2, '#1a1420');
    rect(a, 2 + i, 2 + i, 1, 8 - i * 2, '#ffd860');
  }
  ar.refresh();

  // marker over the objective
  const mk = scene.textures.createCanvas('obj_marker', 9, 12)!;
  const m = mk.getContext();
  for (let i = 0; i < 5; i++) rect(m, 4 - i, i, 1 + i * 2, 1, '#1a1420');
  for (let i = 0; i < 4; i++) rect(m, 4 - (3 - i), 5 + i, 1 + (3 - i) * 2, 1, '#1a1420');
  for (let i = 1; i < 4; i++) rect(m, 4 - i + 1, i, i * 2 - 1, 1, '#ffd860');
  for (let i = 0; i < 3; i++) rect(m, 4 - (2 - i), 5 + i, 1 + (2 - i) * 2, 1, '#ffd860');
  rect(m, 4, 10, 1, 2, '#1a1420');
  mk.refresh();
}
