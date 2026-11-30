// The title screen: the game's name over a hooded poster panel, the two fighters stepping into
// frame on either side of it, their roster cards beneath, and the start prompt. It also paints the
// attract match behind, so the title never sits on a still frame.

import { ARENA, FONT, FONT_TITLE, PALETTE, TEXT } from './config.js';

/** A big two-tone title with a faint ember glow behind it. */
function drawLogo(context, time) {
  const cx = ARENA.width / 2;
  const cy = 214;
  context.save();
  context.globalAlpha = 0.2 + Math.sin(time * 1.6) * 0.05;
  context.fillStyle = PALETTE.ember;
  context.beginPath();
  context.ellipse(cx, cy - 14, 372, 104, 0, 0, Math.PI * 2);
  context.fill();
  context.restore();
  context.save();
  context.translate(cx + 2, cy);
  context.fillStyle = '#2a1420';
  context.font = `700 124px ${FONT_TITLE}`;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.fillText(TEXT.title, 0, 46);
  context.restore();
  context.save();
  context.translate(cx, cy);
  context.rotate(-0.012);
  context.font = `700 118px ${FONT_TITLE}`;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  const gradient = context.createLinearGradient(0, -70, 0, 46);
  gradient.addColorStop(0, '#ffe2a4');
  gradient.addColorStop(0.45, PALETTE.health);
  gradient.addColorStop(1, PALETTE.healthDeep);
  context.fillStyle = gradient;
  context.fillText(TEXT.title, 0, 44);
  context.strokeStyle = 'rgba(30, 12, 18, 0.7)';
  context.lineWidth = 2;
  context.strokeText(TEXT.title, 0, 44);
  context.restore();
}

/** One roster card: the fighter's colour, name, title and its buttons. */
function drawRosterCard(context, fighter, centreX) {
  const width = 300;
  const left = centreX - width / 2;
  context.fillStyle = 'rgba(18, 10, 22, 0.86)';
  context.fillRect(left, 448, width, 116);
  context.strokeStyle = fighter.profile.accent;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(left, 448);
  context.lineTo(left + width, 448);
  context.stroke();
  context.font = `700 34px ${FONT_TITLE}`;
  context.fillStyle = fighter.profile.accent;
  context.textAlign = 'center';
  context.fillText(fighter.profile.name, centreX, 492);
  context.font = `600 15px ${FONT}`;
  context.fillStyle = PALETTE.muted;
  context.fillText(fighter.profile.title, centreX, 516);
  context.fillStyle = PALETTE.text;
  context.fillText(fighter.profile.id === 'solene' ? 'W A S D   F G H J' : 'ARROWS   K L ; \'', centreX, 544);
}

/** The title frame. `stagePick` is null (random), 'ridge' or 'hall'. */
export function drawTitle(context, fighters, time, best, stagePick = null) {
  context.fillStyle = 'rgba(8, 4, 12, 0.5)';
  context.fillRect(0, 0, ARENA.width, ARENA.height);
  // The poster panel behind the logo.
  const panelGradient = context.createLinearGradient(0, 60, 0, 620);
  panelGradient.addColorStop(0, 'rgba(14, 7, 20, 0)');
  panelGradient.addColorStop(0.28, 'rgba(14, 7, 20, 0.62)');
  panelGradient.addColorStop(0.86, 'rgba(14, 7, 20, 0.2)');
  panelGradient.addColorStop(1, 'rgba(14, 7, 20, 0)');
  context.fillStyle = panelGradient;
  context.fillRect(220, 40, 840, 600);
  context.strokeStyle = 'rgba(255, 190, 120, 0.22)';
  context.lineWidth = 2;
  context.strokeRect(230, 58, 820, 566);
  drawLogo(context, time);
  context.fillStyle = PALETTE.muted;
  context.font = `600 19px ${FONT}`;
  context.textAlign = 'center';
  context.fillText(TEXT.subtitle, ARENA.width / 2, 286);
  context.fillStyle = PALETTE.muted;
  context.font = `600 12px ${FONT}`;
  context.fillText(TEXT.banner.toUpperCase(), ARENA.width / 2, 308);
  drawRosterCard(context, fighters[0], 372);
  drawRosterCard(context, fighters[1], ARENA.width - 372);
  const pulse = 0.6 + Math.sin(time * 4) * 0.3;
  context.globalAlpha = pulse;
  context.font = `800 30px ${FONT}`;
  context.fillStyle = PALETTE.health;
  context.fillText('PRESS ENTER TO FIGHT', ARENA.width / 2, 602);
  context.globalAlpha = 1;
  context.font = `600 15px ${FONT}`;
  context.fillStyle = PALETTE.muted;
  context.fillText('T  stage: ' + stagePickText(stagePick) + '        C  controls        matches won ' + best, ARENA.width / 2, 632);
  context.fillText('single keyboard, two players', ARENA.width / 2, 654);
}

/** The stage choice as the title names it. */
function stagePickText(pick) {
  if (pick === 'ridge') return 'EMBER RIDGE';
  if (pick === 'hall') return 'EMBER HALL';
  return 'RANDOM';
}

/** The "matches won" tally, persisted between visits. */
export function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem('emberline.best') ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(value) {
  try {
    window.localStorage.setItem('emberline.best', String(value));
  } catch {
    // Storage can be off; the tally then lasts this visit only.
  }
}
