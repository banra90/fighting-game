// The battle: two fighters, a round timer, the round and match scoring, and the phases a round
// passes (intro, fight, knockout, round over, match over). The battle owns the fixed step for the
// simulation; the screen flow above it (title, controls, the match) only calls step.
//
// Phases:
//   intro     the round's name card, both fighters frozen
//   fight     timer runs, combat resolves
//   ko        a fighter is down, hitstop and the KO banner
//   roundEnd  the round's winner is shown, then the next round's intro or the match result
//   matchEnd  the match's winner and the standings
//
// Best of three: the first to two round wins takes the match, and a 60 second expiry awards the
// round to the healthier fighter (a draw replays the round, never the whole match).

import { HITSTOP, ROUND } from './config.js';
import { STATE } from './states.js';
import { createFighter, emptyCommand, facingToward, hurtbox, resetFighter, separateBodies, stepFighter } from './fighter.js';
import { createCombat } from './combat.js';
import { createBoltPool, stepBolts } from './projectiles.js';
import { stepChip } from './health.js';

export const PHASE = { INTRO: 'intro', FIGHT: 'fight', KO: 'ko', ROUND_END: 'roundEnd', MATCH_END: 'matchEnd' };
export const SIDE = { P1: 0, P2: 1 };

function spawnFor(side) {
  return side === SIDE.P1 ? 430 : 850;
}

export function createBattle(profiles, effects, audio) {
  const fighters = [
    createFighter(1, profiles[0], spawnFor(SIDE.P1), 1),
    createFighter(2, profiles[1], spawnFor(SIDE.P2), -1),
  ];
  const bolts = createBoltPool(10);
  const combat = createCombat(fighters, bolts, effects, audio);
  /** Round wins per side. */
  const wins = [0, 0];
  /** Result of the last round: 0 side 1, 1 side 2, -1 draw. */
  let lastRound = -1;
  const state = {
    phase: PHASE.INTRO,
    phaseTime: 0,
    time: ROUND.seconds,
    round: 1,
    winner: -1,
    matchWinner: -1,
    /** Whether the demo AI has both fighters (attract mode): commands come from outside then. */
    demo: false,
    calls: 0,
  };
  const commands = [emptyCommand(), emptyCommand()];
  let announcedRound = 0;

  function setPhase(phase) {
    state.phase = phase;
    state.phaseTime = 0;
  }

  function newRound() {
    for (const fighter of fighters) resetFighter(fighter);
    for (const bolt of bolts) bolt.active = false;
    effects.clear();
    state.time = ROUND.seconds;
    state.winner = -1;
    state.phaseTime = 0;
    setPhase(PHASE.INTRO);
  }

  /** Put a fighter's body on the floor after a knockout, facing up. */
  function knockDown(fighter) {
    combat.knockOut(fighter);
    fighter.vx = fighter.facing * -90;
  }

  function finishRound(winner) {
    state.winner = winner;
    lastRound = winner;
    if (winner >= 0) wins[winner] += 1;
    // The KO phase holds the banner, the hitstop and the knock-down; it ends in a new round or
    // the match result, never in the ROUND_END phase on its own.
    setPhase(PHASE.KO);
    if (winner >= 0 && wins[winner] >= ROUND.roundsToWin) audio.roundWin();
    else audio.koBell();
  }

  /** One fixed step of the whole battle. */
  function step(dt) {
    state.phaseTime += dt;
    announcedRound = Math.max(announcedRound, 0);

    if (state.phase === PHASE.INTRO) {
      if (state.phaseTime >= ROUND.announceIn + ROUND.fightIn) {
        setPhase(PHASE.FIGHT);
        state.calls += 1;
        audio.fightBell();
      }
      stepFighters(dt);
      return;
    }
    if (state.phase === PHASE.FIGHT) {
      if (combat.takeFreeze()) {
        effects.step(dt * 0.25);
        return;
      }
      state.time = Math.max(0, state.time - dt);
      stepFighters(dt);
      stepBolts(bolts, dt, combat.walls);
      combat.step(dt);
      stepChip(fighters[0], dt);
      stepChip(fighters[1], dt);
      for (const fighter of fighters) {
        combat.stepFlags(fighter, dt);
        // A special's bolt leaves at the end of its startup, once.
        const attack = fighter.attack;
        if (attack !== null && attack.data.projectile && attack.elapsed >= attack.data.startup && attack.hits === 0) {
          attack.hits = 1;
          combat.spawnBolt(fighter);
        }
      }
      separateBodies(fighters[0], fighters[1]);
      const down = fighters.findIndex((fighter) => fighter.health <= 0);
      if (down !== -1) {
        knockDown(fighters[down]);
        const other = down === 0 ? 1 : 0;
        const double = fighters[other].health <= 0;
        finishRound(double ? -1 : other);
      } else if (state.time <= 0) {
        const shareA = fighters[0].health / fighters[0].profile.maxHealth;
        const shareB = fighters[1].health / fighters[1].profile.maxHealth;
        finishRound(Math.abs(shareA - shareB) < 0.001 ? -1 : shareA > shareB ? 0 : 1);
        effects.text(640, 300, 'TIME', 76, '#ffd36b');
      }
      return;
    }
    if (state.phase === PHASE.KO) {
      if (combat.takeFreeze()) return;
      stepBolts(bolts, dt, combat.walls);
      stepFighters(dt);
      stepChip(fighters[0], dt);
      stepChip(fighters[1], dt);
      if (state.phaseTime >= ROUND.koPause) {
        const matchOver = state.winner >= 0 && wins[state.winner] >= ROUND.roundsToWin;
        if (matchOver) {
          state.matchWinner = state.winner;
          setPhase(PHASE.MATCH_END);
        } else if (state.winner >= 0 || (wins[0] < ROUND.roundsToWin && wins[1] < ROUND.roundsToWin)) {
          if (state.winner >= 0) {
            state.round += 1;
            for (const fighter of fighters) fighter.combo = 0;
            newRound();
          } else {
            // A draw replays the same round with the same number.
            if (!state.demo) effects.text(640, 330, 'DRAW', 54, '#ffd36b');
            newRound();
          }
        }
      }
      return;
    }
    // ROUND_END and MATCH_END rest on the KO pose; nothing simulates.
  }

  /** Run both fighters with the queued commands, and keep them facing each other. */
  function stepFighters(dt) {
    for (const fighter of fighters) {
      const other = fighter.id === 1 ? fighters[1] : fighters[0];
      if (fighter.state !== STATE.ATTACK && fighter.state !== STATE.KO) {
        fighter.facing = facingToward(fighter, other);
      }
      stepFighter(fighter, commands[fighter.id - 1], dt);
      if (fighter.attack !== null) {
        fighter.comboBest = Math.max(fighter.comboBest, fighter.combo);
      }
    }
  }

  return {
    fighters,
    bolts,
    state,
    combat,
    wins,
    /** The result of the round just played: 0, 1 or -1. */
    get lastRound() {
      return lastRound;
    },
    get announcedRound() {
      return announcedRound;
    },
    /** Are both rounds won? */
    get matchOver() {
      return state.matchWinner >= 0;
    },
    /** Start the first round of a fresh match, from the title or a rematch. */
    start() {
      wins[0] = 0;
      wins[1] = 0;
      state.round = 1;
      lastRound = -1;
      state.matchWinner = -1;
      state.demo = false;
      for (const fighter of fighters) {
        fighter.spawnX = fighter.id === 1 ? spawnFor(SIDE.P1) : spawnFor(SIDE.P2);
        fighter.spawnFacing = fighter.id === 1 ? 1 : -1;
        fighter.totalDamage = 0;
      }
      newRound();
    },
    /** Restart everything (rematch). */
    reset() {
      this.start();
    },
    /** Advance one fixed step. */
    step,
    /** Feed a command to a side from a controller (keyboard scheme or AI). */
    command(side, command) {
      commands[side] = command;
    },
    /** The fighter hurtbox of a side, exposed for the AI's distance read. */
    hurtbox(side) {
      return hurtbox(fighters[side]);
    },
    /** Clear the commands to neutral (during the intro). */
    idleCommands() {
      commands[0] = emptyCommand();
      commands[1] = emptyCommand();
    },
    /** Hitstop constant, exposed to the round so a KO can freeze longer. */
    koFreeze: HITSTOP.special,
  };
}
