// Transient effects: hit sparks, ground dust, floating damage numerals and the screen shake. Each
// is a pooled object with a short life; the pool never grows after the battle starts, so a long
// fight allocates nothing. The battle tells the effect layer what happened; render.js only draws.

import { ARENA, FEEL } from './config.js';
import { range } from './random.js';

export const SPARK = { hit: 0, block: 1, dust: 2, bolt: 3, flame: 4, spark: 5 };

/** The effect bank for one battle. */
export function createEffects(random) {
  const sparks = [];
  const texts = [];
  let shake = 0;
  let shakeX = 0;
  let shakeY = 0;
  let flash = 0;

  for (let index = 0; index < 150; index += 1) {
    sparks.push({ active: false, kind: 0, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 1, spin: 0 });
  }
  for (let index = 0; index < 16; index += 1) {
    texts.push({ active: false, x: 0, y: 0, life: 0, value: '', size: 1, color: '#fff' });
  }

  function freeSpark() {
    for (const spark of sparks) if (!spark.active) return spark;
    return null;
  }

  function addSpark(kind, x, y, vx, vy, life, size) {
    const spark = freeSpark();
    if (spark === null) return;
    spark.active = true;
    spark.kind = kind;
    spark.x = x;
    spark.y = y;
    spark.vx = vx;
    spark.vy = vy;
    spark.life = life;
    spark.max = life;
    spark.size = size;
    spark.spin = random() * Math.PI * 2;
  }

  return {
    /** A clean hit: a burst of sparks plus a shake matched to the strength of the blow. */
    hit(x, y, weight, facing) {
      for (let index = 0; index < 8 + weight * 7; index += 1) {
        const angle = range(random, -0.9, 0.9) + (facing === 1 ? 0 : Math.PI);
        const speed = range(random, 120, 420 + weight * 160);
        addSpark(SPARK.hit, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 60, range(random, 0.16, 0.33), range(random, 2, 6));
      }
      for (let index = 0; index < 3; index += 1) {
        addSpark(SPARK.hit, x, y, range(random, -40, 40), range(random, -130, -40), range(random, 0.3, 0.5), range(random, 8, 16));
      }
      this.shake(6 + weight * 8);
    },
    /** A blocked hit: a pale ring of chips, a smaller shake. */
    block(x, y, facing) {
      for (let index = 0; index < 6; index += 1) {
        const angle = range(random, -0.7, 0.7) + (facing === 1 ? Math.PI * 0.5 : Math.PI * 1.5);
        addSpark(SPARK.block, x, y, Math.cos(angle) * range(random, 60, 200), Math.sin(angle) * range(random, 60, 200), range(random, 0.12, 0.24), range(random, 2, 5));
      }
      this.shake(3);
    },
    /** A bolt bursting on the wall or a body. */
    boltPop(x, y) {
      for (let index = 0; index < 12; index += 1) {
        const angle = range(random, 0, Math.PI * 2);
        const speed = range(random, 80, 340);
        addSpark(SPARK.bolt, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, range(random, 0.18, 0.34), range(random, 2, 7));
      }
    },
    /** A super connecting: a wide two-tone burst, the screen shake and the flash. */
    superBurst(x, y, facing) {
      for (let index = 0; index < 46; index += 1) {
        const angle = range(random, -1.2, 1.2) + (facing === 1 ? 0 : Math.PI);
        const speed = range(random, 160, 780);
        const kind = index % 3 === 0 ? SPARK.spark : SPARK.flame;
        addSpark(kind, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - range(random, 40, 220), range(random, 0.26, 0.62), range(random, 3, 10));
      }
      for (let index = 0; index < 6; index += 1) {
        addSpark(SPARK.flame, x, y, range(random, -60, 60), range(random, -260, -80), range(random, 0.4, 0.7), range(random, 14, 30));
      }
      flash = Math.max(flash, 0.55);
    },
    /** Dust puffs at the feet, from a step, a landing or a dash. */
    dust(x, y, amount) {
      for (let index = 0; index < amount; index += 1) {
        addSpark(SPARK.dust, x + range(random, -18, 18), y - 4, range(random, -60, 60), range(random, -90, -20), range(random, 0.22, 0.45), range(random, 5, 12));
      }
    },
    /** A floating combo or damage number. */
    text(x, y, value, size, color) {
      for (const item of texts) {
        if (item.active) continue;
        item.active = true;
        item.x = x;
        item.y = y;
        item.value = value;
        item.size = size;
        item.color = color;
        item.life = 0.75;
        return;
      }
    },
    /** The super's call-out roar: the cry and the name of the move. */
    superCry(fighter) {
      for (const item of texts) {
        if (item.active) continue;
        item.active = true;
        item.x = fighter.x;
        item.y = ARENA.groundY + fighter.y - 262;
        item.value = fighter.profile.superName;
        item.size = 30;
        item.color = fighter.profile.accent;
        item.life = 0.9;
        return;
      }
    },
    /** Kick the camera. */
    shake(amount) {
      shake = Math.max(shake, amount);
    },
    /** Advance every effect; returns the current shake offset for the renderer. */
    step(dt) {
      for (const spark of sparks) {
        if (!spark.active) continue;
        spark.life -= dt;
        if (spark.life <= 0) {
          spark.active = false;
          continue;
        }
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        if (spark.kind === SPARK.dust) {
          spark.vx *= 1 - 2.2 * dt;
          spark.vy *= 1 - 1.6 * dt;
        } else if (spark.kind === SPARK.flame) {
          // Fire rises and spreads rather than falling.
          spark.vy -= 240 * dt;
          spark.vx *= 1 - 1.1 * dt;
        } else {
          spark.vy += 1500 * dt;
          spark.vx *= 1 - 1.8 * dt;
          spark.vy *= 1 - 0.6 * dt;
        }
        spark.spin += dt * 9;
      }
      for (const item of texts) {
        if (!item.active) continue;
        item.life -= dt;
        item.y -= 46 * dt;
        if (item.life <= 0) item.active = false;
      }
      shake = Math.max(0, shake - FEEL.shakeDecay * dt);
      flash = Math.max(0, flash - dt * 2.2);
      shakeX = (random() * 2 - 1) * shake * 1.6;
      shakeY = (random() * 2 - 1) * shake * 1.2;
      return { x: shakeX, y: shakeY, amount: shake };
    },
    clear() {
      for (const spark of sparks) spark.active = false;
      for (const item of texts) item.active = false;
      shake = 0;
      flash = 0;
    },
    /** The screen flash left after a super, 0..1. */
    get flash() {
      return flash;
    },
    /** Hold a flash up for a staged screenshot frame. */
    set flash(value) {
      flash = value;
    },
    get sparks() {
      return sparks;
    },
    get texts() {
      return texts;
    },
  };
}
