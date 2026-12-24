import * as THREE from 'three';
import type { ClockState, Season, Weather } from '../systems/clock';

/**
 * Day and night, seasons and weather in the 3D world.
 * The map's normal light is its "day" light; this class moves it toward night,
 * sunrise and sunset colours, darkens it under clouds, lets rain and snow fall,
 * colours the leaves in autumn and covers the ground with snow in winter.
 */

const NIGHT_BG = new THREE.Color('#0b1030');
const DUSK = new THREE.Color('#f09060');
const STORM_GREY = new THREE.Color('#6a7484');
const MOON = new THREE.Color('#a8b8ff');
const SUNSET = new THREE.Color('#ffa060');

const CLOUDS: Record<Weather, number> = { clear: 0, cloudy: 0.45, rain: 0.65, storm: 0.85, snow: 0.55, fog: 0.5 };

const AUTUMN = ['#d0602a', '#e8902a', '#c84a2a', '#e8b040', '#a8502a'].map((c) => new THREE.Color(c));
const SNOWY = new THREE.Color('#e8eef4');

interface Base {
  bg: THREE.Color;
  fogNear: number;
  fogFar: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiI: number;
  sunColor: THREE.Color;
  sunI: number;
}

export class Sky3D {
  private base: Base;
  private rain: THREE.InstancedMesh;
  private snow: THREE.InstancedMesh;
  private drops: Float32Array;
  private flakes: Float32Array;
  private season: Season | null = null;
  private lightning = 0;
  private nightLight: THREE.PointLight;
  private dummy = new THREE.Object3D();
  private originalLeaves = new Map<THREE.InstancedMesh, Float32Array>();
  private bgColor = new THREE.Color();

  constructor(
    private scene: THREE.Scene,
    private hemi: THREE.HemisphereLight,
    private sun: THREE.DirectionalLight,
    private ground: { uSnow: { value: number }; uTint: { value: THREE.Color } } | undefined,
  ) {
    const fog = scene.fog as THREE.Fog;
    this.base = {
      bg: (scene.background as THREE.Color).clone(),
      fogNear: fog.near,
      fogFar: fog.far,
      hemiSky: hemi.color.clone(),
      hemiGround: hemi.groundColor.clone(),
      hemiI: hemi.intensity,
      sunColor: sun.color.clone(),
      sunI: sun.intensity,
    };
    scene.background = this.bgColor.copy(this.base.bg);

    // rain: thin streaks; snow: small flakes. Both live in a box around the camera.
    this.rain = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.018, 0.5, 0.018),
      new THREE.MeshBasicMaterial({ color: 0xb8c8e8, transparent: true, opacity: 0.5, depthWrite: false }),
      1400,
    );
    this.snow = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.07, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }),
      1000,
    );
    for (const m of [this.rain, this.snow]) {
      m.frustumCulled = false;
      m.visible = false;
      scene.add(m);
    }
    this.drops = new Float32Array(1400 * 3);
    this.flakes = new Float32Array(1000 * 4);
    for (let i = 0; i < 1400; i++) this.drops.set([rnd(-16, 16), rnd(0, 12), rnd(-14, 10)], i * 3);
    for (let i = 0; i < 1000; i++) this.flakes.set([rnd(-16, 16), rnd(0, 12), rnd(-14, 10), Math.random() * 6], i * 4);

    // a soft light around the hero at night, so you can always see where you go
    this.nightLight = new THREE.PointLight(0xffe0b0, 0, 10, 1.3);
    scene.add(this.nightLight);
  }

  update(c: ClockState, dt: number, cx: number, cz: number, hx: number, hz: number): void {
    const k = c.light;
    const clouds = CLOUDS[c.weather];

    // --- sky colour
    const bg = this.bgColor.copy(NIGHT_BG).lerp(this.base.bg, k);
    bg.lerp(DUSK, c.dusk * 0.35);
    bg.lerp(STORM_GREY.clone().multiplyScalar(0.3 + 0.7 * k), clouds * 0.6);

    // --- sun by day, moon by night, warm at sunrise and sunset
    this.sun.color.copy(MOON).lerp(this.base.sunColor, k).lerp(SUNSET, c.dusk * 0.6);
    this.sun.intensity = (0.5 + (this.base.sunI - 0.5) * k) * (1 - clouds * 0.65);
    const angle = ((c.hour - 6) / 12) * Math.PI; // 6h: east, 12h: overhead, 18h: west
    const night = k < 0.5;
    const a = night ? angle + Math.PI : angle;
    this.sun.position.set(cx + Math.cos(a) * 16, 8 + Math.abs(Math.sin(a)) * 16, cz + 8);
    this.sun.target.position.set(cx, 0, cz);

    this.hemi.color.copy(this.base.hemiSky).lerp(new THREE.Color('#5a6ab0'), 1 - k);
    this.hemi.groundColor.copy(this.base.hemiGround).lerp(new THREE.Color('#1a2030'), 1 - k);
    let hemiI = (0.55 + (this.base.hemiI - 0.55) * k) * (1 - clouds * 0.2);

    // storms: lightning
    if (c.weather === 'storm') {
      this.lightning -= dt;
      if (this.lightning < -3 - Math.random() * 6) this.lightning = 0.18;
      if (this.lightning > 0) {
        hemiI += 3.5;
        bg.lerp(new THREE.Color('#e8eeff'), 0.6);
      }
    }
    this.hemi.intensity = hemiI;
    this.nightLight.intensity = (1 - k) * 3.5;
    this.nightLight.position.set(hx, 1.8, hz + 0.6);

    // --- fog
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(bg);
    const thick = c.weather === 'fog' ? 1 : c.weather === 'snow' || c.weather === 'storm' ? 0.4 : c.weather === 'rain' ? 0.25 : 0;
    fog.near = this.base.fogNear * (1 - thick * 0.75);
    fog.far = this.base.fogFar * (1 - thick * 0.55);

    // --- rain and snow
    const raining = c.weather === 'rain' || c.weather === 'storm';
    this.rain.visible = raining;
    this.snow.visible = c.weather === 'snow';
    if (raining) this.fall(this.rain, this.drops, 3, c.weather === 'storm' ? 1400 : 900, 20, cx, cz, dt, true);
    if (this.snow.visible) this.fall(this.snow, this.flakes, 4, 1000, 1.6, cx, cz, dt, false);

    // --- seasons (only when the season changes)
    const season: Season = c.event === 'winter-festival' ? 'Winter' : c.season;
    if (season !== this.season) {
      this.season = season;
      this.applySeason(season);
    }
  }

  private fall(mesh: THREE.InstancedMesh, data: Float32Array, stride: number, count: number, speed: number, cx: number, cz: number, dt: number, rain: boolean): void {
    mesh.count = count;
    const d = this.dummy;
    for (let i = 0; i < count; i++) {
      const o = i * stride;
      data[o + 1] -= speed * dt * (rain ? 1 : 0.7 + (i % 5) * 0.12);
      if (rain) data[o] -= dt * 3;
      if (data[o + 1] < 0) {
        data[o + 1] += 12;
        data[o] = rnd(-16, 16);
        data[o + 2] = rnd(-14, 10);
      }
      if (data[o] < -16) data[o] += 32;
      let x = data[o];
      if (!rain) x += Math.sin(data[o + 1] * 1.3 + data[o + 3]) * 0.4; // flakes drift
      d.position.set(cx + x, data[o + 1], cz + data[o + 2]);
      d.rotation.set(0, 0, rain ? 0.15 : 0);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** new plants appeared: give them the colours of the season too */
  refresh(): void {
    this.season = null;
  }

  private applySeason(season: Season): void {
    if (this.ground) {
      this.ground.uSnow.value = season === 'Winter' ? 1 : 0;
      this.ground.uTint.value.set(season === 'Autumn' ? 0xffe8b8 : season === 'Summer' ? 0xfffae8 : 0xffffff);
    }
    this.scene.traverse((o) => {
      if (o instanceof THREE.InstancedMesh && o.userData.leaves && o.instanceColor) {
        let orig = this.originalLeaves.get(o);
        if (!orig) {
          orig = new Float32Array(o.instanceColor.array as Float32Array);
          this.originalLeaves.set(o, orig);
        }
        const arr = o.instanceColor.array as Float32Array;
        const c = new THREE.Color();
        for (let i = 0; i < o.count; i++) {
          c.fromArray(orig, i * 3);
          if (season === 'Autumn') c.copy(AUTUMN[i % AUTUMN.length]);
          else if (season === 'Winter') c.lerp(SNOWY, 0.55);
          else if (season === 'Summer') c.multiplyScalar(0.92);
          c.toArray(arr, i * 3);
        }
        o.instanceColor.needsUpdate = true;
      }
      if (o instanceof THREE.InstancedMesh && (o.userData.grass || o.userData.flowers)) {
        o.visible = season !== 'Winter' && !(season === 'Autumn' && o.userData.flowers);
        if (o.userData.grass) (o.material as THREE.MeshToonMaterial).color.set(season === 'Autumn' ? '#e0c070' : '#ffffff');
      }
    });
  }
}

function rnd(a: number, b: number): number {
  return a + Math.random() * (b - a);
}
