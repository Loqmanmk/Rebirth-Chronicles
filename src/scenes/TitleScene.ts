import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { driftingLights } from '../art/titleArt';
import { PRESETS, applyPreset } from '../dev/presets';
import {
  account,
  flushUpload,
  initAccount,
  onlineAvailable,
  playAsGuest,
  signInWithGoogle,
  signOutAccount,
} from '../online/account';
import { memory } from '../story/memory';
import { ageForLevel, stageForLevel } from '../systems/progression';
import { heroName, lookFromMemory } from '../art/playerLook';
import { clearSave, readSave } from '../systems/save';

const FONT = 'Georgia, "Times New Roman", serif';

/** the saved sign-in is looked up once, when the game opens */
let accountChecked = false;

interface MenuItem {
  label: string;
  action: () => void;
}

/** First screen: continue the saved game or start a new one. */
export class TitleScene extends Phaser.Scene {
  private items: MenuItem[] = [];
  private texts: Phaser.GameObjects.Text[] = [];
  private selected = 0;
  private note!: Phaser.GameObjects.Text;
  private band!: Phaser.GameObjects.Rectangle;
  private heading!: Phaser.GameObjects.Text;
  private subheading!: Phaser.GameObjects.Text;
  private who!: Phaser.GameObjects.Text;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;

  constructor() {
    super('Title');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#120e18');
    // Aetheria at night, seen from Willowbrook
    this.add.image(0, 0, 'title_bg').setOrigin(0).setScale(width / 320, height / 180);
    driftingLights(this, [0xd8ff80, 0xffe680], 0);

    // twinkling stars in the sky
    for (let i = 0; i < 40; i++) {
      const star = this.add.rectangle(
        Phaser.Math.Between(0, width),
        Phaser.Math.Between(0, height * 0.45),
        2,
        2,
        0xfff4d6,
        Phaser.Math.FloatBetween(0.15, 0.7),
      );
      this.tweens.add({
        targets: star,
        alpha: 0.1,
        duration: Phaser.Math.Between(900, 2600),
        yoyo: true,
        repeat: -1,
      });
    }

    this.heading = this.add
      .text(width / 2, height * 0.26, 'Rebirth Chronicles', {
        fontFamily: FONT,
        fontSize: '64px',
        color: '#fff4d6',
        stroke: '#c9a64a',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setShadow(0, 0, '#c9a64a', 18, true, true);
    this.subheading = this.add
      .text(width / 2, height * 0.26 + 56, 'A second life in the world of Aetheria', {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#e8e0f0',
        fontStyle: 'italic',
      })
      .setOrigin(0.5)
      .setShadow(0, 2, '#07061a', 6, true, true);

    // a dark band behind the menu, so it stays readable over the painting
    this.band = this.add
      .rectangle(width / 2, height * 0.63, 520, 150, 0x07061a, 0.55)
      .setStrokeStyle(1, 0xc9a64a, 0.6);

    this.note = this.add
      .text(width / 2, height - 36, '', { fontFamily: FONT, fontSize: '15px', color: '#8d8d99' })
      .setOrigin(0.5);

    this.keys = this.input.keyboard!.addKeys('UP,DOWN,W,S,Z,E,SPACE,ENTER') as Record<
      string,
      Phaser.Input.Keyboard.Key
    >;
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e.code));

    // who is playing, top right
    this.who = this.add
      .text(width - 18, 16, '', { fontFamily: FONT, fontSize: '15px', color: '#c9c0d8', align: 'right' })
      .setOrigin(1, 0)
      .setShadow(0, 2, '#07061a', 4, true, true);

    if (accountChecked) {
      void flushUpload(); // back from a game: send the last save online now
      this.afterAccount();
    } else {
      this.setMenu([], 'Loading...');
      initAccount().then(() => {
        accountChecked = true;
        if (this.sys.isActive()) this.afterAccount();
      });
    }
    sound.music('title');
    this.cameras.main.fadeIn(600, 0, 0, 0);
  }

  /** Choose an account first, then the usual menu. */
  private afterAccount(): void {
    this.drawWho();
    if (account().kind === 'none') this.showAccountMenu();
    else this.showMainMenu();
  }

  private drawWho(): void {
    const a = account();
    this.who.setText(
      a.kind === 'google' ? `Signed in as ${a.name}
${a.email ?? 'Google account'}` : a.kind === 'guest' ? 'Playing as a guest' : '',
    );
  }

  private showAccountMenu(message?: string): void {
    this.drawWho();
    const a = account();
    const google: MenuItem = {
      label: onlineAvailable ? 'Sign in with Google' : 'Sign in with Google (not set up yet)',
      action: () => this.googleSignIn(),
    };
    if (a.kind === 'guest') {
      this.setMenu(
        [google, { label: 'Back', action: () => this.showMainMenu() }],
        message ?? 'Sign in to keep your adventure online and play it on any device.',
      );
    } else if (a.kind === 'google') {
      this.setMenu(
        [
          { label: 'Sign out', action: () => this.signOut() },
          { label: 'Back', action: () => this.showMainMenu() },
        ],
        message ?? 'Your adventure is saved online with your Google account.',
      );
    } else {
      this.setMenu(
        [
          google,
          {
            label: 'Play as a guest',
            action: () => {
              playAsGuest();
              this.afterAccount();
            },
          },
        ],
        message ?? 'Google keeps your save online.  A guest save stays in this browser.',
      );
    }
  }

  private googleSignIn(): void {
    if (!onlineAvailable) {
      this.showAccountMenu('Google sign-in needs the Firebase settings first (see README).');
      return;
    }
    this.setMenu([], 'Opening the Google window...');
    signInWithGoogle()
      .then(() => {
        if (!this.sys.isActive()) return;
        sound.sfx('confirm');
        this.afterAccount();
      })
      .catch((err: Error) => {
        if (this.sys.isActive()) this.showAccountMenu(err.message);
      });
  }

  private signOut(): void {
    this.setMenu([], 'Signing out...');
    signOutAccount().then(() => {
      if (this.sys.isActive()) this.afterAccount();
    });
  }

  private accountItem(): MenuItem {
    const a = account();
    return {
      label: a.kind === 'google' ? 'Account: ' + a.name : 'Account: guest',
      action: () => this.showAccountMenu(),
    };
  }

  private showMainMenu(): void {
    this.drawWho();
    const save = readSave();
    if (save) {
      const { level } = save.player;
      this.setMenu(
        [
          {
            label: `Continue:  ${typeof save.memory.flags.heroName === 'string' ? save.memory.flags.heroName + ', ' : ''}level ${level}, age ${ageForLevel(level)} (${stageForLevel(level)})`,
            action: () => {
              memory.load(save.memory);
              this.startGame(true);
            },
          },
          { label: 'New Game', action: () => this.showEraseMenu() },
          this.accountItem(),
          this.item3D(),
          ...this.devItems(),
        ],
        'Up / Down to choose,  Enter to confirm',
      );
    } else {
      this.setMenu(
        [{ label: 'New Game', action: () => this.newGame() }, this.accountItem(), this.item3D(), ...this.devItems()],
        'Press Enter to begin your second life',
      );
    }
  }

/** The 3D test of Willowbrook (Three.js). It is only downloaded when chosen. */
  private item3D(): MenuItem {
    return { label: 'New: Willowbrook in 3D (test)', action: () => this.start3D() };
  }

  private start3D(): void {
    this.items = []; // ignore key presses while the 3D test runs
    this.setMenu([], 'Loading the 3D village...');
    const save = readSave();
    if (save) memory.load(save.memory);
    else memory.reset();
    const look = lookFromMemory(memory);
    const name = heroName(memory);
    const stage = stageForLevel(save?.player.level ?? 1);
    import('../three/village3d')
      .then(({ startVillage3D }) => {
        this.input.keyboard!.enabled = false;
        this.game.canvas.style.visibility = 'hidden';
        this.game.loop.sleep();
        sound.music('village');
        startVillage3D({
          look,
          name,
          stage,
          onExit: () => {
            this.game.canvas.style.visibility = 'visible';
            this.game.loop.wake();
            this.input.keyboard!.enabled = true;
            this.scene.restart();
          },
        });
      })
      .catch((err) => {
        console.error(err);
        this.showMainMenu();
        this.note.setText('The 3D village could not start on this device.');
      });
  }

  /** "Test menu" appears only with npm run dev, never in the published game. */
  private devItems(): MenuItem[] {
    if (!import.meta.env.DEV) return [];
    return [{ label: 'Test menu (dev only)', action: () => this.showTestMenu() }];
  }

  private showTestMenu(): void {
    this.setMenu(
      [
        ...PRESETS.map((p) => ({
          label: p.name,
          action: () => {
            applyPreset(p);
            memory.load(readSave()!.memory);
            this.startGame(true);
          },
        })),
        { label: 'Back', action: () => this.showMainMenu() },
      ],
      'TEST MENU: jump to any point of the story (this erases your save)',
      true,
    );
  }

  private showEraseMenu(): void {
    this.setMenu(
      [
        { label: 'No, keep my save', action: () => this.showMainMenu() },
        { label: 'Yes, erase it and start again', action: () => this.newGame() },
      ],
      'A new game erases your saved game.',
    );
  }

  private newGame(): void {
    clearSave();
    memory.reset();
    this.startGame(false);
  }

  private startGame(load: boolean): void {
    this.items = []; // ignore more key presses
    this.cameras.main.fadeOut(500, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (load) {
        this.scene.start('World', { load: true });
      } else {
        // choose who you will be, then the story begins
        this.scene.start('Creator', { mode: 'new' });
      }
    });
  }

  private setMenu(items: MenuItem[], note: string, compact = false): void {
    const { width, height } = this.scale;
    this.texts.forEach((t) => t.destroy());
    this.items = items;
    this.selected = 0;
    this.note.setText(note);
    // the long test list uses small rows over most of the screen
    const n = Math.max(items.length, 1);
    const step = compact ? 29 : n > 3 ? 40 : 44;
    const top = compact ? 104 : height * 0.6 - ((n - 1) * step) / 2;
    if (compact) this.band.setPosition(width / 2, height / 2 + 8).setSize(640, 390);
    else this.band.setPosition(width / 2, top + ((n - 1) * step) / 2).setSize(560, (n - 1) * step + 76);
    this.band.setOrigin(0.5);
    // the long test list needs the whole screen
    this.heading.setVisible(!compact);
    this.subheading.setVisible(!compact);
    this.texts = items.map((item, i) => {
      const text = this.add
        .text(width / 2, top + i * step, item.label, { fontFamily: FONT, fontSize: compact ? '17px' : '26px' })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      text.on('pointerover', () => {
        this.selected = i;
        this.drawMenu();
      });
      text.on('pointerdown', () => item.action());
      return text;
    });
    this.drawMenu();
  }

  private drawMenu(): void {
    this.texts.forEach((text, i) => {
      const active = i === this.selected;
      text.setColor(active ? '#ffd860' : '#8d8d99');
      text.setText((active ? '▶  ' : '') + this.items[i].label);
    });
  }

  private onKey(code: string): void {
    if (this.items.length === 0) return;
    const up = code === 'ArrowUp' || code === 'KeyW' || code === 'KeyZ';
    const down = code === 'ArrowDown' || code === 'KeyS';
    const confirm = code === 'KeyE' || code === 'Space' || code === 'Enter' || code === 'NumpadEnter';

    if (up || down) {
      const n = this.items.length;
      this.selected = (this.selected + (down ? 1 : n - 1)) % n;
      sound.sfx('select');
      this.drawMenu();
    }
    if (confirm) {
      sound.sfx('confirm');
      this.items[this.selected].action();
    }
  }
}
