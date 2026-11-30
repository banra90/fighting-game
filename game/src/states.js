// The fighter state machine: a fighter is in exactly one state and each state names the states it
// may step into. That table is the rule set, so no move can make a fighter teleport and a
// knocked-out fighter cannot act until the round resets it. States: idle, walk, jump, attack,
// block, hitstun, blockstun, dash, ko. Handlers move numbers only; render.js and the HUD draw.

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
