// Per-state behaviour, one handler per state in states.js. Each handler is called every fixed step
// with the fighter and the command the controller issued; it writes velocity, runs the attack clock
// and decides when the state is over. Keeping the handlers here means the fighter file only holds
// data and the state table only holds names.
//
// The command's `attack` field is an abstract button ('light', 'heavy', 'special'); the handler
// looks up which move that button is for this fighter's archetype and pays the meter for a bolt.

import { GRAVITY, JUMP_SPEED, METER, SPECIAL_COST, WALK } from './config.js';
import { createAttack } from './attacks.js';
import { STATE, enter } from './states.js';
import { MOVES, canChain, superFor } from './moves.js';
import { spendMeter } from './health.js';

/** The shared footing: gravity, landing and the floor. Every state runs it first. */
function physics(fighter, dt) {
  fighter.vy += GRAVITY * dt;
  fighter.y += fighter.vy * dt;
  if (fighter.y >= 0) {
    const impact = fighter.vy;
    fighter.y = 0;
    if (impact > 0) {
      fighter.vy = 0;
      fighter.landed = impact;
    }
  }
}

/** Ground friction while standing. */
function grounded(fighter, dt) {
  if (fighter.y < 0) return;
  fighter.vx *= Math.max(0, 1 - 12 * dt);
  if (Math.abs(fighter.vx) < 4) fighter.vx = 0;
}

/** The move a command's button names, with the meter for a bolt paid up front. */
function moveFor(fighter, button) {
  const move = fighter.buttons[button];
  if (move === undefined) return null;
  if (MOVES[move]?.projectile && fighter.meter < SPECIAL_COST) return null;
  return move;
}

/** Start a move, pay its meter, and count a chain when it follows a hit. */
function attack(fighter, button, chained = false) {
  const move = moveFor(fighter, button);
  if (move === null) return false;
  if (MOVES[move].projectile) spendMeter(fighter, SPECIAL_COST);
  fighter.attack = createAttack(move);
  fighter.state = STATE.ATTACK;
  fighter.stateTime = 0;
  if (chained) fighter.combo = Math.max(1, fighter.combo + 1);
  return true;
}

/** The full-bar super: its archetype's hitbox set and its own name. */
function superAttack(fighter) {
  const shape = superFor(fighter.profile.archetype);
  if (shape === null) return false;
  if (!spendMeter(fighter, METER.superCost)) return false;
  fighter.attack = createAttack(shape.move, shape);
  fighter.state = STATE.ATTACK;
  fighter.stateTime = 0;
  fighter.combo = 0;
  return true;
}

/** Whether a super may be started this step: grounded, free, and a full bar. */
function canSuper(fighter, command) {
  return command.super === true && fighter.y === 0 && fighter.attack === null &&
    fighter.meter >= METER.superCost;
}

const handlers = {
  [STATE.IDLE](fighter, command, dt) {
    physics(fighter, dt);
    grounded(fighter, dt);
    if (canSuper(fighter, command) && superAttack(fighter)) return;
    if (command.attack !== null && fighter.attack === null && attack(fighter, command.attack)) return;
    if (command.jump && fighter.y === 0) {
      enter(fighter, STATE.JUMP);
      fighter.vy = -JUMP_SPEED;
      fighter.vx = command.move * WALK * 0.8;
      fighter.airAttackUsed = false;
      return;
    }
    if (command.dash !== 0 && fighter.y === 0) {
      enter(fighter, STATE.DASH);
      fighter.vx = command.dash * WALK * 2.4;
      fighter.dashHeld = 0;
      fighter.invulnerable = 0.1;
      return;
    }
    if (command.startBlock && fighter.y === 0) {
      enter(fighter, STATE.BLOCK);
      return;
    }
    if (command.move !== 0 && fighter.y === 0) enter(fighter, STATE.WALK);
  },

  [STATE.WALK](fighter, command, dt) {
    physics(fighter, dt);
    if (fighter.y > 0) {
      enter(fighter, STATE.IDLE);
      return;
    }
    if (command.move === 0) {
      enter(fighter, STATE.IDLE);
      return;
    }
    const turn = fighter.facing * command.move > 0 ? 1 : 0.8;
    fighter.vx = command.move * WALK * turn * fighter.profile.speed;
    if (canSuper(fighter, command) && superAttack(fighter)) return;
    if (command.attack !== null && fighter.attack === null && attack(fighter, command.attack)) return;
    if (command.jump) {
      enter(fighter, STATE.JUMP);
      fighter.vy = -JUMP_SPEED;
      fighter.vx = command.move * WALK * 0.8;
      fighter.airAttackUsed = false;
      return;
    }
    if (command.startBlock) enter(fighter, STATE.BLOCK);
  },

  [STATE.JUMP](fighter, command, dt) {
    physics(fighter, dt);
    if (command.move !== 0) fighter.vx += command.move * 420 * dt;
    fighter.vx = Math.max(-WALK * 1.15, Math.min(WALK * 1.15, fighter.vx));
    if (fighter.y === 0 && fighter.vy === 0) return;
    if (command.attack !== null && fighter.attack === null && !fighter.airAttackUsed && attack(fighter, command.attack)) {
      fighter.airAttackUsed = true;
    }
  },

  [STATE.ATTACK](fighter, command, dt) {
    physics(fighter, dt);
    const current = fighter.attack;
    if (current === null) {
      enter(fighter, STATE.IDLE);
      return;
    }
    current.advance(dt);
    // The super's burst: a low slide forward into the hit, then a hard brake.
    if (current.move === 'super') {
      const burst = current.elapsed < current.data.startup + current.data.active;
      fighter.vx = fighter.facing * (burst ? 520 : 0);
    }
    // A chain cancels a grounded attack that has started landing, never an air one, and never a
    // super; a super of its own may not be started from inside a move.
    if (command.attack !== null && fighter.y === 0 && canChain(current, moveFor(fighter, command.attack) ?? '')) {
      if (attack(fighter, command.attack, true)) return;
    }
    if (current.elapsed > current.data.startup && fighter.y === 0 && !current.data.launch && current.move !== 'super') fighter.vx *= Math.max(0, 1 - 9 * dt);
    if (current.ends()) {
      fighter.attack = null;
      fighter.combo = 0;
      enter(fighter, STATE.IDLE);
    }
  },

  [STATE.BLOCK](fighter, command, dt) {
    physics(fighter, dt);
    if (fighter.y > 0) {
      enter(fighter, STATE.IDLE);
      return;
    }
    // A guard creeps backward while it is held; the guard key alone stands still.
    const back = -fighter.facing;
    if (command.move === back) fighter.vx = back * WALK * 0.5 * fighter.profile.speed;
    else {
      fighter.vx *= Math.max(0, 1 - 14 * dt);
      if (Math.abs(fighter.vx) < 4) fighter.vx = 0;
    }
    if (command.attack !== null && fighter.attack === null && attack(fighter, command.attack)) return;
    if (canSuper(fighter, command) && superAttack(fighter)) return;
    if (!command.startBlock) {
      enter(fighter, command.move !== 0 ? STATE.WALK : STATE.IDLE);
      return;
    }
    if (command.jump) {
      enter(fighter, STATE.JUMP);
      fighter.vy = -JUMP_SPEED;
      fighter.vx = command.move * WALK * 0.8;
      fighter.airAttackUsed = false;
    }
  },

  [STATE.HITSTUN](fighter, command, dt) {
    physics(fighter, dt);
    if (fighter.y === 0 && fighter.vy === 0) fighter.vx *= Math.max(0, 1 - 3.5 * dt);
    // The stun clock itself is counted down by the combat layer, which ends the state.
    void command;
  },

  [STATE.BLOCKSTUN](fighter, command, dt) {
    physics(fighter, dt);
    grounded(fighter, dt);
    void command;
  },

  [STATE.DASH](fighter, command, dt) {
    physics(fighter, dt);
    grounded(fighter, dt);
    fighter.dashHeld += dt;
    if (command.dash !== 0) fighter.vx = command.dash * WALK * (fighter.dashHeld < 0.1 ? 2.4 : 0.9);
    if (fighter.stateTime > 0.24) enter(fighter, command.move !== 0 ? STATE.WALK : STATE.IDLE);
  },

  [STATE.KO](fighter, command, dt) {
    physics(fighter, dt);
    if (fighter.y === 0) fighter.vx *= Math.max(0, 1 - 4 * dt);
    fighter.koTime += dt;
    void command;
  },
};

/** Run the handler for the fighter's current state and age its time in that state. */
export function stepState(fighter, command, dt) {
  const handler = handlers[fighter.state];
  if (handler !== undefined) handler(fighter, command, dt);
  fighter.stateTime += dt;
}

