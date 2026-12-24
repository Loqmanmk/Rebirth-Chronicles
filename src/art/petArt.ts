import Phaser from 'phaser';
import { disc, rect } from './textures';

type Ctx = CanvasRenderingContext2D;

/** The four pets, looking right, two frames each (a, b). */
export function createPetTextures(scene: Phaser.Scene): void {
  const pet = (id: string, w: number, h: number, draw: (c: Ctx, ox: number, step: number) => void) => {
    const key = 'pet_' + id;
    const tex = scene.textures.createCanvas(key, w * 2, h)!;
    ['a', 'b'].forEach((name, i) => {
      draw(tex.getContext(), i * w, i);
      tex.add(name, 0, i * w, 0, w, h);
    });
    tex.refresh();
    scene.anims.create({ key: key + '-move', frames: ['a', 'b'].map((frame) => ({ key, frame })), frameRate: 5, repeat: -1 });
  };

  pet('fox', 18, 13, (c, ox, s) => {
    disc(c, ox + 4, 6 - s, 3.5, 2, '#e88040'); // tail
    rect(c, ox, 5 - s, 3, 2, '#fff4e4');
    disc(c, ox + 9, 8, 4, 2.5, '#e88040');
    disc(c, ox + 13, 5, 3, 2.8, '#e88040');
    rect(c, ox + 11, 1, 2, 2, '#c8602a');
    rect(c, ox + 14, 1, 2, 2, '#c8602a');
    rect(c, ox + 15, 6, 2, 1, '#fff4e4');
    rect(c, ox + 17, 5, 1, 1, '#1a1420');
    rect(c, ox + 14, 4, 1, 1, '#1a1420');
    rect(c, ox + 7 + s, 10, 1, 3, '#4a2a1a');
    rect(c, ox + 11 - s, 10, 1, 3, '#4a2a1a');
  });
  pet('slime', 14, 13, (c, ox, s) => {
    disc(c, ox + 7, 9 - s, 5 - s * 0.5, 3.5 + s * 0.5, '#4aa890');
    disc(c, ox + 7, 8 - s, 4.5 - s * 0.5, 3, '#7fd8c0');
    rect(c, ox + 5, 6 - s, 2, 1, '#e0fff4');
    rect(c, ox + 6, 8 - s, 1, 2, '#1a1420');
    rect(c, ox + 9, 8 - s, 1, 2, '#1a1420');
    rect(c, ox + 7, 2 - s + 1, 1, 3, '#3f8a46');
    rect(c, ox + 8, 1 - s + 1, 3, 2, '#62b84a');
  });
  pet('owl', 18, 14, (c, ox, s) => {
    const wing = s ? 7 : 3;
    rect(c, ox, wing, 5, 3, '#6a5a9a');
    rect(c, ox + 13, wing, 5, 3, '#6a5a9a');
    disc(c, ox + 9, 7, 4.5, 5, '#8a7ac0');
    disc(c, ox + 9, 9, 3, 3, '#d8ccf4');
    rect(c, ox + 5, 1, 2, 2, '#6a5a9a');
    rect(c, ox + 11, 1, 2, 2, '#6a5a9a');
    disc(c, ox + 7, 5, 1.6, 1.6, '#ffe680');
    disc(c, ox + 11, 5, 1.6, 1.6, '#ffe680');
    rect(c, ox + 7, 5, 1, 1, '#1a1420');
    rect(c, ox + 11, 5, 1, 1, '#1a1420');
    rect(c, ox + 9, 6, 1, 2, '#f0a030');
  });
  pet('drake', 20, 15, (c, ox, s) => {
    rect(c, ox + 1, 9, 5, 2, '#3a7ac0'); // tail
    rect(c, ox + 5, s ? 7 : 1, 6, 4, '#2a4a8a'); // wing
    disc(c, ox + 9, 9, 4.5, 3.5, '#5a9ae0');
    disc(c, ox + 9, 11, 3, 1.8, '#d0e8ff');
    disc(c, ox + 15, 6, 3.5, 3, '#5a9ae0');
    rect(c, ox + 13, 1, 1, 3, '#fff0d0');
    rect(c, ox + 16, 1, 1, 3, '#fff0d0');
    rect(c, ox + 16, 5, 1, 2, '#1a1420');
    rect(c, ox + 18, 7, 2, 1, '#3a7ac0');
    rect(c, ox + 7, 12, 2, 2, '#3a7ac0');
    rect(c, ox + 11, 12, 2, 2, '#3a7ac0');
  });
}
