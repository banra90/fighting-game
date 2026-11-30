// The far attack: an Ember Bolt that leaves the fighter's hands and crosses the stage. Bolts are a
// small fixed pool owned by the battle, they collide with hurtboxes and with each other, and a bolt
// fades out at the wall or after its lifetime. A blocked bolt chips and a clean one stuns.

import { FEEL } from './config.js';

export const BOLT = {
  speed: 760,
  radius: 16,
  life: 2.2,
  cleanse: 34,
};

/** The bolt pool, allocated once when a battle starts. */
export function createBoltPool(size) {
  const bolts = [];
  for (let index = 0; index < size; index += 1) {
    bolts.push({ active: false, x: 0, y: 0, vx: 0, owner: 0, face: 1, age: 0, trail: [], phase: 0 });
  }
  return bolts;
}

/** Fire a bolt from `owner`, placed at the muzzle of its current move (y in arena space). */
export function fireBolt(bolts, groundY, owner) {
  for (const bolt of bolts) {
    if (bolt.active) continue;
    bolt.active = true;
    bolt.owner = owner.id;
    bolt.face = owner.facing;
    bolt.x = owner.x + owner.facing * owner.profile.reach * 74;
    bolt.y = groundY + owner.y - 168;
    bolt.vx = owner.facing * BOLT.speed * owner.profile.reach;
    bolt.age = 0;
    bolt.trail.length = 0;
    bolt.phase = owner.id * 2.1;
    return true;
  }
  return false;
}

/** One step of every live bolt: travel, trail and expire. */
export function stepBolts(bolts, dt, walls) {
  for (const bolt of bolts) {
    if (!bolt.active) continue;
    bolt.age += dt;
    bolt.phase += dt * 22;
    bolt.x += bolt.vx * dt;
    bolt.trail.push(bolt.x);
    if (bolt.trail.length > FEEL.maxTrail) bolt.trail.shift();
    if (bolt.age > BOLT.life || bolt.x < walls.left || bolt.x > walls.right) bolt.active = false;
  }
}

/** A bolt's collision box. */
export function boltBox(bolt) {
  return { x: bolt.x - BOLT.radius, y: bolt.y - BOLT.radius, w: BOLT.radius * 2, h: BOLT.radius * 2 };
}

/** Put a bolt out of play. */
export function killBolt(bolt) {
  bolt.active = false;
}
