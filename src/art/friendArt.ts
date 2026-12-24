import Phaser from 'phaser';
import { disc, rect } from './textures';

/** Art of the friendship step: Biscuit the cat, Tael's flute, and the wildflowers to pick. */
export function createFriendTextures(scene: Phaser.Scene): void {
  // Biscuit: round, orange, very sure of herself
  const cat = scene.textures.createCanvas('lost_cat', 18, 14)!;
  const c = cat.getContext();
  disc(c, 9, 13, 7, 1, 'rgba(0,0,0,0.3)');
  rect(c, 1, 4, 2, 6, '#c8702a'); // tail
  rect(c, 2, 3, 2, 2, '#fff0d8');
  disc(c, 7, 9, 5, 3.5, '#e8903a');
  rect(c, 5, 6, 1, 5, '#c8702a');
  rect(c, 8, 6, 1, 5, '#c8702a');
  disc(c, 13, 6, 4, 3.5, '#e8903a');
  rect(c, 10, 1, 2, 3, '#e8903a');
  rect(c, 15, 1, 2, 3, '#e8903a');
  rect(c, 12, 5, 1, 2, '#2a1c14');
  rect(c, 15, 5, 1, 2, '#2a1c14');
  rect(c, 13, 7, 2, 1, '#ff8a9a');
  rect(c, 4, 12, 2, 2, '#fff0d8');
  rect(c, 10, 12, 2, 2, '#fff0d8');
  cat.refresh();

  const flute = scene.textures.createCanvas('lost_flute', 16, 8)!;
  const f = flute.getContext();
  disc(f, 8, 7, 7, 1, 'rgba(0,0,0,0.3)');
  rect(f, 1, 3, 14, 3, '#b08050');
  rect(f, 1, 3, 14, 1, '#d8a870');
  for (const x of [5, 8, 11]) rect(f, x, 4, 1, 1, '#4a2f18');
  rect(f, 2, 3, 1, 3, '#4fa860');
  flute.refresh();

  const flower = scene.textures.createCanvas('wildflower', 10, 13)!;
  const w = flower.getContext();
  rect(w, 4, 6, 1, 7, '#3f8a46');
  rect(w, 5, 9, 2, 1, '#3f8a46');
  rect(w, 2, 10, 2, 1, '#3f8a46');
  disc(w, 4.5, 4, 4, 3.5, '#e070d0');
  rect(w, 0, 3, 1, 2, '#ffb0f0');
  rect(w, 4, 3, 2, 2, '#ffe680');
  flower.refresh();
}
