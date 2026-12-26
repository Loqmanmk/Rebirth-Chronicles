import Phaser from 'phaser';
import { timeLabel, WEATHER_NAMES, type ClockState } from '../systems/clock';
import { use3D } from '../three/World3D';
import { ProgressPanel } from '../ui/ProgressPanel';
import { friendConversation, sideObjectives } from '../story/friends';
import { petMenu } from '../story/pets';
import { Fishing } from '../minigames/Fishing';
import { CookPanel } from '../ui/CookPanel';
import { DecorPanel } from '../ui/DecorPanel';
import { PhotoMode, type PhotoTarget } from '../ui/PhotoMode';
import type { Liquid } from '../systems/fishing';
import { sound } from '../audio/sound';
import { SPELLS, SPELL_BY_ID, type SpellId } from '../magic/spells';
import type { Stats } from '../systems/progression';
import { Meditation } from '../minigames/Meditation';
import { GUILD_BY_ID, playerGuild, rankName } from '../guilds/guilds';
import { currentChapter } from '../story/chapters';
import { CONVERSATIONS } from '../story/dialogues';
import { awakeLevel, heldWeapon, holdWeapon, levelText, nextWeapon } from '../items/weapons';
import { memory } from '../story/memory';
import { CoopPanel } from '../ui/CoopPanel';
import { EmotePanel } from '../ui/EmotePanel';
import { cannotJoin, friendHearts, friendMap } from '../coop/CoopWorld';
import { coop, takeInvitation } from '../online/coop';
import { ALL_MAP_NAMES } from '../world/mapNames';
import { heroName } from '../art/playerLook';
import { lifeNumber } from '../systems/rebirth';
import { DialogueBox } from '../ui/DialogueBox';
import { CraftPanel, InventoryPanel } from '../ui/BagPanels';
import { PauseMenu } from '../ui/PauseMenu';
import { TravelPanel } from '../ui/TravelPanel';
import { WorldMapPanel } from '../ui/WorldMapPanel';
import { TouchControls } from '../ui/TouchControls';
import { touch } from '../input/touch';
import type { WorldScene } from './WorldScene';
import type { MapId } from '../world/types';

interface UIData {
  location: string;
  region: string;
}

const FONT = 'Georgia, "Times New Roman", serif';
const MANA_BAR_W = 124;
const SLOT = 40;

interface SpellSlot {
  id: SpellId;
  frame: Phaser.GameObjects.Rectangle;
  icon: Phaser.GameObjects.Image;
}

/** Text and health drawn on top of the world (not affected by the camera zoom). */
export class UIScene extends Phaser.Scene {
  private hearts: Phaser.GameObjects.Image[] = [];
  private toast!: Phaser.GameObjects.Text;
  private manaFill!: Phaser.GameObjects.Rectangle;
  private slots: SpellSlot[] = [];
  private spellLabel!: Phaser.GameObjects.Text;
  private place: UIData = { location: '', region: '' };
  private infoLabel!: Phaser.GameObjects.Text;
  private levelLabel!: Phaser.GameObjects.Text;
  private xpFill!: Phaser.GameObjects.Rectangle;
  private statsPanel!: Phaser.GameObjects.Container;
  private statsText!: Phaser.GameObjects.Text;
  /** guild technique slot (bottom-right) */
  private guildBox!: Phaser.GameObjects.Container;
  private weaponIcon!: Phaser.GameObjects.Image;
  private weaponStars!: Phaser.GameObjects.Text;
  private guildIcon!: Phaser.GameObjects.Image;
  private guildCooldown!: Phaser.GameObjects.Rectangle;
  private guildLabel!: Phaser.GameObjects.Text;
  private shownGuild = '';
  private dialogue!: DialogueBox;
  private bag!: InventoryPanel;
  private workbench!: CraftPanel;
  private fishing!: Fishing;
  private cook!: CookPanel;
  private decorate!: DecorPanel;
  private photo!: PhotoMode;
  private goldLabel!: Phaser.GameObjects.Text;
  private diamondIcon!: Phaser.GameObjects.Image;
  private diamondLabel!: Phaser.GameObjects.Text;
  /** day, season, time and weather */
  private clockLabel!: Phaser.GameObjects.Text;
  /** classic 2D view: night darkening and falling rain / snow */
  private nightTint!: Phaser.GameObjects.Rectangle;
  private weather2d!: Phaser.GameObjects.Particles.ParticleEmitter;
  private weatherShown = '';
  private hudWidth = 0;
  private objectiveShown = '';
  /** H: achievements and daily quests */
  private progress!: ProgressPanel;
  private savedNote!: Phaser.GameObjects.Text;
  private questText!: Phaser.GameObjects.Text;
  private chapterText!: Phaser.GameObjects.Text;
  private hudText!: Phaser.GameObjects.Text;
  private meditation!: Meditation;
  private pause!: PauseMenu;
  private travel!: TravelPanel;
  private worldMap!: WorldMapPanel;
  private hint!: Phaser.GameObjects.Text;
  /** the texts you see only when you arrive */
  private intro: Phaser.GameObjects.Text[] = [];
  private touchLayout = false;
  private touchUi!: TouchControls;
  /** soft dark panels behind the HUD, so it reads well on any ground */
  private hudBox!: Phaser.GameObjects.Graphics;
  private questBox!: Phaser.GameObjects.Graphics;
  private meditationPending = false;
  private coopPanel!: CoopPanel;
  private emotes!: EmotePanel;
  /** the friend (or the waiting code) under the hearts */
  private coopLabel!: Phaser.GameObjects.Text;

  constructor() {
    super('UI');
  }

  create(data: UIData): void {
    this.hudWidth = 0;
    this.objectiveShown = '';
    this.weatherShown = '';
    this.touchLayout = false;
    // this scene restarts on every map change: forget the icons of the last run
    this.hearts = [];
    const { width, height } = this.scale;

    // small permanent label, top-left
    this.place = data;
    this.hudBox = this.add.graphics();
    this.questBox = this.add.graphics();
    this.infoLabel = this.add
      .text(16, 12, '', {
        fontFamily: FONT,
        fontSize: '15px',
        color: '#ffffff',
        stroke: '#1a1420',
        strokeThickness: 4,
        lineSpacing: 2,
      })
      .setAlpha(0.9);

    // health hearts
    this.drawHearts();
    this.registry.events.on('changedata-hp', this.drawHearts, this);
    this.registry.events.on('changedata-maxHp', this.drawHearts, this);

    // mana bar
    this.add.rectangle(16, 90, MANA_BAR_W + 4, 12, 0x1a1420).setOrigin(0);
    this.add.rectangle(18, 92, MANA_BAR_W, 8, 0x26304a).setOrigin(0);
    this.manaFill = this.add.rectangle(18, 92, MANA_BAR_W, 8, 0x4aa8ff).setOrigin(0);
    this.game.events.on('mana-fail', this.flashMana, this);

    // level + XP bar
    this.levelLabel = this.add.text(150, 86, '', {
      fontFamily: FONT,
      fontSize: '15px',
      color: '#ffe680',
      stroke: '#1a1420',
      strokeThickness: 4,
    });
    this.add.rectangle(16, 104, MANA_BAR_W + 4, 8, 0x1a1420).setOrigin(0);
    this.xpFill = this.add.rectangle(18, 106, 0, 4, 0xffd860).setOrigin(0);
    this.goldLabel = this.add.text(16, 116, '', {
      fontFamily: FONT,
      fontSize: '14px',
      color: '#ffd860',
      stroke: '#1a1420',
      strokeThickness: 4,
    });

    this.diamondIcon = this.add.image(96, 125, 'item_icons', 'diamond').setScale(2);
    this.diamondLabel = this.add.text(108, 116, '', {
      fontFamily: FONT,
      fontSize: '14px',
      color: '#8ff0ff',
      stroke: '#1a1420',
      strokeThickness: 4,
    });

    this.clockLabel = this.add.text(96, 116, '', {
      fontFamily: FONT,
      fontSize: '14px',
      color: '#c8d8f0',
      stroke: '#1a1420',
      strokeThickness: 4,
    });
    this.coopLabel = this.add.text(16, 142, '', {
      fontFamily: FONT,
      fontSize: '14px',
      color: '#9fe8ff',
      stroke: '#1a1420',
      strokeThickness: 4,
    });
    this.nightTint = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x0a1030, 0).setOrigin(0).setDepth(-5);
    this.weather2d = this.add
      .particles(0, -10, 'spark', {
        x: { min: -60, max: this.scale.width + 60 },
        lifespan: 1400,
        emitting: false,
      })
      .setDepth(-4);

    // stats panel (press C)
    const panelBg = this.add
      .rectangle(0, 0, 260, 236, 0x1a1420, 0.88)
      .setOrigin(0)
      .setStrokeStyle(2, 0xc9a64a);
    this.statsText = this.add.text(16, 12, '', {
      fontFamily: FONT,
      fontSize: '16px',
      color: '#fff4d6',
      lineSpacing: 6,
    });
    this.statsPanel = this.add
      .container(width - 276, 110, [panelBg, this.statsText])
      .setVisible(false);
    this.input.keyboard!.on('keydown-C', () => this.statsPanel.setVisible(!this.statsPanel.visible));

    this.drawProgress();
    this.registry.events.on('changedata-level', this.drawProgress, this);
    this.registry.events.on('changedata-xp', this.drawProgress, this);

    // spell bar, bottom-left
    const barY = height - 56;
    this.slots = SPELLS.map((spell, i) => {
      const x = 16 + i * (SLOT + 6);
      const frame = this.add
        .rectangle(x, barY, SLOT, SLOT, 0x1a1420, 0.75)
        .setOrigin(0)
        .setStrokeStyle(2, 0x5d5e70)
        .setInteractive();
      frame.on('pointerdown', () => this.game.events.emit('select-spell', spell.id));
      const icon = this.add
        .image(x + SLOT / 2, barY + SLOT / 2, 'elements', spell.id)
        .setScale(3);
      this.add.text(x + 4, barY + 1, String(i + 1), {
        fontFamily: FONT,
        fontSize: '12px',
        color: '#c8c8d4',
        stroke: '#1a1420',
        strokeThickness: 3,
      });
      return { id: spell.id, frame, icon };
    });
    // the weapon in your hand: X or a tap takes the next one
    const wx = 16 + SPELLS.length * (SLOT + 6) + 8;
    this.add
      .rectangle(wx, barY, SLOT, SLOT, 0x1a1420, 0.75)
      .setOrigin(0)
      .setStrokeStyle(2, 0xc9a64a)
      .setInteractive()
      .on('pointerdown', () => this.changeWeapon());
    this.weaponIcon = this.add.image(wx + SLOT / 2, barY + SLOT / 2, 'weapon_icons', heldWeapon(memory).id).setScale(2);
    this.add.text(wx + 4, barY + 1, 'X', { fontFamily: FONT, fontSize: '12px', color: '#ffd860', stroke: '#1a1420', strokeThickness: 3 });
    this.weaponStars = this.add
      .text(wx + SLOT - 3, barY + SLOT, '', { fontFamily: FONT, fontSize: '12px', color: '#ffffff', stroke: '#1a1420', strokeThickness: 3 })
      .setOrigin(1, 1);
    this.drawWeaponLevel();
    this.registry.events.on('changedata-level', this.drawWeaponLevel, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.registry.events.off('changedata-level', this.drawWeaponLevel, this));
    this.input.keyboard!.on('keydown-X', () => this.changeWeapon());
    this.spellLabel = this.add.text(wx + SLOT + 12, barY + 4, '', {
      fontFamily: FONT,
      fontSize: '15px',
      color: '#ffffff',
      stroke: '#1a1420',
      strokeThickness: 4,
      lineSpacing: 2,
    });
    this.drawSpells();
    this.registry.events.on('changedata-knownSpells', this.drawSpells, this);
    this.registry.events.on('changedata-selectedSpell', this.drawSpells, this);

    // guild technique slot, bottom-right (only once you are in a guild)
    const gFrame = this.add.rectangle(0, 0, SLOT, SLOT, 0x1a1420, 0.75).setOrigin(0).setStrokeStyle(2, 0xc9a64a);
    this.guildIcon = this.add.image(SLOT / 2, SLOT / 2, 'guild_icons', 'arcane').setScale(3);
    this.guildCooldown = this.add.rectangle(0, SLOT, SLOT, 0, 0x000000, 0.6).setOrigin(0, 1);
    const gKey = this.add.text(4, 1, 'G', {
      fontFamily: FONT,
      fontSize: '12px',
      color: '#ffd860',
      stroke: '#1a1420',
      strokeThickness: 3,
    });
    this.guildLabel = this.add
      .text(-8, SLOT / 2, '', {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#ffffff',
        stroke: '#1a1420',
        strokeThickness: 4,
        align: 'right',
        lineSpacing: 2,
      })
      .setOrigin(1, 0.5);
    this.guildBox = this.add
      .container(width - SLOT - 16, height - 96, [gFrame, this.guildIcon, this.guildCooldown, gKey, this.guildLabel])
      .setVisible(false);
    this.shownGuild = '';

    // big title when you arrive
    const title = this.add
      .text(width / 2, height * 0.3, data.location, {
        fontFamily: FONT,
        fontSize: '44px',
        color: '#fff4d6',
        stroke: '#1a1420',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setAlpha(0);
    const subtitle = this.add
      .text(width / 2, height * 0.3 + 40, data.region, {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#e8d8b0',
        stroke: '#1a1420',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.tweens.add({
      targets: [title, subtitle],
      alpha: 1,
      duration: 900,
      delay: 500,
      hold: 2200,
      yoyo: true,
    });

    // controls hint, fades away after a while
    const hint = (this.hint = this.add
      .text(
        width / 2,
        height - 124,
        'Move: Arrows / WASD / ZQSD    Run: Shift    Attack: Space / J    Weapon: X    Spell: K / F    Choose: 1-5 / R    Guild: G\n' +
          'Talk: E    Friends: T    Pet: P    Decorate: B    Bag: I    Stats: C    Journey: H    Map: Tab\n' +
          'Play together: O    Dance: L    Photo: V    Music: M    Sounds: N    Pause: Esc',
        {
          fontFamily: FONT,
          fontSize: '14px',
          color: '#ffffff',
          stroke: '#1a1420',
          strokeThickness: 4,
          align: 'center',
          lineSpacing: 4,
        },
      )
      .setOrigin(0.5));
    this.tweens.add({ targets: hint, alpha: 0, duration: 1200, delay: 20000 });
    this.intro = [title, subtitle, hint];

    // short messages from the game ("You fainted...")
    this.toast = this.add
      .text(width / 2, height * 0.72, '', {
        fontFamily: FONT,
        fontSize: '22px',
        color: '#fff4d6',
        stroke: '#1a1420',
        strokeThickness: 5,
        align: 'center',
        lineSpacing: 4,
      })
      .setOrigin(0.5)
      .setAlpha(0);
    this.game.events.on('toast', this.showToast, this);

    // sound switches
    this.input.keyboard!.on('keydown-M', () => this.showToast(sound.toggleMusic() ? 'Music on' : 'Music off'));
    this.input.keyboard!.on('keydown-N', () => this.showToast(sound.toggleSfx() ? 'Sound effects on' : 'Sound effects off'));

    // small note when the game saves itself
    this.savedNote = this.add
      .text(width - 16, height - 14, 'Game saved', {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#c8c8d4',
        stroke: '#1a1420',
        strokeThickness: 3,
      })
      .setOrigin(1, 1)
      .setAlpha(0);
    this.game.events.on('saved', this.showSaved, this);

    // quest tracker, top-right
    this.chapterText = this.add
      .text(width - 16, 44, '', {
        fontFamily: FONT,
        fontSize: '15px',
        color: '#ffd860',
        stroke: '#1a1420',
        strokeThickness: 4,
      })
      .setOrigin(1, 0);
    this.questText = this.add
      .text(width - 16, 66, '', {
        fontFamily: FONT,
        fontSize: '15px',
        color: '#ffffff',
        stroke: '#1a1420',
        strokeThickness: 4,
        align: 'right',
        wordWrap: { width: 380 },
      })
      .setOrigin(1, 0);

    // mini-game text (timer, score), top-centre
    this.hudText = this.add
      .text(width / 2, 152, '', {
        fontFamily: FONT,
        fontSize: '24px',
        color: '#ffd860',
        stroke: '#1a1420',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setVisible(false);
    this.game.events.on('hud', this.showHud, this);

    // meditation mini-game: starts when the Elder's conversation closes
    this.meditation = new Meditation(this, (won) => this.onMeditationEnd(won));
    this.meditationPending = false;
    this.game.events.on('story-event', this.onStoryEvent, this);
    this.game.events.on('dialogue-close', this.onDialogueClose, this);

    // conversations
    this.dialogue = new DialogueBox(this, {
      xp: (amount) => this.game.events.emit('story-xp', amount),
      heal: () => this.game.events.emit('story-heal'),
      event: (name) => this.game.events.emit('story-event', name),
    });
    this.game.events.on('dialogue-start', this.startDialogue, this);

    // the bag (I) and the workbench (opened from the homestead)
    this.bag = new InventoryPanel(this);
    this.fishing = new Fishing(this);
    const startFishing = (map: MapId, liquid: Liquid) => this.fishing.start(map, liquid);
    this.game.events.on('start-fishing', startFishing);
    this.photo = new PhotoMode(this);
    this.input.keyboard!.on('keydown-V', () => this.openPhoto());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.photo.close());
    this.decorate = new DecorPanel(this);
    this.input.keyboard!.on('keydown-B', () => this.openDecorate());
    this.cook = new CookPanel(this, (r) => this.game.events.emit('meal-cooked', r));
    const openCooking = () => this.cook.show();
    this.game.events.on('open-cooking', openCooking);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off('start-fishing', startFishing);
      this.game.events.off('open-cooking', openCooking);
    });
    this.workbench = new CraftPanel(this, (gear) => this.game.events.emit('gear-crafted', gear.id));
    this.input.keyboard!.on('keydown-I', () => {
      if (this.dialogue.isOpen || this.fishing.active || this.cook.open || this.decorate.open || this.workbench.open || this.coopPanel.open || this.emotes.open) return;
      this.bag.toggle();
    });
    // waystone travel list
    this.travel = new TravelPanel(this, (map) => this.game.events.emit('travel-to', map));
    const openTravel = (map: MapId) => this.travel.show(map);
    this.game.events.on('open-travel', openTravel);
    const onLook = () => this.drawProgress();
    this.game.events.on('look-changed', onLook);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off('look-changed', onLook));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off('open-travel', openTravel));

    // H: achievements, daily quests, login streak
    this.progress = new ProgressPanel(this, () => {
      const world = this.scene.get('World') as unknown as { player?: { level: number; known: Set<string> } };
      const clock = this.registry.get('clock') as ClockState | undefined;
      return { level: world.player?.level ?? 1, spells: world.player?.known.size ?? 0, day: clock?.day ?? 1 };
    });
    this.input.keyboard!.on('keydown-H', () => {
      if (this.dialogue.isOpen || this.fishing.active || this.cook.open || this.decorate.open || this.bag.open || this.workbench.open || this.coopPanel.open || this.pause.open || this.travel.open || this.worldMap.open || this.emotes.open) return;
      this.progress.toggle();
    });
    this.input.keyboard!.on('keydown-P', () => this.openPetMenu());
    this.makeCoop();
    this.emotes = new EmotePanel(this, (id) => (this.scene.get('World') as WorldScene).playEmote(id));
    this.input.keyboard!.on('keydown-L', () => this.openEmotes());
    const openProgress = () => this.progress.show();
    this.game.events.on('open-progress', openProgress);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off('open-progress', openProgress));

    // Tab: the world map
    this.worldMap = new WorldMapPanel(this);
    this.input.keyboard!.addCapture('TAB');
    this.input.keyboard!.on('keydown-TAB', () => this.toggleMap());

    // touch screens: joystick and buttons
    this.touchUi = new TouchControls(this, {
      bag: () => {
        if (!this.dialogue.isOpen && !this.fishing.active && !this.cook.open && !this.decorate.open && !this.workbench.open && !this.coopPanel.open && !this.emotes.open) this.bag.toggle();
      },
      map: () => this.toggleMap(),
      pet: () => this.openPetMenu(),
      decorate: () => this.openDecorate(),
      photo: () => this.openPhoto(),
      coop: () => this.openCoop(),
      dance: () => this.openEmotes(),
      pause: () => {
        if (this.pause.open) this.pause.close();
        else if (!this.dialogue.isOpen && !this.fishing.active && !this.cook.open && !this.decorate.open && !this.bag.open && !this.workbench.open && !this.coopPanel.open && !this.emotes.open) this.pause.show();
      },
    });

    // Esc: close what is open, or pause the game
    this.pause = new PauseMenu(this, () => this.leaveWorld('Title'), () => this.leaveWorld('Lobby'));
    this.input.keyboard!.on('keydown-ESC', () => {
      if (this.workbench.open || this.cook.open) return; // these close themselves
      if (this.coopPanel.open) {
        this.coopPanel.back();
        return;
      }
      if (this.emotes.open) {
        this.emotes.close();
        return;
      }
      if (this.fishing.active) {
        this.fishing.cancel();
        return;
      }
      if (this.decorate.open) {
        this.decorate.back();
        return;
      }
      if (this.progress.open) {
        this.progress.close();
        return;
      }
      if (this.bag.open) {
        this.bag.close();
        return;
      }
      if (this.travel.open) {
        this.travel.close();
        return;
      }
      if (this.worldMap.open) {
        this.worldMap.close();
        return;
      }
      if (this.pause.open) {
        this.pause.back();
        return;
      }
      if (this.dialogue.isOpen || this.fishing.active || this.cook.open || this.decorate.open || this.meditation.active) return;
      this.pause.show();
    });
    this.game.events.on('open-workbench', this.openWorkbench, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off('changedata-hp', this.drawHearts, this);
      this.registry.events.off('changedata-maxHp', this.drawHearts, this);
      this.game.events.off('toast', this.showToast, this);
      this.game.events.off('dialogue-start', this.startDialogue, this);
      this.game.events.off('open-workbench', this.openWorkbench, this);
      this.game.events.off('saved', this.showSaved, this);
      this.game.events.off('hud', this.showHud, this);
      this.game.events.off('story-event', this.onStoryEvent, this);
      this.game.events.off('dialogue-close', this.onDialogueClose, this);
      this.game.events.off('mana-fail', this.flashMana, this);
      this.registry.events.off('changedata-level', this.drawProgress, this);
      this.registry.events.off('changedata-xp', this.drawProgress, this);
      this.registry.events.off('changedata-knownSpells', this.drawSpells, this);
      this.registry.events.off('changedata-selectedSpell', this.drawSpells, this);
    });
  }

  // ------------------------------------------------------------ co-op

  private makeCoop(): void {
    const world = () => this.scene.get('World') as WorldScene;
    this.coopPanel = new CoopPanel(this, {
      goToFriend: () => {
        const map = friendMap();
        if (map && !cannotJoin()) world().goToFriend(map);
      },
      say: (i) => world().sayToFriend(i),
      play: (id, solo) => world().playGame(id, solo),
      answer: (yes) => world().answerGame(yes),
    });
    const kb = this.input.keyboard!;
    kb.on('keydown-O', () => this.openCoop());
    ['SIX', 'SEVEN', 'EIGHT', 'NINE', 'ZERO'].forEach((k, i) =>
      kb.on('keydown-' + k, () => {
        if (coop.connected && !this.coopPanel.open && !this.emotes.open && this.scene.isActive('World')) world().sayToFriend(i);
      }),
    );
    const joined = (name: string) => {
      sound.sfx('quest');
      this.coopPanel.close();
      this.showToast(`${name} is playing with you!\nPress O to go to them, or 6 to say hello.`);
    };
    const left = (name: string) => this.showToast(`${name} stopped playing.`);
    // (from the pause menu: the world wakes up first)
    const open = () => this.time.delayedCall(60, () => this.openCoop());
    coop.on('joined', joined);
    coop.on('left', left);
    // mini-games: the menu closes when both agree, and big words over the game
    const agreed = () => {
      this.coopPanel.close();
      // make room for the countdown
      this.tweens.killTweensOf(this.intro);
      for (const t of this.intro) t.setAlpha(0);
    };
    const stopFishing = () => this.fishing.cancel();
    const big = (text: string, color: string) => this.showBig(text, color);
    this.game.events.on('game-agreed', agreed);
    this.game.events.on('fishing-stop', stopFishing);
    this.game.events.on('big-text', big);
    this.game.events.on('open-coop', open);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      coop.off('joined', joined);
      coop.off('left', left);
      this.game.events.off('game-agreed', agreed);
      this.game.events.off('fishing-stop', stopFishing);
      this.game.events.off('big-text', big);
      this.game.events.off('open-coop', open);
    });
    // opened from an invitation link: the code is already typed
    this.time.delayedCall(1200, () => {
      const w = this.scene.get('World') as unknown as { player?: { busy: boolean } };
      if (w.player?.busy || this.coopPanel.open) return;
      const code = takeInvitation();
      if (code && coop.status === 'off') this.coopPanel.show(code);
    });
  }

  /** O: play with a friend */
  private openCoop(): void {
    const world = this.scene.get('World') as unknown as { player?: { busy: boolean; dead: boolean } };
    if (!this.scene.isActive('World') || !world.player || world.player.busy || world.player.dead) return;
    if (this.bag.open || this.progress.open || this.worldMap.open || this.pause.open) return;
    this.coopPanel.show();
  }

  /** L: dances and other silly moves */
  private openEmotes(): void {
    const world = this.scene.get('World') as unknown as { player?: { busy: boolean; dead: boolean } };
    if (this.emotes.open || !this.scene.isActive('World') || !world.player || world.player.busy || world.player.dead) return;
    if (this.bag.open || this.progress.open || this.worldMap.open || this.pause.open) return;
    this.emotes.show();
  }

  private updateCoop(): void {
    let text = '';
    if (coop.connected && coop.friend) {
      const map = friendMap();
      const h = friendHearts();
      const place = map === null ? 'on the way' : `♥ ${h.hp}/${h.max}` + (map === this.registry.get('mapId') ? '' : `  ·  ${ALL_MAP_NAMES[map]}`);
      text = `${coop.friend.name}  ·  Lv ${h.level}  ·  ${place}`;
    } else if (coop.status === 'waiting' && coop.code) text = `Waiting for a friend  ·  code ${coop.code.slice(0, 3)} ${coop.code.slice(3)}`;
    if (this.coopLabel.text !== text) this.coopLabel.setText(text);
  }

  private bigText: Phaser.GameObjects.Text | null = null;

  /** 3, 2, 1, GO! GOAL! */
  private showBig(text: string, color: string): void {
    this.bigText?.destroy();
    const t = this.add
      .text(this.scale.width / 2, this.scale.height * 0.42, text, { fontFamily: 'Georgia, "Times New Roman", serif', fontSize: '60px', fontStyle: 'bold', color, stroke: '#1a1420', strokeThickness: 10 })
      .setOrigin(0.5)
      .setDepth(95)
      .setScale(0.4);
    this.bigText = t;
    this.tweens.add({ targets: t, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 900, duration: 350, onComplete: () => t.destroy() });
  }

  private showHud(text: string | null): void {
    this.hudText.setVisible(Boolean(text));
    if (text) this.hudText.setText(text);
  }

  private openWorkbench(): void {
    this.bag.close();
    this.workbench.show();
  }

  private onStoryEvent(name: string): void {
    if (name === 'meditation') this.meditationPending = true;
  }

  private onDialogueClose(): void {
    if (!this.meditationPending) return;
    this.meditationPending = false;
    this.time.delayedCall(150, () => this.meditation.start());
  }

  private onMeditationEnd(won: boolean): void {
    if (!won) {
      this.showToast('Your thoughts scattered.\nTalk to Elder Maren to try again.');
      return;
    }
    const first = !memory.has('meditationDone');
    memory.set('meditationDone');
    this.game.events.emit('story-xp', first ? 15 : 5);
    this.showToast(first ? 'Your mind is quiet. You feel your mana more clearly.' : 'Your mind is quiet.');
    this.game.events.emit('request-save');
  }

  private showSaved(): void {
    this.tweens.killTweensOf(this.savedNote);
    this.savedNote.setAlpha(0);
    this.tweens.add({ targets: this.savedNote, alpha: 0.9, duration: 300, hold: 1200, yoyo: true });
  }

  /** V: photo mode */
  private openPhoto(): void {
    const world = this.scene.get('World') as unknown as { player?: { busy: boolean; dead: boolean }; photoTarget(): PhotoTarget };
    if (this.photo.active || !this.scene.isActive('World') || !world.player || world.player.busy || world.player.dead) return;
    this.photo.open(world.photoTarget());
  }

  /** B: decorate your Homestead */
  private openDecorate(): void {
    const world = this.scene.get('World') as unknown as { mapId?: MapId; player?: { busy: boolean; dead: boolean } };
    if (!this.scene.isActive('World') || !world.player || world.player.busy || world.player.dead) return;
    if (world.mapId !== 'homestead') {
      this.game.events.emit(
        'toast',
        memory.has('gameComplete')
          ? 'You can decorate your Homestead, west of Willowbrook.'
          : 'One day you will have a home of your own to decorate.\n(After the story, west of Willowbrook.)',
      );
      return;
    }
    if (!memory.has('home1')) {
      this.game.events.emit('toast', 'First you need a house! Talk to Hobb the Builder.');
      return;
    }
    this.decorate.show();
  }

  /** P: look after your pet, or change who comes along */
  private openPetMenu(): void {
    const world = this.scene.get('World') as unknown as { player?: { busy: boolean; dead: boolean } };
    if (!this.scene.isActive('World') || !world.player || world.player.busy || world.player.dead) return;
    if (this.dialogue.isOpen || this.fishing.active || this.cook.open || this.decorate.open || this.progress.open || this.bag.open || this.workbench.open || this.coopPanel.open || this.pause.open || this.travel.open || this.worldMap.open) return;
    if (!petMenu(memory)) {
      this.game.events.emit('toast', 'You have no pet yet.\nThey say a fox pup lives beside the north road of Willowbrook.');
      return;
    }
    this.game.events.emit('player-busy', true);
    this.startDialogue('pet-menu');
  }

  private startDialogue(npcId: string): void {
    // "friend:<id>" (key T) is built fresh from what the game remembers right now
    const conv = npcId.startsWith('friend:')
      ? friendConversation(npcId.slice(7), memory)
      : npcId === 'pet-menu'
        ? petMenu(memory)
        : CONVERSATIONS[npcId];
    if (conv) this.dialogue.open(conv);
    else this.game.events.emit('dialogue-close');
  }

  private guildLines(): string[] {
    const mine = playerGuild(memory);
    if (!mine) return ['Guild: none yet'];
    return ['', GUILD_BY_ID[mine.id].name, 'Rank: ' + rankName(mine.rank) + '  (' + mine.xp + ' guild XP)'];
  }

  /** Guild slot: emblem, name, rank, and a dark fill while the technique recharges. */
  private updateGuild(): void {
    const mine = playerGuild(memory);
    const key = mine ? mine.id + mine.rank : '';
    if (key !== this.shownGuild) {
      this.shownGuild = key;
      this.guildBox.setVisible(Boolean(mine));
      if (mine) {
        const g = GUILD_BY_ID[mine.id];
        this.guildIcon.setFrame(mine.id);
        this.guildLabel.setText(g.technique.name + '\n' + g.name.replace('The ', '') + ' · ' + rankName(mine.rank));
      }
      this.drawProgress();
    }
    if (!mine) return;
    const ready: { at: number; duration: number } = this.registry.get('techniqueReady') ?? { at: 0, duration: 1 };
    const world = this.scene.get('World');
    const now = world ? world.time.now : this.time.now;
    const left = Phaser.Math.Clamp((ready.at - now) / ready.duration, 0, 1);
    this.guildCooldown.height = -SLOT * left;
  }

  update(_time: number, delta: number): void {
    this.updateGuild();
    if (touch.active && !this.touchLayout) {
      // phones: no keyboard hint, and the guild slot moves above the buttons
      this.touchLayout = true;
      this.hint.setVisible(false);
      this.guildBox.setPosition(this.scale.width - SLOT - 76, 176);
    }
    const gold = 'Gold: ' + memory.itemCount('gold');
    if (this.goldLabel.text !== gold) this.goldLabel.setText(gold);
    const diamonds = String(memory.itemCount('diamond'));
    if (this.diamondLabel.text !== diamonds) this.diamondLabel.setText(diamonds);
    this.diamondIcon.setX(this.goldLabel.x + this.goldLabel.width + 18);
    this.diamondLabel.setX(this.diamondIcon.x + 11);
    this.updateClock();
    this.updateCoop();
    this.dialogue.update(delta);
    this.meditation.update(delta);
    this.fishing.update(delta);
    this.decorate.update();
    this.photo.update(delta);

    const chapter = currentChapter(memory, {
      level: this.registry.get('level') ?? 1,
      spells: this.registry.get('knownSpells') ?? [],
    });
    if (this.chapterText.text !== chapter.title) this.chapterText.setText(chapter.title);
    // the newest side mission is shown under the story objective
    const sides = sideObjectives(memory);
    const more = sides.length > 1 ? `  (+${sides.length - 1} more)` : '';
    const objective = chapter.objective + (sides.length ? `\n♥ ${sides[0]}${more}` : '');
    if (this.objectiveShown !== objective) {
      this.objectiveShown = objective;
      this.questText.setText(objective);
      this.drawQuestBox();
    }
    const mana: number = this.registry.get('mana') ?? 0;
    const maxMana: number = this.registry.get('maxMana') ?? 1;
    this.manaFill.width = MANA_BAR_W * Phaser.Math.Clamp(mana / maxMana, 0, 1);
  }

  /** The mana bar blinks red when a spell costs more mana than you have. */
  private flashMana(): void {
    this.manaFill.setFillStyle(0xe0404a);
    this.time.delayedCall(180, () => this.manaFill.setFillStyle(0x4aa8ff));
  }

  /** Level, age, XP bar and the stats panel. */
  private drawProgress(): void {
    const r = this.registry;
    const level: number = r.get('level') ?? 1;
    const xp: number = r.get('xp') ?? 0;
    const xpNext: number = r.get('xpNext') ?? 0;
    const stats: Stats | undefined = r.get('stats');

    this.infoLabel.setText(
      this.place.location + '\n' + heroName(memory) + '  ·  Age ' + r.get('age') + ' (' + r.get('stage') + ')' + (lifeNumber(memory) > 1 ? '  ·  Life ' + lifeNumber(memory) : ''),
    );
    this.levelLabel.setText('Lv ' + level);
    this.xpFill.width = xpNext > 0 ? MANA_BAR_W * Phaser.Math.Clamp(xp / xpNext, 0, 1) : MANA_BAR_W;

    if (!stats) return;
    this.statsText.setText(
      [
        heroName(memory) + '  ·  Level ' + level + '  ·  ' + r.get('stage'),
        'Age: ' + r.get('age'),
        'XP: ' + (xpNext > 0 ? xp + ' / ' + xpNext : 'MAX'),
        'Hearts: ' + stats.maxHp,
        'Mana: ' + stats.maxMana,
        'Strength: ' + stats.strength,
        'Magic: +' + stats.magic,
        ...this.guildLines(),
      ].join('\n'),
    );
  }

  private drawSpells(): void {
    const known: SpellId[] = this.registry.get('knownSpells') ?? [];
    const selected: SpellId | null = this.registry.get('selectedSpell') ?? null;

    for (const slot of this.slots) {
      const isKnown = known.includes(slot.id);
      slot.icon.setAlpha(isKnown ? 1 : 0.12);
      if (isKnown) slot.icon.clearTint();
      else slot.icon.setTintFill(0xffffff);
      slot.frame.setStrokeStyle(2, slot.id === selected ? 0xffd860 : 0x5d5e70);
    }

    if (selected) {
      const spell = SPELL_BY_ID[selected];
      this.spellLabel.setText(`${spell.name}  ·  ${spell.cost} mana\n${spell.description}`);
    } else {
      this.spellLabel.setText('No magic yet.\nFind an element shrine.');
    }
  }

/** Open or close the world map (not over another window). */
  private get heroLevel(): number {
    return (this.registry.get('level') as number | undefined) ?? 1;
  }

  private drawWeaponLevel(): void {
    this.weaponStars.setText('Lv' + awakeLevel(memory, heldWeapon(memory).id, this.heroLevel));
  }

  private changeWeapon(): void {
    const world = this.scene.get('World') as unknown as Phaser.Scene & { player?: { busy: boolean; dead: boolean } };
    if (!world.sys.isActive() || this.pause.open || !world.player || world.player.busy || world.player.dead) return;
    const now = heldWeapon(memory);
    const next = nextWeapon(memory);
    if (next === now) {
      this.showToast('You have only one weapon.\nThere are more in the market (Esc, then Market).');
      return;
    }
    holdWeapon(memory, next.id);
    this.weaponIcon.setFrame(next.id);
    this.drawWeaponLevel();
    this.tweens.killTweensOf(this.weaponIcon);
    this.weaponIcon.setScale(2.8);
    this.tweens.add({ targets: this.weaponIcon, scale: 2, duration: 180 });
    sound.sfx('select');
    this.showToast(next.name + '\n' + levelText(memory, next.id, this.heroLevel));
    this.game.events.emit('request-save');
  }

  private toggleMap(): void {
    if (this.dialogue.isOpen || this.fishing.active || this.cook.open || this.decorate.open || this.workbench.open || this.coopPanel.open || this.bag.open || this.travel.open || this.pause.open || this.emotes.open) return;
    const world = this.scene.get('World') as WorldScene;
    if (!world.sys.isActive()) return;
    this.worldMap.toggle(world.mapView());
  }

  /** The clock on the HUD; in the classic 2D view, also the night and the weather. */
  private updateClock(): void {
    const c = this.registry.get('clock') as ClockState | undefined;
    if (!c) return;
    const sky = this.registry.get('hasSky') !== false;
    const text = sky
      ? `Day ${c.day} · ${c.event === 'winter-festival' ? 'Winter Festival' : c.event === 'harvest-night' ? 'Harvest Night' : c.season} · ${timeLabel(c)} · ${WEATHER_NAMES[c.weather]}`
      : `Day ${c.day} · ${timeLabel(c)}`;
    this.clockLabel.setX(this.diamondLabel.x + this.diamondLabel.width + 14);
    if (this.clockLabel.text !== text) {
      this.clockLabel.setText(text);
      this.drawHudBox(Math.max(this.hudWidth, this.clockLabel.x + this.clockLabel.width + 4));
    }

    // the 3D world draws its own sky; the classic 2D view gets a simple version
    const flat = !use3D() && sky;
    this.nightTint.fillAlpha = flat ? (1 - c.light) * 0.5 : 0;
    const want = flat ? c.weather : 'clear';
    if (want !== this.weatherShown) {
      this.weatherShown = want;
      const w = this.weather2d;
      w.stop();
      if (want === 'rain' || want === 'storm') {
        w.setConfig({ x: { min: -60, max: this.scale.width + 60 }, y: -10, lifespan: 900, speedY: { min: 520, max: 640 }, speedX: -90, scaleX: 0.3, scaleY: 2.2, alpha: 0.5, tint: 0xb8c8e8, frequency: want === 'storm' ? 6 : 12 });
        w.start();
      } else if (want === 'snow') {
        w.setConfig({ x: { min: -60, max: this.scale.width + 60 }, y: -10, lifespan: 7000, speedY: { min: 50, max: 90 }, speedX: { min: -25, max: 25 }, scale: { min: 0.6, max: 1.2 }, alpha: 0.9, tint: 0xffffff, frequency: 30 });
        w.start();
      }
    }
  }

  /** Save, then leave the world for the title screen or the lobby (with its market open). */
  private leaveWorld(to: 'Title' | 'Lobby'): void {
    coop.leave();
    this.game.events.emit('request-save');
    this.scene.stop('World');
    this.scene.start(to, { mode: 'continue', market: true });
  }

  private drawHudBox(width: number): void {
    this.hudBox.clear();
    this.hudBox.fillStyle(0x07061a, 0.42);
    this.hudWidth = Math.max(this.hudWidth, width);
    this.hudBox.fillRoundedRect(6, 6, Math.max(width, this.hudWidth), 130, 8);
  }

  private drawQuestBox(): void {
    const w = Math.max(this.chapterText.width, this.questText.width) + 20;
    const h = this.questText.y + this.questText.height - this.chapterText.y + 12;
    this.questBox.clear();
    this.questBox.fillStyle(0x07061a, 0.42);
    this.questBox.fillRoundedRect(this.scale.width - w - 6, this.chapterText.y - 6, w, h, 8);
  }

  private drawHearts(): void {
    const hp: number = this.registry.get('hp') ?? 0;
    const maxHp: number = this.registry.get('maxHp') ?? 0;

    while (this.hearts.length < maxHp) {
      const i = this.hearts.length;
      this.hearts.push(this.add.image(16 + i * 26, 60, 'heart', 'full').setOrigin(0).setScale(3));
    }
    // many hearts late in the game: draw them smaller so the row stays short
    const big = maxHp <= 12;
    this.drawHudBox(Math.max(230, 24 + maxHp * (big ? 26 : 17)));
    this.hearts.forEach((heart, i) => {
      heart.setPosition(16 + i * (big ? 26 : 17), big ? 60 : 64).setScale(big ? 3 : 2);
      heart.setVisible(i < maxHp);
      const frame = i < hp ? 'full' : 'empty';
      if (heart.frame.name !== frame) {
        heart.setFrame(frame);
        if (frame === 'empty') {
          const size = big ? 3 : 2;
          this.tweens.add({ targets: heart, scale: { from: size + 1, to: size }, duration: 200 });
        }
      }
    });
  }

  private showToast(message: string): void {
    this.toast.setText(message);
    this.tweens.killTweensOf(this.toast);
    this.toast.setAlpha(0);
    this.tweens.add({ targets: this.toast, alpha: 1, duration: 600, hold: 3000, yoyo: true });
  }
}
