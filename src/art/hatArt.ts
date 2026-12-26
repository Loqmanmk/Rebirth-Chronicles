import type Phaser from 'phaser';
import { HATS, type HatId } from '../items/hats';
import type { PetId } from '../story/pets';
import { disc, rect } from './textures';

type Ctx = CanvasRenderingContext2D;

/** Little hats, 16 x 16, sitting on the bottom of the picture: for the market, and on the pets in the 2D view. */
const DRAW: Record<HatId, (c: Ctx, o: number) => void> = {
  party: (c, o) => {
    for (let y = 0; y < 11; y++) rect(c, o + 8 - Math.ceil((y + 1) / 2), 4 + y, Math.ceil((y + 1) / 2) * 2, 1, y % 4 === 3 ? '#ffe066' : '#ff6aa8');
    rect(c, o + 6, 1, 4, 3, '#6ad8ff');
  },
  flowers: (c, o) => {
    rect(c, o + 1, 11, 14, 3, '#4a9a4a');
    ['#ff8ab8', '#ffffff', '#ffd860', '#b89aff'].forEach((col, i) => {
      rect(c, o + 1 + i * 4, 9, 3, 4, col);
      rect(c, o + 2 + i * 4, 10, 1, 2, col === '#ffd860' ? '#e88030' : '#ffd860');
    });
  },
  straw: (c, o) => {
    disc(c, o + 8, 9, 4.5, 4.5, '#f0d888');
    rect(c, o + 3, 10, 10, 2, '#d84848');
    rect(c, o, 12, 16, 2, '#e8c868');
  },
  bow: (c, o) => {
    for (let i = 0; i < 6; i++) {
      rect(c, o + 1 + i, 5 + Math.floor(i / 2), 1, 8 - Math.floor(i / 2) * 2, '#e83a4a');
      rect(c, o + 14 - i, 5 + Math.floor(i / 2), 1, 8 - Math.floor(i / 2) * 2, '#e83a4a');
    }
    rect(c, o + 6, 7, 4, 4, '#ff7a88');
    rect(c, o + 5, 12, 2, 3, '#c02838');
    rect(c, o + 9, 12, 2, 3, '#c02838');
  },
  chef: (c, o) => {
    disc(c, o + 4, 6, 3, 3, '#e8e4dc');
    disc(c, o + 12, 6, 3, 3, '#e8e4dc');
    disc(c, o + 8, 5, 4, 4, '#ffffff');
    rect(c, o + 4, 8, 8, 6, '#ffffff');
    rect(c, o + 4, 12, 8, 2, '#d0ccd8');
  },
  snow: (c, o) => {
    disc(c, o + 8, 9, 5, 5.5, '#3a78c8');
    rect(c, o + 4, 7, 9, 1, '#ffffff');
    rect(c, o + 2, 11, 12, 3, '#ffffff');
    rect(c, o + 6, 1, 4, 3, '#ffffff');
  },
  wizard: (c, o) => {
    for (let y = 0; y < 10; y++) rect(c, o + 8 - Math.ceil((y + 1) / 2) + (y < 3 ? 1 : 0), 2 + y, Math.ceil((y + 1) / 2) * 2, 1, '#5a48b8');
    rect(c, o + 3, 10, 10, 2, '#ffd860');
    rect(c, o, 12, 16, 2, '#4a3a98');
    rect(c, o + 7, 7, 2, 2, '#ffe88a');
  },
  pirate: (c, o) => {
    disc(c, o + 8, 10, 7, 6, '#2a2636');
    c.clearRect(o, 14, 16, 2);
    rect(c, o + 1, 13, 14, 1, '#ffd860');
    rect(c, o + 6, 7, 4, 3, '#ffffff');
    rect(c, o + 7, 10, 2, 1, '#ffffff');
    rect(c, o + 6, 8, 1, 1, '#1a1420');
    rect(c, o + 9, 8, 1, 1, '#1a1420');
  },
  propeller: (c, o) => {
    disc(c, o + 8, 10, 5, 4.5, '#e84a4a');
    rect(c, o + 6, 6, 2, 7, '#ffd040');
    rect(c, o + 8, 6, 2, 7, '#4aa8e8');
    rect(c, o + 3, 13, 13, 1, '#5ac86a');
    c.clearRect(o, 14, 16, 2);
    rect(c, o + 7, 3, 2, 3, '#f0e8d8');
    rect(c, o + 1, 2, 6, 2, '#4aa8e8');
    rect(c, o + 9, 2, 6, 2, '#e84a4a');
  },
  crown: (c, o) => {
    rect(c, o + 2, 9, 12, 5, '#f0b830');
    for (const x of [2, 7, 12]) {
      rect(c, o + x, 5, 2, 4, '#ffd050');
      rect(c, o + x, 3, 2, 2, '#fff0b0');
    }
    rect(c, o + 3, 11, 2, 2, '#4ab8f0');
    rect(c, o + 7, 10, 2, 3, '#e8384a');
    rect(c, o + 11, 11, 2, 2, '#5ad07a');
  },
};

export function createHatTextures(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('hat_icons', 16 * HATS.length, 16)!;
  const c = tex.getContext();
  HATS.forEach(({ id }, i) => {
    DRAW[id](c, i * 16);
    tex.add(id, 0, i * 16, 0, 16, 16);
  });
  tex.refresh();
}

/** the top of the head in the pet's picture (looking right) */
const HEAD: Record<PetId, { x: number; y: number }> = {
  fox: { x: 13, y: 3 },
  slime: { x: 7, y: 5 },
  owl: { x: 9, y: 3 },
  drake: { x: 15, y: 4 },
};

/**
 * The 2D view: a pet with a hat on. (In 3D the pet's model wears it: three/monsters.ts.)
 * Call it every frame after the pet moved.
 */
export class FlatHat {
  private image: Phaser.GameObjects.Image | null = null;

  update(pet: Phaser.GameObjects.Sprite, id: PetId, hat: HatId | null): void {
    if (!hat) {
      this.destroy();
      return;
    }
    this.image ??= pet.scene.add.image(0, 0, 'hat_icons', hat).setOrigin(0.5, 14 / 16);
    const s = pet.scaleX;
    const x = pet.flipX ? pet.width - HEAD[id].x : HEAD[id].x;
    this.image
      .setFrame(hat)
      .setScale(s * 0.6)
      .setFlipX(pet.flipX)
      .setPosition(pet.x + (x - pet.originX * pet.width) * s, pet.y + (HEAD[id].y - pet.originY * pet.height) * s)
      .setDepth(pet.depth + 0.1)
      .setVisible(pet.visible);
  }

  destroy(): void {
    this.image?.destroy();
    this.image = null;
  }
}
