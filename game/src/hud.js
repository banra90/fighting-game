// The interface: health bars, round pips and meters, the clock, the banners, the pause panel and
// the controls card, all in arena space and reading only the battle's numbers. Each side mirrors
// the other: a portrait in the corner, its bar toward the clock, its meter beneath.

import { ARENA, FONT, FONT_TITLE, METER, PALETTE, ROUND, SPECIAL_COST, STAGES, STAGE_LOOKS, TEXT } from './config.js';
import { chipShare, healthShare } from './health.js';
import { PHASE } from './battle.js';

const BAR = { width: 430, height: 32, y: 66, margin: 26 };
const PORTRAIT = 74;

function text(context, value, x, y, size, colour, align, font = FONT, weight = '700') {
  context.font = `${weight} ${size}px ${font}`;
  context.fillStyle = colour;
  context.textAlign = align;
  context.textBaseline = 'alphabetic';
  context.fillText(value, x, y);
}

/** A framed panel. */
function panel(context, x, y, w, h, fill = PALETTE.panel, edge = PALETTE.muted) {
  context.fillStyle = fill;
  context.fillRect(x, y, w, h);
  context.strokeStyle = edge;
  context.lineWidth = 2;
  context.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

/** One fighter's side of the HUD: portrait, name, health, chip strip, bolt meter and pips. */
function drawSide(context, fighter, side, battle) {
  const right = side === 1;
  const outer = right ? ARENA.width - BAR.margin : BAR.margin;
  const portraitX = right ? outer - PORTRAIT : outer;
  const portraitY = 18;
  const barX = right ? outer - PORTRAIT - 14 - BAR.width : outer + PORTRAIT + 14;
  const barTop = BAR.y;
  const align = right ? 'right' : 'left';
  const nameX = right ? barX + BAR.width : barX;
  const accent = fighter.profile.accent;
  const share = healthShare(fighter);

  // The portrait: a dark plate with the fighter's head and shoulders, ringed by the health arc.
  const cx = portraitX + PORTRAIT / 2;
  const cy = portraitY + PORTRAIT / 2;
  context.fillStyle = '#100a14';
  context.beginPath();
  context.arc(cx, cy, PORTRAIT / 2, 0, Math.PI * 2);
  context.fill();
  context.save();
  context.beginPath();
  context.arc(cx, cy, PORTRAIT / 2 - 3, 0, Math.PI * 2);
  context.clip();
  context.fillStyle = fighter.profile.cloth;
  context.fillRect(cx - PORTRAIT, cy + 14, PORTRAIT * 2, PORTRAIT);
  context.fillStyle = fighter.profile.skin;
  context.beginPath();
  context.arc(cx + (right ? -4 : 4), cy - 4, 20, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = fighter.profile.hair;
  context.beginPath();
  context.arc(cx + (right ? -4 : 4), cy - 12, 21, Math.PI, Math.PI * 2);
  context.fill();
  context.fillRect(cx + (right ? -24 : 18), cy - 14, 7, 26);
  context.fillStyle = fighter.profile.accent;
  context.beginPath();
  context.arc(cx + (right ? -12 : 12), cy - 2, 3.4, 0, Math.PI * 2);
  context.fill();
  context.restore();
  context.strokeStyle = accent;
  context.lineWidth = 5;
  context.beginPath();
  context.arc(cx, cy, PORTRAIT / 2, -Math.PI / 2, -Math.PI / 2 + share * Math.PI * 2);
  context.stroke();
  context.strokeStyle = 'rgba(255, 220, 180, 0.25)';
  context.lineWidth = 2;
  context.beginPath();
  context.arc(cx, cy, PORTRAIT / 2 + 3, 0, Math.PI * 2);
  context.stroke();

  // The name and title stack above the bar, right-aligned against it.
  text(context, fighter.profile.name, nameX, barTop - 32, 30, PALETTE.text, align);
  text(context, fighter.profile.title.toUpperCase(), nameX, barTop - 14, 12, PALETTE.muted, align, FONT, '600');
  for (let index = 0; index < ROUND.roundsToWin; index += 1) {
    const pipX = cx - 13 + index * 26;
    const pipY = portraitY + PORTRAIT + 16;
    context.beginPath();
    context.arc(pipX, pipY, 8, 0, Math.PI * 2);
    if (index < battle.wins[side]) {
      context.fillStyle = accent;
      context.fill();
    } else {
      context.strokeStyle = PALETTE.muted;
      context.lineWidth = 2;
      context.stroke();
    }
  }

  // The health bar: a dark trough, the chip strip, then the health over it, all outer-edge first.
  context.fillStyle = '#0d0811';
  context.fillRect(barX - 4, barTop - 4, BAR.width + 8, BAR.height + 8);
  context.fillStyle = '#2a1c28';
  context.fillRect(barX, barTop, BAR.width, BAR.height);
  const chipW = Math.round(BAR.width * chipShare(fighter));
  const realW = Math.round(BAR.width * share);
  context.fillStyle = PALETTE.chip;
  if (right) context.fillRect(barX + BAR.width - chipW, barTop, chipW, BAR.height);
  else context.fillRect(barX, barTop, chipW, BAR.height);
  const fill = context.createLinearGradient(0, barTop, 0, barTop + BAR.height);
  fill.addColorStop(0, '#ffe6b4');
  fill.addColorStop(0.4, accent);
  fill.addColorStop(1, PALETTE.healthDeep);
  context.fillStyle = fill;
  if (right) context.fillRect(barX + BAR.width - realW, barTop, realW, BAR.height);
  else context.fillRect(barX, barTop, realW, BAR.height);
  context.save();
  context.strokeStyle = 'rgba(10, 6, 12, 0.5)';
  context.lineWidth = 1;
  for (let tick = 1; tick < 10; tick += 1) {
    const tickX = barX + (BAR.width / 10) * tick;
    context.beginPath();
    context.moveTo(tickX, barTop + 3);
    context.lineTo(tickX, barTop + BAR.height - 3);
    context.stroke();
  }
  context.restore();
  context.strokeStyle = '#0b080e';
  context.lineWidth = 2;
  context.strokeRect(barX, barTop, BAR.width, BAR.height);
  // A gloss along the top of the bar.
  context.fillStyle = 'rgba(255, 255, 255, 0.14)';
  context.fillRect(barX + 2, barTop + 2, BAR.width - 4, 6);

  // The meter under the bar: the bolt's blue, turning gold and pulsing at a full bar, when it
  // offers the super.
  const meterY = barTop + BAR.height + 8;
  const meterW = Math.round(BAR.width * (fighter.meter / METER.max));
  const charged = fighter.meter >= METER.superCost;
  context.fillStyle = '#0d0811';
  context.fillRect(barX, meterY, BAR.width, 9);
  if (charged) {
    context.save();
    context.shadowColor = PALETTE.meterFull;
    context.shadowBlur = 10 + Math.sin(performance.now() / 120) * 4;
    context.fillStyle = PALETTE.meterFull;
  } else {
    context.fillStyle = fighter.meter >= SPECIAL_COST ? PALETTE.meterFull : PALETTE.meter;
  }
  if (right) context.fillRect(barX + BAR.width - meterW, meterY, meterW, 9);
  else context.fillRect(barX, meterY, meterW, 9);
  if (charged) context.restore();
  context.fillStyle = '#1c1220';
  for (let notch = 1; notch < 4; notch += 1) {
    context.fillRect(barX + (BAR.width * notch) / 4, meterY, 2, 9);
  }
  text(context, charged ? 'SUPER READY' : fighter.meter >= SPECIAL_COST ? 'BOLT READY' : 'BOLT', right ? barX + BAR.width : barX, meterY + 30, 11, charged ? PALETTE.meterFull : fighter.meter >= SPECIAL_COST ? PALETTE.meter : PALETTE.muted, align, FONT, '700');
}

/** The clock in the middle, in a heavy plate, turning red in the last ten seconds. */
function drawClock(context, time) {
  const seconds = Math.ceil(time);
  const cx = ARENA.width / 2;
  const hot = seconds <= 10;
  panel(context, cx - 52, 26, 104, 82, '#120b16', hot ? PALETTE.chip : PALETTE.muted);
  context.fillStyle = '#0b0710';
  context.fillRect(cx - 46, 32, 92, 62);
  text(context, seconds.toString().padStart(2, '0'), cx, 96, 58, hot ? PALETTE.chip : PALETTE.text, 'center', FONT_TITLE);
  text(context, 'ROUND', cx, 124, 10, PALETTE.muted, 'center', FONT, '700');
}

/** The round card: "ROUND 1", "FIGHT!" and the KO / DRAW banner. */
function drawBanner(context, battle) {
  const cx = ARENA.width / 2;
  const cy = 296;
  const phase = battle.state.phase;
  if (phase === PHASE.INTRO) {
    const t = battle.state.phaseTime;
    context.save();
    context.globalAlpha = Math.min(1, t / 0.16);
    context.fillStyle = 'rgba(10, 5, 12, 0.5)';
    context.fillRect(0, cy - 86, ARENA.width, 150);
    text(context, 'ROUND ' + battle.state.round, cx, cy - 18, 72, PALETTE.text, 'center', FONT_TITLE);
    if (t >= ROUND.announceIn) {
      const fight = Math.min(1, (t - ROUND.announceIn) / 0.12);
      context.globalAlpha = fight;
      const scale = 1 + (1 - fight) * 0.5;
      context.save();
      context.translate(cx, cy + 36);
      context.scale(scale, scale);
      text(context, 'FIGHT!', 0, 26, 58, PALETTE.health, 'center', FONT_TITLE);
      context.restore();
    }
    context.restore();
  }
  if (phase === PHASE.KO || phase === PHASE.ROUND_END) {
    context.save();
    context.fillStyle = 'rgba(10, 5, 12, 0.3)';
    context.fillRect(0, cy - 112, ARENA.width, 168);
    if (battle.state.winner !== -1) {
      text(context, 'K.O.', cx, cy - 10, 122, PALETTE.chip, 'center', FONT_TITLE);
      const winner = battle.fighters[battle.state.winner];
      text(context, winner.profile.name + ' takes round ' + battle.state.round, cx, cy + 26, 18, PALETTE.text, 'center', FONT, '700');
    } else {
      text(context, 'DRAW', cx, cy - 10, 100, PALETTE.health, 'center', FONT_TITLE);
      text(context, 'Round ' + battle.state.round + ' replays', cx, cy + 26, 18, PALETTE.text, 'center', FONT, '700');
    }
    context.restore();
  }
}

/** The match over panel: the winner's name, the score, the quote and the rematch keys. */
function drawMatchEnd(context, battle) {
  const winner = battle.matchWinner;
  const fighter = battle.fighters[winner] ?? battle.fighters[0];
  context.fillStyle = 'rgba(8, 4, 10, 0.42)';
  context.fillRect(0, 0, ARENA.width, ARENA.height);
  panel(context, 314, 148, 652, 344, 'rgba(20, 12, 24, 0.94)', fighter.profile.accent);
  text(context, TEXT.title + '  ·  MATCH OVER', 640, 178, 16, PALETTE.muted, 'center', FONT, '700');
  text(context, fighter.profile.name + ' WINS', 640, 258, 66, fighter.profile.accent, 'center', FONT_TITLE);
  text(context, fighter.profile.quote, 640, 294, 18, PALETTE.muted, 'center', FONT, '500');
  text(context, battle.wins[0] + '  —  ' + battle.wins[1], 640, 370, 66, PALETTE.text, 'center', FONT_TITLE);
  text(context, 'Enter or Space  rematch        Esc  title', 640, 434, 17, PALETTE.text, 'center', FONT, '600');
  // The two round-pip rows, filled for rounds taken.
  for (let side = 0; side < 2; side += 1) {
    const colour = battle.fighters[side].profile.accent;
    for (let index = 0; index < ROUND.roundsToWin; index += 1) {
      const pipX = 640 + (side === 0 ? -118 : 118) + (index - 0.5) * 26;
      context.beginPath();
      context.arc(pipX, 468, 7, 0, Math.PI * 2);
      if (index < battle.wins[side]) {
        context.fillStyle = colour;
        context.fill();
      } else {
        context.strokeStyle = PALETTE.muted;
        context.lineWidth = 2;
        context.stroke();
      }
    }
  }
}

/** The full HUD of a running match. */
export function drawHud(context, battle) {
  drawSide(context, battle.fighters[0], 0, battle);
  drawSide(context, battle.fighters[1], 1, battle);
  drawClock(context, battle.state.time);
  drawBanner(context, battle);
  if (battle.callOut !== null) drawCallOut(context, battle.callOut, battle.fighters[battle.callOut.side]);
  if (battle.state.phase === PHASE.MATCH_END) drawMatchEnd(context, battle);
}

/**
 * The super's name card: thrown up under the clock in its owner's colour, in the window between
 * the start and the hit.
 */
function drawCallOut(context, callOut, fighter) {
  const alpha = Math.min(1, callOut.time / 0.25);
  context.save();
  context.globalAlpha = alpha;
  const cx = ARENA.width / 2;
  const rise = (1 - alpha) * 14;
  panel(context, cx - 156, 138 - rise, 312, 44, 'rgba(16, 9, 18, 0.9)', fighter.profile.accent);
  text(context, callOut.title, cx, 168 - rise, 26, fighter.profile.accent, 'center', FONT_TITLE);
  text(context, fighter.profile.name + ' · SUPER', cx, 198 - rise, 12, PALETTE.muted, 'center', FONT, '700');
  context.restore();
}

/** The pause overlay. */
export function drawPause(context, muted) {
  context.fillStyle = 'rgba(8, 4, 10, 0.6)';
  context.fillRect(0, 0, ARENA.width, ARENA.height);
  panel(context, 396, 218, 488, 252, '#140c18', PALETTE.muted);
  text(context, 'PAUSED', 640, 292, 54, PALETTE.text, 'center', FONT_TITLE);
  // Two columns of key and meaning, each key in a chip.
  const keys = [
    ['P', 'resume'], ['C', 'controls'], ['M', 'sound ' + (muted ? 'off' : 'on')],
    ['Q', 'quit to title'], ['`', 'hitboxes'], ['Esc', 'resume'],
  ];
  for (let index = 0; index < keys.length; index += 1) {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = column === 0 ? 468 : 648;
    const y = 344 + row * 30;
    panel(context, x - 26, y - 19, 44, 25, '#241a2a', PALETTE.muted);
    text(context, keys[index][0], x - 4, y - 1, 14, PALETTE.text, 'center', FONT, '700');
    text(context, keys[index][1], x + 26, y - 1, 15, PALETTE.muted, 'left', FONT, '600');
  }
  text(context, 'Hold back to guard.', 640, 450, 15, PALETTE.health, 'center', FONT, '600');
}

/** The controls card, shown from the title and the pause menu. */
export function drawControlsCard(context, onBack) {
  context.fillStyle = 'rgba(8, 4, 10, 0.76)';
  context.fillRect(0, 0, ARENA.width, ARENA.height);
  panel(context, 186, 74, 908, 556, '#140c18', PALETTE.muted);
  text(context, 'CONTROLS', 640, 136, 42, PALETTE.text, 'center', FONT_TITLE);
  text(context, 'One keyboard, two players. Hold back to guard.', 640, 172, 17, PALETTE.muted, 'center', FONT, '600');
  const columns = [
    { x: 400, name: 'PLAYER 1  ·  SOLENE', colour: PALETTE.p1, lines: ['W   jump', 'A   back / guard', 'D   walk in', 'S   guard (hold)', 'F   jab, short reach', 'G   heavy, mid reach', 'H   bolt, far (25 meter)', 'J   super (full meter)'] },
    { x: 880, name: 'PLAYER 2  ·  KESTREL', colour: PALETTE.p2, lines: ['↑   jump', '←   back / guard', '→   walk in', '↓   guard (hold)', 'K   jab, short reach', 'L   heavy, mid reach', ';   bolt, far (25 meter)', '\'   super (full meter)'] },
  ];
  for (const column of columns) {
    text(context, column.name, column.x, 226, 23, column.colour, 'center');
    for (let index = 0; index < column.lines.length; index += 1) {
      text(context, column.lines[index], column.x, 262 + index * 31, 17, PALETTE.text, 'center', FONT, '600');
    }
  }
  text(context, 'A hit that lands may be chained: jab ─▸ heavy ─▸ bolt. Blocked hits chip damage.', 640, 518, 16, PALETTE.muted, 'center', FONT, '500');
  text(context, 'Hits, blocks and taking blows fill the bar; a full bar turns gold for the super.', 640, 544, 16, PALETTE.muted, 'center', FONT, '500');
  text(context, 'First to 2 rounds of a 60 second clock. The AI takes player 2 while it idles.', 640, 568, 16, PALETTE.muted, 'center', FONT, '500');
  text(context, onBack, 640, 606, 18, PALETTE.health, 'center', FONT, '700');
}

/** The demo badge, counting down to the AI taking player 2. */
export function drawDemoBadge(context, countdown) {
  const cx = ARENA.width / 2;
  panel(context, cx - 150, ARENA.height - 62, 300, 36, 'rgba(18, 10, 24, 0.88)', PALETTE.meter);
  if (countdown > 0) {
    text(context, 'DEMO PILOT IN ' + Math.ceil(countdown) + 's', cx, ARENA.height - 38, 15, PALETTE.meter, 'center', FONT, '700');
    context.fillStyle = PALETTE.meter;
    context.fillRect(cx - 142, ARENA.height - 30, 284 * (1 - countdown / 5), 3);
  } else {
    text(context, 'DEMO PILOT: PLAYER 2 IS AI', cx, ARENA.height - 38, 15, PALETTE.meter, 'center', FONT, '700');
  }
}

/** The sound and hitbox chips in the two bottom corners. */
export function drawChips(context, muted, debug) {
  text(context, (muted ? 'SOUND OFF' : 'SOUND ON') + '  M', 24, ARENA.height - 18, 12, PALETTE.muted, 'left', FONT, '600');
  text(context, (debug ? 'HITBOXES ON' : 'HITBOXES OFF') + '  `', ARENA.width - 24, ARENA.height - 18, 12, PALETTE.muted, 'right', FONT, '600');
}

/** The small stage slate that names the arena a round is about to open on. */
export function drawStageSlate(context, stage, round) {
  const look = STAGE_LOOKS[stage] ?? STAGE_LOOKS[STAGES.RIDGE];
  const cx = ARENA.width / 2;
  context.save();
  context.globalAlpha = 0.9;
  panel(context, cx - 104, 154, 208, 40, 'rgba(14, 9, 16, 0.82)', look.ember);
  text(context, 'ROUND ' + round + '  ·  ' + look.name, cx, 180, 15, look.ember, 'center', FONT, '700');
  context.restore();
}
