import Phaser from 'phaser';
import { disc, rect } from './textures';

/** Biscuit the cat, Tael's flute, the wildflowers to pick, cooking pots and the fishing float. */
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

  // a cooking pot over a small fire
  const pot = scene.textures.createCanvas('cookpot', 22, 22)!;
  const p = pot.getContext();
  disc(p, 11, 20, 10, 2, 'rgba(0,0,0,0.3)');
  rect(p, 3, 2, 1, 18, '#6b4423');
  rect(p, 18, 2, 1, 18, '#6b4423');
  rect(p, 2, 3, 18, 1, '#6b4423');
  rect(p, 11, 4, 1, 4, '#8d8d99');
  disc(p, 11, 12, 6, 5, '#3a3a48');
  rect(p, 5, 8, 13, 2, '#5a5a68');
  rect(p, 7, 9, 9, 1, '#e8a050');
  rect(p, 8, 17, 2, 3, '#ff7a30');
  rect(p, 11, 16, 2, 4, '#ffd860');
  rect(p, 14, 17, 1, 3, '#ff7a30');
  rect(p, 6, 19, 11, 1, '#4a2f18');
  pot.refresh();

  const bob = scene.textures.createCanvas('bobber', 8, 8)!;
  const b = bob.getContext();
  disc(b, 4, 4, 3, 3, '#ffffff');
  rect(b, 1, 1, 6, 3, '#e0404a');
  rect(b, 3, 0, 2, 1, '#1a1420');
  bob.refresh();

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
