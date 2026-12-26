import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { cannotJoin, friendHearts, friendMap, PHRASES } from '../coop/CoopWorld';
import { coop, invitationLink } from '../online/coop';
import { cleanGame, GAMES, goodGamesLeft, table, type GameId } from '../minigames/gameTable';
import { memory } from '../story/memory';
import { touch } from '../input/touch';
import { ALL_MAP_NAMES } from '../world/mapNames';

const FONT = 'Georgia, "Times New Roman", serif';
const W = 560;
const H = 400;
const ROWS = 9;

interface Row {
  label: string;
  run: () => void;
}

/** O: play with a friend. Invite, join with a code, go to your friend, say something. */
export class CoopPanel {
  open = false;
  private container: Phaser.GameObjects.Container;
  private info: Phaser.GameObjects.Text;
  private big: Phaser.GameObjects.Text;
  private help: Phaser.GameObjects.Text;
  private texts: Phaser.GameObjects.Text[] = [];
  private pad: Phaser.GameObjects.Text[] = [];
  private rows: Row[] = [];
  private selected = 0;
  /** the code being typed, or null */
  private typing: string | null = null;
  private note = '';
  /** the page with the mini-games */
  private games = false;
  private openedAt = 0;

  constructor(
    private scene: Phaser.Scene,
    private actions: { goToFriend: () => void; say: (i: number) => void; play: (id: GameId, solo: boolean) => void; answer: (yes: boolean) => void },
  ) {
    const { width, height } = scene.scale;
    const bg = scene.add.rectangle(0, 0, W, H, 0x1a1420, 0.96).setOrigin(0).setStrokeStyle(2, 0x9fe8ff).setInteractive();
    const title = scene.add.text(W / 2, 14, 'Play with a Friend', { fontFamily: FONT, fontSize: '22px', color: '#9fe8ff' }).setOrigin(0.5, 0);
    this.info = scene.add
      .text(W / 2, 50, '', { fontFamily: FONT, fontSize: '15px', color: '#c8c8d4', align: 'center', lineSpacing: 4, wordWrap: { width: W - 50 } })
      .setOrigin(0.5, 0);
    this.big = scene.add.text(W / 2, 150, '', { fontFamily: FONT, fontSize: '44px', color: '#ffd860' }).setOrigin(0.5);
    for (let i = 0; i < ROWS; i++) {
      const t = scene.add.text(W / 2, 0, '', { fontFamily: FONT, fontSize: '18px' }).setOrigin(0.5, 0).setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => {
        if (!this.open || !this.rows[i]) return;
        this.selected = i;
        this.confirm();
      });
      this.texts.push(t);
    }
    // digits to tap, for phones
    [...'1234567890', '⌫'].forEach((d, i) => {
      const t = scene.add
        .text(45 + i * 47, 215, d, { fontFamily: FONT, fontSize: '26px', color: '#fff4d6', backgroundColor: '#3a3048', padding: { x: 11, y: 6 } })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => {
        if (this.open && this.typing !== null) this.type(d === '⌫' ? null : d);
      });
      this.pad.push(t);
    });
    this.help = scene.add.text(W / 2, H - 26, '', { fontFamily: FONT, fontSize: '13px', color: '#8d8d99' }).setOrigin(0.5, 0);
    this.container = scene.add
      .container((width - W) / 2, (height - H) / 2, [bg, title, this.info, this.big, ...this.texts, ...this.pad, this.help])
      .setDepth(150)
      .setVisible(false);
    scene.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e));

    const refresh = () => {
      if (coop.connected) this.typing = null;
      this.note = '';
      this.selected = 0;
      this.draw();
    };
    coop.on('change', refresh);
    coop.on('game', refresh);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      coop.off('change', refresh);
      coop.off('game', refresh);
    });
  }

  /** `code`: from an invitation link */
  show(code = ''): void {
    this.open = true;
    this.openedAt = this.scene.time.now;
    this.selected = 0;
    this.note = '';
    this.typing = code || null;
    this.games = false;
    this.container.setVisible(true);
    this.scene.game.events.emit('player-busy', true);
    this.draw();
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.container.setVisible(false);
    this.scene.game.events.emit('player-busy', false);
  }

  /** Esc: one step back */
  back(): void {
    if (this.typing !== null) {
      this.typing = null;
      this.selected = 0;
      this.draw();
    } else if (this.games) {
      this.games = false;
      this.selected = 0;
      this.draw();
    } else this.close();
  }

  /** the rows of the mini-games page */
  private gamesPage(): { info: string; big: string; top: number; rows: Row[] } {
    const friend = coop.connected ? coop.friend : null;
    const left = goodGamesLeft(memory);
    const info = friend
      ? `Invite ${friend.name} to a game at the Fairground!   You ${table.mine}  -  ${table.theirs} ${friend.name}\n` +
        (left ? `Good prizes for your next ${left === 1 ? 'game' : left + ' games'} today, also for the one who loses.` : 'Small prizes now. The good ones come back tomorrow.')
      : 'Practise alone at the Fairground and beat your own record.\nThe prizes are for games with a friend.';
    return {
      info,
      big: '',
      top: 150,
      rows: [
        ...GAMES.map((g) => ({
          label: friend ? `${g.name}   (${g.short})` : g.name,
          run: () => {
            this.close();
            this.actions.play(g.id, !friend);
          },
        })),
        { label: 'Back', run: () => this.back() },
      ],
    };
  }

  private onKey(e: KeyboardEvent): void {
    if (!this.open || this.scene.time.now - this.openedAt < 200) return;
    if (this.typing !== null) {
      if (/^[0-9]$/.test(e.key)) return this.type(e.key);
      // (some keyboards need Shift for the digits in the top row)
      if (/^Digit[0-9]$/.test(e.code)) return this.type(e.code[5]);
      if (e.code === 'Backspace') return this.type(null);
    }
    const move = ['ArrowUp', 'KeyW', 'KeyZ'].includes(e.code) ? -1 : ['ArrowDown', 'KeyS'].includes(e.code) ? 1 : 0;
    if (move) {
      this.selected = (this.selected + move + this.rows.length) % this.rows.length;
      sound.sfx('select');
      this.draw();
    } else if (['KeyE', 'Enter', 'Space', 'NumpadEnter'].includes(e.code)) this.confirm();
  }

  private confirm(): void {
    sound.sfx('confirm');
    this.rows[this.selected]?.run();
  }

  /** a digit, or null to erase the last one */
  private type(d: string | null): void {
    const now = this.typing ?? '';
    this.typing = d === null ? now.slice(0, -1) : (now + d).slice(0, 6);
    coop.error = '';
    this.note = '';
    sound.sfx('select');
    this.draw();
  }

  private join(): void {
    if (this.typing?.length !== 6) {
      this.note = 'The code has 6 digits.';
      this.draw();
      return;
    }
    void coop.join(this.typing);
  }

  private async copyLink(): Promise<void> {
    const link = invitationLink(coop.code);
    try {
      await navigator.clipboard.writeText(link);
      this.note = 'Link copied! Send it to your friend.';
    } catch {
      this.note = link; // the browser does not allow it: read it from the screen
    }
    this.draw();
  }

  private layout(): { info: string; big: string; top: number; rows: Row[]; pad?: boolean } {
    const close: Row = { label: 'Close', run: () => this.close() };
    const mini = (label: string): Row => ({
      label,
      run: () => {
        this.games = true;
        this.selected = 0;
        this.draw();
      },
    });
    const invite = coop.connected ? cleanGame(table.invite) : undefined;
    if (invite) {
      const answer = (yes: boolean) => () => {
        this.close();
        this.actions.answer(yes);
      };
      return {
        info: `${coop.friend?.name} invites you to play at the Fairground:`,
        big: invite.name,
        top: 215,
        rows: [{ label: 'Let’s play!', run: answer(true) }, { label: 'Not now', run: answer(false) }],
      };
    }
    if (this.games && this.typing === null && coop.status !== 'joining') return this.gamesPage();
    if (coop.status === 'waiting') {
      if (!coop.code) return { info: 'Opening a room…', big: '', top: 230, rows: [{ label: 'Cancel', run: () => coop.leave() }] };
      return {
        info: 'Give this code to your friend. They press O and choose "Join with a code".\nYou can close this window and keep playing while you wait.',
        big: `${coop.code.slice(0, 3)} ${coop.code.slice(3)}`,
        top: 210,
        rows: [close, { label: 'Copy an invitation link', run: () => void this.copyLink() }, { label: 'Cancel the invitation', run: () => coop.leave() }],
      };
    }
    if (coop.status === 'joining') return { info: 'Looking for your friend…', big: '', top: 230, rows: [{ label: 'Cancel', run: () => coop.leave() }] };
    if (coop.connected && coop.friend) {
      const map = friendMap();
      const h = friendHearts();
      return {
        info: `You are playing with ${coop.friend.name}  ·  level ${h.level}  ·  ${map ? ALL_MAP_NAMES[map] : 'on the way'}`,
        big: '',
        top: 80,
        rows: [
          {
            label: `Go to ${coop.friend.name}`,
            run: () => {
              const no = cannotJoin();
              if (no) {
                this.note = no;
                this.draw();
                return;
              }
              this.close();
              this.actions.goToFriend();
            },
          },
          mini('Mini-games'),
          ...PHRASES.map((p, i) => ({
            label: `Say "${p}"   (${(i + 6) % 10})`,
            run: () => {
              this.close();
              this.actions.say(i);
            },
          })),
          { label: 'Stop playing together', run: () => coop.leave() },
          close,
        ],
      };
    }
    if (this.typing !== null)
      return {
        info: 'Type the 6 digits your friend gave you.',
        big: (this.typing + '······').slice(0, 6).replace(/(...)/, '$1 '),
        top: 262,
        rows: [{ label: 'Join', run: () => this.join() }, { label: 'Back', run: () => this.back() }],
        pad: true,
      };
    return {
      info: 'Two heroes in the same world: walk together, share the monsters,\nand both get the XP and the loot. Everyone keeps their own story and save.',
      big: '',
      top: 170,
      rows: [
        { label: 'Invite a friend', run: () => void coop.host() },
        {
          label: 'Join with a code',
          run: () => {
            coop.error = '';
            this.typing = '';
            this.selected = 0;
            this.draw();
          },
        },
        mini('Practise the mini-games alone'),
        close,
      ],
    };
  }

  private draw(): void {
    if (!this.open) return;
    const l = this.layout();
    this.rows = l.rows;
    this.selected = Math.min(this.selected, l.rows.length - 1);
    this.info.setText(l.info);
    this.big.setText(l.big).setY(l.pad ? 120 : 150);
    this.pad.forEach((t) => t.setVisible(l.pad === true));
    this.texts.forEach((t, i) => {
      const row = l.rows[i];
      t.setVisible(Boolean(row));
      if (row) t.setText((i === this.selected ? '▶  ' : '') + row.label).setY(l.top + i * 32).setColor(i === this.selected ? '#ffd860' : '#c8c8d4');
    });
    const problem = this.note || coop.error;
    this.help
      .setText(problem || (touch.active ? '' : 'Up/Down: choose    E: confirm    Esc: back'))
      .setColor(problem ? '#ffb0a0' : '#8d8d99')
      .setAlign('center')
      .setOrigin(0.5, 1)
      .setY(H - 10);
  }
}
