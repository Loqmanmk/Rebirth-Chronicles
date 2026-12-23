import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TILE, Tile } from '../art/textures';
import type { WorldMap } from '../world/types';

/**
 * The 3D ground of any map, built from its 2D tiles:
 * the colours come from the 2D tile art, walls rise, water and lava sink and move,
 * the void and the sky drop away. The map continues a little beyond its edges.
 */

export const MARGIN = 10;
const WALL_H = 1.5;
const PITS = new Set<number>([Tile.VOID, Tile.SKY]);
const NATURAL = new Set<number>([
  Tile.GRASS, Tile.GRASS_TUFT, Tile.GRASS_FLOWER, Tile.SAND, Tile.FOREST, Tile.FOREST_FERN,
  Tile.ROCK, Tile.ASH, Tile.DIRT, Tile.SOIL,
]);

/** Average colour of each tile of the 2D tileset. */
export function tileColors(tiles: HTMLCanvasElement | HTMLImageElement): THREE.Color[] {
  const c = document.createElement('canvas');
  c.width = tiles.width;
  c.height = tiles.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(tiles, 0, 0);
  const out: THREE.Color[] = [];
  for (let t = 0; t * TILE < tiles.width; t++) {
    const d = ctx.getImageData(t * TILE, 0, TILE, TILE).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 10) continue;
      r += d[i];
      g += d[i + 1];
      b += d[i + 2];
      n++;
    }
    n = Math.max(1, n);
    // pale stone and clouds would turn white in the sunlight: tone them down
    const whiteness = Math.min(r, g, b) / n / 255;
    const k = whiteness > 0.6 ? 0.8 : 1;
    out.push(new THREE.Color().setRGB((r / n / 255) * k, (g / n / 255) * k, (b / n / 255) * k, THREE.SRGBColorSpace));
  }
  return out;
}

/** Moving water, or glowing lava, as a shader (no lights needed). */
function liquid(kind: 'water' | 'lava', time: { value: number }): THREE.ShaderMaterial {
  const water = kind === 'water';
  return new THREE.ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: `varying vec3 vPos;
      void main() { vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0); }`,
    fragmentShader: water
      ? `uniform float uTime; varying vec3 vPos;
        void main() {
          float w = sin(vPos.x * 2.1 + uTime * 1.3) * sin(vPos.z * 1.7 - uTime * 1.1) + sin((vPos.x + vPos.z) * 3.3 + uTime * 2.0) * 0.5;
          vec3 c = mix(vec3(0.13, 0.4, 0.62), vec3(0.45, 0.78, 0.93), 0.32 + 0.15 * w);
          c = mix(c, vec3(1.0), smoothstep(0.9, 1.3, w) * 0.6);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
      : `uniform float uTime; varying vec3 vPos;
        void main() {
          float w = sin(vPos.x * 1.3 + uTime * 0.7) * sin(vPos.z * 1.1 - uTime * 0.5) + sin((vPos.x - vPos.z) * 2.7 + uTime * 1.2) * 0.6;
          vec3 c = mix(vec3(0.75, 0.18, 0.05), vec3(1.0, 0.62, 0.15), 0.45 + 0.3 * w);
          c = mix(c, vec3(1.0, 0.95, 0.6), smoothstep(1.0, 1.5, w));
          gl_FragColor = vec4(c * 1.15, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
  });
}

export function buildTerrain(map: WorldMap, colors: THREE.Color[], time: { value: number }): THREE.Group {
  const group = new THREE.Group();
  const W = map.width;
  const H = map.height;
  /** the tile at a point; outside the map, the nearest edge tile */
  const tileAt = (x: number, z: number): number => {
    const tx = Math.min(W - 1, Math.max(0, Math.floor(x)));
    const tz = Math.min(H - 1, Math.max(0, Math.floor(z)));
    return map.ground[tz][tx];
  };
  const colorOf = (t: number): THREE.Color => {
    if (t === Tile.WATER) return new THREE.Color('#7a7a5a');
    if (t === Tile.LAVA) return new THREE.Color('#3a1a14');
    if (t === Tile.VOID) return new THREE.Color('#05040a');
    if (t === Tile.SKY) return new THREE.Color('#a8d0f0');
    return colors[t] ?? colors[Tile.GRASS];
  };

  // --- ground: a grid of vertices, 2 per tile, coloured from the tiles around them
  const RES = 2;
  const x0 = -MARGIN;
  const z0 = -MARGIN;
  const cols = (W + MARGIN * 2) * RES + 1;
  const rows = (H + MARGIN * 2) * RES + 1;
  const pos = new Float32Array(cols * rows * 3);
  const col = new Float32Array(cols * rows * 3);
  let seed = 9;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let r = 0; r < rows; r++) {
    for (let q = 0; q < cols; q++) {
      const x = x0 + q / RES;
      const z = z0 + r / RES;
      let water = 0, lava = 0, pit = 0, natural = 0;
      let cr = 0, cg = 0, cb = 0;
      for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
        const t = tileAt(x + dx, z + dz);
        if (t === Tile.WATER) water++;
        else if (t === Tile.LAVA) lava++;
        else if (PITS.has(t)) pit++;
        if (NATURAL.has(t)) natural++;
        const c = colorOf(t);
        cr += c.r / 4;
        cg += c.g / 4;
        cb += c.b / 4;
      }
      const out = Math.max(-x, x - W, -z, z - H, 0);
      let y = natural ? Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.05 * (natural / 4) : 0;
      if (natural === 4 && out > 0) y += out * out * 0.025; // hills beyond the edge
      y -= water * 0.12 + lava * 0.11;
      if (pit === 4) y = -14;
      else if (pit) y -= pit * 0.9;
      const v = 1 + (rnd() - 0.5) * 0.07;
      const i = (r * cols + q) * 3;
      pos[i] = x;
      pos[i + 1] = y;
      pos[i + 2] = z;
      col[i] = cr * v;
      col[i + 1] = cg * v;
      col[i + 2] = cb * v;
    }
  }
  const idx: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let q = 0; q < cols - 1; q++) {
      const a = r * cols + q;
      idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // seasons: a colour tint, and snow that settles on flat ground (not on slopes)
  const season = { uSnow: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } };
  const groundMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  groundMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSnow = season.uSnow;
    shader.uniforms.uTint = season.uTint;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvUp = objectNormal.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vUp;\nuniform float uSnow;\nuniform vec3 uTint;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= uTint;\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.85, 0.93), uSnow * smoothstep(0.75, 0.95, vUp));',
      );
  };
  const ground = new THREE.Mesh(geo, groundMat);
  ground.receiveShadow = true;
  group.add(ground);
  group.userData.season = season;

  // --- walls: blocks, lighter on the sides, dark on top (one mesh)
  const wallColor = colors[Tile.WALL] ?? new THREE.Color('#6a6478');
  const side = wallColor.clone().multiplyScalar(1.1);
  const top = wallColor.clone().multiplyScalar(0.55);
  const blocks: THREE.BufferGeometry[] = [];
  const isWall = (x: number, z: number) => tileAt(x + 0.5, z + 0.5) === Tile.WALL;
  for (let z = -3; z < H + 3; z++) {
    for (let x = -3; x < W + 3; x++) {
      if (!isWall(x, z)) continue;
      const b = new THREE.BoxGeometry(1, WALL_H, 1);
      b.translate(x + 0.5, WALL_H / 2, z + 0.5);
      const n = b.getAttribute('normal');
      const c = new Float32Array(n.count * 3);
      for (let i = 0; i < n.count; i++) {
        const cc = n.getY(i) > 0.5 ? top : side.clone().multiplyScalar(0.85 + 0.15 * Math.abs(n.getZ(i)) + ((x * 7 + z * 13) % 5) * 0.015);
        c[i * 3] = cc.r;
        c[i * 3 + 1] = cc.g;
        c[i * 3 + 2] = cc.b;
      }
      b.setAttribute('color', new THREE.BufferAttribute(c, 3));
      blocks.push(b);
    }
  }
  if (blocks.length) {
    const walls = new THREE.Mesh(mergeGeometries(blocks), new THREE.MeshLambertMaterial({ vertexColors: true }));
    walls.castShadow = true;
    walls.receiveShadow = true;
    group.add(walls);
  }

  // --- water and lava surfaces: one quad per tile, a little bigger to cover the shore
  const surface = (tile: number, y: number, kind: 'water' | 'lava') => {
    const quads: THREE.BufferGeometry[] = [];
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        if (map.ground[z][x] !== tile) continue;
        const p = new THREE.PlaneGeometry(1.9, 1.9);
        p.rotateX(-Math.PI / 2);
        p.translate(x + 0.5, y, z + 0.5);
        quads.push(p);
      }
    if (!quads.length) return;
    const m = new THREE.Mesh(mergeGeometries(quads), liquid(kind, time));
    m.receiveShadow = false;
    group.add(m);
  };
  surface(Tile.WATER, -0.13, 'water');
  surface(Tile.LAVA, -0.1, 'lava');

  return group;
}

export function hasTile(map: WorldMap, tile: number): boolean {
  return map.ground.some((row) => row.includes(tile));
}
