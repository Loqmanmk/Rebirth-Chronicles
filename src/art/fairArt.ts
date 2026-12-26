import type Phaser from 'phaser';
import { PITCH } from '../world/fairMap';

/** Pictures of the Fairground (world/fairMap.ts) and its games. */
export function createFairTextures(scene: Phaser.Scene): void {
  const make = (key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
    const t = scene.textures.createCanvas(key, w, h)!;
    draw(t.getContext());
    t.refresh();
  };
  const blob = (c: CanvasRenderingContext2D, color: string, x: number, y: number, rx: number, ry: number) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
  };

  // twice as fine as the ground: it is seen from close in 3D
  const w = (PITCH.right - PITCH.left) * 2;
  const h = (PITCH.bottom - PITCH.top) * 2;
  make('pitchlines', w, h, (c) => {
    c.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 11; i += 2) c.fillRect((i * w) / 11, 0, w / 11, h);
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = 4;
    c.strokeRect(2, 2, w - 4, h - 4);
    c.beginPath();
    c.moveTo(w / 2, 0);
    c.lineTo(w / 2, h);
    c.moveTo(w / 2 + 60, h / 2);
    c.arc(w / 2, h / 2, 60, 0, Math.PI * 2);
    c.stroke();
    c.strokeRect(2, h / 2 - 92, 88, 184);
    c.strokeRect(w - 90, h / 2 - 92, 88, 184);
  });
  // the race track: painted, so that it can be seen in the snow too
  make('racetrack', 576, 416, (c) => {
    c.fillStyle = '#b07a4a';
    c.beginPath();
    c.roundRect(0, 0, 576, 416, 26);
    c.roundRect(64, 64, 448, 288, 12);
    c.fill('evenodd');
    // small stones and wheel marks
    for (let i = 0; i < 900; i++) {
      const x = (i * 197.3) % 576;
      const y = (i * 83.7 + ((i * i) % 57)) % 416;
      if ((x > 60 && x < 512 && y > 60 && y < 352) || x < 12 || x > 560 || y < 12 || y > 402) continue;
      c.fillStyle = i % 2 ? '#9c6a3e' : '#c08c5a';
      c.fillRect(x, y, 4, 2);
    }
    // red and white edges
    c.lineWidth = 5;
    for (const [color, offset] of [['#e8e8e8', 0], ['#d8484a', 12]] as [string, number][]) {
      c.strokeStyle = color;
      c.setLineDash([12, 12]);
      c.lineDashOffset = offset;
      c.beginPath();
      c.roundRect(3, 3, 570, 410, 24);
      c.stroke();
      c.beginPath();
      c.roundRect(61, 61, 454, 294, 14);
      c.stroke();
    }
  });
  make('startline', 12, 64, (c) => {
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 3; x++) {
        c.fillStyle = (x + y) % 2 ? '#f4f4f4' : '#26202e';
        c.fillRect(x * 4, y * 4, 4, 4);
      }
  });
  make('boostpad', 26, 24, (c) => {
    c.fillStyle = '#e8802a';
    c.fillRect(0, 0, 26, 24);
    c.strokeStyle = '#ffe680';
    c.lineWidth = 3;
    for (const x of [5, 14]) {
      c.beginPath();
      c.moveTo(x, 4);
      c.lineTo(x + 7, 12);
      c.lineTo(x, 20);
      c.stroke();
    }
  });
  make('mudpool', 34, 24, (c) => {
    blob(c, '#4a3020', 17, 12, 14, 9);
    blob(c, '#4a3020', 8, 13, 7, 6);
    blob(c, '#4a3020', 26, 10, 7, 6);
    blob(c, '#7a5238', 14, 9, 6, 2.5);
  });
  make('slimeball', 16, 16, (c) => {
    blob(c, '#2f8a56', 8, 8, 8, 8);
    blob(c, '#6fe09a', 8, 7.5, 6.6, 6.6);
    c.fillStyle = '#1a1420';
    c.fillRect(5, 5, 2, 3);
    c.fillRect(9, 5, 2, 3);
    c.fillRect(6, 10, 4, 1);
  });
  make('hay', 18, 14, (c) => {
    c.fillStyle = '#c89a3a';
    c.fillRect(0, 2, 18, 12);
    c.fillStyle = '#e8c060';
    c.fillRect(0, 0, 18, 6);
    c.fillStyle = '#8a4a2a';
    c.fillRect(4, 0, 1, 14);
    c.fillRect(13, 0, 1, 14);
  });
  make('fairflag', 14, 30, (c) => {
    c.fillStyle = '#8a6a4a';
    c.fillRect(6, 0, 2, 30);
    c.fillStyle = '#e0404a';
    c.beginPath();
    c.moveTo(8, 1);
    c.lineTo(14, 5);
    c.lineTo(8, 9);
    c.fill();
  });
  const tall = 2 * PITCH.goal + 6;
  for (const key of ['goal_left', 'goal_right'])
    make(key, 18, tall, (c) => {
      c.fillStyle = 'rgba(255,255,255,0.25)';
      c.fillRect(0, 0, 18, tall);
      c.fillStyle = 'rgba(255,255,255,0.5)';
      for (let y = 3; y < tall; y += 6) c.fillRect(0, y, 18, 1);
      for (let x = 3; x < 18; x += 6) c.fillRect(x, 0, 1, tall);
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, 18, 2);
      c.fillRect(0, tall - 2, 18, 2);
      c.fillRect(key === 'goal_left' ? 16 : 0, 0, 2, tall);
    });
}
