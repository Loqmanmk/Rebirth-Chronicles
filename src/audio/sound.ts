/**
 * Sound effects and music, all made in the browser with the Web Audio API.
 * No audio files: every sound is a few oscillators and some noise.
 *
 * Browsers only allow sound after the player pressed a key or clicked,
 * so the audio starts on the first input (see unlock()).
 * M = music on/off, N = sound effects on/off. Volume levels are set in the pause menu (Esc).
 * Settings are remembered in this browser.
 */

export type Sfx =
  | 'swing' | 'hit' | 'kill' | 'hurt' | 'cast' | 'heal' | 'levelup' | 'quest'
  | 'select' | 'confirm' | 'travel' | 'slam' | 'roar' | 'shot' | 'technique' | 'blink' | 'craft' | 'build';

export type Mood =
  | 'title' | 'village' | 'academy' | 'dungeon' | 'city' | 'wild' | 'boss' | 'abyss' | 'ending' | 'sky';

interface Track {
  bpm: number;
  /** root note as a MIDI number */
  root: number;
  /** semitones above the root, one per step; null = rest */
  lead: (number | null)[];
  bass: (number | null)[];
  leadWave: OscillatorType;
  /** length of a lead note, in steps */
  leadLength?: number;
}

const TRACKS: Record<Mood, Track> = {
  title: {
    bpm: 76, root: 65, leadWave: 'triangle', leadLength: 2,
    lead: [0, null, 4, null, 7, null, 12, null, 11, null, 7, null, 4, null, 2, null],
    bass: [-12, null, null, null, -8, null, null, null, -15, null, null, null, -10, null, null, null],
  },
  village: {
    bpm: 96, root: 72, leadWave: 'square',
    lead: [0, 4, 7, 4, 9, 7, 4, null, 2, 5, 9, 5, 7, null, 4, null],
    bass: [-24, null, -17, null, -24, null, -17, null, -22, null, -15, null, -17, null, -20, null],
  },
  academy: {
    bpm: 104, root: 67, leadWave: 'square',
    lead: [0, 2, 4, 7, 4, 2, 0, null, 5, 4, 2, 4, 0, null, -1, null],
    bass: [-24, null, -12, null, -19, null, -12, null, -20, null, -8, null, -17, null, -12, null],
  },
  city: {
    bpm: 116, root: 74, leadWave: 'square',
    lead: [0, 4, 7, 12, 7, 4, 9, 7, 5, 9, 12, 9, 7, 4, 2, null],
    bass: [-24, -12, -24, -12, -19, -7, -19, -7, -22, -10, -22, -10, -17, -5, -17, -5],
  },
  dungeon: {
    bpm: 70, root: 57, leadWave: 'triangle', leadLength: 3,
    lead: [0, null, null, 3, null, null, 7, null, 6, null, null, 3, null, null, 2, null],
    bass: [-12, null, null, null, -12, null, null, null, -13, null, null, null, -13, null, null, null],
  },
  wild: {
    bpm: 98, root: 64, leadWave: 'triangle',
    lead: [0, 3, 7, 10, 7, 3, 5, null, 3, 7, 10, 12, 10, 7, 3, null],
    bass: [-24, null, -17, null, -24, null, -14, null, -20, null, -13, null, -22, null, -15, null],
  },
  boss: {
    bpm: 152, root: 62, leadWave: 'sawtooth',
    lead: [0, 0, 3, 0, 5, 0, 6, 5, 0, 0, 3, 0, 8, 7, 6, 3],
    bass: [-24, -24, -12, -24, -24, -12, -24, -13, -24, -24, -12, -24, -21, -21, -18, -18],
  },
  abyss: {
    bpm: 58, root: 59, leadWave: 'sine', leadLength: 4,
    lead: [0, null, null, null, 1, null, null, null, 6, null, null, null, 5, null, 1, null],
    bass: [-24, null, null, null, null, null, null, null, -23, null, null, null, null, null, null, null],
  },
  sky: {
    bpm: 88, root: 74, leadWave: 'triangle', leadLength: 2,
    lead: [0, null, 7, null, 11, null, 14, null, 12, null, 7, null, 4, null, 9, null],
    bass: [-24, null, null, null, -17, null, null, null, -20, null, null, null, -15, null, null, null],
  },
  ending: {
    bpm: 72, root: 69, leadWave: 'triangle', leadLength: 2,
    lead: [0, null, 4, null, 7, null, 11, null, 12, null, 11, null, 7, null, 4, 2],
    bass: [-24, null, null, null, -20, null, null, null, -17, null, null, null, -19, null, null, null],
  },
};

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

/** volume levels: 0 = off, 1 = low, 2 = medium, 3 = high */
export const LEVEL_NAMES = ['Off', 'Low', 'Medium', 'High'];
const MUSIC_GAIN = [0, 0.08, 0.16, 0.26];
const SFX_GAIN = [0, 0.25, 0.5, 0.8];

function readLevel(key: string, oldKey: string): number {
  try {
    const v = localStorage.getItem(key);
    if (v !== null) return Math.max(0, Math.min(3, Number(v) || 0));
    return localStorage.getItem(oldKey) === 'off' ? 0 : 2; // settings from before the volume levels
  } catch {
    return 2;
  }
}

function writeLevel(key: string, level: number): void {
  try {
    localStorage.setItem(key, String(level));
  } catch {
    // private window: the setting is just not remembered
  }
}

class SoundSystem {
  private ctx: AudioContext | null = null;
  private sfxGain!: GainNode;
  private musicGain!: GainNode;
  private noise!: AudioBuffer;
  musicLevel = readLevel('rc-music-level', 'rc-music');
  sfxLevel = readLevel('rc-sfx-level', 'rc-sfx');
  /** the level to come back to when M / N switch the sound on again */
  private lastMusic = this.musicLevel || 2;
  private lastSfx = this.sfxLevel || 2;

  get musicOn(): boolean {
    return this.musicLevel > 0;
  }

  get sfxOn(): boolean {
    return this.sfxLevel > 0;
  }

  private mood: Mood | null = null;
  private timer: number | null = null;
  private step = 0;
  private nextNoteTime = 0;

  /** Call on the first key press or click: browsers block sound before that. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      const master = this.ctx.createGain();
      master.gain.value = 0.9;
      master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = SFX_GAIN[this.sfxLevel];
      this.sfxGain.connect(master);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = MUSIC_GAIN[this.musicLevel];
      this.musicGain.connect(master);
      // one second of white noise, for hits and slams
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.mood && this.timer === null) this.startLoop();
  }

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  setMusicLevel(level: number): void {
    this.musicLevel = Math.max(0, Math.min(3, level));
    if (this.musicLevel > 0) this.lastMusic = this.musicLevel;
    writeLevel('rc-music-level', this.musicLevel);
    if (this.ctx) this.musicGain.gain.setTargetAtTime(MUSIC_GAIN[this.musicLevel], this.ctx.currentTime, 0.05);
  }

  setSfxLevel(level: number): void {
    this.sfxLevel = Math.max(0, Math.min(3, level));
    if (this.sfxLevel > 0) this.lastSfx = this.sfxLevel;
    writeLevel('rc-sfx-level', this.sfxLevel);
    if (this.ctx) this.sfxGain.gain.setTargetAtTime(SFX_GAIN[this.sfxLevel], this.ctx.currentTime, 0.05);
  }

  toggleMusic(): boolean {
    this.setMusicLevel(this.musicOn ? 0 : this.lastMusic);
    return this.musicOn;
  }

  toggleSfx(): boolean {
    this.setSfxLevel(this.sfxOn ? 0 : this.lastSfx);
    return this.sfxOn;
  }

  // ---------------------------------------------------------- building blocks

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    opts: { slideTo?: number; delay?: number; out?: GainNode } = {},
  ): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, t + dur);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(env).connect(opts.out ?? this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private hiss(dur: number, vol: number, filterFreq: number, delay = 0): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const env = ctx.createGain();
    env.gain.setValueAtTime(vol, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(env).connect(this.sfxGain);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  // ---------------------------------------------------------- effects

  sfx(name: Sfx): void {
    if (!this.ready || !this.sfxOn) return;
    switch (name) {
      case 'swing':
        this.hiss(0.09, 0.25, 2400);
        break;
      case 'hit':
        this.hiss(0.07, 0.4, 1200);
        this.tone(180, 0.08, 'square', 0.12, { slideTo: 90 });
        break;
      case 'kill':
        this.tone(330, 0.12, 'square', 0.12, { slideTo: 110 });
        this.hiss(0.15, 0.25, 800);
        break;
      case 'hurt':
        this.tone(220, 0.18, 'sawtooth', 0.15, { slideTo: 80 });
        break;
      case 'cast':
        this.tone(520, 0.18, 'triangle', 0.15, { slideTo: 1040 });
        break;
      case 'shot':
        this.tone(700, 0.08, 'square', 0.05, { slideTo: 350 });
        break;
      case 'heal':
        [0, 4, 7].forEach((n, i) => this.tone(midi(76 + n), 0.18, 'sine', 0.12, { delay: i * 0.06 }));
        break;
      case 'technique':
        this.tone(220, 0.3, 'sawtooth', 0.1, { slideTo: 880 });
        this.tone(330, 0.3, 'triangle', 0.12, { slideTo: 1320, delay: 0.03 });
        break;
      case 'levelup':
        [0, 4, 7, 12].forEach((n, i) => this.tone(midi(72 + n), 0.22, 'square', 0.1, { delay: i * 0.09 }));
        break;
      case 'quest':
        [7, 12].forEach((n, i) => this.tone(midi(72 + n), 0.25, 'triangle', 0.14, { delay: i * 0.12 }));
        break;
      case 'select':
        this.tone(880, 0.04, 'square', 0.05);
        break;
      case 'confirm':
        this.tone(660, 0.06, 'square', 0.06);
        this.tone(990, 0.08, 'square', 0.06, { delay: 0.05 });
        break;
      case 'travel':
        this.tone(300, 0.4, 'sine', 0.1, { slideTo: 600 });
        break;
      case 'slam':
        this.hiss(0.4, 0.6, 400);
        this.tone(70, 0.4, 'sine', 0.3, { slideTo: 35 });
        break;
      case 'roar':
        this.tone(110, 0.6, 'sawtooth', 0.15, { slideTo: 55 });
        this.hiss(0.5, 0.2, 600);
        break;
      case 'craft':
        [0, 7, 12].forEach((n, i) => {
          this.hiss(0.05, 0.3, 3000, i * 0.12);
          this.tone(midi(84 + n), 0.12, 'square', 0.08, { delay: i * 0.12 });
        });
        break;
      case 'build':
        for (let i = 0; i < 4; i++) this.hiss(0.08, 0.35, 900, i * 0.15);
        this.tone(midi(72), 0.4, 'triangle', 0.15, { delay: 0.6 });
        this.tone(midi(79), 0.5, 'triangle', 0.15, { delay: 0.75 });
        break;
      case 'blink':
        this.tone(1200, 0.15, 'sine', 0.1, { slideTo: 200 });
        break;
    }
  }

  // ---------------------------------------------------------- music

  /** Change the background music (it keeps playing if it is already this mood). */
  music(mood: Mood): void {
    if (this.mood === mood) return;
    this.mood = mood;
    this.step = 0;
    if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.1;
    if (this.timer === null && this.ctx) this.startLoop();
  }

  private startLoop(): void {
    if (!this.ctx) return;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    // look a little ahead and schedule the notes precisely in audio time
    this.timer = window.setInterval(() => this.schedule(), 50);
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.mood || ctx.state !== 'running') return;
    const track = TRACKS[this.mood];
    const stepTime = 60 / track.bpm / 2; // eighth notes
    while (this.nextNoteTime < ctx.currentTime + 0.2) {
      const i = this.step % track.lead.length;
      const delay = Math.max(0, this.nextNoteTime - ctx.currentTime);
      const lead = track.lead[i];
      if (lead !== null) {
        this.tone(midi(track.root + lead), stepTime * (track.leadLength ?? 1) * 0.95, track.leadWave, 0.12, {
          delay,
          out: this.musicGain,
        });
      }
      const bass = track.bass[i];
      if (bass !== null) {
        this.tone(midi(track.root + bass), stepTime * 1.8, 'triangle', 0.22, { delay, out: this.musicGain });
      }
      this.nextNoteTime += stepTime;
      this.step++;
    }
  }
}

/** The one sound system of the game. */
export const sound = new SoundSystem();
