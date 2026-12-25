import type Phaser from 'phaser';
import type { Weapon } from '../items/weapons';

/** The light of a swing on the ground, in the shape of the weapon (yours, and your co-op friend's). */
export function drawSwing(scene: Phaser.Scene, w: Weapon, x: number, y: number, dir: { x: number; y: number; angle: number }, depth: number): void {
  const fade = (o: Phaser.GameObjects.Image, scaleX: number, scaleY: number) =>
    scene.tweens.add({ targets: o, alpha: 0, scaleX, scaleY, duration: w.time, onComplete: () => o.destroy() });

  if (w.style === 'spin' || w.style === 'smash') {
    // a ring: all around you, or where the hammer lands
    const at = w.style === 'spin' ? 0 : 3 + w.reach / 2;
    const size = w.width / 64;
    fade(scene.add.image(x + dir.x * at, y + 2 + dir.y * at, 'ring').setTint(w.color).setDepth(depth).setScale(size * 0.3), size, size);
    return;
  }
  const long = w.style === 'stab' ? w.reach / 14 : w.reach / 18;
  const wide = w.style === 'stab' ? 0.45 : w.width / 26;
  const at = 2 + w.reach / 2;
  const slash = scene.add
    .image(x + dir.x * at, y + 2 + dir.y * at, 'slash')
    .setAngle(dir.angle)
    .setDepth(depth)
    .setScale(long, wide);
  if (w.color !== 0xffffff) slash.setTint(w.color);
  fade(slash, long * 1.3, wide * 1.3);
}
