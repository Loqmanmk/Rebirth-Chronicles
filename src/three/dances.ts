import type { EmoteId } from '../items/emotes';
import type { CharRig } from './models';

/**
 * How the dances move, for the simple hero. The anime heroes copy the arms, legs, body and head,
 * and bend their elbows and knees by `bend` (the simple hero has none).
 * armL is on the +x side, armR on the -x side: z lifts an arm to the side (+ left, - right),
 * negative x brings an arm or a leg forward.
 */
export interface Bend {
  elbow: number;
  knee: number;
}

/** back to standing straight */
export function resetDance(rig: CharRig): void {
  rig.body.rotation.x = rig.body.rotation.z = 0;
  rig.head.rotation.x = rig.head.rotation.y = 0;
  rig.legL.rotation.z = rig.legR.rotation.z = 0;
  rig.root.userData.bend = undefined;
}

export function poseDance(rig: CharRig, id: EmoteId, t: number): void {
  const { armL, armR, legL, legR, body, head } = rig;
  const arms = (lx: number, lz: number, rx: number, rz: number) => {
    armL.rotation.x = lx;
    armL.rotation.z = lz;
    armR.rotation.x = rx;
    armR.rotation.z = -rz;
  };
  const bend = (elbow: number, knee = 0.02) => (rig.root.userData.bend = { elbow, knee } satisfies Bend);
  const hop = (speed: number, high: number) => Math.abs(Math.sin(t * speed)) * high;
  switch (id) {
    case 'chicken': {
      const flap = 0.5 + Math.abs(Math.sin(t * 9)) * 0.75;
      arms(0, flap, 0, flap);
      bend(2.1, 0.35);
      legL.rotation.x = legR.rotation.x = -0.18;
      body.position.y = hop(4.5, 0.12);
      body.rotation.z = Math.sin(t * 4.5) * 0.14;
      head.rotation.x = Math.sin(t * 9) * 0.22;
      return;
    }
    case 'robot': {
      // jumps from one position to the next, like a machine
      const step = Math.floor(t * 2.6) % 4;
      const up = -1.5;
      arms(step % 2 ? up : 0, 0.12, step % 2 ? 0 : up, 0.12);
      bend(step < 2 ? 1.45 : 0.1);
      body.rotation.y = [0.45, 0, -0.45, 0][step];
      head.rotation.y = [-0.5, 0.35, 0.5, -0.35][step];
      body.position.y = step % 2 ? -0.03 : 0;
      return;
    }
    case 'tornado':
      arms(0, 1.45, 0, 1.45);
      bend(0.05);
      body.rotation.y = t * 11;
      body.position.y = 0.05 + hop(5.5, 0.06);
      return;
    case 'disco': {
      const right = Math.sin(t * 4) > 0;
      const beat = Math.abs(Math.sin(t * 8)) * 0.15;
      if (right) arms(0, 0.75, -0.2, 2.5 + beat);
      else arms(-0.2, 2.5 + beat, 0, 0.75);
      bend(0.12, 0.16);
      body.rotation.z = Math.sin(t * 4) * 0.13;
      body.rotation.y = Math.sin(t * 4) * 0.3;
      legL.rotation.x = Math.max(0, Math.sin(t * 4)) * -0.3;
      legR.rotation.x = Math.max(0, -Math.sin(t * 4)) * -0.3;
      return;
    }
    case 'bounce': {
      const air = Math.abs(Math.sin(t * 4.6));
      arms(0, 0.4 + air * 1.1, 0, 0.4 + air * 1.1);
      // legs tucked in the air
      legL.rotation.x = legR.rotation.x = -air * 0.75;
      bend(0.3, air * 1.3);
      body.position.y = air * 0.28;
      return;
    }
    case 'zombie': {
      const s = Math.sin(t * 2.4);
      arms(-1.5 + s * 0.12, 0.05, -1.5 - s * 0.12, 0.05);
      bend(0.05, 0.08);
      body.rotation.z = s * 0.1;
      head.rotation.z = 0.35 + s * 0.1;
      head.rotation.x = 0.2;
      legL.rotation.x = Math.max(0, s) * -0.35;
      legR.rotation.x = Math.max(0, -s) * -0.35;
      return;
    }
    case 'guitar': {
      const strum = Math.sin(t * 15) * 0.22;
      arms(-0.75, 0.75, -0.45 + strum, 0.25);
      bend(1.5, 0.15);
      legL.rotation.z = 0.16;
      legR.rotation.z = -0.16;
      body.rotation.x = -0.1;
      body.rotation.y = 0.35 + Math.sin(t * 3.7) * 0.15;
      head.rotation.x = Math.sin(t * 7.5) * 0.28;
    }
  }
}
