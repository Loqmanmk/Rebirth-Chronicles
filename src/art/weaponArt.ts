import type Phaser from 'phaser';
import { WEAPONS, type WeaponId } from '../items/weapons';
import { disc, rect, type Ctx } from './textures';

/** 16x16 icon of each weapon (frame = weapon id): handle bottom-left, point top-right. */

const line = (c: Ctx, x0: number, y0: number, x1: number, y1: number, col: string, w = 2) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) rect(c, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), w, w, col);
};

const DRAW: Record<WeaponId, (c: Ctx, o: number) => void> = {
  sword: (c, o) => {
    line(c, o + 5, 9, o + 13, 1, '#dfe6f0');
    line(c, o + 6, 9, o + 13, 2, '#a8b4c8', 1);
    line(c, o + 3, 8, o + 7, 12, '#c9a64a');
    line(c, o + 1, 13, o + 3, 11, '#6b4423');
  },
  daggers: (c, o) => {
    for (const [d, y] of [[0, 0], [5, 5]]) {
      line(c, o + d + 3, y + 6, o + d + 8, y + 1, '#dff4f8');
      line(c, o + d + 2, y + 5, o + d + 4, y + 7, '#3ab0a0');
      rect(c, o + d + 1, y + 8, 2, 2, '#2a6a68');
    }
  },
  spear: (c, o) => {
    line(c, o + 1, 14, o + 10, 5, '#a04a34', 1);
    line(c, o + 2, 14, o + 10, 6, '#7a3426', 1);
    rect(c, o + 9, 5, 3, 3, '#e0404a');
    line(c, o + 11, 3, o + 14, 0, '#eef2f8');
    rect(c, o + 11, 2, 3, 3, '#eef2f8');
  },
  staff: (c, o) => {
    line(c, o + 1, 14, o + 9, 6, '#7a68a8');
    disc(c, o + 11, 5, 4.5, 4.5, '#f0c850');
    disc(c, o + 12, 4, 3.4, 3.4, '#2a2040');
    disc(c, o + 12, 4, 2, 2, '#c8a0ff');
  },
  axe: (c, o) => {
    line(c, o + 2, 13, o + 12, 3, '#8a5a3a');
    disc(c, o + 6, 4, 3.5, 3.5, '#cdd6e4');
    disc(c, o + 12, 10, 3.5, 3.5, '#cdd6e4');
    line(c, o + 8, 6, o + 10, 8, '#c9803a');
  },
  carp: (c, o) => {
    disc(c, o + 9, 7, 5.5, 3.8, '#f08a3a');
    disc(c, o + 9, 9, 4, 1.8, '#fff0d8');
    rect(c, o + 1, 4, 2, 7, '#e0602a');
    rect(c, o + 3, 6, 2, 3, '#e0602a');
    rect(c, o + 7, 2, 4, 2, '#e0602a');
    rect(c, o + 11, 5, 2, 2, '#ffffff');
    rect(c, o + 12, 5, 1, 2, '#1a1420');
  },
  hammer: (c, o) => {
    line(c, o + 2, 13, o + 9, 6, '#8a5a3a');
    line(c, o + 6, 2, o + 12, 8, '#6a78a8', 4);
    line(c, o + 5, 2, o + 7, 0, '#f0c850');
    line(c, o + 13, 10, o + 14, 9, '#f0c850');
    rect(c, o + 9, 5, 3, 3, '#ffe680');
  },
  scythe: (c, o) => {
    line(c, o + 2, 14, o + 11, 3, '#6a4a98');
    line(c, o + 3, 1, o + 10, 1, '#c8ccf0');
    line(c, o + 1, 3, o + 4, 2, '#c8ccf0');
    rect(c, o + 0, 5, 2, 2, '#c8ccf0');
    rect(c, o + 10, 1, 3, 3, '#8a6ad8');
  },
};

export function createWeaponTextures(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('weapon_icons', 16 * WEAPONS.length, 16)!;
  const c = tex.getContext();
  WEAPONS.forEach(({ id }, i) => {
    DRAW[id](c, i * 16);
    tex.add(id, 0, i * 16, 0, 16, 16);
  });
  tex.refresh();
}
