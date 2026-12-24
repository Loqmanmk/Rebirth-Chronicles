import { sound } from '../audio/sound';
import { Pet } from '../entities/Pet';
import { memory } from './memory';
import { activePet, petGain, petLevel, petName } from './pets';
import type { StoryHooks, WorldApi } from './world';

/** Your pet in the world: it comes along to every map except the Hall of Destiny (the trials are yours alone). */

let pet: Pet | null = null;

function spawn(w: WorldApi): void {
  const id = activePet(memory);
  pet = id && w.mapId !== 'destiny' ? new Pet(w, id) : null;
}

export const petHooks: StoryHooks = {
  create(w) {
    // the pet of the last map was destroyed together with that map
    spawn(w);
  },
  update() {
    pet?.tick();
  },
  onEvent(w, name) {
    if (name === 'pet-changed') {
      pet?.remove();
      spawn(w);
      w.refresh();
      if (pet) {
        sound.sfx('quest');
        w.burst(pet.x, pet.y, 0xffa0c0, 16);
      }
      w.save();
    }
    if (name === 'pet-happy') {
      if (pet) w.burst(pet.x, pet.y, 0xffa0c0, 12);
      w.save();
    }
  },
  onEnemyKilled(w, enemy) {
    if (!pet || enemy.kind === 'dummy') return;
    const id = pet.petId;
    if (id === 'fox') memory.addItem('gold', petLevel(memory, id)); // it digs up a little extra
    if (petGain(memory, id, enemy.isBoss ? 10 : 1)) {
      sound.sfx('levelup');
      w.burst(pet.x, pet.y, 0xffe680, 20);
      w.toast(`${petName(memory, id)} grew stronger! Now level ${petLevel(memory, id)}.`);
    }
  },
};
