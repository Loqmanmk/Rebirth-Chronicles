import Phaser from 'phaser';
import { disc, makeRng, rect } from './textures';

/**
 * Painted backgrounds, drawn small (320 x 180) and shown 3x bigger for a pixel-art look:
 *  - 'title_bg': Aetheria at night, seen from Willowbrook
 *  - 'cutscene_bg': a dark, softly glowing backdrop for story screens
 */

const W = 320;
const H = 180;

function gradient(ctx: CanvasRenderingContext2D, stops: [number, string][], h = H): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, h);
}

/** a jagged ridge of mountains or hills */
function ridge(ctx: CanvasRenderingContext2D, rng: () => number, base: number, height: number, color: string, rough: number): void {
  ctx.fillStyle = color;
  let y = base - height * rng();
  for (let x = 0; x < W; x++) {
    y += (rng() - 0.5) * rough;
    y = Math.max(base - height, Math.min(base, y));
    ctx.fillRect(x, Math.floor(y), 1, H - Math.floor(y));
  }
}

function floatingIsland(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number): void {
  // grass top, rock underside tapering down, a little waterfall
  rect(ctx, cx - w / 2, cy, w, 3, '#3a6a4a');
  rect(ctx, cx - w / 2, cy, w, 1, '#5a9a6a');
  for (let i = 0; i < w / 2; i++) {
    const half = w / 2 - i;
    rect(ctx, cx - half, cy + 3 + i * 0.7, half * 2, 1, i % 3 ? '#4a3a5a' : '#3a2a4a');
  }
  rect(ctx, cx + w / 4, cy + 2, 1, 24, 'rgba(180,210,255,0.6)');
  rect(ctx, cx - 3, cy - 6, 6, 6, '#e8e0d0'); // a small ruin
  rect(ctx, cx - 2, cy - 8, 1, 2, '#e8e0d0');
  rect(ctx, cx + 1, cy - 8, 1, 2, '#e8e0d0');
}

function makeTitle(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('title_bg', W, H)!;
  const ctx = tex.getContext();
  const rng = makeRng(1999);

  gradient(ctx, [[0, '#07061a'], [0.55, '#1e1840'], [0.8, '#4a3060'], [1, '#6a4070']]);

  // stars and the moon
  for (let i = 0; i < 120; i++) {
    rect(ctx, Math.floor(rng() * W), Math.floor(rng() * 110), 1, 1, rng() < 0.2 ? '#ffffff' : '#8a8aa8');
  }
  disc(ctx, 62, 40, 18, 18, 'rgba(255,244,214,0.08)');
  disc(ctx, 62, 40, 13, 13, '#f4ecd0');
  disc(ctx, 57, 36, 3, 3, '#e0d6b8');
  disc(ctx, 67, 45, 2, 2, '#e0d6b8');
  disc(ctx, 64, 33, 1.5, 1.5, '#e0d6b8');

  // Sky Haven, far away
  floatingIsland(ctx, 236, 34, 30);
  floatingIsland(ctx, 280, 58, 18);
  floatingIsland(ctx, 205, 62, 14);

  // mountains: Drake Peaks glow faintly
  ridge(ctx, rng, 118, 40, '#2a2244', 3);
  rect(ctx, 250, 96, 2, 6, '#ff7a30');
  ridge(ctx, rng, 132, 26, '#221a36', 2.4);

  // the Academy on its hill
  ctx.fillStyle = '#1a1430';
  for (let x = 120; x < 210; x++) {
    const y = 128 - Math.sin(((x - 120) / 90) * Math.PI) * 14;
    ctx.fillRect(x, Math.floor(y), 1, H);
  }
  rect(ctx, 150, 98, 30, 18, '#1a1430');
  rect(ctx, 146, 88, 6, 28, '#1a1430');
  rect(ctx, 178, 88, 6, 28, '#1a1430');
  for (let i = 0; i < 5; i++) rect(ctx, 149 - i, 84 + i, 1 + i * 2, 1, '#1a1430'); // tower roofs
  for (let i = 0; i < 5; i++) rect(ctx, 181 - i, 84 + i, 1 + i * 2, 1, '#1a1430');
  for (const [x, y] of [[155, 104], [161, 104], [167, 104], [173, 104], [148, 94], [180, 94]]) rect(ctx, x, y, 2, 2, '#ffd860');

  // Willowbrook: dark fields and warm windows
  ridge(ctx, rng, 160, 8, '#141024', 1.2);
  for (const [x, y] of [[40, 150], [58, 152], [88, 149], [250, 151], [270, 153], [292, 150]]) {
    rect(ctx, x - 5, y - 4, 10, 6, '#0e0a1a');
    for (let i = 0; i < 4; i++) rect(ctx, x - 5 + i, y - 4 - i, 10 - i * 2, 1, '#0e0a1a');
    rect(ctx, x - 1, y - 2, 2, 2, '#ffb040');
  }

  // trees in front
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(rng() * W);
    const h = 14 + Math.floor(rng() * 12);
    for (let r = 0; r < h; r++) {
      const half = Math.max(1, Math.floor((r / h) * 6));
      rect(ctx, x - half, H - h + r, half * 2, 1, '#0a0814');
    }
  }
  rect(ctx, 0, H - 6, W, 6, '#0a0814');
  tex.refresh();
}

function makeCutscene(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('cutscene_bg', W, H)!;
  const ctx = tex.getContext();
  gradient(ctx, [[0, '#0a0814'], [0.5, '#17122a'], [1, '#0a0814']]);
  // a soft glow in the middle, darker corners
  const g = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 190);
  g.addColorStop(0, 'rgba(120, 90, 180, 0.18)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.6)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  tex.refresh();
}

export function createBackgrounds(scene: Phaser.Scene): void {
  makeTitle(scene);
  makeCutscene(scene);
}

/** Slow drifting lights (fireflies on the title, motes in cutscenes). */
export function driftingLights(scene: Phaser.Scene, tint: number[], depth: number): Phaser.GameObjects.Particles.ParticleEmitter {
  const { width, height } = scene.scale;
  return scene.add
    .particles(0, 0, 'spark', {
      x: { min: 0, max: width },
      y: { min: height * 0.3, max: height },
      speedX: { min: -8, max: 8 },
      speedY: { min: -14, max: -4 },
      lifespan: 6000,
      frequency: 260,
      scale: { start: 1.6, end: 0 },
      alpha: { start: 0.9, end: 0 },
      tint,
    })
    .setDepth(depth);
}
