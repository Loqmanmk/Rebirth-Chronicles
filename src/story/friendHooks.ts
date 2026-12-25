import { DIAMONDS } from '../items/diamonds';
import { sound } from '../audio/sound';
import { blessings } from './chapter4';
import { SIDE_MISSIONS } from './friends';
import { memory } from './memory';
import type { StoryHooks } from './world';

/** Friendship events: new bonuses, and finished side missions. */
export const friendHooks: StoryHooks = {
  onEvent(w, name) {
    if (name === 'friend-changed') {
      w.player.setBonus(blessings(memory));
      w.save();
      return;
    }
    if (name.startsWith('side-mission-done:')) {
      const s = SIDE_MISSIONS.find((x) => name.endsWith(':' + x.id));
      if (!s) return;
      sound.sfx('quest');
      w.burst(w.player.x, w.player.y, 0xffa0c0, 18);
      w.toast(`Side mission complete: ${s.title}!\n+${s.gold} gold, +${DIAMONDS.sideMission} diamonds, +${s.xp} XP`);
    }
  },
};
