import Phaser from 'phaser';
import { disc, rect } from './textures';

type Ctx = CanvasRenderingContext2D;

/** Things only made for decorating the Homestead. */
export function createDecorTextures(scene: Phaser.Scene): void {
  const make = (key: string, w: number, h: number, draw: (c: Ctx) => void) => {
    const t = scene.textures.createCanvas(key, w, h)!;
    draw(t.getContext());
    t.refresh();
  };
  const shadow = (c: Ctx, x: number, y: number, r: number) => disc(c, x, y, r, 2, 'rgba(0,0,0,0.3)');

  make('deco_path', 16, 16, (c) => {
    rect(c, 0, 0, 16, 16, '#8a8698');
    for (const [x, y, w, h] of [[1, 1, 7, 6], [9, 1, 6, 4], [9, 6, 6, 5], [1, 8, 5, 7], [7, 12, 8, 3], [7, 8, 1, 3]]) rect(c, x, y, w, h, '#b4b0c0');
    rect(c, 2, 2, 3, 1, '#ccc8d8');
    rect(c, 10, 7, 3, 1, '#ccc8d8');
  });
  make('deco_wood', 16, 16, (c) => {
    for (let i = 0; i < 4; i++) {
      rect(c, 0, i * 4, 16, 4, i % 2 ? '#a87a4a' : '#b88a58');
      rect(c, 0, i * 4 + 3, 16, 1, '#7a5230');
      rect(c, (i * 7 + 3) % 14, i * 4 + 1, 1, 1, '#5a3a20');
    }
  });
  make('deco_bench', 26, 17, (c) => {
    shadow(c, 13, 15, 12);
    rect(c, 2, 2, 22, 3, '#a06a3a');
    rect(c, 2, 6, 22, 2, '#a06a3a');
    rect(c, 1, 10, 24, 3, '#b87a44');
    for (const x of [3, 21]) rect(c, x, 1, 2, 15, '#6b4423');
  });
  make('deco_table', 26, 19, (c) => {
    shadow(c, 13, 17, 12);
    rect(c, 2, 5, 22, 6, '#b87a44');
    rect(c, 2, 10, 22, 2, '#7a5230');
    rect(c, 4, 12, 2, 6, '#6b4423');
    rect(c, 20, 12, 2, 6, '#6b4423');
    rect(c, 9, 5, 8, 6, '#e8e0d0');
    rect(c, 9, 5, 8, 1, '#e0404a');
    disc(c, 13, 5, 2.5, 2, '#f0b050');
    rect(c, 6, 3, 2, 3, '#7fb4e0');
  });
  make('pet_house', 26, 24, (c) => {
    shadow(c, 13, 22, 12);
    rect(c, 4, 10, 18, 12, '#c89a60');
    for (let i = 0; i < 10; i++) rect(c, 13 - i - 2, 2 + i, i * 2 + 4, 1, i % 3 === 2 ? '#8a3a2a' : '#c0523a');
    disc(c, 13, 17, 4, 5, '#3a2418');
    rect(c, 9, 20, 8, 2, '#3a2418');
    disc(c, 13, 9, 1.5, 1.5, '#fff4d6');
  });
  make('snowman', 16, 25, (c) => {
    shadow(c, 8, 23, 7);
    disc(c, 8, 18, 6, 5.5, '#eef4ff');
    disc(c, 8, 10, 4.5, 4, '#ffffff');
    rect(c, 3, 5, 10, 1, '#2a2430');
    rect(c, 5, 0, 6, 5, '#2a2430');
    rect(c, 5, 4, 6, 1, '#e0404a');
    rect(c, 6, 9, 1, 1, '#1a1420');
    rect(c, 9, 9, 1, 1, '#1a1420');
    rect(c, 8, 10, 4, 1, '#f08a30');
    rect(c, 4, 13, 8, 2, '#e0404a');
    rect(c, 7, 17, 1, 1, '#1a1420');
    rect(c, 7, 20, 1, 1, '#1a1420');
  });
  make('slime_statue', 22, 28, (c) => {
    shadow(c, 11, 26, 10);
    rect(c, 3, 19, 16, 7, '#8a8698');
    rect(c, 2, 18, 18, 2, '#a8a4b4');
    disc(c, 11, 13, 8, 6, '#9a96a8');
    disc(c, 9, 11, 4, 2, '#b8b4c4');
    rect(c, 8, 12, 2, 3, '#4a4658');
    rect(c, 13, 12, 2, 3, '#4a4658');
    rect(c, 7, 4, 9, 3, '#e8c84a');
    for (const x of [7, 11, 15]) rect(c, x, 2, 1, 2, '#e8c84a');
  });
  make('dragon_skull', 32, 22, (c) => {
    shadow(c, 16, 20, 14);
    disc(c, 12, 12, 9, 7, '#e8e0c8');
    rect(c, 16, 10, 14, 6, '#e8e0c8');
    rect(c, 18, 16, 11, 3, '#d0c8b0');
    disc(c, 13, 11, 3, 3, '#2a1c14');
    disc(c, 13, 11, 1, 1, '#ff7a30');
    rect(c, 27, 11, 2, 1, '#2a1c14');
    for (let i = 0; i < 5; i++) rect(c, 18 + i * 2.5, 15, 1, 2, '#ffffff');
    rect(c, 2, 2, 3, 6, '#b8a888');
    rect(c, 5, 5, 3, 4, '#b8a888');
  });
}
