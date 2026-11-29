import Phaser from 'phaser';
import { Tile } from '../art/textures';
import { memory } from '../story/memory';
import type { MapId, WorldMap } from '../world/types';

const FONT = 'Georgia, "Times New Roman", serif';

/** Where each place sits on the region chart (panel pixels), and its short name. */
const NODES: { id: MapId; name: string; x: number; y: number }[] = [
  { id: 'homestead', name: 'Homestead', x: 50, y: 120 },
  { id: 'village', name: 'Willowbrook', x: 150, y: 120 },
  { id: 'academy', name: 'Academy', x: 250, y: 120 },
  { id: 'undercroft', name: 'Undercroft', x: 250, y: 55 },
  { id: 'lunaris', name: 'Lunaris City', x: 350, y: 120 },
  { id: 'destiny', name: 'Hall of Destiny', x: 350, y: 55 },
  { id: 'skyhaven', name: 'Sky Haven', x: 440, y: 40 },
  { id: 'crossroads', name: 'Crossroads', x: 350, y: 200 },
  { id: 'eldra', name: 'Eldra Woods', x: 250, y: 200 },
  { id: 'drake', name: 'Drake Peaks', x: 450, y: 200 },
  { id: 'abyss', name: 'The Abyss', x: 350, y: 275 },
];
const LINKS: [MapId, MapId][] = [
  ['homestead', 'village'], ['village', 'academy'], ['academy', 'undercroft'], ['academy', 'lunaris'],
  ['lunaris', 'destiny'], ['lunaris', 'skyhaven'], ['lunaris', 'crossroads'], ['crossroads', 'eldra'],
  ['crossroads', 'drake'], ['crossroads', 'abyss'],
];

/** story steps that prove a place was visited (for saves made before places were remembered) */
const PROOF: Partial<Record<MapId, string>> = {
  village: 'motherMet',
  academy: 'academyArrived',
  undercroft: 'undercroftEntered',
  lunaris: 'cityArrived',
  destiny: 'trialStarted',
  crossroads: 'metRhea',
  eldra: 'metSylwen',
  drake: 'metVarra',
  abyss: 'abyssEntered',
  homestead: 'metHobb',
  skyhaven: 'skyVisited',
};

const TILE_COLORS: Record<number, number> = {
  [Tile.GRASS]: 0x5fa84a, [Tile.GRASS_TUFT]: 0x5fa84a, [Tile.GRASS_FLOWER]: 0x5fa84a,
  [Tile.PATH]: 0xc9a66b, [Tile.WATER]: 0x3f8fd0, [Tile.SOIL]: 0x8a5a3a, [Tile.COBBLE]: 0xb0aca6,
  [Tile.STONE_FLOOR]: 0x5a5668, [Tile.WALL]: 0x1d1b25, [Tile.SAND]: 0xdcc48e, [Tile.FOREST]: 0x2f6a3a,
  [Tile.FOREST_FERN]: 0x2f6a3a, [Tile.ROCK]: 0x6d6070, [Tile.ASH]: 0x3c343a, [Tile.LAVA]: 0xd04a1e,
  [Tile.DIRT]: 0x8a6a48, [Tile.VOID]: 0x07050c, [Tile.ABYSS]: 0x3a2d4c, [Tile.ABYSS_CRACK]: 0x3a2d4c,
  [Tile.SKY]: 0x7ab8f0, [Tile.CLOUD]: 0xeef6ff,
};

export interface MapView {
  map: WorldMap;
  player: { x: number; y: number };
  npcs: { x: number; y: number; waystone: boolean }[];
  buildings: { x: number; y: number; w: number; h: number }[];
  objective: { x: number; y: number } | null;
  objectiveMap: MapId | null;
}

/** Tab: the region chart and a mini-map of the current area. */
export class WorldMapPanel {
  open = false;
  private container: Phaser.GameObjects.Container | null = null;

  constructor(private scene: Phaser.Scene) {}

  toggle(view: MapView): void {
    if (this.open) this.close();
    else this.show(view);
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.container?.destroy();
    this.container = null;
    this.scene.game.events.emit('player-busy', false);
  }

  show(view: MapView): void {
    const s = this.scene;
    const { width, height } = s.scale;
    const W = 900;
    const H = 400;
    const ox = (width - W) / 2;
    const oy = (height - H) / 2;
    const parts: Phaser.GameObjects.GameObject[] = [];
    const bg = s.add.rectangle(ox, oy, W, H, 0x1a1420, 0.96).setOrigin(0).setStrokeStyle(2, 0xc9a64a);
    bg.setInteractive().on('pointerdown', () => this.close());
    parts.push(bg);
    parts.push(s.add.text(ox + 20, oy + 12, 'Aetheria', { fontFamily: FONT, fontSize: '22px', color: '#ffd860' }));
    parts.push(
      s.add
        .text(ox + W - 20, oy + H - 24, 'Tab or Esc: close', { fontFamily: FONT, fontSize: '12px', color: '#8d8d99' })
        .setOrigin(1, 0),
    );

    // --- region chart
    const cx = ox + 10;
    const cy = oy + 40;
    const g = s.add.graphics();
    parts.push(g);
    const known = (id: MapId) =>
      id === view.map.id || memory.has(`visited_${id}`) || (PROOF[id] !== undefined && memory.has(PROOF[id]!));
    for (const [a, b] of LINKS) {
      const na = NODES.find((n) => n.id === a)!;
      const nb = NODES.find((n) => n.id === b)!;
      g.lineStyle(2, known(a) && known(b) ? 0xc9a64a : 0x3a3448, 1);
      g.lineBetween(cx + na.x, cy + na.y, cx + nb.x, cy + nb.y);
    }
    for (const n of NODES) {
      const here = n.id === view.map.id;
      const seen = known(n.id);
      const box = s.add
        .rectangle(cx + n.x, cy + n.y, 92, 26, here ? 0x4a3a20 : seen ? 0x2a2440 : 0x141020, 1)
        .setStrokeStyle(2, here ? 0xffd860 : seen ? 0x8d8898 : 0x3a3448);
      const label = s.add
        .text(cx + n.x, cy + n.y, seen ? n.name : '???', {
          fontFamily: FONT,
          fontSize: '12px',
          color: here ? '#ffd860' : seen ? '#fff4d6' : '#5a5668',
        })
        .setOrigin(0.5);
      parts.push(box, label);
      if (n.id === view.objectiveMap) {
        parts.push(s.add.image(cx + n.x + 40, cy + n.y - 14, 'obj_marker').setScale(2));
      }
      if (memory.has(`way_${n.id}`)) {
        parts.push(s.add.rectangle(cx + n.x - 40, cy + n.y, 5, 9, 0x7fd8ff));
      }
    }
    parts.push(
      s.add.text(cx + 6, oy + H - 46, 'Gold: your objective   ·   Blue: a woken waystone', {
        fontFamily: FONT,
        fontSize: '12px',
        color: '#8d8d99',
      }),
    );

    // --- mini-map of the current area
    const m = view.map;
    const maxW = 340;
    const maxH = 300;
    const scale = Math.min(maxW / (m.width * 16), maxH / (m.height * 16));
    const mw = m.width * 16 * scale;
    const mh = m.height * 16 * scale;
    const mx = ox + W - maxW - 24 + (maxW - mw) / 2;
    const my = oy + 50 + (maxH - mh) / 2;
    const mg = s.add.graphics();
    parts.push(mg);
    const t = 16 * scale;
    m.ground.forEach((row, y) =>
      row.forEach((tile, x) => {
        mg.fillStyle(TILE_COLORS[tile] ?? 0x5fa84a, 1);
        mg.fillRect(mx + x * t, my + y * t, Math.ceil(t), Math.ceil(t));
      }),
    );
    mg.fillStyle(0x3a2a20, 1);
    for (const b of view.buildings) mg.fillRect(mx + b.x * scale, my + b.y * scale, b.w * scale, b.h * scale);
    mg.lineStyle(2, 0xc9a64a, 1);
    mg.strokeRect(mx - 1, my - 1, mw + 2, mh + 2);
    for (const n of view.npcs) {
      mg.fillStyle(n.waystone ? 0x7fd8ff : 0xffffff, 1);
      mg.fillRect(mx + n.x * scale - 2, my + n.y * scale - 2, 4, 4);
    }
    parts.push(
      s.add.text(mx, my - 26, m.name, { fontFamily: FONT, fontSize: '16px', color: '#fff4d6' }),
    );
    if (view.objective) {
      parts.push(s.add.image(mx + view.objective.x * scale, my + view.objective.y * scale, 'obj_marker').setScale(2).setOrigin(0.5, 1));
    }
    const me = s.add.rectangle(mx + view.player.x * scale, my + view.player.y * scale, 7, 7, 0xff5050).setStrokeStyle(1, 0xffffff);
    s.tweens.add({ targets: me, alpha: 0.3, duration: 400, yoyo: true, repeat: -1 });
    parts.push(me);

    this.container = s.add.container(0, 0, parts).setDepth(160);
    this.open = true;
    s.game.events.emit('player-busy', true);
  }
}
