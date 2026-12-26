import Phaser from 'phaser';
import { createChapter2Textures } from '../art/chapter2Art';
import { createChapter3Textures } from '../art/chapter3Art';
import { createChapter4Textures } from '../art/chapter4Art';
import { createChapter5Textures } from '../art/chapter5Art';
import { createWeaponTextures } from '../art/weaponArt';
import { createMasterTextures } from '../art/masterArt';
import { makeShadow } from '../art/terrain';
import { createBackgrounds } from '../art/titleArt';
import { createUxTextures } from '../art/uxArt';
import { createFestivalTextures } from '../art/festivalArt';
import { createFairTextures } from '../art/fairArt';
import { createFriendTextures } from '../art/friendArt';
import { createHatTextures } from '../art/hatArt';
import { createPetTextures } from '../art/petArt';
import { createDecorTextures } from '../art/decorArt';
import { createSecretTextures } from '../art/secretArt';
import { DEFAULT_LOOK, ensurePlayerLook } from '../art/playerLook';
import { createAllTextures } from '../art/textures';

/** Prepares all textures and animations, then opens the title screen. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    createAllTextures(this);
    createChapter2Textures(this);
    createChapter3Textures(this);
    createChapter4Textures(this);
    createChapter5Textures(this);
    createMasterTextures(this);
    createWeaponTextures(this);
    makeShadow(this);
    createBackgrounds(this);
    createUxTextures(this);
    createFestivalTextures(this);
    createFriendTextures(this);
    createFairTextures(this);
    createPetTextures(this);
    createHatTextures(this);
    createDecorTextures(this);
    createSecretTextures(this);
    ensurePlayerLook(this, DEFAULT_LOOK);
    this.scene.start('Title');
  }
}
