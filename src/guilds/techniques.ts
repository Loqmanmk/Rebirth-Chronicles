import Phaser from 'phaser';
import { sound } from '../audio/sound';
import type { Enemy } from '../entities/Enemy';
import { memory } from '../story/memory';
import type { WorldApi } from '../story/world';
import { GUILD_BY_ID, type GuildId } from './guilds';

/**
 * Guild techniques (press G). Each guild has one; it grows stronger with your rank.
 * The ready time is shared with the HUD through the registry ('techniqueReadyAt').
 */

let readyAt = 0;

/** Ring of light that grows from the player. */
function ring(w: WorldApi, x: number, y: number, radius: number, color: number): void {
  const r = w.scene.add.image(x, y, 'ring').setTint(color).setDepth(8600).setScale(0.2).setAlpha(0.9);
  w.scene.tweens.add({
    targets: r,
    scale: (radius * 2) / 64,
    alpha: 0,
    duration: 380,
    ease: 'Quad.easeOut',
    onComplete: () => r.destroy(),
  });
}

function enemiesNear(w: WorldApi, x: number, y: number, radius: number): Enemy[] {
  return w.enemies.filter(
    (e) => e.active && e.alive && e.kind !== 'dummy' && Phaser.Math.Distance.Between(x, y, e.x, e.y) <= radius,
  );
}

function feet(w: WorldApi) {
  return { x: w.player.x, y: w.player.y + 4 };
}

const TECHNIQUES: Record<GuildId, (w: WorldApi, rank: number) => boolean> = {
  /** Mana Burst: magic explodes around you */
  arcane(w, rank) {
    const p = feet(w);
    const damage = 2 + w.player.stats.magic + Math.floor(rank / 2);
    for (const e of enemiesNear(w, p.x, p.y, 52)) {
      w.hit(e, damage, p.x, p.y, { knockback: 220, stun: 400, source: 'technique' });
    }
    ring(w, p.x, p.y, 52, 0x9a7aff);
    w.burst(p.x, p.y, 0xc8b0ff, 24);
    return true;
  },

  /** Iron Skin: nothing can hurt you for a few seconds */
  vanguard(w, rank) {
    w.player.shieldUntil = w.scene.time.now + 4000 + 500 * (rank - 1);
    ring(w, w.player.x, w.player.y, 20, 0xc0c8e0);
    w.toast('Iron Skin!');
    return true;
  },

  /** Shadow Step: dash, untouchable, and cut what you pass */
  shadow(w, rank) {
    const start = { x: w.player.x, y: w.player.y };
    const time = 170;
    w.player.dash(420, time);
    // a few fading copies of yourself
    for (let i = 1; i <= 3; i++) {
      w.scene.time.delayedCall(i * 40, () => {
        const ghost = w.scene.add
          .image(w.player.x, w.player.y, w.player.texture.key, w.player.frame.name)
          .setFlipX(w.player.flipX)
          .setTint(0x3a3a52)
          .setAlpha(0.6)
          .setDepth(w.player.depth - 1);
        w.scene.tweens.add({ targets: ghost, alpha: 0, duration: 300, onComplete: () => ghost.destroy() });
      });
    }
    w.scene.time.delayedCall(time, () => {
      const line = new Phaser.Geom.Line(start.x, start.y, w.player.x, w.player.y);
      const damage = w.player.stats.strength + 1 + Math.floor(rank / 2);
      for (const e of w.enemies) {
        if (!e.active || !e.alive || e.kind === 'dummy') continue;
        const close = Phaser.Geom.Line.GetNearestPoint(line, new Phaser.Geom.Point(e.x, e.y));
        if (Phaser.Math.Distance.Between(close.x, close.y, e.x, e.y) <= 16) {
          w.hit(e, damage, start.x, start.y, { source: 'technique' });
        }
      }
    });
    return true;
  },

  /** Renewal: heal one heart every second for a while */
  spirit(w, rank) {
    const ticks = 3 + Math.floor((rank - 1) / 2);
    for (let i = 1; i <= ticks; i++) {
      w.scene.time.delayedCall(i * 1000, () => {
        if (w.player.dead) return;
        w.player.heal(1);
        w.burst(w.player.x, w.player.y, 0x7be09a, 8);
      });
    }
    ring(w, w.player.x, w.player.y, 24, 0x4fc878);
    return true;
  },

  /** Flame Blade: the sword burns */
  crimson(w, rank) {
    w.player.flameUntil = w.scene.time.now + 8000 + 1000 * (rank - 1);
    w.burst(w.player.x, w.player.y, 0xff7a30, 16);
    w.toast('Flame Blade! Your sword burns.');
    return true;
  },

  /** Bless: holy light hurts enemies around you and heals you */
  celestial(w, rank) {
    const p = feet(w);
    const damage = 2 + w.player.stats.magic + Math.floor(rank / 2);
    for (const e of enemiesNear(w, p.x, p.y, 60)) {
      w.hit(e, damage, p.x, p.y, { knockback: 120, source: 'technique' });
    }
    w.player.heal(1);
    ring(w, p.x, p.y, 60, 0xffe680);
    w.burst(p.x, p.y, 0xfff4d6, 20);
    return true;
  },

  /** Soul Drain: steal life from the enemies around you */
  abyssal(w, rank) {
    const p = feet(w);
    const damage = 2 + w.player.stats.magic + Math.floor(rank / 2);
    const targets = enemiesNear(w, p.x, p.y, 56);
    for (const e of targets) {
      w.hit(e, damage, p.x, p.y, { knockback: 40, source: 'technique' });
      // dark wisps fly from the enemy to you
      const orb = w.scene.add.image(e.x, e.y, 'orb').setTint(0x8a2a7a).setDepth(8600);
      w.scene.tweens.add({
        targets: orb,
        x: w.player.x,
        y: w.player.y,
        duration: 350,
        onComplete: () => orb.destroy(),
      });
    }
    if (targets.length > 0) w.player.heal(Math.min(3, targets.length));
    ring(w, p.x, p.y, 56, 0x8a2a7a);
    return true;
  },
};

/** Press G: use the guild technique, if it is ready and you have the mana. */
export function useTechnique(w: WorldApi): void {
  const p = w.player;
  if (!p.guild || p.dead || p.busy) return;
  const now = w.scene.time.now;
  if (now < readyAt) return;
  const def = GUILD_BY_ID[p.guild].technique;
  if (!p.spendMana(def.cost)) return;
  if (!TECHNIQUES[p.guild](w, p.guildRank)) return;

  readyAt = now + def.cooldown;
  sound.sfx('technique');
  w.scene.registry.set('techniqueReady', { at: readyAt, duration: def.cooldown });
  memory.counters.techniqueUses++;
}

/** A new map starts with the technique ready. */
export function resetTechnique(): void {
  readyAt = 0;
}
