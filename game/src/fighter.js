// A fighter: the body, its state and the numbers the rest of the game reads. Fighters hold no
// drawing code; render.js reads these fields and fighter-sprite.js paints them. The combat queue
// feeds every fighter a command from its controller (a keyboard scheme or the demo AI), and only
// the state handlers move the body, so both players obey exactly the same rules.
//
// A fighter's buttons are mapped to its archetype's moves here: the "heavy" button is a launcher up
// close for a brawler and a long kick for a striker, so the two fighters play differently through
// the same buttons, and the super button takes the archetype's own super (a lunge or a flame wave).

import { ARENA, BODY_GAP } from './config.js';
import { STATE, enter } from './states.js';
import { stepState } from './fighter-states.js';

/** The neutral command a fighter receives when nothing is pressed. */
export function emptyCommand() {
  return { move: 0, jump: false, startBlock: false, attack: null, super: false, dash: 0 };
}

/**
 * Attack ids a button maps to, by fighter archetype. The heavy button is a launcher for the brawler
 * and a long kick for the striker; the super button is the archetype's own super hitbox shape.
 */
const ARCHETYPE = {
  brawler: { light: 'jab', heavy: 'upper', special: 'special', super: 'super' },
  striker: { light: 'jab', heavy: 'kick', special: 'special', super: 'super' },
};

/** Which local hitbox set a super uses: a wave for the striker, a lunge for the brawler. */
const SUPER_SHAPE = { brawler: 'brawler', striker: 'striker' };

export function createFighter(id, profile, spawnX, facing) {
  const fighter = {
    id,
    profile,
    /** The super's hitbox set and name, by archetype. */
    superStyle: SUPER_SHAPE[profile.archetype] ?? 'striker',
    buttons: ARCHETYPE[profile.archetype] ?? ARCHETYPE.brawler,
    spawnX,
    spawnFacing: facing,
    x: spawnX,
    y: 0,
    vx: 0,
    vy: 0,
    facing,
    state: STATE.IDLE,
    stateTime: 0,
    koTime: 0,
    health: profile.maxHealth,
    chip: profile.maxHealth,
    meter: 0,
    attack: null,
    airAttackUsed: false,
    guarding: false,
    invulnerable: 0,
    dashHeld: 0,
    combo: 0,
    comboBest: 0,
    flash: 0,
    hitStunLeft: 0,
    blockStunLeft: 0,
    blockedAt: 0,
    trail: [],
    stepPhase: 0,
    totalDamage: 0,
    /** Whether the body can be hit this step: not knocked out, not in the first dash frames. */
    get hittable() {
      return this.state !== STATE.KO && this.invulnerable <= 0;
    },
  };
  return fighter;
}

/** Local hitbox rectangle to world space, mirrored by facing. */
export function hitboxWorld(fighter, box) {
  const x = fighter.facing === 1 ? fighter.x + box.x : fighter.x - box.x - box.w;
  return { x, y: fighter.y + box.y, w: box.w, h: box.h };
}

/** The body rectangle that a hitbox must touch, kept narrower and shorter than the silhouette. */
export function hurtbox(fighter) {
  if (fighter.state === STATE.KO) return { x: fighter.x - 40, y: fighter.y - 62, w: 80, h: 58 };
  return { x: fighter.x - 30, y: fighter.y - 196, w: 60, h: 196 };
}

/** Reset the fighter for a new round: full health, neutral state, standing at its spawn. */
export function resetFighter(fighter) {
  fighter.x = fighter.spawnX;
  fighter.y = 0;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = fighter.spawnFacing;
  fighter.state = STATE.IDLE;
  fighter.stateTime = 0;
  fighter.koTime = 0;
  fighter.health = fighter.profile.maxHealth;
  fighter.chip = fighter.profile.maxHealth;
  fighter.meter = 0;
  fighter.attack = null;
  fighter.airAttackUsed = false;
  fighter.guarding = false;
  fighter.invulnerable = 0;
  fighter.hitStunLeft = 0;
  fighter.blockStunLeft = 0;
  fighter.blockedAt = 0;
  fighter.combo = 0;
  fighter.flash = 0;
  fighter.trail.length = 0;
}

/** One fixed step of the fighter: age its counters, run its state, clamp its body. */
export function stepFighter(fighter, command, dt) {
  fighter.invulnerable = Math.max(0, fighter.invulnerable - dt);
  fighter.flash = Math.max(0, fighter.flash - dt);
  fighter.guarding = command.startBlock && fighter.y === 0 && fighter.state !== STATE.HITSTUN && fighter.state !== STATE.KO;

  if (fighter.y === 0) fighter.stepPhase += Math.abs(fighter.vx) * dt * 0.022;
  else if (fighter.y < 0) fighter.stepPhase += dt;

  // A landing: the fighter snaps out of a jump and dust is handled by the battle.
  if (fighter.y === 0 && fighter.state === STATE.JUMP && fighter.vy === 0 && fighter.stateTime > 0.04) {
    fighter.state = STATE.IDLE;
    fighter.stateTime = 0;
  }

  stepState(fighter, command, dt);
  // Horizontal travel, then keep the body inside the walls.
  fighter.x += fighter.vx * dt;
  fighter.x = Math.max(ARENA.wallLeft + 30, Math.min(ARENA.wallRight - 30, fighter.x));
  if (fighter.x <= ARENA.wallLeft + 30 && fighter.vx < 0) fighter.vx = 0;
  if (fighter.x >= ARENA.wallRight - 30 && fighter.vx > 0) fighter.vx = 0;
}

/** Push two overlapping bodies apart a little each, never through the walls. */
export function separateBodies(a, b) {
  const dx = b.x - a.x;
  const overlap = 60 + BODY_GAP - Math.abs(dx);
  if (overlap <= 0) return;
  const dir = dx >= 0 ? 1 : -1;
  const push = overlap / 2 + 0.5;
  a.x -= dir * push;
  b.x += dir * push;
  a.x = Math.max(ARENA.wallLeft + 30, Math.min(ARENA.wallRight - 30, a.x));
  b.x = Math.max(ARENA.wallLeft + 30, Math.min(ARENA.wallRight - 30, b.x));
}

/** Which way `a` should face to look at `b`. */
export function facingToward(a, b) {
  return b.x >= a.x ? 1 : -1;
}
