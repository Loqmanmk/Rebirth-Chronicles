import Phaser from 'phaser';

const SETTING = 'rc-arrow';

/** Is the objective arrow switched on? (remembered in this browser) */
export function arrowEnabled(): boolean {
  try {
    return localStorage.getItem(SETTING) !== 'off';
  } catch {
    return true;
  }
}

export function setArrowEnabled(on: boolean): void {
  try {
    localStorage.setItem(SETTING, on ? 'on' : 'off');
  } catch {
    // private window: not remembered
  }
}

/**
 * Lives in the world (camera) space.
 * Target on screen: a gold marker bounces above it.
 * Target off screen: an arrow at the edge of the view points toward it.
 */
export class ObjectiveMarker {
  private marker: Phaser.GameObjects.Image;
  private arrow: Phaser.GameObjects.Image;

  constructor(private scene: Phaser.Scene) {
    this.marker = scene.add.image(0, 0, 'obj_marker').setOrigin(0.5, 1).setDepth(9500).setVisible(false);
    this.arrow = scene.add.image(0, 0, 'obj_arrow').setDepth(9500).setScale(1.4).setVisible(false);
  }

  /** point = where the objective is (world pixels), or null to hide everything */
  update(point: { x: number; y: number } | null, from: { x: number; y: number }): void {
    if (!point || !arrowEnabled()) {
      this.marker.setVisible(false);
      this.arrow.setVisible(false);
      return;
    }
    const view = this.scene.cameras.main.worldView;
    const bob = Math.sin(this.scene.time.now / 180) * 2;
    const inside = Phaser.Geom.Rectangle.Contains(view, point.x, point.y);

    if (inside) {
      this.arrow.setVisible(false);
      this.marker.setVisible(true).setPosition(point.x, point.y + bob);
      return;
    }

    // put the arrow on the edge of the view, on the line from the player to the target
    this.marker.setVisible(false);
    const margin = 11;
    const angle = Phaser.Math.Angle.Between(from.x, from.y, point.x, point.y);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const halfW = view.width / 2 - margin;
    const halfH = view.height / 2 - margin;
    const cx = view.centerX;
    const cy = view.centerY;
    const t = Math.min(Math.abs(dx) > 1e-6 ? halfW / Math.abs(dx) : Infinity, Math.abs(dy) > 1e-6 ? halfH / Math.abs(dy) : Infinity);
    this.arrow
      .setVisible(true)
      .setPosition(cx + dx * t + dx * bob, cy + dy * t + dy * bob)
      .setRotation(angle);
  }
}
