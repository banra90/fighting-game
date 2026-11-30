// The two keyboard schemes, one per player on the same keyboard. A scheme is only a mapping: it
// reads held and pressed codes from the engine and returns that player's command for the step.
// Player 1 and player 2 are wired here, and the same builder serves both so neither has a rule
// the other lacks.

import { emptyCommand } from './fighter.js';

/**
 * Player 1: W A S D move and jump, F jab, G heavy, H bolt, J super.
 * Player 2: arrow keys, K jab, L heavy, ; bolt, ' super.
 * Blocking is holding the back key (away from the opponent) or the guard key, so a fighter guards
 * by pulling away and keeps backing off while it holds; the forward key walks in.
 */
export const ACTIONS = {
  P1: { left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], light: ['KeyF'], heavy: ['KeyG'], special: ['KeyH'], super: ['KeyJ'], guard: ['KeyS', 'ControlLeft'] },
  P2: { left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], light: ['KeyK'], heavy: ['KeyL'], special: ['Semicolon'], super: ['Quote'], guard: ['ArrowDown'] },
};

function anyDown(engine, codes) {
  for (const code of codes) if (engine.down(code)) return true;
  return false;
}

function anyPressed(engine, codes) {
  for (const code of codes) if (engine.pressed(code)) return true;
  return false;
}

/** Build a reader for a scheme; `facing` is the fighter's current way round. */
export function createScheme(engine, actions) {
  return {
    /** The command for one step. The guard hold is the back direction or the guard key. */
    read(fighterFacing) {
      const command = emptyCommand();
      const left = anyDown(engine, actions.left);
      const right = anyDown(engine, actions.right);
      command.move = (right ? 1 : 0) - (left ? 1 : 0);
      const backHeld = fighterFacing === 1 ? left : right;
      command.startBlock = backHeld || anyDown(engine, actions.guard);
      command.jump = anyPressed(engine, actions.jump);
      const superKey = anyPressed(engine, actions.super);
      const special = anyPressed(engine, actions.special);
      const heavy = anyPressed(engine, actions.heavy);
      const light = anyPressed(engine, actions.light);
      command.attack = special ? 'special' : heavy ? 'heavy' : light ? 'light' : null;
      command.super = superKey;
      return command;
    },
  };
}
