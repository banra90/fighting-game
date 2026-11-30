// The demo pilot: when player 2 has been idle for five seconds the AI takes over player 2, and it
// hands control back the moment player 2 presses a key. It is a reader, not a second rules set: it
// returns the same command shape a keyboard scheme does, so the AI fighter obeys the same states,
// frame data and meter as a human one.
//
// The pilot plays a readable spacing game: it holds a distance matched to its cooldown, pokes when
// the opponent steps into range, guards when an attack starts, punishes whiffs, and throws the bolt
// at range. Every decision is delayed and jittered by the seeded random, so it looks alive without
// being unfair.

import { ARENA } from './config.js';
import { STATE } from './states.js';
import { emptyCommand } from './fighter.js';

/** Distances (centre to centre) the pilot tries to hold, from far to close. */
const HOLD = { poke: 172, neutral: 240, far: 348 };

/** A decision: the move it wants and the way it wants to walk (0 still). */
function decide(self, foe, random, toWall, dist, toward) {
  const foeStarting = foe.attack !== null && foe.attack.elapsed < foe.attack.data.startup * 1.3;
  const foeRecovering = foe.attack !== null && foe.attack.elapsed > foe.attack.data.startup + foe.attack.data.active;
  const ahead = self.health > foe.health + 30;

  // A full bar: fire the super instead of a poke whenever the foe is in front of it.
  if (self.meter >= 100 && dist < 300 && foe.state !== STATE.KO) return { attack: null, superMove: true, move: toward, guard: false };
  // Punish a whiffed attack: the foe is inside its recovery and too close to walk away.
  if (foeRecovering && dist < 215) return { attack: self.health < 35 ? 'light' : 'heavy', move: toward, guard: false };
  // Guard the moment an attack is thrown.
  if (foeStarting && dist < 235 && random() < 0.8) return { attack: null, move: 0, guard: true };
  if (ahead && dist < HOLD.poke + 26 && random() < 0.4) return { attack: 'light', move: toward, guard: false };
  if (dist > HOLD.far) {
    if (self.meter >= 30 && random() < 0.45) return { attack: 'special', move: 0, guard: false };
    return { attack: null, move: toward, guard: false };
  }
  if (dist > HOLD.neutral) return { attack: null, move: toward, guard: false, jump: random() < 0.16 };
  if (dist > HOLD.poke) {
    // Footsies around the reach of a jab, sometimes poking.
    const poke = random() < 0.24 ? (random() < 0.55 ? 'heavy' : 'light') : null;
    return { attack: poke, move: random() < 0.6 ? toward : -toward, guard: false };
  }
  // Close in: pokes, the heavy launcher, a guard, and a step back to breathe.
  const roll = random();
  if (roll < 0.2) return { attack: 'light', move: 0, guard: false };
  if (roll < 0.44) return { attack: 'heavy', move: 0, guard: false };
  if (roll < 0.62) return { attack: null, move: 0, guard: true };
  if (roll < 0.68 && toWall < 100) return { attack: null, move: -toward, guard: false, jump: true };
  if (roll < 0.82) return { attack: null, move: -toward, guard: false };
  return { attack: null, move: 0, guard: false };
}

export function createDemoPilot(random) {
  let thinkAt = 0;
  let plan = { attack: null, move: 0, guard: false, jump: false };
  let holdBias = random() * 40;

  return {
    /** Decide for this step and return the command for the fighter. */
    read(self, foe, now) {
      const command = emptyCommand();
      if (self.state === STATE.HITSTUN || self.state === STATE.KO || self.state === STATE.BLOCKSTUN) {
        // Stunned: press the guard so it stands ready the frame it recovers.
        command.startBlock = true;
        return command;
      }
      const dist = Math.abs(foe.x - self.x) - holdBias;
      const toward = foe.x >= self.x ? 1 : -1;
      const toWall = toward === 1 ? ARENA.wallRight - self.x : self.x - ARENA.wallLeft;
      if (now >= thinkAt) {
        thinkAt = now + 0.1 + random() * 0.11;
        holdBias = random() * 44;
        plan = decide(self, foe, random, toWall, dist, toward);
      }
      if (plan.guard) command.startBlock = true;
      if (plan.move !== 0) command.move = plan.move;
      if (plan.jump) command.jump = true;
      if (plan.attack !== null) command.attack = plan.attack;
      if (plan.superMove) command.super = true;
      return command;
    },
  };
}
