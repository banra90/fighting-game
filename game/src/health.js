// Health, chip damage and the KO. A fighter's health is its real pool; `chip` is the pale strip
// behind it that eases down to the real value, so a hit reads as a bite taken out of the bar. The
// controller applies damage, block chip and healing here and watches for a knockout.

import { CHIP_SPEED, METER } from './config.js';

/** Apply `damage` to `fighter`, less what a raised guard absorbs, and say what landed. */
export function applyDamage(fighter, damage, blocked) {
  if (blocked) {
    const chip = Math.max(1, Math.round(damage * 0.18));
    fighter.health = Math.max(0, fighter.health - chip);
    fighter.meter = Math.min(METER.max, fighter.meter + METER.gainPerBlock);
    return { dealt: chip, blocked: true };
  }
  fighter.health = Math.max(0, fighter.health - damage);
  fighter.chip = Math.max(fighter.health, fighter.chip);
  fighter.meter = Math.min(METER.max, fighter.meter + METER.gainPerTake);
  return { dealt: damage, blocked: false };
}

/** The chip strip easing down behind the health bar; called once per step per fighter. */
export function stepChip(fighter, dt) {
  if (fighter.chip > fighter.health) {
    fighter.chip = Math.max(fighter.health, fighter.chip - fighter.chip * CHIP_SPEED * dt - 4 * dt);
  } else {
    fighter.chip = fighter.health;
  }
}

/** The bar's fill share, 0..1, for the HUD. */
export function healthShare(fighter) {
  return fighter.health / fighter.profile.maxHealth;
}

/** The chip strip's fill share, 0..1, never below the real health. */
export function chipShare(fighter) {
  return Math.max(healthShare(fighter), fighter.chip / fighter.profile.maxHealth);
}

/** Spend meter for a bolt and say whether there was enough. */
export function spendMeter(fighter, cost) {
  if (fighter.meter < cost) return false;
  fighter.meter -= cost;
  return true;
}

