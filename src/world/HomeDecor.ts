import Phaser from 'phaser';
import { SOLID_TILES, TILE } from '../art/textures';
import { sound } from '../audio/sound';
import type { Player } from '../entities/Player';
import { memory } from '../story/memory';
import {
  clearedNature,
  cosyLevel,
  DECOR,
  MAX_DECOR,
  placedDecor,
  saveCleared,
  saveDecor,
  type DecorDef,
  type PlacedDecor,
} from '../systems/decor';
import type { MapObject, WorldMap } from './types';

interface Thing {
  data: PlacedDecor;
  def: DecorDef;
  image: Phaser.GameObjects.Sprite;
  zone: Phaser.GameObjects.Zone | null;
}

interface Wild {
  def: MapObject;
  image: Phaser.GameObjects.Sprite;
  zone: Phaser.GameObjects.Zone | null;
}

/** sent to the interface each time the cursor moves or something changes */
export interface DecorInfo {
  /** why it cannot be placed here ('' = it can) */
  problem: string;
  /** what X would pick up here ('' = nothing) */
  under: string;
}

const WILD = new Set(['tree', 'bush', 'rock']);

/** The decorations of the Homestead: shows them, and lets you place and pick up things on the tile grid. */
export class HomeDecor {
  private things: Thing[] = [];
  private wild: Wild[];
  private cursor: { tx: number; ty: number } | null = null;
  private chosen: DecorDef | null = null;
  private ghost: Phaser.GameObjects.Sprite | null = null;
  private spot: Phaser.GameObjects.Ellipse | null = null;
  /** what the cameras look at while decorating */
  focus: Phaser.GameObjects.Zone | null = null;

  constructor(
    private scene: Phaser.Scene,
    private map: WorldMap,
    private player: Player,
    private solids: Phaser.Physics.Arcade.StaticGroup,
    placed: Wild[],
  ) {
    this.wild = placed.filter((p) => WILD.has(p.def.key) && !p.def.showIf && !p.def.hideIf);
    const cleared = new Set(clearedNature(memory));
    for (const w of [...this.wild]) if (cleared.has(this.wildKey(w))) this.hideWild(w);
    for (const p of placedDecor(memory)) this.show(p);
  }

  private wildKey(w: Wild): string {
    return `${w.def.x},${w.def.y}`;
  }

  /** a wild tree that was taken away stays away */
  isCleared(image: Phaser.GameObjects.Sprite): boolean {
    return this.clearedImages.has(image);
  }
  private clearedImages = new Set<Phaser.GameObjects.Sprite>();
  private clearedZones = new Set<Phaser.GameObjects.Zone>();

  private hideWild(w: Wild): void {
    this.clearedImages.add(w.image);
    if (w.zone) this.clearedZones.add(w.zone);
    w.image.setVisible(false);
    if (w.zone) (w.zone.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    this.wild = this.wild.filter((x) => x !== w);
  }

  private spotOf(tx: number, ty: number): { x: number; y: number } {
    return { x: tx * TILE + TILE / 2, y: (ty + 1) * TILE };
  }

  private sprite(def: DecorDef, x: number, y: number): Phaser.GameObjects.Sprite {
    const s = this.scene.add.sprite(x, y, def.key, def.frame).setOrigin(0.5, 1);
    s.setDepth(def.floor ? -4 : y).setData('decor', true);
    if (def.anim) s.play(def.anim);
    return s;
  }

  private show(data: PlacedDecor): void {
    const def = DECOR[data.id];
    if (!def) return;
    const { x, y } = this.spotOf(data.tx, data.ty);
    let zone: Phaser.GameObjects.Zone | null = null;
    if (def.solid) {
      zone = this.scene.add.zone(x, y - def.solid.h / 2, def.solid.w, def.solid.h);
      this.scene.physics.add.existing(zone, true);
      this.solids.add(zone);
    }
    this.things.push({ data, def, image: this.sprite(def, x, y), zone });
  }

  // ---------------------------------------------------------------- the rules

  private problemAt(def: DecorDef, tx: number, ty: number): string {
    const { width: W, height: H, ground } = this.map;
    if (tx < 3 || ty < 4 || tx > W - 4 || ty > H - 4) return 'Too close to the forest.';
    if ((SOLID_TILES as readonly number[]).includes(ground[ty][tx])) return 'Not on this ground.';
    const same = this.things.some((t) => t.data.tx === tx && t.data.ty === ty && Boolean(t.def.floor) === Boolean(def.floor));
    if (same) return 'There is already something here.';
    if (def.floor) return '';

    if (tx >= 21 && (ty === 14 || ty === 15)) return 'Keep the road free.';
    if (tx >= 7 && tx <= 21 && ty >= 16 && ty <= 27) return 'This is the training yard.';
    if (tx >= 14 && tx <= 15 && ty >= 11 && ty <= 14) return 'Keep the front door free.';
    const { x, y } = this.spotOf(tx, ty);
    const box = def.solid ?? { w: 10, h: 6 };
    const rect = new Phaser.Geom.Rectangle(x - box.w / 2, y - box.h, box.w, box.h);
    const p = this.player;
    if (def.solid && Phaser.Geom.Rectangle.Overlaps(rect, new Phaser.Geom.Rectangle(p.x - 7, p.y + 1, 14, 10))) return 'You are standing there.';
    // buildings (also the ones Hobb has not built yet), people, wild trees and other decorations
    for (const zone of this.solids.getChildren() as Phaser.GameObjects.Zone[]) {
      const wild = this.wild.find((w) => w.zone === zone);
      if (this.clearedZones.has(zone)) continue; // the ground under a cleared tree is free again
      const other = new Phaser.Geom.Rectangle(zone.x - zone.width / 2 + 0.5, zone.y - zone.height / 2 + 0.5, zone.width - 1, zone.height - 1);
      if (Phaser.Geom.Rectangle.Overlaps(rect, other)) return wild ? 'A wild plant or rock is in the way (X removes it).' : 'Something is in the way.';
    }
    return '';
  }

  /** the topmost thing at the cursor that X would take away */
  private under(): Thing | Wild | null {
    const c = this.cursor;
    if (!c) return null;
    const { x, y } = this.spotOf(c.tx, c.ty);
    const covers = (ox: number, oy: number, w: number) => Math.abs(ox - x) <= Math.max(TILE, w) / 2 && Math.abs(oy - y) < TILE * 0.75;
    const thing =
      this.things.find((t) => !t.def.floor && covers(t.image.x, t.image.y, t.def.solid?.w ?? 0)) ??
      this.things.find((t) => t.def.floor && t.data.tx === c.tx && t.data.ty === c.ty);
    if (thing) return thing;
    const edge = c.tx < 3 || c.ty < 4 || c.tx > this.map.width - 4 || c.ty > this.map.height - 4;
    return edge ? null : (this.wild.find((w) => covers(w.def.x, w.def.y, 0)) ?? null);
  }

  // ---------------------------------------------------------------- decorating mode

  /** Start placing this kind of thing (the cursor stays where it was). */
  choose(id: string): void {
    this.chosen = DECOR[id] ?? null;
    if (!this.cursor) {
      const d = this.player.facingDir;
      this.cursor = {
        tx: Math.floor(this.player.x / TILE) + d.x * 2,
        ty: Math.floor((this.player.y + 6) / TILE) + d.y * 2,
      };
      this.focus = this.scene.add.zone(this.player.x, this.player.y, 1, 1);
      this.scene.cameras.main.startFollow(this.focus, true, 0.15, 0.15);
      this.spot = this.scene.add.ellipse(0, 0, 15, 11, 0x7be09a, 0.35).setDepth(-3);
    }
    this.draw(true);
  }

  move(dx: number, dy: number): void {
    if (!this.cursor) return;
    this.cursor.tx = Phaser.Math.Clamp(this.cursor.tx + dx, 1, this.map.width - 2);
    this.cursor.ty = Phaser.Math.Clamp(this.cursor.ty + dy, 1, this.map.height - 2);
    this.draw();
  }

  private draw(newGhost = false): void {
    const c = this.cursor;
    if (!c || !this.chosen) return;
    const { x, y } = this.spotOf(c.tx, c.ty);
    if (newGhost || !this.ghost) {
      this.ghost?.destroy();
      this.ghost = this.sprite(this.chosen, x, y).setAlpha(0.75);
    }
    this.ghost.setPosition(x, y).setDepth(y + 1);
    this.focus?.setPosition(x, y - 8);
    const problem = this.problemAt(this.chosen, c.tx, c.ty);
    this.spot?.setVisible(true).setPosition(x, y - TILE / 2).setFillStyle(problem ? 0xe0404a : 0x7be09a, 0.5);
    const u = this.under();
    const under = !u ? '' : 'data' in u ? u.def.name : 'the wild ' + u.def.key;
    this.scene.game.events.emit('decor-info', { problem, under } satisfies DecorInfo);
  }

  /** E: buy it and put it here */
  put(): void {
    const c = this.cursor;
    const def = this.chosen;
    if (!c || !def) return;
    const list = placedDecor(memory);
    const problem = this.problemAt(def, c.tx, c.ty) || (list.length >= MAX_DECOR ? 'Your Homestead is full. Pick something up first.' : '');
    if (problem || !memory.pay({ gold: def.price })) {
      sound.sfx('hurt');
      this.toast(problem || `You need ${def.price} gold for the ${def.name}.`);
      return;
    }
    const before = cosyLevel(memory);
    const data = { id: def.id, tx: c.tx, ty: c.ty };
    saveDecor(memory, [...list, data]);
    this.show(data);
    sound.sfx('build');
    const now = cosyLevel(memory);
    if (now > before) {
      sound.sfx('quest');
      this.toast(`Your Homestead is getting cosy! ${'★'.repeat(now)}\nGood friends (3 hearts) will come to visit.`);
    }
    this.draw();
  }

  /** X: pick up a decoration (all its gold back), or clear a wild tree, bush or rock */
  pick(): void {
    const u = this.under();
    if (!u) {
      sound.sfx('hurt');
      return;
    }
    if ('data' in u) {
      u.image.destroy();
      if (u.zone) {
        this.solids.remove(u.zone);
        u.zone.destroy();
      }
      this.things = this.things.filter((t) => t !== u);
      saveDecor(memory, this.things.map((t) => t.data));
      memory.addItem('gold', u.def.price);
    } else {
      this.hideWild(u);
      saveCleared(memory, [...clearedNature(memory), this.wildKey(u)]);
    }
    sound.sfx('select');
    this.draw();
  }

  /** looking at the list again: no preview meanwhile */
  rest(): void {
    this.ghost?.setVisible(false);
    this.spot?.setVisible(false);
  }

  /** Back to normal play. */
  leave(): void {
    if (!this.cursor) return;
    this.cursor = null;
    this.chosen = null;
    this.ghost?.destroy();
    this.spot?.destroy();
    this.focus?.destroy();
    this.ghost = this.spot = this.focus = null;
    this.scene.cameras.main.startFollow(this.player, true, 0.15, 0.15);
  }

  private toast(text: string): void {
    this.scene.game.events.emit('toast', text);
  }
}
