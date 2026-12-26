import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { consume } from '../input/touch';
import { memory } from '../story/memory';
import { FISH_XP, keepFish, RANK_NAMES, whatBites, type Fish, type Liquid } from '../systems/fishing';
import type { MapId } from '../world/types';

const FONT = 'Georgia, "Times New Roman", serif';
const PANEL_W = 480;
const PANEL_H = 130;
const BAR_W = 400;
const BAR_X = (PANEL_W - BAR_W) / 2;
const MAX_SLIPS = 3;
/** time to react when the fish bites (ms) */
const BITE_WINDOW = 1100;

/** how hard each rank fights: good pulls needed, speed of the marker, size of the green zone */
const FIGHT = [
  { need: 2, speed: 0.65, zone: 0.32 },
  { need: 3, speed: 0.85, zone: 0.25 },
  { need: 4, speed: 1.05, zone: 0.19 },
];

type State = 'off' | 'waiting' | 'bite' | 'reeling';

/**
 * Fishing (drawn in the UI scene): wait for the bite, press E, then pull (E)
 * each time the marker is in the green zone. Works with the Talk button on touch screens.
 */
export class Fishing {
  private state: State = 'off';
  private container: Phaser.GameObjects.Container;
  private title: Phaser.GameObjects.Text;
  private bar: Phaser.GameObjects.Rectangle;
  private zone: Phaser.GameObjects.Rectangle;
  private marker: Phaser.GameObjects.Rectangle;
  private status: Phaser.GameObjects.Text;
  private keys: Record<string, Phaser.Input.Keyboard.Key>;

  private hooked: Fish | 'treasure' = 'treasure';
  private changeAt = 0;
  private startedAt = 0;
  private pos = 0;
  private dir = 1;
  private speed = 0;
  private zoneStart = 0;
  private zoneSize = 0;
  private good = 0;
  private slips = 0;
  private need = 0;

  constructor(private scene: Phaser.Scene) {
    const { width, height } = scene.scale;
    const bg = scene.add.rectangle(0, 0, PANEL_W, PANEL_H, 0x1a1420, 0.94).setOrigin(0).setStrokeStyle(2, 0x4aa8ff);
    this.title = scene.add.text(PANEL_W / 2, 14, '', { fontFamily: FONT, fontSize: '17px', color: '#fff4d6' }).setOrigin(0.5, 0);
    this.bar = scene.add.rectangle(BAR_X, 52, BAR_W, 20, 0x26304a).setOrigin(0);
    this.zone = scene.add.rectangle(BAR_X, 52, 10, 20, 0x4fc878).setOrigin(0);
    this.marker = scene.add.rectangle(BAR_X, 48, 6, 28, 0xffffff).setOrigin(0.5, 0);
    this.status = scene.add.text(PANEL_W / 2, 92, '', { fontFamily: FONT, fontSize: '15px', color: '#c8c8d4' }).setOrigin(0.5, 0);
    this.container = scene.add
      .container((width - PANEL_W) / 2, height * 0.66, [bg, this.title, this.bar, this.zone, this.marker, this.status])
      .setDepth(90)
      .setVisible(false);
    this.keys = scene.input.keyboard!.addKeys('E,SPACE') as Record<string, Phaser.Input.Keyboard.Key>;
  }

  get active(): boolean {
    return this.state !== 'off';
  }

  start(map: MapId, liquid: Liquid): void {
    if (this.active) return;
    this.hooked = whatBites(memory, map, liquid);
    this.state = 'waiting';
    this.startedAt = this.scene.time.now;
    this.changeAt = this.startedAt + Phaser.Math.Between(1500, 4500);
    this.show('Waiting for a bite...', 'Press E when you see the  !      Esc: stop');
    this.scene.game.events.emit('player-busy', true);
    sound.sfx('select');
  }

  /** Esc: put the rod away */
  cancel(): void {
    if (this.active) this.finish();
  }

  private show(title: string, status: string): void {
    const reeling = this.state === 'reeling';
    this.title.setText(title);
    this.status.setText(status);
    for (const part of [this.bar, this.zone, this.marker]) part.setVisible(reeling);
    this.container.setVisible(true);
  }

  update(delta: number): void {
    if (!this.active) return;
    const just = Phaser.Input.Keyboard.JustDown;
    const now = this.scene.time.now;
    // always read the keys, so an old key press is not used later
    const keys = [this.keys.E, this.keys.SPACE].map((k) => just(k)).some(Boolean);
    const taps = [consume('talk'), consume('attack')].some(Boolean);
    const pressed = (keys || taps) && now - this.startedAt > 350;

    if (this.state === 'waiting') {
      if (pressed) {
        this.say('Too early! Wait for the  !');
        this.finish();
      } else if (now >= this.changeAt) {
        this.state = 'bite';
        this.changeAt = now + BITE_WINDOW;
        this.show('!   A bite! Press E!   !', '');
        this.scene.game.events.emit('fishing-bite');
        sound.sfx('quest');
      }
      return;
    }
    if (this.state === 'bite') {
      if (pressed) this.startReeling();
      else if (now >= this.changeAt) {
        this.say('It got away with the bait...');
        this.finish();
      }
      return;
    }

    this.pos += (this.dir * this.speed * delta) / 1000;
    if (this.pos >= 1 || this.pos <= 0) {
      this.pos = Phaser.Math.Clamp(this.pos, 0, 1);
      this.dir = this.pos > 0.5 ? -1 : 1;
    }
    if (pressed) this.pull();
    if (this.active) this.draw();
  }

  private startReeling(): void {
    const fight = FIGHT[this.hooked === 'treasure' ? 0 : this.hooked.rank];
    this.state = 'reeling';
    this.startedAt = this.scene.time.now;
    this.need = fight.need;
    this.speed = fight.speed;
    this.zoneSize = fight.zone;
    this.good = 0;
    this.slips = 0;
    this.pos = 0;
    this.dir = 1;
    this.moveZone();
    const what = this.hooked === 'treasure' ? 'Something heavy' : this.hooked.rank === 2 ? 'Something HUGE' : 'Something';
    this.show(`${what} is pulling! Press E in the green zone`, '');
    this.draw();
  }

  private moveZone(): void {
    this.zoneStart = Phaser.Math.FloatBetween(0.05, 0.95 - this.zoneSize);
  }

  private draw(): void {
    this.zone.setPosition(BAR_X + this.zoneStart * BAR_W, 52);
    this.zone.width = this.zoneSize * BAR_W;
    this.marker.setX(BAR_X + this.pos * BAR_W);
    this.status.setText(`Pulls: ${this.good} / ${this.need}        Slips: ${this.slips} / ${MAX_SLIPS}`);
  }

  private pull(): void {
    const inside = this.pos >= this.zoneStart && this.pos <= this.zoneStart + this.zoneSize;
    if (inside) {
      this.good++;
      this.moveZone();
      sound.sfx('confirm');
    } else {
      this.slips++;
      sound.sfx('hurt');
    }
    this.marker.setFillStyle(inside ? 0x7be09a : 0xe0404a);
    this.scene.time.delayedCall(160, () => this.marker.setFillStyle(0xffffff));
    if (this.good >= this.need) this.land();
    else if (this.slips >= MAX_SLIPS) {
      this.say('The line snapped! It was a strong one.');
      this.finish();
    }
  }

  private land(): void {
    if (this.hooked === 'treasure') {
      const gold = Phaser.Math.Between(25, 60);
      memory.addItem('gold', gold);
      this.scene.game.events.emit('fish-caught', 30);
      this.say(`An old chest, full of mud... and ${gold} gold!`);
    } else {
      const f = this.hooked;
      const c = keepFish(memory, f);
      this.scene.game.events.emit('fish-caught', c.size);
      this.scene.game.events.emit('story-xp', FISH_XP[f.rank] * (c.first ? 2 : 1));
      const note = c.first ? 'New in your fish book!' : c.record ? 'Your biggest one yet!' : `A ${RANK_NAMES[f.rank]} fish.`;
      this.say(`You caught ${f.id === 'kingcarp' ? 'the' : /^[AEIOU]/.test(f.name) ? 'an' : 'a'} ${f.name}!  ${c.size} cm\n${note}`);
    }
    sound.sfx('levelup');
    this.finish();
    this.scene.game.events.emit('request-save');
  }

  private say(text: string): void {
    this.scene.game.events.emit('toast', text);
  }

  private finish(): void {
    this.state = 'off';
    this.container.setVisible(false);
    this.scene.game.events.emit('fishing-end');
    this.scene.game.events.emit('player-busy', false);
  }
}
