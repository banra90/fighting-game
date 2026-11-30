// Boxes: intersection, the world placement of a fighter's hitboxes and hurtbox, and the debug
// overlay's boxes. Every overlap in the game goes through `overlaps`, so there is one definition
// of "touch" and the hurtbox is never widened by accident.

import { hurtbox, hitboxWorld } from './fighter.js';

export function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** The world boxes of each hitbox already out at this frame of a fighter's attack. */
export function activeWorldBoxes(fighter) {
  const attack = fighter.attack;
  if (attack === null) return [];
  return attack.activeBoxes().map((box) => hitboxWorld(fighter, box));
}

/** Middle point of a box, for placing sparks. */
export function boxCentre(box) {
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
}

