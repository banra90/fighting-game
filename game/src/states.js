// The fighter state machine. A fighter is always in exactly one state, each state is a small set of
// handlers (enter, step, exit) chosen from this table by name, and a state names the states it may
// step into. That table is the whole rule set: a move's reach and recovery cannot make a fighter
// teleport, a blocked attack leaves a fighter in blockstun, and a knocked-out fighter cannot act
// until the round resets it.
//
// States: idle, walk, jump, attack, block, hitstun, blockstun, dash, ko.
// A state handler never draws; it only moves numbers that render.js and the HUD read.

export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  ATTACK: 'attack',
  BLOCK: 'block',
  HITSTUN: 'hitstun',
  BLOCKSTUN: 'blockstun',
  DASH: 'dash',
  KO: 'ko',
};

/** Which states each state may enter directly. */
export const TRANSITIONS = {
  idle: [STATE.WALK, STATE.JUMP, STATE.ATTACK, STATE.BLOCK, STATE.DASH, STATE.HITSTUN, STATE.BLOCKSTUN, STATE.KO],
  walk: [STATE.IDLE, STATE.JUMP, STATE.ATTACK, STATE.BLOCK, STATE.DASH, STATE.HITSTUN, STATE.BLOCKSTUN, STATE.KO],
  jump: [STATE.IDLE, STATE.WALK, STATE.ATTACK, STATE.HITSTUN, STATE.BLOCKSTUN, STATE.KO],
  attack: [STATE.IDLE, STATE.WALK, STATE.ATTACK, STATE.HITSTUN, STATE.BLOCKSTUN, STATE.KO],
  block: [STATE.IDLE, STATE.WALK, STATE.ATTACK, STATE.JUMP, STATE.HITSTUN, STATE.BLOCKSTUN, STATE.KO],
  hitstun: [STATE.IDLE, STATE.WALK, STATE.JUMP, STATE.KO],
  blockstun: [STATE.IDLE, STATE.WALK, STATE.BLOCK, STATE.ATTACK, STATE.JUMP, STATE.HITSTUN, STATE.KO],
  dash: [STATE.IDLE, STATE.WALK, STATE.ATTACK, STATE.JUMP, STATE.HITSTUN, STATE.BLOCKSTUN, STATE.KO],
  ko: [STATE.IDLE],
};

function canEnter(from, to) {
  const allowed = TRANSITIONS[from];
  return allowed !== undefined && allowed.includes(to);
}

/** State changes are refused where the table does not allow them; true when it moved. */
export function enter(fighter, to, enterTime = 0) {
  if (fighter.state === to) {
    fighter.stateTime = 0;
    return true;
  }
  if (!canEnter(fighter.state, to)) return false;
  fighter.state = to;
  fighter.stateTime = enterTime;
  return true;
}
