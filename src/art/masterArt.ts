import Phaser from 'phaser';
import { ITEMS, ITEM_ORDER } from '../items/items';
import { disc, makeCharacter, makeHouse, rect, type Ctx } from './textures';

/** Art for the Master years: items, your homestead, Sky Haven and its people. */

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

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

/** 8x8 icon for each material (frame = item id). */
function makeItemIcons(scene: Phaser.Scene): void {
  frames(scene, 'item_icons', 8, 8, ITEM_ORDER, (c, ox, i) => {
    const id = ITEM_ORDER[i];
    const col = hex(ITEMS[id].color);
    switch (id) {
      case 'gold':
        disc(c, ox + 4, 4, 3.5, 3.5, '#a08020');
        disc(c, ox + 4, 4, 2.5, 2.5, col);
        rect(c, ox + 3, 2, 1, 1, '#fff4d6');
        break;
      case 'diamond':
        rect(c, ox + 2, 1, 4, 1, '#d8fbff');
        rect(c, ox + 1, 2, 6, 2, col);
        rect(c, ox + 2, 4, 4, 1, '#5ac8ea');
        rect(c, ox + 3, 5, 2, 2, '#3a9ad0');
        rect(c, ox + 2, 2, 1, 1, '#ffffff');
        break;
      case 'gel':
        disc(c, ox + 4, 5, 3.5, 2.5, col);
        rect(c, ox + 2, 3, 1, 1, '#d8ffe4');
        break;
      case 'pelt':
        rect(c, ox + 1, 2, 6, 5, col);
        rect(c, ox + 0, 1, 2, 2, col);
        rect(c, ox + 6, 1, 2, 2, col);
        rect(c, ox + 2, 3, 4, 1, '#6d6878');
        break;
      case 'ember':
        disc(c, ox + 4, 5, 2.5, 3, col);
        disc(c, ox + 4, 6, 1.5, 1.5, '#ffd860');
        rect(c, ox + 4, 1, 1, 2, col);
        break;
      case 'bark':
        rect(c, ox + 2, 1, 4, 7, col);
        rect(c, ox + 3, 2, 1, 5, '#5a3a20');
        break;
      case 'stone':
        disc(c, ox + 4, 4, 3.5, 3, col);
        rect(c, ox + 3, 3, 2, 1, '#7fd8ff');
        break;
      case 'crystal':
      case 'skysteel':
        rect(c, ox + 3, 0, 2, 8, col);
        rect(c, ox + 2, 2, 4, 4, col);
        rect(c, ox + 3, 1, 1, 3, '#ffffff');
        break;
      case 'flower':
        rect(c, ox + 4, 4, 1, 4, '#3f8a46');
        disc(c, ox + 4, 3, 3, 2.5, col);
        rect(c, ox + 4, 2, 1, 2, '#ffe680');
        break;
      case 'cake':
        rect(c, ox + 1, 3, 6, 4, col);
        rect(c, ox + 1, 2, 6, 2, '#fff0d8');
        rect(c, ox + 3, 0, 2, 2, '#e0404a');
        break;
      case 'book':
        rect(c, ox + 1, 1, 6, 6, col);
        rect(c, ox + 6, 2, 1, 5, '#fff4d6');
        rect(c, ox + 2, 3, 3, 1, '#ffd860');
        break;
      case 'essence':
        disc(c, ox + 4, 4, 3.5, 3.5, '#2a1a3a');
        disc(c, ox + 4, 4, 2, 2, col);
        break;
    }
  });
}

function makeHomestead(scene: Phaser.Scene): void {
  makeHouse(scene, 'cottage', '#c9a64a', '#a08020');

  // the workshop: an open shed with an anvil
  let tex = scene.textures.createCanvas('workshop', 44, 40)!;
  let ctx = tex.getContext();
  disc(ctx, 22, 37, 20, 3, 'rgba(0,0,0,0.22)');
  rect(ctx, 4, 14, 3, 24, '#6b4423');
  rect(ctx, 37, 14, 3, 24, '#6b4423');
  for (let y = 0; y < 14; y++) rect(ctx, 14 - y, y + 2, 16 + y * 2, 1, y % 4 === 3 ? '#7a2a18' : '#a84a2a');
  rect(ctx, 8, 30, 12, 6, '#3a3a48'); // anvil
  rect(ctx, 6, 28, 16, 3, '#5a5a68');
  rect(ctx, 26, 26, 10, 12, '#4a2f18'); // barrel
  rect(ctx, 26, 29, 10, 1, '#8a8a94');
  tex.refresh();

  // the workbench you talk to
  tex = scene.textures.createCanvas('workbench', 28, 18)!;
  ctx = tex.getContext();
  rect(ctx, 2, 6, 24, 4, '#8a5a3a');
  rect(ctx, 2, 6, 24, 1, '#a87a50');
  rect(ctx, 4, 10, 3, 8, '#6b4423');
  rect(ctx, 21, 10, 3, 8, '#6b4423');
  rect(ctx, 6, 2, 6, 4, '#8a8a94'); // hammer head
  rect(ctx, 11, 3, 8, 2, '#6b4423');
  rect(ctx, 20, 3, 4, 3, '#7fd8ff'); // a crystal
  tex.refresh();
}

function makeSky(scene: Phaser.Scene): void {
  // the skyship
  let tex = scene.textures.createCanvas('skyship', 72, 52)!;
  let ctx = tex.getContext();
  disc(ctx, 36, 16, 30, 13, '#e8e0d0'); // balloon
  disc(ctx, 30, 12, 18, 7, '#ffffff');
  for (const x of [16, 28, 44, 56]) rect(ctx, x, 6, 1, 20, '#c9b8a0');
  for (const x of [20, 34, 50]) rect(ctx, x, 28, 1, 10, '#6b4423'); // ropes
  rect(ctx, 8, 38, 56, 10, '#7a4a28'); // hull
  rect(ctx, 8, 38, 56, 2, '#9c6438');
  rect(ctx, 4, 40, 6, 6, '#7a4a28');
  rect(ctx, 62, 40, 6, 6, '#7a4a28');
  for (const x of [16, 28, 40, 52]) rect(ctx, x, 42, 4, 3, '#ffd860');
  rect(ctx, 66, 30, 6, 10, '#4058a0'); // flag
  tex.refresh();

  // griffin: eagle head, lion body, two wing frames
  frames(scene, 'griffin', 26, 22, ['a', 'b'], (c, ox, i) => {
    const wy = i ? 0 : 5;
    for (let k = 0; k < 9; k++) rect(c, ox + 6 + k, wy + k, 2, 9 - k, '#e8e0d0'); // wing
    disc(c, ox + 12, 14, 8, 5, '#c9a64a'); // body
    disc(c, ox + 20, 9, 4, 4, '#fff4d6'); // head
    rect(c, ox + 23, 9, 3, 2, '#e8a020'); // beak
    rect(c, ox + 21, 7, 1, 1, '#1a1420');
    rect(c, ox + 1, 12, 4, 2, '#c9a64a'); // tail
    rect(c, ox + 8, 18, 2, 4, '#a08020');
    rect(c, ox + 15, 18, 2, 4, '#a08020');
  });
  scene.anims.create({
    key: 'griffin-fly',
    frames: [{ key: 'griffin', frame: 'a' }, { key: 'griffin', frame: 'b' }],
    frameRate: 7,
    repeat: -1,
  });

  // ancient sky ruins: a broken arch
  tex = scene.textures.createCanvas('sky_arch', 40, 40)!;
  ctx = tex.getContext();
  disc(ctx, 20, 38, 18, 2, 'rgba(0,0,0,0.2)');
  rect(ctx, 2, 10, 8, 30, '#e8e0d0');
  rect(ctx, 30, 16, 8, 24, '#e8e0d0');
  rect(ctx, 2, 6, 24, 6, '#f4f0e8');
  rect(ctx, 4, 10, 2, 30, '#c8c0b0');
  rect(ctx, 32, 16, 2, 24, '#c8c0b0');
  rect(ctx, 12, 8, 4, 2, '#7fd8ff');
  tex.refresh();
}

export function createMasterTextures(scene: Phaser.Scene): void {
  makeItemIcons(scene);
  makeHomestead(scene);
  makeSky(scene);

  const person = (key: string, hair: string, skin: string, tunic: string, dark: string, pants: string, tall = true) =>
    makeCharacter(scene, key, { hair, skin, tunic, tunicDark: dark, pants }, tall);
  person('npc_hobb', '#8a6a4a', '#d8a070', '#a87a48', '#86602f', '#4a3a2a');
  person('npc_pip', '#e0602a', '#f2c9a0', '#4f9a5a', '#2f6a3a', '#5a4632', false);
  person('npc_toma', '#2a2a3a', '#c8906a', '#2f3f73', '#1f2a52', '#3a3340');
  person('npc_ysolde', '#c8c8d4', '#f2c9a0', '#7a3aa0', '#4a1a70', '#2a2a3a');
  person('npc_aldric', '#f0e0a0', '#d8a070', '#4058a0', '#2f3f73', '#e8e0d0');
}
