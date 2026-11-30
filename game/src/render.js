// The renderer: it owns the canvas, scales the 1280x720 arena into the window, keeps the camera on
// the fighters and paints each frame in order (stage, shadows, trails, fighters, bolts, sparks,
// HUD, then whatever screen overlay is up). It reads state and never writes it, except for the
// camera and the arena's own twinkle clock.

import { ARENA, PALETTE } from './config.js';
import { createStage } from './stage.js';
import { drawFighter, drawShadow, drawBoxes, drawTrail } from './fighter-sprite.js';
import { drawHud, drawPause, drawControlsCard, drawDemoBadge, drawChips } from './hud.js';
import { drawTitle } from './title-screen.js';
import { SPARK } from './effects.js';
import { hurtbox } from './fighter.js';
import { activeWorldBoxes } from './boxes.js';
import { createRandom } from './random.js';
import { PHASE } from './battle.js';

/**
 * Screens the loop knows:
 *   TITLE     the attract match behind the title card
 *   CONTROLS  the controls card from the title
 *   MATCH     a live fight (rounds, HUD, pause and the result live here)
 *   PAUSED    the match frozen under the pause panel
 */
export const SCREEN = { TITLE: 'title', CONTROLS: 'controls', MATCH: 'match', PAUSED: 'paused' };

export function createRenderer(canvas) {
  const context = canvas.getContext('2d', { alpha: false });
  const stage = createStage(createRandom(0x5eed));
  const view = { scale: 1, x: 0, y: 0 };
  let time = 0;
  let camera = 0;

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / ARENA.width, canvas.height / ARENA.height);
    view.x = (canvas.width - ARENA.width * view.scale) / 2;
    view.y = (canvas.height - ARENA.height * view.scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  /**
   * Slide the camera toward the midpoint of the fighters, clamped to the stage. `snap` closes the
   * gap fast (a screenshot's first frame, or the moment a match settles) instead of easing.
   */
  function followCamera(dt, fighters, snap) {
    const mid = (fighters[0].x + fighters[1].x) / 2;
    const goal = Math.max(-120, Math.min(120, (mid - ARENA.width / 2) * 0.42));
    camera += (goal - camera) * Math.min(1, dt * (snap ? 20 : 4));
  }

  function drawSparks(effects) {
    for (const spark of effects.sparks) {
      if (!spark.active) continue;
      const fade = spark.life / spark.max;
      // Sparks are stored against the floor, as the rig is; lift them into the frame.
      const sy = spark.y + ARENA.groundY;
      context.save();
      context.globalAlpha = Math.min(1, fade * 1.4);
      if (spark.kind === SPARK.dust) {
        context.fillStyle = '#c8a48e';
        context.beginPath();
        context.arc(spark.x, sy, spark.size * (1.4 - fade * 0.4), 0, Math.PI * 2);
        context.fill();
      } else if (spark.kind === SPARK.block) {
        context.fillStyle = PALETTE.block;
        context.translate(spark.x, sy);
        context.rotate(spark.spin);
        context.fillRect(-spark.size, -spark.size * 0.3, spark.size * 2, spark.size * 0.6);
      } else {
        context.fillStyle = spark.kind === SPARK.bolt ? '#ffd7a0' : '#fff3c8';
        context.translate(spark.x, sy);
        context.rotate(spark.spin);
        context.fillRect(-spark.size, -spark.size * 0.22, spark.size * 2, spark.size * 0.44);
      }
      context.restore();
    }
  }

  function drawBolt(bolt, profile) {
    const accent = profile.accent;
    // A glow halo, a comet trail and a spinning diamond core.
    context.save();
    context.globalCompositeOperation = 'lighter';
    const glow = context.createRadialGradient(bolt.x, bolt.y, 2, bolt.x, bolt.y, 34);
    glow.addColorStop(0, 'rgba(255, 220, 160, 0.9)');
    glow.addColorStop(0.4, 'rgba(255, 160, 80, 0.35)');
    glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(bolt.x, bolt.y, 34, 0, Math.PI * 2);
    context.fill();
    for (let index = 0; index < bolt.trail.length; index += 1) {
      const share = (index + 1) / bolt.trail.length;
      context.globalAlpha = share * 0.4;
      context.fillStyle = accent;
      context.beginPath();
      context.arc(bolt.trail[index], bolt.y, 14 * share, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    context.save();
    context.translate(bolt.x, bolt.y);
    context.rotate(bolt.phase);
    context.fillStyle = accent;
    context.beginPath();
    context.moveTo(0, -26);
    context.lineTo(19, 0);
    context.lineTo(0, 26);
    context.lineTo(-19, 0);
    context.closePath();
    context.fill();
    context.fillStyle = '#fff4d8';
    context.beginPath();
    context.moveTo(0, -13);
    context.lineTo(9, 0);
    context.lineTo(0, 13);
    context.lineTo(-9, 0);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawTexts(effects) {
    for (const item of effects.texts) {
      if (!item.active) continue;
      context.save();
      context.globalAlpha = Math.min(1, item.life * 2.2);
      context.font = `800 ${item.size}px "Arial Black", sans-serif`;
      context.textAlign = 'center';
      context.fillStyle = '#170d18';
      context.fillText(item.value, item.x + 3, item.y + 3);
      context.fillStyle = item.color;
      context.fillText(item.value, item.x, item.y);
      context.restore();
    }
  }

  /** The debug overlay: hurtboxes and live hitboxes, in world space (the rig's floor applied). */
  function drawDebug(fighters, bolts) {
    const boxes = [];
    for (const fighter of fighters) {
      const body = hurtbox(fighter);
      boxes.push({ x: body.x, y: body.y + ARENA.groundY, w: body.w, h: body.h, colour: '#59b7ff' });
      for (const box of activeWorldBoxes(fighter)) boxes.push({ x: box.x, y: box.y + ARENA.groundY, w: box.w, h: box.h, colour: '#ff5a45' });
    }
    for (const bolt of bolts) {
      if (bolt.active) boxes.push({ x: bolt.x - 16, y: bolt.y - 16, w: 32, h: 32, colour: '#ffd36b' });
    }
    drawBoxes(context, boxes);
  }

  /** The world under the HUD: the stage bands, then everything the camera carries. */
  function drawWorld(state, effects, cameraShake, options) {
    context.save();
    // The screen shake moves the whole world; the camera only the actors.
    context.translate(cameraShake.x, cameraShake.y);
    // The stage bands carry their own parallax from the camera, so no translate here.
    stage.draw(context, camera);

    // The fighters and their shadows, camera applied.
    context.save();
    context.translate(-camera, 0);
    const drawables = [];
    for (const fighter of state.fighters) drawables.push(fighter);
    for (const fighter of drawables) drawShadow(context, fighter, ARENA.groundY);
    for (const fighter of drawables) {
      if (fighter.trail.length > 1) drawTrail(context, fighter);
    }
    for (const fighter of state.fighters) drawFighter(context, fighter, time, ARENA.groundY);
    for (const bolt of state.bolts) {
      if (bolt.active) drawBolt(bolt, state.fighters[bolt.owner - 1].profile);
    }
    drawSparks(effects);
    drawTexts(effects);
    if (options.debug) drawDebug(state.fighters, state.bolts);
    context.restore();
    // The drifting embers sit over everything, and move with the camera at a different rate.
    context.save();
    context.translate(-camera * 0.7, 0);
    stage.drawEmbers(context, time);
    context.restore();
    context.restore();
  }

  /**
   * Paint a frame.
   * `scene` holds the screen, the battle, the pause countdown and the options of the moment.
   */
  function draw(scene, dt) {
    time += dt;
    const { battle, screen } = scene;
    stage.step(dt, time);
    const shake = scene.effects.step(dt);
    if (battle.state.phase === PHASE.MATCH_END) followCamera(dt, battle.fighters, true);
    else followCamera(dt, battle.fighters, scene.snap === true);

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.skyTop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    drawWorld(battle, scene.effects, shake, scene);

    if (screen === SCREEN.TITLE) {
      drawTitle(context, battle.fighters, time, scene.best);
      drawChips(context, scene.muted, scene.debug);
      return;
    }
    if (screen === SCREEN.CONTROLS) {
      context.fillStyle = 'rgba(8,4,12,0.45)';
      context.fillRect(0, 0, ARENA.width, ARENA.height);
      drawControlsCard(context, 'Enter or Esc  back');
      return;
    }
    drawHud(context, battle);
    if (scene.demoCountdown !== null) {
      drawDemoBadge(context, scene.demoCountdown);
    }
    if (screen === SCREEN.PAUSED) drawPause(context, scene.muted);
  }

  return { draw, get camera() { return camera; } };
}
