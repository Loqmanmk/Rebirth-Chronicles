import Phaser from 'phaser';
import { sound } from './audio/sound';
import { BootScene } from './scenes/BootScene';
import { CutsceneScene } from './scenes/CutsceneScene';
import { CreatorScene } from './scenes/CreatorScene';
import { LobbyScene } from './scenes/LobbyScene';
import { RebirthScene } from './scenes/RebirthScene';
import { TitleScene } from './scenes/TitleScene';
import { UIScene } from './scenes/UIScene';
import { WorldScene } from './scenes/WorldScene';
import { memory } from './story/memory';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  pixelArt: true,
  // the 3D world is drawn under this canvas (see three/World3D.ts)
  transparent: true,
  // a thumb on the joystick and one on a button at the same time
  input: { activePointers: 3 },
  backgroundColor: '#120e18',
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 } },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, TitleScene, WorldScene, UIScene, CutsceneScene, CreatorScene, LobbyScene, RebirthScene],
});

// Handy for debugging from the browser console.
(window as unknown as { game: Phaser.Game }).game = game;
if (import.meta.env.DEV) (window as unknown as { memory: typeof memory }).memory = memory;

// Browsers only allow sound after the player pressed a key or clicked.
for (const type of ['keydown', 'pointerdown']) {
  window.addEventListener(type, () => sound.unlock());
}

// Phones turned sideways: the engine can keep the old size when the screen gets smaller.
// Measure the page and fit the game again (twice: some phones settle late).
let refits: number[] = [];
const refit = () => {
  refits.forEach((id) => clearTimeout(id));
  refits = [80, 500].map((ms) =>
    window.setTimeout(() => {
      game.scale.getParentBounds();
      game.scale.refresh();
    }, ms),
  );
};
window.addEventListener('resize', refit);
screen.orientation?.addEventListener?.('change', refit);
