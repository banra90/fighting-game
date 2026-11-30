// The stage: a dusk ridge over an ember field, painted in four parallax bands (sky, far ridge, mid
// ridge and the near ground). The camera slides between the fighters and each band moves a
// fraction of the camera's travel, so the stage reads as deep. The bands are prerendered once into
// offscreen canvases at fixed widths and tiled, so each frame only blits them.

import { ARENA, PALETTE } from './config.js';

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

/** Build every offscreen band. */
function buildBands(random) {
  const sky = makeCanvas(BAND_WIDTH, ARENA.height);
  const skyContext = sky.getContext('2d');
  const gradient = skyContext.createLinearGradient(0, 0, 0, ARENA.height);
  gradient.addColorStop(0, PALETTE.skyTop);
  gradient.addColorStop(0.52, PALETTE.skyMid);
  gradient.addColorStop(0.78, PALETTE.skyLow);
  gradient.addColorStop(1, PALETTE.haze);
  skyContext.fillStyle = gradient;
  skyContext.fillRect(0, 0, BAND_WIDTH, ARENA.height);
  const sunset = [640];
  for (const cx of sunset) {
    // The low sun and its halo, repeated per tile beyond the seam.
    skyContext.fillStyle = PALETTE.sun;
    skyContext.beginPath();
    skyContext.arc(cx, ARENA.groundY - 238, 58, 0, Math.PI * 2);
    skyContext.fill();
    skyContext.globalAlpha = 0.2;
    skyContext.beginPath();
    skyContext.arc(cx, ARENA.groundY - 238, 128, 0, Math.PI * 2);
    skyContext.fill();
    skyContext.globalAlpha = 1;
    // Dust motes in the sky band.
    for (let index = 0; index < 24; index += 1) {
      skyContext.globalAlpha = 0.2 + random() * 0.5;
      skyContext.fillStyle = PALETTE.ember;
      skyContext.beginPath();
      skyContext.arc(cx + (random() - 0.5) * 340, random() * (ARENA.groundY - 120), 0.8 + random() * 1.8, 0, Math.PI * 2);
      skyContext.fill();
    }
    skyContext.globalAlpha = 1;
  }

  const far = makeCanvas(BAND_WIDTH, ARENA.height);
  const farContext = far.getContext('2d');
  paintRidge(farContext, ridgePoints(random, 210, 90, 18), PALETTE.farRidge, true);
  paintRidge(farContext, ridgePoints(random, 128, 56, 22), PALETTE.farRidge, false);

  const mid = makeCanvas(BAND_WIDTH, ARENA.height);
  const midContext = mid.getContext('2d');
  paintRidge(midContext, ridgePoints(random, 96, 40, 24), PALETTE.midRidge, true);
  // A few dead trees on the mid ridge.
  for (let index = 0; index < 9; index += 1) {
    const x = 60 + random() * (BAND_WIDTH - 120);
    const y = ARENA.groundY - 70 - random() * 26;
    midContext.strokeStyle = PALETTE.midRidge;
    midContext.lineWidth = 3 + random() * 3;
    midContext.beginPath();
    midContext.moveTo(x, ARENA.groundY - 40);
    midContext.lineTo(x, y - 70 - random() * 40);
    midContext.stroke();
  }

  const near = makeCanvas(BAND_WIDTH, ARENA.height);
  const nearContext = near.getContext('2d');
  paintRidge(nearContext, ridgePoints(random, 34, 14, 30), PALETTE.nearRidge, false);

  return { sky, far, mid, near };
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

export function createStage(random) {
  const bands = buildBands(random);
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

  return {
    /** Advance the drifting embers and the sky twinkle. */
    step(dt, time) {
      for (const ember of embers) {
        ember.y -= ember.speed * dt;
        ember.x += Math.sin(time * 0.8 + ember.phase) * ember.drift * dt;
        if (ember.y < -8) {
          ember.y = ARENA.height + 8;
          ember.x = Math.random() * ARENA.width;
        }
      }
    },
    /** Paint the bands for camera `camera` (its x offset in arena px). */
    draw(context, camera) {
      // Every band is tiled with the same wrap so the seam never shows.
      tileBand(context, bands.sky, camera * 0.08, 0);
      tileBand(context, bands.far, camera * 0.22, 0);
      tileBand(context, bands.mid, camera * 0.45, 0);
      tileBand(context, bands.near, camera * 0.78, 0);

      // The floor: a dark deck with the arena's boundary stones and centre knot.
      context.fillStyle = PALETTE.floor;
      context.fillRect(0, ARENA.groundY, ARENA.width, ARENA.height - ARENA.groundY);
      context.fillStyle = PALETTE.floorLine;
      context.fillRect(0, ARENA.groundY, ARENA.width, 3);
      for (let x = -((camera * 0.9) % 96); x < ARENA.width; x += 96) {
        context.fillStyle = PALETTE.stone;
        context.beginPath();
        context.ellipse(x, ARENA.groundY + 18 + ((x / 96) % 2) * 9, 22, 5, 0, 0, Math.PI * 2);
        context.fill();
      }
      // The centre knot and the two start stones.
      context.save();
      context.strokeStyle = PALETTE.ember;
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
    /** Paint the drifting embers above the fighters. */
    drawEmbers(context, time) {
      context.save();
      for (const ember of embers) {
        context.globalAlpha = 0.18 + Math.abs(Math.sin(time + ember.phase)) * 0.4;
        context.fillStyle = PALETTE.ember;
        context.beginPath();
        context.arc(ember.x, ember.y, ember.size, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    },
  };
}
