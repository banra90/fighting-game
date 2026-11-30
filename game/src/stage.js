// The stage: an outdoor ridge over an ember field, painted in four parallax bands (sky, far ridge,
// mid ridge and the near ground) and an indoor hall of chained braziers. The camera slides between
// the fighters and each band moves a fraction of the camera's travel, so a stage reads as deep. A
// stage's bands are prerendered once into offscreen canvases at fixed widths and tiled, so each
// frame only blits them; the lookup table is built when the game starts, never per frame.

import { ARENA, PALETTE, STAGE_LOOKS, STAGES } from './config.js';

const BAND_WIDTH = 1600;

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** A jagged ridge profile: the points of a mountain skyline across a band. */
function ridgePoints(random, base, amplitude, steps) {
  const points = [];
  let height = base;
  for (let index = 0; index <= steps; index += 1) {
    height += (random() - 0.5) * amplitude;
    height = Math.max(base - amplitude, Math.min(base + amplitude, height));
    points.push({ x: (index / steps) * BAND_WIDTH, y: ARENA.groundY - height });
  }
  return points;
}

function paintRidge(context, points, colour, feather) {
  context.fillStyle = colour;
  context.beginPath();
  context.moveTo(0, ARENA.height);
  for (const point of points) context.lineTo(point.x, point.y);
  context.lineTo(BAND_WIDTH, ARENA.height);
  context.closePath();
  context.fill();
  if (feather) {
    context.strokeStyle = colour;
    context.lineWidth = 3;
    context.stroke();
  }
}

/** The sky band of a stage: a gradient, a low sun and its dust motes. */
function buildSky(random, look) {
  const sky = makeCanvas(BAND_WIDTH, ARENA.height);
  const skyContext = sky.getContext('2d');
  const gradient = skyContext.createLinearGradient(0, 0, 0, ARENA.height);
  gradient.addColorStop(0, look.skyTop);
  gradient.addColorStop(0.52, look.skyMid);
  gradient.addColorStop(0.78, look.skyLow);
  gradient.addColorStop(1, look.haze);
  if (look.variant === 'hall') {
    // The hall sky is a wall, not a sky: it stops at the gallery and the window column is drawn
    // over it below.
    skyContext.fillStyle = gradient;
    skyContext.fillRect(0, 0, BAND_WIDTH, ARENA.height);
    return sky;
  }
  skyContext.fillStyle = gradient;
  skyContext.fillRect(0, 0, BAND_WIDTH, ARENA.height);
  skyContext.fillStyle = look.sun;
  skyContext.beginPath();
  skyContext.arc(640, ARENA.groundY - 238, 58, 0, Math.PI * 2);
  skyContext.fill();
  skyContext.globalAlpha = 0.2;
  skyContext.beginPath();
  skyContext.arc(640, ARENA.groundY - 238, 128, 0, Math.PI * 2);
  skyContext.fill();
  skyContext.globalAlpha = 1;
  for (let index = 0; index < 24; index += 1) {
    skyContext.globalAlpha = 0.2 + random() * 0.5;
    skyContext.fillStyle = look.ember;
    skyContext.beginPath();
    skyContext.arc(640 + (random() - 0.5) * 340, random() * (ARENA.groundY - 120), 0.8 + random() * 1.8, 0, Math.PI * 2);
    skyContext.fill();
  }
  skyContext.globalAlpha = 1;
  return sky;
}

/**
 * The back wall of the hall: a stone storey with a window column open to the ridge beyond, burnt
 * posts, hanging cloth in the fighters' colours and a gallery of chained braziers.
 */
function buildHall(random, look) {
  const hall = makeCanvas(BAND_WIDTH, ARENA.height);
  const context = hall.getContext('2d');
  context.fillStyle = look.wall;
  context.fillRect(0, 0, BAND_WIDTH, ARENA.height);
  // Storey courses in the stone.
  context.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  context.lineWidth = 2;
  for (let y = 40; y < ARENA.groundY; y += 64) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(BAND_WIDTH, y);
    context.stroke();
    for (let x = (y / 64) % 2 === 0 ? 0 : 48; x < BAND_WIDTH; x += 96) {
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x, y + 64);
      context.stroke();
    }
  }
  // A window column through the far wall: the ridge and the rain seen past it.
  for (let bay = 0; bay < BAND_WIDTH; bay += 420) {
    const left = bay + 96;
    const width = 220;
    context.fillStyle = look.skyTop;
    context.fillRect(left, 120, width, ARENA.groundY - 120);
    const windowSky = context.createLinearGradient(0, 120, 0, ARENA.groundY);
    windowSky.addColorStop(0, look.skyMid);
    windowSky.addColorStop(1, look.haze);
    context.fillStyle = windowSky;
    context.fillRect(left, 120, width, ARENA.groundY - 120);
    // The far ridge and the city lights through the window.
    context.fillStyle = look.farRidge;
    context.beginPath();
    context.moveTo(left, ARENA.groundY);
    for (let x = 0; x <= width; x += 26) {
      context.lineTo(left + x, ARENA.groundY - 190 - Math.abs(Math.sin(x * 0.05 + bay)) * 90 - random() * 20);
    }
    context.lineTo(left + width, ARENA.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = 'rgba(255, 214, 150, 0.55)';
    for (let index = 0; index < 22; index += 1) {
      const lx = left + 8 + random() * (width - 16);
      const ly = ARENA.groundY - 24 - random() * 150;
      context.fillRect(lx, ly, 1.6 + random() * 2.4, 1.4 + random() * 2);
    }
    // The stone mullions across it.
    context.fillStyle = look.wall;
    for (let x = left + 46; x < left + width; x += 74) context.fillRect(x, 120, 12, ARENA.groundY - 120);
    context.fillRect(left - 12, 120, 12, ARENA.groundY - 120);
    context.fillRect(left + width, 120, 12, ARENA.groundY - 120);
    context.fillRect(left - 12, 120, width + 24, 20);
    // A braced arch over the bay.
    context.strokeStyle = look.trim;
    context.globalAlpha = 0.4;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(left + width / 2, 150, width / 2 + 24, Math.PI, 0);
    context.stroke();
    context.globalAlpha = 1;
  }
  // A hanging cloth banner in each fighter's colour over the hall bays.
  const colours = [PALETTE.p1, PALETTE.p2];
  for (let index = 0; index < 7; index += 1) {
    const x = 230 + index * 210;
    context.fillStyle = colours[index % 2];
    context.globalAlpha = 0.62;
    context.beginPath();
    context.moveTo(x - 22, 56);
    context.lineTo(x + 22, 56);
    context.lineTo(x + 22, 216);
    context.lineTo(x, 240);
    context.lineTo(x - 22, 216);
    context.closePath();
    context.fill();
    context.globalAlpha = 1;
    context.fillStyle = 'rgba(12, 8, 12, 0.45)';
    context.fillRect(x - 3, 70, 6, 150);
    // The curtain rod and its rings.
    context.fillStyle = '#10131a';
    context.fillRect(x - 34, 50, 68, 6);
  }
  return hall;
}

/** The brazier posts band: hanging iron bowls of live coals between the fighters and the wall. */
function buildTotems(random, look) {
  const totems = makeCanvas(BAND_WIDTH, ARENA.height);
  const context = totems.getContext('2d');
  const variant = look.variant;
  for (let index = 0; index < 9; index += 1) {
    const x = 60 + random() * (BAND_WIDTH - 120);
    const top = ARENA.groundY - 250 - random() * 40;
    if (variant === 'hall') {
      // A chained iron brazier: two chains, a bowl and the coals in it.
      context.strokeStyle = '#1a171f';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(x - 24, 20);
      context.lineTo(x - 18, top);
      context.moveTo(x + 24, 20);
      context.lineTo(x + 18, top);
      context.stroke();
      context.fillStyle = '#141119';
      context.beginPath();
      context.ellipse(x, top + 14, 34, 16, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = look.coal;
      context.beginPath();
      context.ellipse(x, top + 8, 26, 9, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = look.glow;
      context.beginPath();
      context.ellipse(x, top + 6, 16, 5, 0, 0, Math.PI * 2);
      context.fill();
    } else {
      // A dead tree on the ridge.
      context.strokeStyle = look.midRidge;
      context.lineWidth = 3 + random() * 3;
      context.beginPath();
      context.moveTo(x, ARENA.groundY - 40);
      context.lineTo(x, top);
      context.stroke();
    }
  }
  return totems;
}

/** The near band: the lip of the hall floor, or the near ridge of the ridge stage. */
function buildNear(random, look) {
  const near = makeCanvas(BAND_WIDTH, ARENA.height);
  const nearContext = near.getContext('2d');
  if (look.variant === 'hall') {
    // The front lip of the floor: a step and a rail of braziers.
    nearContext.fillStyle = look.floor;
    nearContext.fillRect(0, ARENA.groundY - 14, BAND_WIDTH, ARENA.height - ARENA.groundY + 14);
    nearContext.fillStyle = 'rgba(0, 0, 0, 0.3)';
    nearContext.fillRect(0, ARENA.groundY - 18, BAND_WIDTH, 6);
    return near;
  }
  paintRidge(nearContext, ridgePoints(random, 34, 14, 30), look.nearRidge, false);
  return near;
}

/** Build every offscreen band of a stage. */
function buildBands(random, look) {
  return {
    sky: buildSky(random, look),
    far: (() => {
      if (look.variant === 'hall') return buildHall(random, look);
      const far = makeCanvas(BAND_WIDTH, ARENA.height);
      const farContext = far.getContext('2d');
      paintRidge(farContext, ridgePoints(random, 210, 90, 18), look.farRidge, true);
      paintRidge(farContext, ridgePoints(random, 128, 56, 22), look.farRidge, false);
      return far;
    })(),
    mid: (() => {
      const mid = makeCanvas(BAND_WIDTH, ARENA.height);
      const midContext = mid.getContext('2d');
      if (look.variant !== 'hall') paintRidge(midContext, ridgePoints(random, 96, 40, 24), look.midRidge, true);
      return mid;
    })(),
    totems: buildTotems(random, look),
    near: buildNear(random, look),
  };
}

/** Blit a tiling band offset by `offset` px (positive moves the band right, wrapping). */
function tileBand(context, band, offset, y) {
  const width = band.width;
  let start = -(((offset % width) + width) % width);
  while (start < ARENA.width) {
    context.drawImage(band, start, y);
    start += width;
  }
}

/**
 * Build every stage once. `selected` is the stage that starts on screen; a screenshot scene may
 * also ask for `stage` up front.
 */
export function createStage(random, selected = STAGES.RIDGE) {
  const built = new Map();
  let current = selected;
  let flash = 0;

  function stageOf(id) {
    if (!built.has(id)) {
      const look = STAGE_LOOKS[id] ?? STAGE_LOOKS[STAGES.RIDGE];
      built.set(id, { look, bands: buildBands(random, look) });
    }
    return built.get(id);
  }

  const embers = [];
  for (let index = 0; index < 42; index += 1) {
    embers.push({
      x: random() * ARENA.width,
      y: random() * ARENA.height,
      speed: 10 + random() * 26,
      drift: (random() - 0.5) * 14,
      size: 1 + random() * 2.6,
      phase: random() * Math.PI * 2,
    });
  }
  // The rain of the hall: thin slanted streaks against the wall, not over the fighters.
  const rain = [];
  for (let index = 0; index < 110; index += 1) {
    rain.push({ x: random() * ARENA.width, y: random() * ARENA.height, speed: 700 + random() * 500, length: 12 + random() * 22 });
  }
  let gust = 0;

  return {
    /** Switch the stage and kick off its crossover wash (none on a screenshot's still frame). */
    set(id, snap = false) {
      if (id === current) return;
      current = id;
      flash = snap ? 0 : 1;
    },
    get id() {
      return current;
    },
    /** Advance the drifting embers, the rain and the crossover wash. */
    step(dt, time) {
      flash = Math.max(0, flash - dt * 1.4);
      for (const ember of embers) {
        ember.y -= ember.speed * dt;
        ember.x += Math.sin(time * 0.8 + ember.phase) * ember.drift * dt;
        if (ember.y < -8) {
          ember.y = ARENA.height + 8;
          ember.x = Math.random() * ARENA.width;
        }
      }
      gust = 0.6 + Math.sin(time * 1.7) * 0.5;
      for (const drop of rain) {
        drop.y += drop.speed * dt * gust;
        drop.x += drop.speed * 0.16 * dt;
        if (drop.y > ARENA.height) {
          drop.y = -20;
          drop.x = Math.random() * ARENA.width;
        }
        if (drop.x > ARENA.width) drop.x -= ARENA.width;
      }
    },
    /** Paint the bands for camera `camera` (its x offset in arena px). */
    draw(context, camera) {
      const entry = stageOf(current);
      const bands = entry.bands;
      const look = entry.look;
      // Every band is tiled with the same wrap so the seam never shows.
      tileBand(context, bands.sky, camera * 0.08, 0);
      tileBand(context, bands.far, camera * 0.22, 0);
      tileBand(context, bands.mid, camera * 0.45, 0);
      tileBand(context, bands.totems, camera * 0.5, 0);
      tileBand(context, bands.near, camera * 0.78, 0);

      // The floor: a dark deck with the arena's boundary stones and centre knot.
      context.fillStyle = look.floor;
      context.fillRect(0, ARENA.groundY, ARENA.width, ARENA.height - ARENA.groundY);
      if (look.variant === 'hall') {
        // Wet flagstones: the hall floor catches the brazier light in long streaks.
        context.fillStyle = 'rgba(255, 196, 130, 0.08)';
        for (let x = -((camera * 0.9) % 128); x < ARENA.width; x += 128) context.fillRect(x, ARENA.groundY + 8, 56, ARENA.height - ARENA.groundY - 8);
      }
      context.fillStyle = look.floorLine;
      context.fillRect(0, ARENA.groundY, ARENA.width, 3);
      for (let x = -((camera * 0.9) % 96); x < ARENA.width; x += 96) {
        context.fillStyle = look.stone;
        context.beginPath();
        context.ellipse(x, ARENA.groundY + 18 + ((x / 96) % 2) * 9, 22, 5, 0, 0, Math.PI * 2);
        context.fill();
      }
      // The centre knot and the two start stones.
      context.save();
      context.strokeStyle = look.ember;
      context.globalAlpha = 0.35;
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(ARENA.width / 2, ARENA.groundY + 30, 58, 12, 0, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(ARENA.width / 2 - 20, ARENA.groundY + 30);
      context.lineTo(ARENA.width / 2 + 20, ARENA.groundY + 30);
      context.stroke();
      context.restore();
    },
    /** Paint the drifting embers and, in the hall, the rain and its window light. */
    drawWeather(context, time) {
      const entry = stageOf(current);
      context.save();
      if (entry.look.variant === 'hall') {
        context.strokeStyle = 'rgba(168, 208, 232, 0.34)';
        context.lineWidth = 1.4;
        context.beginPath();
        for (const drop of rain) {
          context.moveTo(drop.x, drop.y);
          context.lineTo(drop.x - drop.length * 0.18, drop.y + drop.length);
        }
        context.stroke();
      }
      for (const ember of embers) {
        context.globalAlpha = 0.18 + Math.abs(Math.sin(time + ember.phase)) * 0.4;
        context.fillStyle = entry.look.ember;
        context.beginPath();
        context.arc(ember.x, ember.y, ember.size, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
      if (flash > 0) {
        // A wash over the whole frame as one stage gives way to the next.
        context.save();
        context.fillStyle = entry.look.flash;
        context.globalAlpha = flash * 0.55;
        context.fillRect(0, 0, ARENA.width, ARENA.height);
        context.restore();
      }
    },
  };
}
