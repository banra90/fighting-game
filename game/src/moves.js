// Frame data for every attack. One table, read by the fighter state machine, the combat resolver
// and the hurtbox builder, so a move's timing, reach and stun live in exactly one place.
//
// Hitboxes are local to the fighter's feet: x grows forward from the body's centre (already
// mirrored by facing), y grows downward, so negative y is above the ground. A hitbox is live only
// between `from` and `to` seconds of its move.
//
// `cancelAfterHit` is the window, from the first active frame, in which an attack that connected
// may be chained into the next stronger move. That is where combos come from.

import { HITSTOP, METER_GAIN } from './config.js';

/** Attack strength order: a move may only be cancelled into a later one. */
export const CHAIN = ['jab', 'kick', 'special', 'super'];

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
    meterGain: METER_GAIN.jab,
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
    meterGain: METER_GAIN.kick,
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
    meterGain: METER_GAIN.upper,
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
    meterGain: METER_GAIN.special,
    meterTake: 7,
    cancelAfterHit: 0,
    projectile: true,
    /** Where the bolt leaves the fighter. */
    muzzle: { x: 74, y: -168 },
    hitboxes: [],
  },
  /**
   * The super: paid for with a full bar and never chainable, so it is a commitment. Both fighters
   * get the same cost, reach and damage, so neither is favoured; the wave and the lunge differ in
   * what the hitboxes do over the move (moves.js below).
   */
  super: {
    label: 'Super',
    startup: 0.4,
    active: 0.34,
    recovery: 0.62,
    damage: 30,
    hitStun: 0.6,
    blockStun: 0.34,
    chip: 8,
    push: 460,
    selfPush: 40,
    hitstop: HITSTOP.super,
    meterGain: METER_GAIN.super,
    meterTake: 0,
    cancelAfterHit: 0,
    projectile: false,
    /** A marker the combat layer and the HUD read for the big reaction and the call-out. */
    super: true,
    /** The super's hitboxes reach wide and hold, so a blocked super still pushes hard. */
    hitboxes: [
      { from: 0.4, to: 0.5, x: 14, y: -300, w: 160, h: 190 },
      { from: 0.5, to: 0.6, x: 40, y: -250, w: 210, h: 160 },
      { from: 0.6, to: 0.68, x: 60, y: -220, w: 240, h: 150 },
      { from: 0.68, to: 0.74, x: 70, y: -206, w: 260, h: 140 },
    ],
  },
};

/** The two supers, one per fighter: Solene's spreading flame wave and Kestrel's lightning lunge. */
export const SUPERS = {
  striker: {
    move: 'super',
    title: 'EMBER WAVE',
    /** The flame wave: a wall of fire that grows out from the monk and holds the stage. */
    hitboxes: [
      { from: 0.12, to: 0.3, x: 20, y: -300, w: 180, h: 190 },
      { from: 0.3, to: 0.46, x: 40, y: -280, w: 280, h: 200 },
      { from: 0.46, to: 0.6, x: 60, y: -260, w: 380, h: 210 },
      { from: 0.6, to: 0.72, x: 80, y: -250, w: 460, h: 210 },
    ],
  },
  brawler: {
    move: 'super',
    title: 'GALE SPIKE',
    /** The lightning lunge: a tight, deep box carried forward as the body spears through. */
    hitboxes: [
      { from: 0.12, to: 0.26, x: 20, y: -270, w: 130, h: 170 },
      { from: 0.26, to: 0.4, x: 40, y: -260, w: 140, h: 170 },
      { from: 0.4, to: 0.54, x: 60, y: -260, w: 150, h: 170 },
      { from: 0.54, to: 0.68, x: 80, y: -260, w: 160, h: 170 },
    ],
  },
};

/** A super's hitbox set and title for a fighter's archetype. */
export function superFor(archetype) {
  return SUPERS[archetype] ?? null;
}

/** A move's place in the chain order. */
function chainIndex(move) {
  return CHAIN.indexOf(move);
}

/** The live hitboxes of a move at `elapsed` seconds, already mirrored into local space. */
export function liveHitboxes(move, elapsed) {
  const data = MOVES[move];
  if (data === undefined) return [];
  return boxesAt(data.hitboxes, elapsed);
}

/** The boxes of one hitbox set that are live at `elapsed` seconds. */
export function boxesAt(boxes, elapsed) {
  const live = [];
  for (const box of boxes) {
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
  if (data.chainOut === false) return false;
  if (attack.connectedAt < 0) return false;
  return attack.elapsed <= attack.connectedAt + data.cancelAfterHit && chainIndex(next) > chainIndex(attack.move);
}
