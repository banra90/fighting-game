// The combat resolver: every step it places each fighter's live hitboxes in world space, tests them
// against the other hurtbox and the other guard, and turns a touch into damage, stun, knockback,
// meter, sparks and sound. It also resolves bolts against bodies and against each other.
//
// Block rules: a guard stops a grounded attack from the front while the defender holds back, code
// block chip only, no error in the guard makes it a clean block and the mix-up. A bolt is blocked
// only when the guard is up and the body faces the bolt. A launcher that is cleanly blocked pops
// the defender off the ground a little. Throws do not exist; the answer to a turtle is the bolt.

import { ARENA, METER } from './config.js';
import { MOVES } from './moves.js';
import { STATE } from './states.js';
import { activeWorldBoxes, boxCentre, overlaps } from './boxes.js';
import { hurtbox } from './fighter.js';
import { applyDamage } from './health.js';
import { boltBox, fireBolt, killBolt } from './projectiles.js';

/** The combat layer for one battle: one instance, wired to the fighters, bolts and effects. */
export function createCombat(fighters, bolts, effects, audio) {
  const [first, second] = fighters;
  let freeze = 0;
  let hitTick = 0;

  /** Whether the defender is guarding an attack coming from `attacker`. */
  function guards(defender, attacker) {
    if (!defender.guarding || defender.y > 0) return false;
    return defender.facing === (attacker.x >= defender.x ? 1 : -1);
  }

  /** Whether a launched fighter may start a move (only from the ground states). */
  function mayAct(fighter) {
    return fighter.state === STATE.IDLE || fighter.state === STATE.WALK || fighter.state === STATE.JUMP;
  }

  /** One attack touching the other body. Returns true when it was a clean hit. */
  function resolveHit(attacker, defender, box, damage, data, strength) {
    const centre = boxCentre(box);
    const facing = attacker.facing;
    // The combo counts the hits of a run: it grows while the defender is still in hitstun.
    const chained = defender.state === STATE.HITSTUN;
    attacker.combo = chained ? attacker.combo + 1 : 1;
    attacker.comboBest = Math.max(attacker.comboBest, attacker.combo);
    if (guards(defender, attacker)) {
      const result = applyDamage(defender, damage, true);
      defender.blockedAt = 0.18;
      defender.flash = 0.08;
      defender.vx = attacker.facing * (data.push * 0.45);
      defender.guarding = true;
      defender.state = STATE.BLOCKSTUN;
      defender.stateTime = 0;
      defender.blockStunLeft = Math.max(defender.blockStunLeft ?? 0, data.blockStun);
      if (data.super) {
        effects.superBurst(centre.x, centre.y, facing);
        effects.shake(18);
        audio.blockHit();
      } else {
        effects.block(centre.x, centre.y, facing);
        audio.blockHit();
      }
      attacker.meter = Math.min(METER.max, attacker.meter + METER.gainPerBlock);
      attacker.attack?.connect();
      freeze = Math.max(freeze, data.hitstop * 0.5);
      hitTick += 1;
      void result;
      return false;
    }
    const result = applyDamage(defender, damage, false);
    attacker.totalDamage += damage;
    defender.flash = 0.14;
    defender.vx = facing * (data.push + damage * 5);
    defender.vy = data.launch !== undefined ? -data.launch : 0;
    defender.state = STATE.HITSTUN;
    defender.stateTime = 0;
    defender.hitStunLeft = Math.max(defender.hitStunLeft ?? 0, data.hitStun);
    defender.guarding = false;
    defender.attack = null;
    if (data.super) {
      // A super throws the body higher, burns the screen and rings the bell.
      defender.vy = -(data.launch ?? 560);
      defender.flash = 0.3;
      effects.superBurst(centre.x, centre.y, data.push > 0 ? facing : 1);
      effects.shake(30);
      audio.superHit();
    } else {
      effects.hit(centre.x, centre.y, damage / 4, facing);
      audio.punch(Math.min(1.4, damage / 6));
    }
    // The attacker's bar: a sliver per landed hit, a share of the damage on a clean blow, and the
    // defender's bar fills from taking it (applyDamage above).
    attacker.meter = Math.min(METER.max, attacker.meter + data.meterGain + damage * METER.gainPerDeal * 0.1);
    attacker.attack?.connect();
    freeze = Math.max(freeze, data.hitstop);
    hitTick += 1;
    void result;
    return true;
  }

  /** Every attack's live hitboxes against the other fighter; a move's boxes hit once each. */
  function resolveStrikes(attacker, defender) {
    const attack = attacker.attack;
    if (attack === null || !defender.hittable) return;
    const boxes = activeWorldBoxes(attacker);
    if (boxes.length === 0) return;
    attack.checked += 1;
    const body = hurtbox(defender);
    const data = attack.data;
    for (let index = 0; index < boxes.length; index += 1) {
      if (attack.boxHit[index] === true) continue;
      const box = boxes[index];
      if (!overlaps(box, body)) continue;
      attack.boxHit[index] = true;
      resolveHit(attacker, defender, box, data.damage, data, 1);
    }
  }

  /** Bolts against bodies and against each other. */
  function resolveBolts() {
    for (const bolt of bolts) {
      if (!bolt.active) continue;
      const box = boltBox(bolt);
      const target = bolt.owner === 1 ? first : second;
      const other = bolt.owner === 1 ? second : first;
      void target;
      if (!other.hittable) continue;
      if (overlaps(box, hurtbox(other))) {
        const data = MOVES.special;
        const blocked = other.guarding && other.y === 0 && other.facing === (bolt.vx > 0 ? -1 : 1);
        if (blocked) {
          applyDamage(other, data.damage, true);
          other.vx = (bolt.vx > 0 ? 1 : -1) * data.push * 0.4;
          other.state = STATE.BLOCKSTUN;
          other.stateTime = 0;
          other.blockStunLeft = Math.max(other.blockStunLeft ?? 0, data.blockStun);
          effects.block(bolt.x, bolt.y, bolt.vx > 0 ? 1 : -1);
          audio.blockHit();
        } else {
          applyDamage(other, data.damage, false);
          other.state = STATE.HITSTUN;
          other.stateTime = 0;
          other.hitStunLeft = Math.max(other.hitStunLeft ?? 0, data.hitStun);
          other.vx = (bolt.vx > 0 ? 1 : -1) * (data.push + data.damage * 4);
          other.flash = 0.14;
          if (mayAct(other) && other.attack !== null) other.attack = null;
          effects.hit(bolt.x, bolt.y, data.damage / 4, bolt.vx > 0 ? 1 : -1);
          audio.punch(1.2);
        }
        effects.boltPop(bolt.x, bolt.y);
        killBolt(bolt);
      }
    }
    // Two bolts meeting cancel with a pop.
    for (let i = 0; i < bolts.length; i += 1) {
      const a = bolts[i];
      if (!a.active) continue;
      for (let j = i + 1; j < bolts.length; j += 1) {
        const b = bolts[j];
        if (!b.active || b.owner === a.owner) continue;
        if (overlaps(boltBox(a), boltBox(b))) {
          effects.boltPop((a.x + b.x) / 2, (a.y + b.y) / 2);
          killBolt(a);
          killBolt(b);
          break;
        }
      }
    }
  }

  /** Step stun clocks and end stun states when they run out. */
  function stepStun(fighter, dt) {
    if (fighter.hitStunLeft !== undefined && fighter.hitStunLeft > 0) {
      if (fighter.state !== STATE.HITSTUN) fighter.hitStunLeft = 0;
      else {
        fighter.hitStunLeft -= dt;
        if (fighter.hitStunLeft <= 0) {
          fighter.hitStunLeft = 0;
          fighter.state = STATE.IDLE;
          fighter.stateTime = 0;
        }
      }
    }
    if (fighter.blockStunLeft !== undefined && fighter.blockStunLeft > 0) {
      if (fighter.state !== STATE.BLOCKSTUN) fighter.blockStunLeft = 0;
      else {
        fighter.blockStunLeft -= dt;
        if (fighter.blockStunLeft <= 0) {
          fighter.blockStunLeft = 0;
          fighter.state = STATE.IDLE;
          fighter.stateTime = 0;
        }
      }
    }
  }

  return {
    /** Frames of hitstop still to freeze the world for. */
    get freeze() {
      return freeze;
    },
    /** Consume the freeze for this step, one step's worth at most. */
    takeFreeze() {
      const taken = freeze > 0;
      if (freeze > 0) freeze = Math.max(0, freeze - 1 / 60);
      return taken;
    },
    /** Fire a bolt for a fighter that has just started its special, paying the meter. */
    spawnBolt(fighter) {
      return fireBolt(bolts, ARENA.groundY, fighter);
    },
    /** Resolve everything for one step. */
    step(dt) {
      resolveStrikes(first, second);
      resolveStrikes(second, first);
      resolveBolts();
      stepStun(first, dt);
      stepStun(second, dt);
      const defeated = first.health <= 0 || second.health <= 0;
      if (defeated) freeze = Math.max(freeze, 0.32);
    },
    /** Mark a fighter as knocked out; called by the round controller. */
    knockOut(fighter) {
      fighter.state = STATE.KO;
      fighter.koTime = 0;
      fighter.attack = null;
      fighter.vx *= 0.5;
    },
    /** The last hit tick. */
    get tick() {
      return hitTick;
    },
    /** The wall bounds bolts expire at. */
    walls: { left: ARENA.wallLeft, right: ARENA.wallRight },
    /** Tick the blocked flag down. */
    stepFlags(fighter, dt) {
      fighter.blockedAt = Math.max(0, fighter.blockedAt - dt);
    },
    /** Bolt pool, for the debug overlay. */
    get bolts() {
      return bolts;
    },
  };
}
