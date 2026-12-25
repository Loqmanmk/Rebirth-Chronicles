import type Phaser from 'phaser';
import { heroName } from '../art/playerLook';
import { sound } from '../audio/sound';
import { memory } from '../story/memory';
import { clockNow } from '../systems/clock';
import { emotesOwned } from '../items/emotes';
import { POSES, type World3D } from '../three/World3D';
import type { WorldMap } from '../world/types';

/**
 * Photo mode (V): time stops, the interface disappears, and you walk around with a camera.
 * 3D view: turn, tilt, zoom, poses and filters. Classic 2D view: zoom and filters.
 * The pictures are saved on the player's device; nothing is sent anywhere.
 */

const FILTERS = [
  { name: 'Natural', css: 'none' },
  { name: 'Golden hour', css: 'sepia(0.35) saturate(1.5) contrast(1.05)' },
  { name: 'Dream', css: 'brightness(1.12) saturate(1.45) contrast(0.88)' },
  { name: 'Old photo', css: 'sepia(0.85) contrast(1.1)' },
  { name: 'Black and white', css: 'grayscale(1) contrast(1.2)' },
];
const PICTURE = { w: 1920, h: 1080 };

/** what photo mode needs from the world scene */
export interface PhotoTarget {
  view: World3D | null;
  map: WorldMap;
}

/** the photo poses, then the dances you own */
const posesNow = () => [...POSES, ...emotesOwned(memory).filter((e) => !POSES.some((p) => p.id === e.id))];

export class PhotoMode {
  active = false;
  private box: HTMLDivElement | null = null;
  private view: World3D | null = null;
  private map: WorldMap | null = null;
  private pose = 0;
  private filter = 0;
  private zoom2d = 3;
  private readonly held = new Set<string>();
  private drag: { id: number; x: number; y: number } | null = null;
  /** some browsers cannot draw filters into a picture */
  private readonly filters = 'filter' in CanvasRenderingContext2D.prototype ? FILTERS : FILTERS.slice(0, 1);

  constructor(private ui: Phaser.Scene) {}

  open(target: PhotoTarget): void {
    if (this.active) return;
    this.active = true;
    this.view = target.view;
    this.map = target.map;
    this.pose = 0;
    this.filter = 0;
    this.held.clear();
    this.ui.scene.pause('World');
    this.ui.cameras.main.setVisible(false);
    if (this.view) this.view.photo = { yaw: 0.35, pitch: 0.38, dist: 7.5, pose: 'none' };
    else this.zoom2d = this.camera2d().zoom;
    this.build();
    window.addEventListener('keydown', this.onKeyDown, true);
    window.addEventListener('keyup', this.onKeyUp, true);
    sound.sfx('confirm');
  }

  close(): void {
    if (!this.active) return;
    this.active = false;
    window.removeEventListener('keydown', this.onKeyDown, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    this.setFilter('none');
    if (this.view) this.view.photo = null;
    else this.camera2d().setZoom(this.zoom2d);
    this.view = null;
    this.box?.remove();
    this.box = null;
    this.ui.cameras.main.setVisible(true);
    this.ui.scene.resume('World');
  }

  private camera2d(): Phaser.Cameras.Scene2D.Camera {
    return this.ui.scene.get('World').cameras.main;
  }

  /** the time of the world stands still, but the 3D picture is drawn again every frame */
  update(delta: number): void {
    if (!this.active) return;
    const v = this.view?.photo;
    if (!v) return;
    const step = Math.min(50, delta) / 1000;
    const on = (...codes: string[]) => (codes.some((c) => this.held.has(c)) ? 1 : 0);
    v.yaw += (on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA')) * step * 1.6;
    this.tilt((on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS')) * step);
    this.zoom((on('Minus', 'NumpadSubtract', 'KeyX') - on('Equal', 'NumpadAdd', 'KeyZ')) * step * 8);
    this.view!.sync(delta);
  }

  private tilt(d: number): void {
    const v = this.view?.photo;
    if (v) v.pitch = Math.min(1.3, Math.max(0.06, v.pitch + d));
  }

  private zoom(d: number): void {
    const v = this.view?.photo;
    if (v) v.dist = Math.min(22, Math.max(2.6, v.dist + d));
    else if (d) this.camera2d().setZoom(Math.min(6, Math.max(2, this.camera2d().zoom - d * 0.25)));
  }

  // ---------------------------------------------------------------- controls

  /** the game behind must not hear any key while the camera is out */
  private onKeyDown = (e: KeyboardEvent): void => {
    e.stopImmediatePropagation();
    e.preventDefault();
    this.held.add(e.code);
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyV') this.close();
    else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') this.shoot();
    else if (e.code === 'KeyP') this.nextPose();
    else if (e.code === 'KeyF') this.nextFilter();
    else if (!this.view && (e.code === 'Equal' || e.code === 'NumpadAdd')) this.zoom(-2);
    else if (!this.view && (e.code === 'Minus' || e.code === 'NumpadSubtract')) this.zoom(2);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    // a key pressed before photo mode opened must still be released in the game
    this.held.delete(e.code);
  };

  private build(): void {
    const box = document.createElement('div');
    box.id = 'photo-mode';
    box.innerHTML = `
      <style>
        #photo-mode { position: fixed; inset: 0; z-index: 60; touch-action: none; cursor: grab; font-family: Georgia, 'Times New Roman', serif; color: #fff4d6; user-select: none; }
        #photo-mode .corner { position: absolute; width: 34px; height: 34px; border: 3px solid rgba(255, 244, 214, 0.8); }
        #photo-mode .bar { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; width: min(900px, 96vw); }
        #photo-mode button { font: 15px Georgia, serif; color: #fff4d6; background: rgba(26, 20, 32, 0.88); border: 1px solid #c9a64a; border-radius: 8px; padding: 8px 14px; cursor: pointer; }
        #photo-mode button.main { background: #c9a64a; color: #1a1420; font-weight: bold; }
        #photo-mode .hint { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); background: rgba(26, 20, 32, 0.7); border-radius: 8px; padding: 6px 14px; font-size: 14px; text-align: center; }
        #photo-mode .flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; }
      </style>
      <div class="corner" style="top:22px;left:22px;border-right:0;border-bottom:0"></div>
      <div class="corner" style="top:22px;right:22px;border-left:0;border-bottom:0"></div>
      <div class="corner" style="bottom:70px;left:22px;border-right:0;border-top:0"></div>
      <div class="corner" style="bottom:70px;right:22px;border-left:0;border-top:0"></div>
      <div class="hint"></div>
      <div class="bar">
        <button data-act="out">−</button><button data-act="in">+</button>
        <button data-act="pose"></button><button data-act="filter"></button>
        <button class="main" data-act="shoot">Take the picture (E)</button>
        <button data-act="close">Close (V)</button>
      </div>
      <div class="flash"></div>`;
    document.body.appendChild(box);
    this.box = box;
    this.hint(this.view ? 'Drag or arrows: turn and tilt    + / − or wheel: zoom' : '+ / − or wheel: zoom    (in the 3D view you can also turn the camera)');
    this.labels();

    const acts: Record<string, () => void> = {
      out: () => this.zoom(1.5),
      in: () => this.zoom(-1.5),
      pose: () => this.nextPose(),
      filter: () => this.nextFilter(),
      shoot: () => this.shoot(),
      close: () => this.close(),
    };
    box.querySelectorAll('button').forEach((b) => {
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => {
        b.blur();
        acts[b.dataset.act!]();
      });
    });
    box.addEventListener('pointerdown', (e) => {
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    box.addEventListener('pointermove', (e) => {
      const v = this.view?.photo;
      if (!v || !this.drag || e.pointerId !== this.drag.id) return;
      v.yaw -= (e.clientX - this.drag.x) * 0.006;
      this.tilt((e.clientY - this.drag.y) * 0.004);
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, () => (this.drag = null));
    box.addEventListener('wheel', (e) => this.zoom(Math.sign(e.deltaY) * 0.8), { passive: true });
  }

  private hint(text: string): void {
    const h = this.box?.querySelector('.hint');
    if (h) h.textContent = text;
  }

  private labels(): void {
    const set = (act: string, text: string, show = true) => {
      const b = this.box?.querySelector<HTMLButtonElement>(`[data-act=${act}]`);
      if (!b) return;
      b.textContent = text;
      b.style.display = show ? '' : 'none';
    };
    set('pose', `Pose: ${posesNow()[this.pose].name} (P)`, this.view !== null);
    set('filter', `Filter: ${this.filters[this.filter].name} (F)`, this.filters.length > 1);
  }

  private nextPose(): void {
    const v = this.view?.photo;
    if (!v) return;
    this.pose = (this.pose + 1) % posesNow().length;
    v.pose = posesNow()[this.pose].id;
    sound.sfx('select');
    this.labels();
  }

  private nextFilter(): void {
    this.filter = (this.filter + 1) % this.filters.length;
    this.setFilter(this.filters[this.filter].css);
    sound.sfx('select');
    this.labels();
  }

  private setFilter(css: string): void {
    const canvas = this.view ? this.view.canvas : this.ui.game.canvas;
    canvas.style.filter = css === 'none' ? '' : css;
  }

  // ---------------------------------------------------------------- the picture

  private shoot(): void {
    if (this.view) this.develop(this.view.capture(PICTURE.w, PICTURE.h));
    else this.ui.game.renderer.snapshot((img) => this.active && this.develop(img as HTMLImageElement));
  }

  /** filter, caption, and save the file */
  private develop(source: CanvasImageSource): void {
    const { w, h } = PICTURE;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const c = out.getContext('2d')!;
    c.imageSmoothingEnabled = this.view !== null; // the 2D view stays crisp
    if (this.filters.length > 1) c.filter = this.filters[this.filter].css;
    c.drawImage(source, 0, 0, w, h);
    if (this.filters.length > 1) c.filter = 'none';

    const map = this.map!;
    const clock = clockNow(memory, map.id);
    const fade = c.createLinearGradient(0, h - 130, 0, h);
    fade.addColorStop(0, 'rgba(10,8,20,0)');
    fade.addColorStop(1, 'rgba(10,8,20,0.65)');
    c.fillStyle = fade;
    c.fillRect(0, h - 130, w, 130);
    c.fillStyle = '#fff4d6';
    c.font = '34px Georgia, serif';
    c.fillText(`${heroName(memory)}  ·  ${map.name}  ·  Day ${clock.day}`, 40, h - 36);
    c.textAlign = 'right';
    c.fillStyle = '#ffd860';
    c.fillText('Rebirth Chronicles', w - 40, h - 36);

    out.toBlob((blob) => {
      if (!blob) {
        this.hint('This picture could not be saved.');
        return;
      }
      const n = memory.num('photos') + 1;
      memory.set('photos', n);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rebirth-chronicles-${map.id}-${n}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      this.hint('Picture saved in your downloads!');
    }, 'image/png');

    sound.sfx('blink');
    this.box?.querySelector('.flash')?.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 350 });
  }
}
