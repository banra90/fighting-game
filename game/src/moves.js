// Frame data for every attack. One table, read by the fighter state machine, the combat resolver
// and the hurtbox builder, so a move's timing, reach and stun live in exactly one place.
//
// Hitboxes are local to the fighter's feet: x grows forward from the body's centre (already
// mirrored by facing), y grows downward, so negative y is above the ground. A hitbox is live only
// between `from` and `to` seconds of its move.
//
// `cancelAfterHit` is the window, from the first active frame, in which an attack that connected
// may be chained into the next stronger move. That is where combos come from.

import { HITSTOP } from './config.js';

/** Attack strength order: a move may only be cancelled into a later one. */
export const CHAIN = ['jab', 'kick', 'special'];

export const MOVES = {
  jab: {
    label: 'Jab',
    startup: 0.0667,
    active: 0.0667,
    recovery: 0.18,
    damage: 4,
    hitStun: 0.24,
    blockStun: 0.14,
    chip: 0,
    push: 150,
    selfPush: 26,
    hitstop: HITSTOP.light,
    meterGain: 5,
    meterTake: 3,
    cancelAfterHit: 0.2,
    projectile: false,
    hitboxes: [
      { from: 0.06, to: 0.135, x: 18, y: -204, w: 112, h: 46 },
    ],
  },
  kick: {
    label: 'Kick',
    startup: 0.13,
    active: 0.1,
    recovery: 0.3,
    damage: 9,
    hitStun: 0.3,
    blockStun: 0.18,
    chip: 1,
    push: 260,
    selfPush: 44,
    hitstop: HITSTOP.heavy,
    meterGain: 9,
    meterTake: 5,
    cancelAfterHit: 0.24,
    projectile: false,
    hitboxes: [
      { from: 0.13, to: 0.17, x: 34, y: -150, w: 148, h: 74 },
      { from: 0.17, to: 0.23, x: 40, y: -128, w: 150, h: 60 },
    ],
  },
  upper: {
    label: 'Uppercut',
    startup: 0.083,
    active: 0.15,
    recovery: 0.4,
    damage: 12,
    hitStun: 0.42,
    blockStun: 0.2,
    chip: 2,
    push: 210,
    selfPush: 90,
    hitstop: HITSTOP.heavy,
    meterGain: 11,
    meterTake: 6,
    cancelAfterHit: 0.2,
    launch: 720,
    projectile: false,
    hitboxes: [
      { from: 0.083, to: 0.15, x: 18, y: -286, w: 96, h: 120 },
      { from: 0.15, to: 0.233, x: 26, y: -320, w: 88, h: 104 },
    ],
  },
  special: {
    label: 'Ember Bolt',
    startup: 0.3,
    active: 0.06,
    recovery: 0.46,
    damage: 11,
    hitStun: 0.36,
    blockStun: 0.22,
    chip: 3,
    push: 300,
    selfPush: 30,
    hitstop: HITSTOP.special,
    meterGain: 12,
    meterTake: 7,
    cancelAfterHit: 0,
    projectile: true,
    /** Where the bolt leaves the fighter. */
    muzzle: { x: 74, y: -168 },
    hitboxes: [],
  },
};

/** A move's place in the chain order. */
function chainIndex(move) {
  return CHAIN.indexOf(move);
}

/** The live hitboxes of a move at `elapsed` seconds, already mirrored into local space. */
export function liveHitboxes(move, elapsed) {
  const data = MOVES[move];
  if (data === undefined) return [];
  const live = [];
  for (const box of data.hitboxes) {
    if (elapsed >= box.from && elapsed < box.to) live.push(box);
  }
  return live;
}

/** Total seconds a move takes from first frame to control returned. */
export function moveLength(move) {
  const data = MOVES[move];
  return data === undefined ? 0 : data.startup + data.active + data.recovery;
}

/**
 * Whether the move may be cancelled into `next`. A cancel needs the move's first hitbox to have
 * been checked against the other body and to have connected, so a whiffed jab never chains.
 */
export function canChain(attack, next) {
  const data = attack.data;
  if (data === undefined || data.cancelAfterHit === 0) return false;
  if (attack.connectedAt < 0) return false;
  return attack.elapsed <= attack.connectedAt + data.cancelAfterHit && chainIndex(next) > chainIndex(attack.move);
}
